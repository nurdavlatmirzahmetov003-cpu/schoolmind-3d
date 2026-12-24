package kz.qalamflow.notification

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.first
import kz.qalamflow.QalamApp

class RescheduleReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action !in setOf(Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_MY_PACKAGE_REPLACED,
                android.app.AlarmManager.ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED)) return
        val pending = goAsync()
        CoroutineScope(Dispatchers.IO).launch {
            try {
                val app = context.applicationContext as QalamApp
                val prefs = app.session.preferences.first()
                app.reminders.reconcile(app, prefs.userId, prefs.notifications)
            } catch (_: Exception) { /* Future application launches also reconcile alarms. */ }
            finally { pending.finish() }
        }
    }
}
