package kz.qalamflow.ui.note

import android.Manifest
import android.animation.ValueAnimator
import android.app.DatePickerDialog
import android.app.TimePickerDialog
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.animation.OvershootInterpolator
import android.text.SpannableString
import android.text.Spanned
import android.text.style.AbsoluteSizeSpan
import android.widget.LinearLayout
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.core.view.isVisible
import androidx.fragment.app.activityViewModels
import androidx.lifecycle.lifecycleScope
import androidx.navigation.fragment.findNavController
import com.google.android.material.button.MaterialButton
import com.google.android.material.chip.Chip
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kz.qalamflow.R
import kz.qalamflow.data.local.entity.NoteEntity
import kz.qalamflow.databinding.FragmentEditorBinding
import kz.qalamflow.utils.*
import kz.qalamflow.viewmodel.JournalViewModel
import java.text.DateFormat
import java.util.Calendar
import java.util.Date

class EditorFragment : BoundFragment<FragmentEditorBinding>(FragmentEditorBinding::inflate) {
    private val model: JournalViewModel by activityViewModels()
    private var original: NoteEntity? = null
    private var category = "personal"
    private var mood: String? = null
    private var color = "lavender"
    private var reminderEnabled = false
    private var reminder = Calendar.getInstance().apply { add(Calendar.HOUR_OF_DAY, 1); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0) }
    private var initialized = false
    private var saving = false
    private var finishing = false
    private var committedNoteId: Long? = null
    private var awaitingPermission = false
    private var focusAnimator: ValueAnimator? = null
    private var pendingMessage = R.string.note_saved
    private val permission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        awaitingPermission = false
        finishSave(if (granted) pendingMessage else R.string.reminder_permission_denied)
    }
    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        initialized = false; saving = false; finishing = false
        val id = requireArguments().getLong("noteId")
        committedNoteId = savedInstanceState?.getLong("committedNoteId", -1L)?.takeIf { it > 0L }
        awaitingPermission = savedInstanceState?.getBoolean("awaitingPermission") ?: false
        pendingMessage = savedInstanceState?.getInt("pendingMessage") ?: R.string.note_saved
        binding.screenTitle.setText(if (id == 0L) R.string.new_note else R.string.edit_note)
        binding.save.setText(if (id == 0L) R.string.save_note else R.string.save_changes)
        binding.save.isEnabled = false
        binding.back.setOnClickListener { requestBack() }
        requireActivity().onBackPressedDispatcher.addCallback(viewLifecycleOwner, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() { requestBack() }
        })
        binding.reminderSwitch.setOnCheckedChangeListener { _, enabled ->
            reminderEnabled = enabled; binding.reminderFields.isVisible = enabled
        }
        binding.dateButton.setOnClickListener {
            DatePickerDialog(requireContext(), { _, y, m, d ->
                reminder.set(Calendar.YEAR,y); reminder.set(Calendar.MONTH,m); reminder.set(Calendar.DAY_OF_MONTH,d); updateReminderLabels()
            }, reminder.get(Calendar.YEAR), reminder.get(Calendar.MONTH), reminder.get(Calendar.DAY_OF_MONTH)).apply {
                datePicker.minDate = System.currentTimeMillis() - 1_000; show()
            }
        }
        binding.timeButton.setOnClickListener {
            TimePickerDialog(requireContext(), { _, hour, minute ->
                reminder.set(Calendar.HOUR_OF_DAY, hour); reminder.set(Calendar.MINUTE, minute)
                reminder.set(Calendar.SECOND, 0); reminder.set(Calendar.MILLISECOND, 0); updateReminderLabels()
            }, reminder.get(Calendar.HOUR_OF_DAY), reminder.get(Calendar.MINUTE), true).show()
        }
        binding.save.setOnClickListener { save() }
        binding.save.pressEffect { model.session.value.preferences.animations }
        binding.back.pressEffect { model.session.value.preferences.animations }
        binding.dateButton.pressEffect { model.session.value.preferences.animations }
        binding.timeButton.pressEffect { model.session.value.preferences.animations }
        val motion = MotionScene(viewLifecycleOwner) { model.session.value.preferences.animations }
        motion.float(binding.editorIllustration, amplitudeDp = 3f, periodMs = 4800L)
        binding.editorHeader.appear(model.session.value.preferences.animations)
        binding.writingPaper.appear(model.session.value.preferences.animations, 70)
        val focus = View.OnFocusChangeListener { _, _ -> animatePaperFocus() }
        binding.title.onFocusChangeListener = focus; binding.content.onFocusChangeListener = focus
        viewLifecycleOwner.lifecycleScope.launch {
            try {
                val restoredCommitted = committedNoteId != null
                val lookupId = committedNoteId ?: id
                original = if (lookupId > 0) model.note(lookupId) else null
                if (lookupId > 0 && original == null) { binding.root.snack(R.string.note_missing); findNavController().popBackStack(); return@launch }
                category = if (restoredCommitted) original!!.category else savedInstanceState?.getString("category") ?: original?.category ?: "personal"
                mood = if (restoredCommitted) original!!.mood else if (savedInstanceState != null) savedInstanceState.getString("mood") else original?.mood
                color = if (restoredCommitted) original!!.color else savedInstanceState?.getString("color") ?: original?.color ?: "lavender"
                reminderEnabled = if (restoredCommitted) original!!.reminderTime != null else savedInstanceState?.getBoolean("reminderEnabled") ?: (original?.reminderTime != null)
                reminder.timeInMillis = if (restoredCommitted) original!!.reminderTime ?: reminder.timeInMillis else savedInstanceState?.getLong("reminderTime") ?: original?.reminderTime ?: reminder.timeInMillis
                binding.title.setText(if (restoredCommitted) original!!.title else savedInstanceState?.getString("draftTitle") ?: original?.title.orEmpty())
                binding.content.setText(if (restoredCommitted) original!!.content else savedInstanceState?.getString("draftContent") ?: original?.content.orEmpty())
                buildOptions(); updateReminderLabels()
                binding.reminderSwitch.isChecked = reminderEnabled
                binding.reminderFields.isVisible = reminderEnabled
                initialized = true
                if (restoredCommitted) {
                    saving = true; binding.save.isEnabled = false
                    if (awaitingPermission) {
                        binding.save.setText(R.string.saving_thought); binding.save.icon = null; binding.saveProgress.isVisible = true
                    } else finishSave(pendingMessage)
                } else binding.save.isEnabled = true
            } catch (e: CancellationException) { throw e }
            catch (_: Exception) { binding.root.snack(R.string.operation_error) }
        }
    }
    private fun buildOptions() {
        binding.categoryGroup.removeAllViews(); binding.moodGroup.removeAllViews(); binding.colorRow.removeAllViews()
        JournalOptions.categories.forEach { option -> binding.categoryGroup.addView(kz.qalamflow.ui.components.PremiumChip(requireContext()).apply {
            id = View.generateViewId(); setText(option.label); isCheckable = true; isChecked = option.key == category
            chipMinHeight = dp(48).toFloat(); chipCornerRadius = dp(16).toFloat()
            chipStrokeWidth = dp(1).toFloat()
            chipStrokeColor = optionOutline()
            setChipIconResource(JournalOptions.categoryIcon(option.key))
            isChipIconVisible = true; chipIconSize = dp(16).toFloat()
            chipIconTint = ColorStateList.valueOf(ContextCompat.getColor(context, R.color.primary_dark))
            setOnCheckedChangeListener { _, checked -> if (checked) { category = option.key; selectionBounce(this) } }
        }) }
        (listOf(JournalOption("", R.string.mood_optional)) + JournalOptions.moods).forEach { option -> binding.moodGroup.addView(kz.qalamflow.ui.components.PremiumChip(requireContext()).apply {
            id = View.generateViewId()
            text = if (option.emoji.isBlank()) getString(option.label) else SpannableString("${option.emoji} ${getString(option.label)}").apply {
                setSpan(AbsoluteSizeSpan(23, true), 0, option.emoji.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            }
            chipMinHeight = dp(64).toFloat(); chipCornerRadius = dp(20).toFloat()
            chipStartPadding = dp(10).toFloat(); chipEndPadding = dp(10).toFloat()
            chipStrokeWidth = dp(1).toFloat(); chipStrokeColor = optionOutline()
            isCheckable = true; isChecked = option.key == mood.orEmpty()
            setOnCheckedChangeListener { _, checked -> if (checked) { mood = option.key.takeIf { it.isNotBlank() }; selectionBounce(this) } }
        }) }
        JournalOptions.colors.entries.forEachIndexed { index, entry ->
            binding.colorRow.addView(MaterialButton(requireContext(), null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
                layoutParams = LinearLayout.LayoutParams(dp(48), dp(48)).apply { marginEnd = if (index == JournalOptions.colors.size - 1) 0 else dp(12) }
                insetTop = 0; insetBottom = 0; minWidth = 0; minimumWidth = 0
                setPadding(0,0,0,0); cornerRadius = dp(24); iconSize = dp(20)
                backgroundTintList = ColorStateList.valueOf(ContextCompat.getColor(context, entry.value))
                contentDescription = getString(JournalOptions.colorLabels[index]); tag = entry.key
                setOnClickListener { color = entry.key; updateColorSelection(); selectionBounce(it) }
            })
        }
        updateColorSelection()
    }
    private fun updateColorSelection() {
        for (i in 0 until binding.colorRow.childCount) (binding.colorRow.getChildAt(i) as MaterialButton).apply {
            val selected = tag == color
            strokeWidth = if (selected) dp(2) else dp(1)
            strokeColor = ColorStateList.valueOf(ContextCompat.getColor(context, if (selected) R.color.primary_dark else R.color.line))
            icon = if (selected) ContextCompat.getDrawable(context, R.drawable.ic_check) else null
            iconGravity = MaterialButton.ICON_GRAVITY_TEXT_START
            iconPadding = 0; iconTint = ColorStateList.valueOf(ContextCompat.getColor(context, R.color.primary_dark))
            isSelected = selected
        }
    }
    private fun optionOutline() = ColorStateList(
        arrayOf(intArrayOf(android.R.attr.state_checked), intArrayOf()),
        intArrayOf(ContextCompat.getColor(requireContext(), R.color.primary), ContextCompat.getColor(requireContext(), R.color.line))
    )
    private fun selectionBounce(view: View) {
        if (!model.session.value.preferences.animations || !ValueAnimator.areAnimatorsEnabled()) return
        view.animate().cancel(); view.scaleX = .95f; view.scaleY = .95f
        view.animate().scaleX(1f).scaleY(1f).setDuration(220).setInterpolator(OvershootInterpolator(.8f)).start()
    }
    private fun animatePaperFocus() {
        focusAnimator?.cancel()
        val color = ContextCompat.getColor(requireContext(), if (binding.title.hasFocus() || binding.content.hasFocus()) R.color.primary else R.color.line)
        if (!model.session.value.preferences.animations || !ValueAnimator.areAnimatorsEnabled()) { binding.writingPaper.strokeColor = color; return }
        focusAnimator = ValueAnimator.ofArgb(binding.writingPaper.strokeColor, color).apply {
            duration = 180
            addUpdateListener { binding.writingPaper.strokeColor = it.animatedValue as Int }
            start()
        }
    }
    private fun updateReminderLabels() {
        binding.dateButton.text = DateFormat.getDateInstance(DateFormat.SHORT).format(Date(reminder.timeInMillis))
        binding.timeButton.text = DateFormat.getTimeInstance(DateFormat.SHORT).format(Date(reminder.timeInMillis))
    }
    private fun save() {
        if (saving || !initialized) return
        val title = binding.title.text.toString().trim()
        binding.titleLayout.error = null
        if (title.isBlank()) { binding.titleLayout.error = getString(R.string.title_required); binding.title.requestFocus(); return }
        if (reminderEnabled && reminder.timeInMillis <= System.currentTimeMillis()) { binding.root.snack(R.string.reminder_invalid); return }
        val userId = model.session.value.user?.id ?: return
        val now = System.currentTimeMillis()
        val note = NoteEntity(id = original?.id ?: 0, userId = userId, title = title,
            content = binding.content.text.toString().trim(), category = category, color = color, mood = mood,
            isFavorite = original?.isFavorite ?: false, isPinned = original?.isPinned ?: false,
            createdAt = original?.createdAt ?: now, updatedAt = now, reminderTime = if (reminderEnabled) reminder.timeInMillis else null)
        saving = true; binding.save.isEnabled = false
        binding.save.setText(R.string.saving_thought); binding.save.icon = null; binding.saveProgress.isVisible = true
        viewLifecycleOwner.lifecycleScope.launch {
            try {
                original = model.save(note)
                committedNoteId = original!!.id
                pendingMessage = if (note.id == 0L) R.string.note_saved else R.string.note_updated
                if (reminderEnabled && !model.session.value.preferences.notifications) finishSave(R.string.notifications_disabled)
                else if (reminderEnabled && Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(requireContext(), Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    awaitingPermission = true
                    permission.launch(Manifest.permission.POST_NOTIFICATIONS)
                } else finishSave(pendingMessage)
            } catch (e: CancellationException) { throw e }
            catch (_: Exception) {
                saving = false; binding.save.isEnabled = true; binding.saveProgress.isVisible = false
                binding.save.setText(if (original?.id == null || original?.id == 0L) R.string.save_note else R.string.save_changes)
                binding.save.setIconResource(R.drawable.ic_quill); binding.root.snack(R.string.operation_error)
            }
        }
    }
    private fun finishSave(message: Int) {
        if (view == null || !isAdded || finishing) return
        finishing = true
        binding.saveProgress.isVisible = false; binding.save.setText(R.string.save_success)
        binding.save.setIconResource(R.drawable.ic_check); selectionBounce(binding.save)
        viewLifecycleOwner.lifecycleScope.launch {
            if (model.session.value.preferences.animations && ValueAnimator.areAnimatorsEnabled()) delay(420)
            findNavController().previousBackStackEntry?.savedStateHandle?.set("message", message)
            findNavController().popBackStack()
        }
    }
    private fun requestBack() {
        if (saving) return
        val changed = initialized && (binding.title.text.toString() != original?.title.orEmpty() || binding.content.text.toString() != original?.content.orEmpty()
            || category != (original?.category ?: "personal") || color != (original?.color ?: "lavender") || mood != original?.mood
            || reminderEnabled != (original?.reminderTime != null) || (reminderEnabled && reminder.timeInMillis != original?.reminderTime))
        if (!changed) findNavController().popBackStack() else MaterialAlertDialogBuilder(requireContext())
            .setTitle(R.string.unsaved_title).setMessage(R.string.unsaved_message).setNegativeButton(R.string.stay, null)
            .setPositiveButton(R.string.leave) { _, _ -> findNavController().popBackStack() }.show()
    }
    override fun onSaveInstanceState(outState: Bundle) {
        committedNoteId?.let { outState.putLong("committedNoteId", it) }
        outState.putBoolean("awaitingPermission", awaitingPermission)
        outState.putInt("pendingMessage", pendingMessage)
        if (initialized) {
            outState.putString("draftTitle",binding.title.text.toString()); outState.putString("draftContent",binding.content.text.toString())
            outState.putString("category",category); outState.putString("mood",mood); outState.putString("color",color)
            outState.putBoolean("reminderEnabled",reminderEnabled); outState.putLong("reminderTime",reminder.timeInMillis)
        }
        super.onSaveInstanceState(outState)
    }
    private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()
    override fun onDestroyView() {
        focusAnimator?.cancel(); focusAnimator = null
        binding.title.onFocusChangeListener = null; binding.content.onFocusChangeListener = null
        binding.editorHeader.animate().cancel(); binding.writingPaper.animate().cancel(); binding.save.animate().cancel()
        for (group in listOf(binding.categoryGroup, binding.moodGroup, binding.colorRow)) {
            for (index in 0 until group.childCount) group.getChildAt(index).animate().cancel()
        }
        super.onDestroyView()
    }
}
