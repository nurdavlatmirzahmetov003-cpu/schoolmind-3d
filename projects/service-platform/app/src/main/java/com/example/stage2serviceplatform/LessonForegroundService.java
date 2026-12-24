package com.example.stage2serviceplatform;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Intent;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.util.Log;

public class LessonForegroundService extends Service {
    private static final String TAG = "ForegroundServiceDemo";
    private static final String CHANNEL_ID = "service_lessons_channel";
    private static final int NOTIFICATION_ID = 1201;

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        // СҰРАҚ 12 ЖАУАБЫ және СҰРАҚ 29 ЖАУАБЫ: Foreground Service міндетті түрде
        // notification көрсетеді. Бұл қолданушыға фондық маңызды жұмыс жүріп жатқанын білдіреді.
        createNotificationChannel();
        startForeground(NOTIFICATION_ID, buildNotification());
        Log.d(TAG, "Foreground Service started");

        new Handler(Looper.getMainLooper()).postDelayed(() -> stopSelf(startId), 2200);
        return START_NOT_STICKY;
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "Service lessons",
                    NotificationManager.IMPORTANCE_LOW
            );
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.createNotificationChannel(channel);
            }
        }
    }

    private Notification buildNotification() {
        Notification.Builder builder;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            builder = new Notification.Builder(this, CHANNEL_ID);
        } else {
            builder = new Notification.Builder(this);
        }

        return builder
                .setSmallIcon(R.drawable.ic_service_mark)
                .setContentTitle("Foreground Service")
                .setContentText("Service маңызды фондық жұмысты орындап жатыр")
                .setOngoing(false)
                .build();
    }
}
