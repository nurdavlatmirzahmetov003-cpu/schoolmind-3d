package kz.qalamflow

import android.content.Context
import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kz.qalamflow.data.local.AppDatabase
import kz.qalamflow.data.local.entity.NoteEntity
import kz.qalamflow.data.local.entity.UserEntity
import kz.qalamflow.repository.JournalRepository
import kz.qalamflow.utils.PasswordHasher
import kz.qalamflow.utils.SessionStore
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class DatabaseInstrumentedTest {
    @Test fun realRoomCrudPersistsAndSeparatesUsers() = runBlocking {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val file = "qalamflow-instrumentation.db"
        context.deleteDatabase(file)
        var db = Room.databaseBuilder(context, AppDatabase::class.java, file).build()
        try {
            var repo = JournalRepository(db)
            val salt = PasswordHasher.salt()
            val hash = PasswordHasher.hash("pass12345",salt)
            val userA = repo.register(UserEntity(name="A",username="test_a",passwordHash=hash,passwordSalt=salt))
            val userB = repo.register(UserEntity(name="B",username="test_b",passwordHash=hash,passwordSalt=salt))
            val one = repo.saveNote(NoteEntity(userId=userA,title="Android idea",content="Room persistence",category="study",mood="good"),userA)
            val two = repo.saveNote(NoteEntity(userId=userA,title="Plan 100%",content="100_percent",category="plan"),userA)
            val three = repo.saveNote(NoteEntity(userId=userA,title="Бүгінгі ойлар",content="Journal"),userA)
            repo.saveNote(NoteEntity(userId=userB,title="B private",content="Secret"),userB)
            assertEquals(3,repo.notesByUser(userA).first().size)
            assertEquals(1,repo.notesByUser(userB).first().size)
            assertNull(repo.notes.getNote(one.id,userB))
            assertEquals(1,repo.search(userA,"Room","",false).first().size)
            assertEquals(1,repo.search(userA,"БҮГІН","",false).first().size)
            assertEquals(1,repo.search(userA,"100%","",false).first().size)
            assertEquals(1,repo.search(userA,"100_","",false).first().size)
            assertEquals(1,repo.search(userA,"","study",false).first().size)
            repo.notes.toggleFavorite(one.id,userA,System.currentTimeMillis())
            repo.notes.togglePin(two.id,userA,System.currentTimeMillis())
            assertEquals(one.id,repo.notes.getFavoriteNotes(userA).first().single().id)
            assertEquals(two.id,repo.notes.getPinnedNotes(userA).first().single().id)
            assertEquals(two.id,repo.notesByUser(userA).first().first().id)
            repo.saveNote(one.copy(title="Updated Android",updatedAt=one.updatedAt+1000),userA)
            assertTrue(repo.notes.getNote(one.id,userA)!!.isFavorite)
            assertEquals("Updated Android",repo.notes.getNote(one.id,userA)!!.title)
            try { repo.saveNote(NoteEntity(userId=userA,title="  ",content=""),userA); fail("Blank title accepted") } catch (_: IllegalArgumentException) {}
            repo.deleteNote(one.id,userB)
            assertNotNull(repo.notes.getNote(one.id,userA))
            db.close()
            db = Room.databaseBuilder(context,AppDatabase::class.java,file).build()
            repo = JournalRepository(db)
            assertEquals(3,repo.notesByUser(userA).first().size)
            assertEquals("Updated Android",repo.notes.getNote(one.id,userA)!!.title)
            repo.deleteNote(three.id,userA)
            assertEquals(2,repo.notesByUser(userA).first().size)
            assertEquals(1,repo.notesByUser(userB).first().size)
        } finally { db.close(); context.deleteDatabase(file) }
    }
    @Test fun encryptedSessionLogoutKeepsDatabase() = runBlocking {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val store = SessionStore(context)
        val before = store.preferences.first()
        try {
            store.setUser(42)
            assertEquals(42L,store.preferences.first().userId)
            store.setAnimations(false); assertFalse(store.preferences.first().animations)
            store.setNotifications(false); assertFalse(store.preferences.first().notifications)
            store.setUser(null); assertNull(store.preferences.first().userId)
        } finally {
            store.setUser(before.userId); store.setAnimations(before.animations); store.setNotifications(before.notifications)
        }
    }
}
