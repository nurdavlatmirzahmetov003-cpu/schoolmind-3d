package com.example.voicecalculator.data

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Delete
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.Update
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "history")
data class HistoryItem(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val input: String,
    val expression: String,
    val result: String,
    val mode: String,
    val language: String,
    val timestamp: Long,
    val favorite: Boolean = false
)

@Dao
interface HistoryDao {
    @Query("SELECT * FROM history ORDER BY timestamp DESC")
    fun all(): Flow<List<HistoryItem>>

    @Query("SELECT * FROM history WHERE input LIKE '%' || :q || '%' OR expression LIKE '%' || :q || '%' OR result LIKE '%' || :q || '%' ORDER BY timestamp DESC")
    fun search(q: String): Flow<List<HistoryItem>>

    @Query("SELECT * FROM history WHERE mode = :mode ORDER BY timestamp DESC")
    fun byMode(mode: String): Flow<List<HistoryItem>>

    @Insert
    suspend fun insert(item: HistoryItem): Long

    @Update
    suspend fun update(item: HistoryItem)

    @Delete
    suspend fun delete(item: HistoryItem)

    @Query("DELETE FROM history")
    suspend fun clearAll()
}

@Entity(tableName = "chat_messages")
data class ChatMessage(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val role: String,          // "user" | "assistant"
    val text: String,
    val timestamp: Long
)

@Dao
interface ChatDao {
    @Query("SELECT * FROM chat_messages ORDER BY timestamp ASC")
    fun all(): Flow<List<ChatMessage>>

    @Insert
    suspend fun insert(message: ChatMessage): Long

    @Query("DELETE FROM chat_messages")
    suspend fun clearAll()
}

@Database(entities = [HistoryItem::class, ChatMessage::class], version = 1, exportSchema = false)
abstract class AppDatabase : RoomDatabase() {
    abstract fun historyDao(): HistoryDao
    abstract fun chatDao(): ChatDao

    companion object {
        @Volatile private var instance: AppDatabase? = null

        fun get(context: Context): AppDatabase =
            instance ?: synchronized(this) {
                instance ?: Room.databaseBuilder(
                    context.applicationContext,
                    AppDatabase::class.java,
                    "max_voice_calc.db"
                ).fallbackToDestructiveMigration().build().also { instance = it }
            }
    }
}
