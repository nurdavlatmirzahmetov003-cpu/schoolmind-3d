package kz.qalamflow.data.local.entity

import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey

@Entity(tableName = "notes", foreignKeys = [ForeignKey(
    entity = UserEntity::class, parentColumns = ["id"], childColumns = ["userId"],
    onDelete = ForeignKey.CASCADE
)], indices = [Index("userId"), Index(value = ["userId", "createdAt"])])
data class NoteEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val userId: Long,
    val title: String,
    val content: String,
    val category: String = "personal",
    val color: String = "lavender",
    val isFavorite: Boolean = false,
    val isPinned: Boolean = false,
    val createdAt: Long = System.currentTimeMillis(),
    val updatedAt: Long = createdAt,
    val reminderTime: Long? = null,
    val mood: String? = null
)
