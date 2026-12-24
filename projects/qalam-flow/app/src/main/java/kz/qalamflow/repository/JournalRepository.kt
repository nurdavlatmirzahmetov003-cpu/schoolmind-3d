package kz.qalamflow.repository

import androidx.room.withTransaction
import kz.qalamflow.data.local.AppDatabase
import kz.qalamflow.data.local.entity.NoteEntity
import kz.qalamflow.data.local.entity.UserEntity
import kotlinx.coroutines.flow.map

class JournalRepository(private val db: AppDatabase) {
    val users = db.userDao()
    val notes = db.noteDao()
    fun notesByUser(id: Long) = notes.getNotesByUser(id)
    fun search(id: Long, query: String, category: String, favorites: Boolean): kotlinx.coroutines.flow.Flow<List<NoteEntity>> {
        // SQLite LIKE only folds ASCII case. Kotlin adds correct Kazakh/Cyrillic matching.
        val unicode = query.any { it.code > 127 }
        val sqlQuery = if (unicode) "" else query
        return notes.searchNotes(id,
            "%${sqlQuery.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")}%", category, favorites
        ).map { list -> if (unicode) list.filter { it.title.contains(query, ignoreCase = true) || it.content.contains(query, ignoreCase = true) } else list }
    }
    suspend fun register(user: UserEntity): Long = users.insertUser(user)
    suspend fun saveNote(note: NoteEntity, userId: Long): NoteEntity = db.withTransaction {
        require(note.userId == userId && note.title.isNotBlank())
        if (note.id == 0L) note.copy(id = notes.insertNote(note)) else {
            val original = requireNotNull(notes.getNote(note.id, userId))
            // Always use current flags; editing must not overwrite a concurrent favorite/pin change.
            val updated = note.copy(isFavorite = original.isFavorite, isPinned = original.isPinned, createdAt = original.createdAt)
            check(notes.updateNote(updated) == 1)
            updated
        }
    }
    suspend fun deleteNote(id: Long, userId: Long) = db.withTransaction {
        notes.getNote(id, userId)?.let { notes.deleteNote(it) }
    }
}
