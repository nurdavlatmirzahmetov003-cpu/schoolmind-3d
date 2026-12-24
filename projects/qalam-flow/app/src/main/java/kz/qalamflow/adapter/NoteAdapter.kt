package kz.qalamflow.adapter

import android.view.LayoutInflater
import android.view.ViewGroup
import androidx.appcompat.widget.PopupMenu
import androidx.core.content.ContextCompat
import androidx.core.view.isVisible
import androidx.recyclerview.widget.DiffUtil
import androidx.recyclerview.widget.ListAdapter
import androidx.recyclerview.widget.RecyclerView
import kz.qalamflow.R
import kz.qalamflow.data.local.entity.NoteEntity
import kz.qalamflow.databinding.ItemNoteBinding
import kz.qalamflow.utils.*

class NoteAdapter(
    private val animationEnabled: () -> Boolean,
    private val open: (NoteEntity) -> Unit,
    private val favorite: (Long) -> Unit,
    private val pin: (Long) -> Unit,
    private val edit: (NoteEntity) -> Unit,
    private val delete: (NoteEntity) -> Unit
) : ListAdapter<NoteEntity, NoteAdapter.Holder>(Diff) {
    private val appeared = mutableSetOf<Long>()
    class Holder(val binding: ItemNoteBinding) : RecyclerView.ViewHolder(binding.root)
    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int) = Holder(ItemNoteBinding.inflate(LayoutInflater.from(parent.context), parent, false))
    override fun onBindViewHolder(holder: Holder, position: Int) {
        val note = getItem(position)
        val b = holder.binding; val c = b.root.context
        b.groupHeading.isVisible = currentList.any { it.isPinned } && (position == 0 || getItem(position - 1).isPinned != note.isPinned)
        b.groupHeading.setText(if (note.isPinned) R.string.pinned else R.string.all_notes)
        b.card.setCardBackgroundColor(ContextCompat.getColor(c, JournalOptions.colors[note.color] ?: R.color.pastel_lavender))
        b.category.setText(JournalOptions.category(note.category)); b.title.text = note.title
        b.preview.text = note.content
        b.preview.isVisible = note.content.isNotBlank()
        b.mood.text = JournalOptions.mood(note.mood)?.emoji.orEmpty()
        b.mood.isVisible = note.mood != null
        b.mood.contentDescription = JournalOptions.mood(note.mood)?.let { c.getString(it.label) }
        b.date.text = dateLabel(note.createdAt)
        b.reminderIcon.isVisible = (note.reminderTime ?: 0) > System.currentTimeMillis()
        b.favorite.setImageResource(if (note.isFavorite) R.drawable.ic_heart_filled else R.drawable.ic_heart)
        b.favorite.imageTintList = android.content.res.ColorStateList.valueOf(ContextCompat.getColor(c, if (note.isFavorite) R.color.danger else R.color.muted))
        b.favorite.contentDescription = c.getString(if (note.isFavorite) R.string.favorite_remove else R.string.favorite_add)
        b.pin.imageTintList = android.content.res.ColorStateList.valueOf(ContextCompat.getColor(c, if (note.isPinned) R.color.primary else R.color.muted))
        b.pin.contentDescription = c.getString(if (note.isPinned) R.string.pin_remove else R.string.pin_add)
        b.card.setOnClickListener { open(note) }; b.card.pressEffect(animationEnabled)
        b.favorite.setOnClickListener { it.pop(animationEnabled()); favorite(note.id) }
        b.pin.setOnClickListener {
            if (animationEnabled() && android.animation.ValueAnimator.areAnimatorsEnabled()) it.animate().rotation(-12f).setDuration(120).withEndAction { it.animate().rotation(0f).setDuration(180).start() }.start()
            pin(note.id)
        }
        b.more.setOnClickListener {
            PopupMenu(c, b.more).apply {
                inflate(R.menu.note_actions)
                setOnMenuItemClickListener { item ->
                    if (item.itemId == R.id.action_edit) edit(note) else delete(note)
                    true
                }; show()
            }
        }
        b.root.animate().cancel(); b.root.alpha = 1f; b.root.translationY = 0f
        if (appeared.add(note.id)) b.root.appear(animationEnabled(), (position.coerceAtMost(4) * 50).toLong())
    }
    override fun onViewRecycled(holder: Holder) {
        holder.binding.root.animate().cancel()
        listOf(holder.binding.card, holder.binding.favorite, holder.binding.pin).forEach { it.animate().cancel(); it.scaleX = 1f; it.scaleY = 1f; it.rotation = 0f }
        super.onViewRecycled(holder)
    }
    private object Diff : DiffUtil.ItemCallback<NoteEntity>() {
        override fun areItemsTheSame(oldItem: NoteEntity, newItem: NoteEntity) = oldItem.id == newItem.id
        override fun areContentsTheSame(oldItem: NoteEntity, newItem: NoteEntity) = oldItem == newItem
    }
    override fun onCurrentListChanged(previousList: MutableList<NoteEntity>, currentList: MutableList<NoteEntity>) {
        // Group labels depend on neighbours, so their rows need refreshing after a pin moves.
        if (currentList.isNotEmpty()) notifyItemChanged(0)
        currentList.indexOfFirst { !it.isPinned }.takeIf { it > 0 }?.let { notifyItemChanged(it) }
    }
}
