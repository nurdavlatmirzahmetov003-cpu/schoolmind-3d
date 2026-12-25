package kz.qalamflow.data.local

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import kz.qalamflow.data.local.dao.NoteDao
import kz.qalamflow.data.local.dao.UserDao
import kz.qalamflow.data.local.entity.NoteEntity
import kz.qalamflow.data.local.entity.UserEntity

@Database(entities = [UserEntity::class, NoteEntity::class], version = 1, exportSchema = true)
abstract class AppDatabase : RoomDatabase() {
    abstract fun userDao(): UserDao
    abstract fun noteDao(): NoteDao
    companion object {
        fun create(context: Context) = Room.databaseBuilder(
            context.applicationContext, AppDatabase::class.java, "qalamflow.db"
        ).build() // Future versions must add explicit Migration objects. Never destroy user data.
    }
}
