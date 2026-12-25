package kz.qalamflow.data.local.dao

import androidx.room.*
import kotlinx.coroutines.flow.Flow
import kz.qalamflow.data.local.entity.NoteEntity

@Dao
interface NoteDao {
    @Insert suspend fun insertNote(note: NoteEntity): Long
    @Update suspend fun updateNote(note: NoteEntity): Int
    @Delete suspend fun deleteNote(note: NoteEntity): Int
    @Query("SELECT * FROM notes WHERE userId = :userId ORDER BY isPinned DESC, createdAt DESC")
    fun getNotesByUser(userId: Long): Flow<List<NoteEntity>>
    @Query("SELECT * FROM notes WHERE userId = :userId AND isFavorite = 1 ORDER BY isPinned DESC, createdAt DESC")
    fun getFavoriteNotes(userId: Long): Flow<List<NoteEntity>>
    @Query("SELECT * FROM notes WHERE userId = :userId AND isPinned = 1 ORDER BY createdAt DESC")
    fun getPinnedNotes(userId: Long): Flow<List<NoteEntity>>
    @Query("""SELECT * FROM notes WHERE userId = :userId
        AND (title LIKE :pattern ESCAPE '\' OR content LIKE :pattern ESCAPE '\')
        AND (:category = '' OR category = :category)
        AND (:favoritesOnly = 0 OR isFavorite = 1)
        ORDER BY isPinned DESC, createdAt DESC""")
    fun searchNotes(userId: Long, pattern: String, category: String, favoritesOnly: Boolean): Flow<List<NoteEntity>>
    @Query("SELECT * FROM notes WHERE id = :id AND userId = :userId LIMIT 1")
    suspend fun getNote(id: Long, userId: Long): NoteEntity?
    @Query("SELECT * FROM notes WHERE id = :id LIMIT 1")
    suspend fun getNoteForReminder(id: Long): NoteEntity?
    @Query("SELECT * FROM notes WHERE reminderTime > :now")
    suspend fun upcomingReminders(now: Long): List<NoteEntity>
    @Query("UPDATE notes SET isFavorite = NOT isFavorite, updatedAt = :now WHERE id = :id AND userId = :userId")
    suspend fun toggleFavorite(id: Long, userId: Long, now: Long)
    @Query("UPDATE notes SET isPinned = NOT isPinned, updatedAt = :now WHERE id = :id AND userId = :userId")
    suspend fun togglePin(id: Long, userId: Long, now: Long)
}
