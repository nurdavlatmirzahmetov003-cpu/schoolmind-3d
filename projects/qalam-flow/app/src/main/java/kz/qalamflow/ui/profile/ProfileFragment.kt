package kz.qalamflow.ui.profile

import android.Manifest
import android.animation.ValueAnimator
import android.app.AlarmManager
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.View
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.core.view.isVisible
import androidx.fragment.app.activityViewModels
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.android.material.snackbar.Snackbar
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.launch
import kz.qalamflow.R
import kz.qalamflow.databinding.FragmentProfileBinding
import kz.qalamflow.utils.*
import kz.qalamflow.viewmodel.JournalViewModel

class ProfileFragment : BoundFragment<FragmentProfileBinding>(FragmentProfileBinding::inflate) {
    private val model: JournalViewModel by activityViewModels()
    private var updating = false
    private var motion: MotionScene? = null
    private var cards = emptyList<View>()
    private val notificationPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (!granted && view != null) Snackbar.make(binding.root, R.string.notification_settings, Snackbar.LENGTH_LONG)
            .setAction(R.string.open_settings) {
                startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE, requireContext().packageName))
            }.show()
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        val animate = model.session.value.preferences.animations && ValueAnimator.areAnimatorsEnabled()
        cards = listOf(binding.identityCard, binding.totalCard, binding.favoriteCard, binding.settingsCard, binding.privacyCard)
        cards.forEachIndexed { index, card -> card.appear(animate, index * 45L) }
        motion = MotionScene(viewLifecycleOwner) { model.session.value.preferences.animations }.also {
            it.float(binding.profileOrbit, amplitudeDp = 4f, periodMs = 5800L)
            it.breathe(binding.avatar, amount = .012f, periodMs = 5800L)
        }
        binding.logout.pressEffect { model.session.value.preferences.animations }
        binding.exactAlarms.pressEffect { model.session.value.preferences.animations }
        binding.notifications.setOnCheckedChangeListener { _, checked ->
            if (!updating) {
                model.notifications(checked)
                if (checked && Build.VERSION.SDK_INT >= 33 &&
                    ContextCompat.checkSelfPermission(requireContext(), Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                    notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
        binding.animations.setOnCheckedChangeListener { _, checked -> if (!updating) model.animations(checked) }
        binding.exactAlarms.isVisible = Build.VERSION.SDK_INT >= 31
        binding.exactAlarms.setOnClickListener {
            if (Build.VERSION.SDK_INT >= 31) startActivity(Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                Uri.parse("package:${requireContext().packageName}")))
        }
        binding.logout.setOnClickListener {
            MaterialAlertDialogBuilder(requireContext()).setTitle(R.string.logout_title).setMessage(R.string.logout_message)
                .setNegativeButton(R.string.cancel, null)
                .setPositiveButton(R.string.logout) { _, _ -> model.logout() }.show()
        }
        viewLifecycleOwner.lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                combine(model.allNotes, model.session) { rows, state -> rows to state }.collect { (rows, state) ->
                    state.user?.let { user ->
                        binding.avatar.text = user.name.take(1).uppercase()
                        binding.name.text = user.name
                        binding.username.text = "@${user.username}"
                        binding.memberSince.text = "${getString(R.string.member_since)} · ${dateLabel(user.createdAt)}"
                    }
                    updating = true
                    binding.notifications.isChecked = state.preferences.notifications
                    binding.animations.isChecked = state.preferences.animations
                    updating = false
                    motion?.refresh()
                    val notes = rows.filter { it.userId == state.user?.id }
                    val enabled = state.preferences.animations && ValueAnimator.areAnimatorsEnabled()
                    binding.totalCount.countTo(notes.size, enabled)
                    binding.favoriteCount.countTo(notes.count { it.isFavorite }, enabled)
                    if (!enabled) cards.forEach { it.animate().cancel(); it.alpha = 1f; it.translationY = 0f }
                }
            }
        }
    }

    override fun onResume() {
        super.onResume()
        if (Build.VERSION.SDK_INT >= 31) binding.exactAlarms.setText(
            if (requireContext().getSystemService(AlarmManager::class.java).canScheduleExactAlarms())
                R.string.exact_enabled else R.string.exact_reminders)
    }

    override fun onStop() {
        listOf(binding.totalCount, binding.favoriteCount).forEach { label ->
            (label.getTag(R.id.motion_count) as? ValueAnimator)?.cancel()
            (label.getTag(R.id.motion_target) as? Int)?.let { label.text = it.toString() }
        }
        cards.forEach { it.animate().cancel(); it.alpha = 1f; it.translationY = 0f }
        super.onStop()
    }

    override fun onDestroyView() {
        binding.logout.animate().cancel()
        binding.exactAlarms.animate().cancel()
        cards = emptyList()
        motion = null
        super.onDestroyView()
    }
}
