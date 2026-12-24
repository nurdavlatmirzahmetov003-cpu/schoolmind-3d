package kz.qalamflow.notification

import android.Manifest
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.first
import kz.qalamflow.MainActivity
import kz.qalamflow.QalamApp
import kz.qalamflow.R

class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val pending = goAsync()
        CoroutineScope(Dispatchers.IO).launch {
            try {
                val app = context.applicationContext as QalamApp
                val note = app.database.noteDao().getNoteForReminder(intent.getLongExtra("noteId", -1)) ?: return@launch
                val prefs = app.session.preferences.first()
                if (!prefs.notifications || prefs.userId != note.userId || note.reminderTime == null) return@launch
                if (note.reminderTime > System.currentTimeMillis() + 1_000) return@launch
                if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return@launch
                val open = PendingIntent.getActivity(context, note.id.hashCode(), Intent(context, MainActivity::class.java)
                    .putExtra("noteId", note.id).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP),
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
                val notification = NotificationCompat.Builder(context, ReminderScheduler.CHANNEL)
                    .setSmallIcon(R.drawable.ic_quill).setContentTitle(context.getString(R.string.app_name))
                    .setContentText(context.getString(R.string.notification_body, note.title))
                    .setStyle(NotificationCompat.BigTextStyle().bigText(context.getString(R.string.notification_body, note.title)))
                    .setContentIntent(open).setAutoCancel(true).setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
                    .build()
                NotificationManagerCompat.from(context).notify(note.id.hashCode(), notification)
            } catch (_: Exception) { /* Receivers must always finish even if an alarm is stale. */ }
            finally { pending.finish() }
        }
    }
}
