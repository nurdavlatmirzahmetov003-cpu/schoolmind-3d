package kz.qalamflow

import android.app.NotificationManager
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kz.qalamflow.data.local.entity.NoteEntity
import kz.qalamflow.data.local.entity.UserEntity
import kz.qalamflow.utils.PasswordHasher
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class ReminderInstrumentedTest {
    @Test fun alarmDeliversRealNotificationAndHonorsSettings() = runBlocking {
        val app = ApplicationProvider.getApplicationContext<QalamApp>()
        val automation = InstrumentationRegistry.getInstrumentation().uiAutomation
        for (command in listOf("pm grant kz.qalamflow android.permission.POST_NOTIFICATIONS", "appops set kz.qalamflow SCHEDULE_EXACT_ALARM allow")) {
            automation.executeShellCommand(command).use { descriptor -> java.io.FileInputStream(descriptor.fileDescriptor).use { it.readBytes() } }
        }
        val before = app.session.preferences.first()
        val salt = PasswordHasher.salt()
        val user = app.repository.register(UserEntity(name="Reminder",username="alarm_${System.currentTimeMillis()}",passwordHash=PasswordHasher.hash("password123",salt),passwordSalt=salt))
        val manager = app.getSystemService(NotificationManager::class.java)
        var noteId = 0L
        try {
            app.session.setUser(user); app.session.setNotifications(true)
            val note = app.repository.saveNote(NoteEntity(userId=user,title="Еске салу тесті",content="Notification",reminderTime=System.currentTimeMillis()+4_000),user)
            noteId = note.id
            app.reminders.schedule(note)
            val deadline = System.currentTimeMillis()+20_000
            while (manager.activeNotifications.none { it.id == note.id.hashCode() } && System.currentTimeMillis()<deadline) kotlinx.coroutines.delay(200)
            assertTrue("The scheduled alarm did not deliver a notification",manager.activeNotifications.any { it.id == note.id.hashCode() })
            manager.cancel(note.id.hashCode())
            app.session.setNotifications(false)
            val disabled = app.repository.saveNote(note.copy(reminderTime=System.currentTimeMillis()+2_000),user)
            app.reminders.schedule(disabled)
            kotlinx.coroutines.delay(3_500)
            assertFalse(manager.activeNotifications.any { it.id == note.id.hashCode() })
        } finally {
            if (noteId>0) { app.reminders.cancel(noteId); app.repository.deleteNote(noteId,user) }
            app.session.setUser(before.userId); app.session.setNotifications(before.notifications)
        }
    }
}
