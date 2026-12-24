package kz.qalamflow.notification

import android.app.*
import android.content.Context
import android.content.Intent
import android.net.Uri
import kz.qalamflow.QalamApp
import kz.qalamflow.R
import kz.qalamflow.data.local.entity.NoteEntity

class ReminderScheduler(private val context: Context) {
    private val alarms = context.getSystemService(AlarmManager::class.java)
    fun createChannel() {
        context.getSystemService(NotificationManager::class.java).createNotificationChannel(
            NotificationChannel(CHANNEL, context.getString(R.string.reminder_channel), NotificationManager.IMPORTANCE_DEFAULT).apply {
                description = context.getString(R.string.reminder_channel_description)
                lockscreenVisibility = Notification.VISIBILITY_PRIVATE
            }
        )
    }
    private fun pending(id: Long) = PendingIntent.getBroadcast(context, 0,
        Intent(context, ReminderReceiver::class.java).setData(Uri.parse("qalamflow://reminder/$id")).putExtra("noteId", id),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    fun schedule(note: NoteEntity) {
        val time = note.reminderTime ?: return
        if (time <= System.currentTimeMillis()) return
        // Exact reminders are opt-in on Android 12+. The app still works with inexact alarms.
        if (android.os.Build.VERSION.SDK_INT < 31 || alarms.canScheduleExactAlarms()) {
            try { alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, time, pending(note.id)); return }
            catch (_: SecurityException) { /* Permission may have been revoked while scheduling. */ }
        }
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, time, pending(note.id))
    }
    fun cancel(id: Long) { alarms.cancel(pending(id)) }
    suspend fun reconcile(app: QalamApp, userId: Long?, enabled: Boolean) {
        app.database.noteDao().upcomingReminders(System.currentTimeMillis()).forEach {
            cancel(it.id)
            if (enabled && it.userId == userId) schedule(it)
        }
    }
    companion object { const val CHANNEL = "journal_reminders" }
}
