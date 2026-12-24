package kz.qalamflow.ui.home

import android.os.Bundle
import android.view.View
import androidx.appcompat.widget.SearchView
import androidx.core.view.isVisible
import androidx.fragment.app.activityViewModels
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import androidx.navigation.fragment.findNavController
import androidx.recyclerview.widget.DefaultItemAnimator
import androidx.recyclerview.widget.ItemTouchHelper
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import com.google.android.material.chip.Chip
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kz.qalamflow.R
import kz.qalamflow.MainActivity
import kz.qalamflow.adapter.NoteAdapter
import kz.qalamflow.data.local.entity.NoteEntity
import kz.qalamflow.databinding.FragmentNotesBinding
import kz.qalamflow.utils.*
import kz.qalamflow.viewmodel.JournalViewModel
import kz.qalamflow.viewmodel.NoteFilter
import java.time.LocalTime

abstract class NotesFragment(private val favoritesOnly: Boolean) : BoundFragment<FragmentNotesBinding>(FragmentNotesBinding::inflate) {
    protected val model: JournalViewModel by activityViewModels()
    private lateinit var adapter: NoteAdapter
    private var retainedFilter: NoteFilter? = null
    private var motion: MotionScene? = null
    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        model.filter.value = if (savedInstanceState == null && retainedFilter != null) retainedFilter!! else NoteFilter(favorites = favoritesOnly,
            query = savedInstanceState?.getString("query").orEmpty(), category = savedInstanceState?.getString("category").orEmpty(),
            sort = savedInstanceState?.getInt("sort") ?: 0)
        adapter = NoteAdapter({ model.session.value.preferences.animations },
            { navigate(R.id.detailFragment, it.id) }, model::favorite, model::pin,
            { navigate(R.id.editorFragment, it.id) }, ::confirmDelete)
        binding.notes.layoutManager = LinearLayoutManager(requireContext())
        binding.notes.adapter = adapter
        binding.notesScroll.setOnScrollChangeListener(androidx.core.widget.NestedScrollView.OnScrollChangeListener { _, _, y, _, _ ->
            (activity as? MainActivity)?.compactFab(y > (80 * resources.displayMetrics.density))
        })
        binding.notes.itemAnimator = if (model.session.value.preferences.animations) DefaultItemAnimator().apply { addDuration = 280; removeDuration = 250; changeDuration = 200 } else null
        binding.hero.isVisible = !favoritesOnly
        binding.dailyCard.isVisible = !favoritesOnly
        binding.statCards.isVisible = !favoritesOnly
        binding.favoriteHero.isVisible = favoritesOnly
        val messages = resources.getStringArray(R.array.daily_messages)
        binding.dailyMessage.text = messages[Math.floorMod(java.time.LocalDate.now().toEpochDay(), messages.size.toLong()).toInt()]
        binding.emptyArt.setImageResource(if (favoritesOnly) R.drawable.illustration_heart else R.drawable.illustration_reverie)
        motion = MotionScene(viewLifecycleOwner) { model.session.value.preferences.animations }.apply {
            if (favoritesOnly) float(binding.favoriteArt, 4f, 5400L) else float(binding.heroArt, 5f, 5200L)
            float(binding.emptyArt, 4f, 5600L, 400L)
        }
        if (resources.configuration.screenWidthDp < 360) {
            binding.heroArt.layoutParams = binding.heroArt.layoutParams.apply { width = (112 * resources.displayMetrics.density).toInt() }
            binding.heroTitle.textSize = 24f
        }
        binding.avatar.pressEffect { model.session.value.preferences.animations }
        binding.emptyAdd.pressEffect { model.session.value.preferences.animations }
        val searchText = binding.search.findViewById<android.widget.TextView>(androidx.appcompat.R.id.search_src_text)
        searchText.textSize = 14f
        searchText.setTextColor(androidx.core.content.ContextCompat.getColor(requireContext(), R.color.ink))
        searchText.setHintTextColor(androidx.core.content.ContextCompat.getColor(requireContext(), R.color.muted))
        binding.search.setOnQueryTextFocusChangeListener { _, focus ->
            if (model.session.value.preferences.animations) binding.search.animate().translationZ(if (focus) 3f else 0f).setDuration(180).start()
        }
        binding.avatar.setOnClickListener { navigate(R.id.profileFragment) }
        binding.emptyAdd.setOnClickListener { navigate(R.id.editorFragment) }
        binding.search.setQuery(model.filter.value.query, false)
        binding.search.clearFocus()
        binding.search.setOnQueryTextListener(object : SearchView.OnQueryTextListener {
            override fun onQueryTextSubmit(query: String?) = true
            override fun onQueryTextChange(newText: String?): Boolean { model.filter.update { it.copy(query = newText.orEmpty()) }; return true }
        })
        (listOf(JournalOption("", R.string.category_all)) + JournalOptions.categories).forEach { option ->
            binding.categories.addView(kz.qalamflow.ui.components.PremiumChip(requireContext()).apply {
                id = View.generateViewId(); setText(option.label); isCheckable = true
                isChecked = option.key == model.filter.value.category
                setChipIconResource(JournalOptions.categoryIcon(option.key)); isChipIconVisible = true
                chipIconTint = androidx.core.content.ContextCompat.getColorStateList(requireContext(), R.color.chip_text)
                pressEffect { model.session.value.preferences.animations }
                setOnCheckedChangeListener { _, checked ->
                    if (checked) {
                        model.filter.update { it.copy(category = option.key) }
                        if (model.session.value.preferences.animations) animate().scaleX(1.025f).scaleY(1.025f).setDuration(160).withEndAction {
                            animate().scaleX(1f).scaleY(1f).setDuration(180).start()
                        }.start()
                    }
                }
            })
        }
        binding.sort.setOnClickListener {
            val options = arrayOf(getString(R.string.sort_new), getString(R.string.sort_old), getString(R.string.sort_az), getString(R.string.sort_za))
            MaterialAlertDialogBuilder(requireContext()).setTitle(R.string.sort)
                .setSingleChoiceItems(options, model.filter.value.sort) { dialog, which -> model.filter.update { it.copy(sort = which) }; dialog.dismiss() }
                .setNegativeButton(R.string.cancel, null).show()
        }
        ItemTouchHelper(object : ItemTouchHelper.SimpleCallback(0, ItemTouchHelper.LEFT) {
            override fun onMove(rv: RecyclerView, source: RecyclerView.ViewHolder, target: RecyclerView.ViewHolder) = false
            override fun onSwiped(holder: RecyclerView.ViewHolder, direction: Int) {
                val index = holder.bindingAdapterPosition
                if (index >= 0 && index < adapter.currentList.size) {
                    val note = adapter.currentList[index]
                    adapter.notifyItemChanged(index)
                    confirmDelete(note)
                }
            }
        }).attachToRecyclerView(binding.notes)
        binding.hero.appear(model.session.value.preferences.animations)
        listOf(binding.totalCard, binding.favoriteCard, binding.weekCard).forEachIndexed { index, card -> card.appear(model.session.value.preferences.animations, 90L + index * 60L) }
        viewLifecycleOwner.lifecycleScope.launch { repeatOnLifecycle(Lifecycle.State.STARTED) {
            launch { model.visibleNotes.collect { rows ->
                val activeFilter = model.filter.value
                val notes = rows.filter { note ->
                    note.userId == model.session.value.user?.id && (!favoritesOnly || note.isFavorite) &&
                        (activeFilter.category.isBlank() || note.category == activeFilter.category) &&
                        (activeFilter.query.isBlank() || note.title.contains(activeFilter.query, true) || note.content.contains(activeFilter.query, true))
                }
                adapter.submitList(notes)
                binding.notes.isVisible = notes.isNotEmpty(); binding.empty.isVisible = notes.isEmpty()
                binding.resultCount.text = getString(R.string.notes_count, notes.size)
                val searching = model.filter.value.query.isNotBlank() || model.filter.value.category.isNotBlank()
                binding.emptyTitle.setText(if (searching) R.string.empty_search else if (favoritesOnly) R.string.empty_favorites else R.string.empty_title)
                binding.emptySubtitle.setText(if (searching) R.string.empty_search_subtitle else if (favoritesOnly) R.string.empty_favorites_subtitle else R.string.empty_subtitle)
                binding.emptyAdd.isVisible = !searching && !favoritesOnly
                binding.sectionTitle.setText(if (favoritesOnly) R.string.favorites else R.string.your_notes)
            } }
            launch { model.allNotes.collect { rows ->
                val notes = rows.filter { it.userId == model.session.value.user?.id }
                binding.totalCount.countTo(notes.size, model.session.value.preferences.animations)
                binding.favoriteCount.countTo(notes.count { it.isFavorite }, model.session.value.preferences.animations)
                binding.weekCount.countTo(JournalOptions.weekly(notes), model.session.value.preferences.animations)
            } }
            launch { model.session.collect { state ->
                motion?.refresh()
                binding.notes.itemAnimator = if (state.preferences.animations && android.animation.ValueAnimator.areAnimatorsEnabled()) binding.notes.itemAnimator ?: DefaultItemAnimator().apply { addDuration = 280; removeDuration = 250; changeDuration = 200; supportsChangeAnimations = false } else null
                val name = state.user?.name.orEmpty()
                binding.avatar.text = name.take(1).uppercase()
                if (favoritesOnly) { binding.greeting.setText(R.string.favorites_heading); binding.subtitle.setText(R.string.favorites_subtitle); binding.subtitle.isVisible = false }
                else {
                    val hour = LocalTime.now().hour
                    binding.heroScene.setBackgroundResource(when(hour) { in 5..11 -> R.drawable.bg_header_morning; in 12..17 -> R.drawable.bg_header_day; else -> R.drawable.bg_header_evening })
                    binding.greeting.text = getString(when(hour) { in 5..11 -> R.string.greeting_morning; in 12..17 -> R.string.greeting_day; else -> R.string.greeting_evening }, name)
                }
            } }
        } }
        val savedMessage = findNavSavedMessage()
        if (savedMessage != null) binding.root.snack(savedMessage)
    }
    private fun findNavSavedMessage(): Int? {
        val entry = findNavController().currentBackStackEntry?.savedStateHandle ?: return null
        return entry.remove<Int>("message")
    }
    private fun confirmDelete(note: NoteEntity) {
        MaterialAlertDialogBuilder(requireContext()).setTitle(R.string.delete_title).setMessage(getString(R.string.delete_message, note.title))
            .setNegativeButton(R.string.cancel, null).setPositiveButton(R.string.delete) { _, _ ->
                viewLifecycleOwner.lifecycleScope.launch {
                    try { model.delete(note.id); binding.root.snack(R.string.note_deleted) }
                    catch (e: kotlinx.coroutines.CancellationException) { throw e }
                    catch (_: Exception) { binding.root.snack(R.string.operation_error) }
                }
            }.show()
    }
    override fun onSaveInstanceState(outState: Bundle) {
        val f = model.filter.value; outState.putString("query", f.query); outState.putString("category", f.category); outState.putInt("sort", f.sort)
        super.onSaveInstanceState(outState)
    }
    override fun onStop() {
        listOf(binding.totalCount, binding.favoriteCount, binding.weekCount).forEach { label ->
            (label.getTag(R.id.motion_count) as? android.animation.ValueAnimator)?.cancel()
            (label.getTag(R.id.motion_target) as? Int)?.let { label.text = it.toString() }
        }
        listOf(binding.hero, binding.totalCard, binding.favoriteCard, binding.weekCard, binding.search).forEach {
            it.animate().cancel(); it.alpha = 1f; it.translationY = 0f
        }
        super.onStop()
    }
    override fun onDestroyView() {
        retainedFilter = model.filter.value
        binding.notesScroll.setOnScrollChangeListener(null as androidx.core.widget.NestedScrollView.OnScrollChangeListener?)
        binding.notes.adapter = null
        motion = null
        super.onDestroyView()
    }
}
