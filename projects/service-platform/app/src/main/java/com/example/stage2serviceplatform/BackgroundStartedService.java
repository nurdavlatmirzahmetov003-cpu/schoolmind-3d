package com.example.stage2serviceplatform;

import android.app.Service;
import android.content.Intent;
import android.os.IBinder;
import android.util.Log;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class BackgroundStartedService extends Service {
    private static final String TAG = "StartedServiceDemo";
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        // СҰРАҚ 11 ЖАУАБЫ: Started Service фондық процесті Activity экранынан бөлек орындайды.
        // Қолдану жағдайы: файл жүктеу, қысқа синхрондау, лог жіберу, cache жаңарту.
        executor.execute(() -> {
            Log.d(TAG, "Background task started in Service");
            simulateBackgroundWork();
            Log.d(TAG, "Background task finished, Service stops itself");
            stopSelf(startId);
        });

        // СҰРАҚ 12 ЖАУАБЫ: START_NOT_STICKY - service аяқталмай өлсе, жүйе оны автоматты
        // қайта бастамауы мүмкін. Бұл бір реттік started task үшін қолайлы.
        return START_NOT_STICKY;
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onDestroy() {
        super.onDestroy();
        executor.shutdownNow();
    }

    private void simulateBackgroundWork() {
        try {
            Thread.sleep(800);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
        }
    }
}
