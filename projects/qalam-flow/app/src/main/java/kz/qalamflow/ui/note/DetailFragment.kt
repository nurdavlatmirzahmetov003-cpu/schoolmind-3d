package kz.qalamflow.ui.note

import android.os.Bundle
import android.view.View
import android.content.res.ColorStateList
import android.animation.ValueAnimator
import android.graphics.drawable.GradientDrawable
import androidx.core.content.ContextCompat
import androidx.core.graphics.ColorUtils
import androidx.core.view.isVisible
import androidx.fragment.app.activityViewModels
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import androidx.navigation.fragment.findNavController
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kz.qalamflow.R
import kz.qalamflow.data.local.entity.NoteEntity
import kz.qalamflow.databinding.FragmentDetailBinding
import kz.qalamflow.utils.*
import kz.qalamflow.viewmodel.JournalViewModel

class DetailFragment : BoundFragment<FragmentDetailBinding>(FragmentDetailBinding::inflate) {
    private val model: JournalViewModel by activityViewModels()
    private var note: NoteEntity? = null
    private var deleting = false
    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        val id = requireArguments().getLong("noteId")
        binding.back.setOnClickListener { findNavController().popBackStack() }
        binding.edit.setOnClickListener { navigate(R.id.editorFragment, id) }
        binding.favorite.setOnClickListener { model.favorite(id); it.pop(model.session.value.preferences.animations) }
        binding.pin.setOnClickListener {
            model.pin(id)
            if (model.session.value.preferences.animations && ValueAnimator.areAnimatorsEnabled()) {
                it.animate().cancel(); it.rotation = -16f
                it.animate().rotation(0f).setDuration(220).start()
            }
        }
        binding.delete.setOnClickListener { confirmDelete() }
        listOf(binding.back, binding.edit, binding.delete).forEach { it.pressEffect { model.session.value.preferences.animations } }
        viewLifecycleOwner.lifecycleScope.launch { repeatOnLifecycle(Lifecycle.State.STARTED) {
            launch { model.allNotes.collect { notes ->
                notes.firstOrNull { it.id == id && it.userId == model.session.value.user?.id }?.let { bind(it) }
            } }
        } }
        viewLifecycleOwner.lifecycleScope.launch {
            try {
                val loaded = model.note(id)
                if (loaded == null) { binding.root.snack(R.string.note_missing); findNavController().popBackStack() }
                else bind(loaded)
            } catch (e: CancellationException) { throw e }
            catch (_: Exception) { binding.root.snack(R.string.operation_error) }
        }
        findNavController().currentBackStackEntry?.savedStateHandle?.remove<Int>("message")?.let { binding.root.snack(it) }
        binding.noteCard.appear(model.session.value.preferences.animations)
    }
    private fun bind(item: NoteEntity) {
        note = item
        val noteColor = ContextCompat.getColor(requireContext(), JournalOptions.colors[item.color] ?: R.color.pastel_lavender)
        val surface = ContextCompat.getColor(requireContext(), R.color.surface)
        val background = ContextCompat.getColor(requireContext(), R.color.background)
        binding.noteCard.setCardBackgroundColor(ColorUtils.blendARGB(noteColor, surface, .84f))
        binding.detailCover.background = GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT,
            intArrayOf(noteColor, ColorUtils.blendARGB(noteColor, surface, .4f)))
        binding.root.background = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
            intArrayOf(ColorUtils.blendARGB(noteColor, background, .6f), background))
        binding.title.text = item.title; binding.category.setText(JournalOptions.category(item.category))
        binding.detailDate.text = dateLabel(item.createdAt)
        binding.content.text = item.content.ifBlank { getString(R.string.content_empty) }
        val mood = JournalOptions.mood(item.mood)
        binding.mood.text = mood?.let { "${it.emoji} ${getString(it.label)}" }.orEmpty()
        binding.mood.isVisible = mood != null
        binding.created.text = getString(R.string.created_date, dateTimeLabel(item.createdAt))
        binding.updated.text = getString(R.string.updated_date, dateTimeLabel(item.updatedAt))
        binding.reminder.isVisible = item.reminderTime != null
        item.reminderTime?.let { binding.reminder.text = getString(R.string.reminder_at, dateTimeLabel(it)) }
        binding.favorite.setImageResource(if (item.isFavorite) R.drawable.ic_heart_filled else R.drawable.ic_heart)
        binding.favorite.imageTintList = ColorStateList.valueOf(ContextCompat.getColor(requireContext(), if (item.isFavorite) R.color.danger else R.color.muted))
        binding.favorite.contentDescription = getString(if (item.isFavorite) R.string.favorite_remove else R.string.favorite_add)
        binding.pin.imageTintList = ColorStateList.valueOf(ContextCompat.getColor(requireContext(), if (item.isPinned) R.color.primary else R.color.muted))
        binding.pin.contentDescription = getString(if (item.isPinned) R.string.pin_remove else R.string.pin_add)
    }
    private fun confirmDelete() {
        val selected = note ?: return
        if (deleting) return
        MaterialAlertDialogBuilder(requireContext()).setTitle(R.string.delete_title).setMessage(getString(R.string.delete_message, selected.title))
            .setNegativeButton(R.string.cancel, null).setPositiveButton(R.string.delete) { _, _ ->
                deleting = true
                viewLifecycleOwner.lifecycleScope.launch {
                    try {
                        model.delete(selected.id)
                        if (model.session.value.preferences.animations && ValueAnimator.areAnimatorsEnabled()) {
                            binding.noteCard.animate().alpha(0f).translationX(20f * resources.displayMetrics.density).setDuration(180).start()
                            delay(180)
                        }
                        findNavController().previousBackStackEntry?.savedStateHandle?.set("message", R.string.note_deleted)
                        findNavController().popBackStack()
                    } catch (e: CancellationException) { throw e }
                    catch (_: Exception) { deleting = false; binding.root.snack(R.string.operation_error) }
                }
            }.show()
    }
    override fun onDestroyView() {
        listOf(binding.noteCard, binding.favorite, binding.pin, binding.back, binding.edit, binding.delete).forEach { it.animate().cancel() }
        super.onDestroyView()
    }
}
