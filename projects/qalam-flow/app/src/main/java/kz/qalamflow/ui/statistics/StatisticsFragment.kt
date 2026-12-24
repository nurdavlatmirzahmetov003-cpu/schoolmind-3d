package kz.qalamflow.ui.statistics

import android.animation.ValueAnimator
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.animation.AccelerateDecelerateInterpolator
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.content.ContextCompat
import androidx.core.view.isVisible
import androidx.fragment.app.activityViewModels
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import com.google.android.material.progressindicator.LinearProgressIndicator
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.launch
import kz.qalamflow.R
import kz.qalamflow.data.local.entity.NoteEntity
import kz.qalamflow.databinding.FragmentStatisticsBinding
import kz.qalamflow.utils.*
import kz.qalamflow.viewmodel.JournalViewModel
import kotlin.math.roundToInt

class StatisticsFragment : BoundFragment<FragmentStatisticsBinding>(FragmentStatisticsBinding::inflate) {
    private val model: JournalViewModel by activityViewModels()
    private var motion: MotionScene? = null
    private var cards = emptyList<View>()
    private var chartSignature: List<Pair<String, String?>>? = null
    private val chartAnimations = mutableListOf<ValueAnimator>()
    private val progressTargets = mutableListOf<Pair<LinearProgressIndicator, Int>>()
    private val percentageTargets = mutableListOf<Pair<TextView, Int>>()

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        val animate = model.session.value.preferences.animations && ValueAnimator.areAnimatorsEnabled()
        cards = listOf(binding.weekCard, binding.totalCard, binding.favoriteCard, binding.pinnedCard,
            binding.insightCard, binding.categoryCard, binding.moodCard)
        cards.forEachIndexed { index, card -> card.appear(animate, index * 45L) }
        motion = MotionScene(viewLifecycleOwner) { model.session.value.preferences.animations }.also {
            it.float(binding.heroArtwork, amplitudeDp = 4f, periodMs = 5000L)
        }
        viewLifecycleOwner.lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                combine(model.allNotes, model.session) { rows, state ->
                    rows.filter { it.userId == state.user?.id } to state.preferences.animations
                }.collect { (notes, preference) ->
                    val enabled = preference && ValueAnimator.areAnimatorsEnabled()
                    motion?.refresh()
                    binding.totalCount.countTo(notes.size, enabled)
                    binding.favoriteCount.countTo(notes.count { it.isFavorite }, enabled)
                    binding.pinnedCount.countTo(notes.count { it.isPinned }, enabled)
                    binding.weekCount.countTo(JournalOptions.weekly(notes), enabled)
                    val topCategory = notes.groupingBy { it.category }.eachCount().maxByOrNull { it.value }?.key
                    binding.topCategory.text = topCategory?.let { getString(JournalOptions.category(it)) }
                        ?: getString(R.string.no_data)
                    val topMood = notes.mapNotNull { JournalOptions.mood(it.mood)?.key }
                        .groupingBy { it }.eachCount().maxByOrNull { it.value }?.key
                    binding.topMood.text = JournalOptions.mood(topMood)?.let { "${it.emoji} ${getString(it.label)}" }
                        ?: getString(R.string.no_data)
                    val signature = notes.map { it.category to it.mood }
                    if (signature != chartSignature) {
                        chartSignature = signature
                        renderDistributions(notes, enabled)
                    } else if (!enabled) finishChartAnimations()
                }
            }
        }
    }

    private fun renderDistributions(notes: List<NoteEntity>, animate: Boolean) {
        finishChartAnimations()
        progressTargets.clear()
        percentageTargets.clear()
        binding.categoryBars.removeAllViews()
        binding.moodBars.removeAllViews()
        binding.noStats.isVisible = notes.isEmpty()
        binding.categoryBars.isVisible = notes.isNotEmpty()
        if (notes.isNotEmpty()) JournalOptions.categories.forEachIndexed { index, category ->
            val count = notes.count { it.category == category.key }
            val percentage = (count * 100f / notes.size).roundToInt()
            val row = LinearLayout(requireContext()).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(0, dp(10), 0, dp(10))
            }
            val labelRow = LinearLayout(requireContext()).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
            labelRow.addView(label(getString(R.string.category_progress, getString(category.label), count)).apply {
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            })
            val percentageLabel = label("0%", muted = true).apply {
                layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT)
                setPadding(dp(10), 0, 0, 0)
            }
            labelRow.addView(percentageLabel)
            row.addView(labelRow)
            val progress = progress(index).apply {
                layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(7)).apply { topMargin = dp(10) }
            }
            row.addView(progress)
            binding.categoryBars.addView(row)
            animatePercentage(progress, percentageLabel, percentage, animate, index * 45L)
        }
        val moodNotes = notes.mapNotNull { JournalOptions.mood(it.mood)?.key }
        binding.noMoodStats.isVisible = moodNotes.isEmpty()
        binding.moodBars.isVisible = moodNotes.isNotEmpty()
        if (moodNotes.isNotEmpty()) JournalOptions.moods.forEachIndexed { index, mood ->
            val count = moodNotes.count { it == mood.key }
            val percentage = (count * 100f / moodNotes.size).roundToInt()
            val row = LinearLayout(requireContext()).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(0, dp(10), 0, dp(10))
            }
            row.addView(TextView(requireContext()).apply {
                text = mood.emoji
                textSize = 27f
                gravity = Gravity.CENTER
                importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
                layoutParams = LinearLayout.LayoutParams(dp(40), dp(42)).apply { marginEnd = dp(12) }
            })
            val content = LinearLayout(requireContext()).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            }
            val labelRow = LinearLayout(requireContext()).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
            labelRow.addView(label(getString(mood.label)).apply {
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            })
            val percentageLabel = label("0%", muted = true).apply { setPadding(dp(8), 0, 0, 0) }
            labelRow.addView(percentageLabel)
            content.addView(labelRow)
            val progress = progress(index).apply {
                layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(6)).apply { topMargin = dp(9) }
            }
            content.addView(progress)
            row.addView(content)
            binding.moodBars.addView(row)
            animatePercentage(progress, percentageLabel, percentage, animate, index * 45L)
        }
    }

    private fun label(value: String, muted: Boolean = false) = TextView(requireContext()).apply {
        text = value
        textSize = 13f
        setTextColor(ContextCompat.getColor(context, if (muted) R.color.muted else R.color.ink))
    }

    private fun progress(index: Int) = LinearProgressIndicator(requireContext()).apply {
        trackThickness = dp(6)
        trackCornerRadius = dp(3)
        max = 100
        setIndicatorColor(ContextCompat.getColor(context, listOf(R.color.primary, R.color.secondary, R.color.primary_dark)[index % 3]))
        trackColor = ContextCompat.getColor(context, R.color.line)
        importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
    }

    private fun animatePercentage(progress: LinearProgressIndicator, label: TextView, target: Int, enabled: Boolean, delay: Long) {
        progressTargets += progress to target
        percentageTargets += label to target
        if (!enabled || target == 0) {
            progress.setProgressCompat(target, false)
            label.text = "$target%"
            return
        }
        chartAnimations += ValueAnimator.ofInt(0, target).apply {
            duration = 550L
            startDelay = delay
            interpolator = AccelerateDecelerateInterpolator()
            addUpdateListener { frame ->
                val value = frame.animatedValue as Int
                progress.setProgressCompat(value, false)
                label.text = "$value%"
            }
            start()
        }
    }

    private fun finishChartAnimations() {
        chartAnimations.forEach { it.cancel() }
        chartAnimations.clear()
        progressTargets.forEach { (progress, target) -> progress.setProgressCompat(target, false) }
        percentageTargets.forEach { (label, target) -> label.text = "$target%" }
    }

    override fun onStop() {
        finishChartAnimations()
        listOf(binding.totalCount, binding.favoriteCount, binding.pinnedCount, binding.weekCount).forEach { label ->
            (label.getTag(R.id.motion_count) as? ValueAnimator)?.cancel()
            (label.getTag(R.id.motion_target) as? Int)?.let { label.text = it.toString() }
        }
        cards.forEach { it.animate().cancel(); it.alpha = 1f; it.translationY = 0f }
        super.onStop()
    }

    override fun onDestroyView() {
        finishChartAnimations()
        progressTargets.clear()
        percentageTargets.clear()
        chartSignature = null
        cards = emptyList()
        motion = null
        super.onDestroyView()
    }

    private fun dp(value: Int) = (value * resources.displayMetrics.density).roundToInt()
}
