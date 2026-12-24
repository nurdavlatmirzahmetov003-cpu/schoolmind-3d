package com.example.stage2serviceplatform;

import android.app.Service;
import android.content.Intent;
import android.os.Binder;
import android.os.IBinder;

public class LessonBoundService extends Service {
    private final IBinder binder = new LocalBinder();

    public class LocalBinder extends Binder {
        LessonBoundService getService() {
            return LessonBoundService.this;
        }
    }

    @Override
    public IBinder onBind(Intent intent) {
        // СҰРАҚ 12 ЖАУАБЫ және СҰРАҚ 29 ЖАУАБЫ: Bound Service Activity-ге Binder қайтарады.
        // Осы Binder арқылы UI service ішіндегі method-тарды тікелей шақыра алады.
        return binder;
    }

    public String getBoundStatus() {
        return "Bound Service байланысы орнады";
    }

    public String getServiceTypeSummary() {
        return "Bound Service: Activity service method-ын шақырып, дерек ала алады.";
    }
}
