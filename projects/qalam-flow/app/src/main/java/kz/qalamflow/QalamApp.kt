package kz.qalamflow

import android.app.Application
import kz.qalamflow.data.local.AppDatabase
import kz.qalamflow.notification.ReminderScheduler
import kz.qalamflow.repository.JournalRepository
import kz.qalamflow.utils.SessionStore

class QalamApp : Application() {
    val database by lazy { AppDatabase.create(this) }
    val repository by lazy { JournalRepository(database) }
    val session by lazy { SessionStore(this) }
    val reminders by lazy { ReminderScheduler(this) }
    override fun onCreate() { super.onCreate(); reminders.createChannel() }
}
