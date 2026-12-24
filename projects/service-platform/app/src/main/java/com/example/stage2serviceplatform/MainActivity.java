package com.example.stage2serviceplatform;

import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.ServiceConnection;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.widget.TextView;

import androidx.appcompat.app.AppCompatActivity;
import androidx.recyclerview.widget.LinearLayoutManager;
import androidx.recyclerview.widget.RecyclerView;

public class MainActivity extends AppCompatActivity {
    private TextView statusView;
    private LessonBoundService boundService;
    private boolean isBound;

    private final BroadcastReceiver fetchReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            String title = intent.getStringExtra(InternetFetchService.EXTRA_TITLE);
            String error = intent.getStringExtra(InternetFetchService.EXTRA_ERROR);
            if (error != null) {
                statusView.setText("Fetch error: " + error);
            } else {
                statusView.setText("JSON сақталды: " + title);
            }
        }
    };

    private final ServiceConnection serviceConnection = new ServiceConnection() {
        @Override
        public void onServiceConnected(ComponentName name, IBinder binder) {
            LessonBoundService.LocalBinder localBinder = (LessonBoundService.LocalBinder) binder;
            boundService = localBinder.getService();
            isBound = true;
            statusView.setText(boundService.getBoundStatus());
        }

        @Override
        public void onServiceDisconnected(ComponentName name) {
            isBound = false;
            boundService = null;
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        getWindow().setStatusBarColor(getColor(R.color.stage2_background));
        getWindow().setNavigationBarColor(getColor(R.color.stage2_background));

        statusView = findViewById(R.id.service_status);
        RecyclerView lessonList = findViewById(R.id.service_lesson_list);
        lessonList.setLayoutManager(new LinearLayoutManager(this));
        lessonList.setAdapter(new ServiceLessonAdapter(ServiceStudyRepository.createLessons()));

        // СҰРАҚ 11 ЖАУАБЫ: Started Service Activity-ден startService арқылы іске қосылады.
        findViewById(R.id.start_service_button).setOnClickListener(view -> {
            startService(new Intent(this, BackgroundStartedService.class));
            statusView.setText("Started Service іске қосылды");
        });

        // СҰРАҚ 12 ЖАУАБЫ және СҰРАҚ 29 ЖАУАБЫ: Bound Service bindService арқылы
        // Activity-мен байланысып, service method-ын шақыруға мүмкіндік береді.
        findViewById(R.id.bind_service_button).setOnClickListener(view -> {
            if (!isBound) {
                bindService(new Intent(this, LessonBoundService.class), serviceConnection, BIND_AUTO_CREATE);
            } else {
                statusView.setText(boundService.getServiceTypeSummary());
            }
        });

        // СҰРАҚ 12 ЖАУАБЫ және СҰРАҚ 29 ЖАУАБЫ: Foreground Service notification көрсетеді,
        // сондықтан жүйе оны қолданушыға көрінетін маңызды фондық процесс деп қабылдайды.
        findViewById(R.id.foreground_service_button).setOnClickListener(view -> {
            Intent intent = new Intent(this, LessonForegroundService.class);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                startForegroundService(intent);
            } else {
                startService(intent);
            }
            statusView.setText("Foreground Service notification арқылы басталды");
        });

        // СҰРАҚ 15 ЖАУАБЫ: Интернеттен JSON алу Service ішінде background thread-те жүреді,
        // ал нәтиже Broadcast арқылы UI-ға қайтарылады.
        findViewById(R.id.fetch_service_button).setOnClickListener(view -> {
            startService(new Intent(this, InternetFetchService.class));
            statusView.setText("HTTP сұрау фондық Service ішінде орындалуда...");
        });
    }

    @Override
    protected void onStart() {
        super.onStart();
        IntentFilter filter = new IntentFilter(InternetFetchService.ACTION_FETCH_COMPLETE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(fetchReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            registerReceiver(fetchReceiver, filter);
        }
    }

    @Override
    protected void onStop() {
        super.onStop();
        unregisterReceiver(fetchReceiver);
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (isBound) {
            unbindService(serviceConnection);
            isBound = false;
        }
    }
}
