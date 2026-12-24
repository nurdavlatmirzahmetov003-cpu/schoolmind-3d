package com.example.stage2serviceplatform;

import android.app.IntentService;
import android.content.Intent;
import android.util.Log;

@SuppressWarnings("deprecation")
public class LegacyIntentLessonService extends IntentService {
    private static final String TAG = "IntentServiceDemo";

    public LegacyIntentLessonService() {
        super("LegacyIntentLessonService");
    }

    @Override
    protected void onHandleIntent(Intent intent) {
        // СҰРАҚ 12 ЖАУАБЫ және СҰРАҚ 29 ЖАУАБЫ: IntentService Intent-терді кезекпен
        // background thread ішінде өңдейді. Ол қазір deprecated, бірақ принципін түсінуге пайдалы.
        Log.d(TAG, "IntentService handles one intent in a worker thread");
    }
}
