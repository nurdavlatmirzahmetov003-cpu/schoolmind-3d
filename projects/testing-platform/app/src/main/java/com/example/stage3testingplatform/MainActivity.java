package com.example.stage3testingplatform;

import android.os.Bundle;
import android.util.Log;

import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.ContextCompat;
import androidx.recyclerview.widget.LinearLayoutManager;
import androidx.recyclerview.widget.RecyclerView;

import java.util.List;

public class MainActivity extends AppCompatActivity {
    private static final String TAG = "Stage3Main";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        getWindow().setStatusBarColor(ContextCompat.getColor(this, R.color.stage_background));
        getWindow().setNavigationBarColor(ContextCompat.getColor(this, R.color.stage_background));

        RecyclerView lessonList = findViewById(R.id.lesson_list);
        lessonList.setLayoutManager(new LinearLayoutManager(this));
        lessonList.setAdapter(new LessonAdapter(LessonRepository.createStage3Lessons()));

        // СҰРАҚ 17 ЖАУАБЫ: Debug режимінде осы жерге breakpoint қойсаңыз,
        // RecyclerView adapter-і орнатылғанын және lessons саны 3 екенін көресіз.
        DebugGuide.logScreenOpened("main_screen");
        DebugGuide.breakpointCheckpoint("lesson_list_ready");

        // СҰРАҚ 20 ЖАУАБЫ: Қосымша ашылғанда mock REST response тексеріліп,
        // нәтиже Logcat-қа шығады. Бұл real API жоқ кезде тесті тұрақты етеді.
        MockLessonServer mockServer = new MockLessonServer();
        ApiResponse<List<ApiLesson>> response = mockServer.fetchLessons();
        List<String> problems = ApiResponseValidator.validate(response);
        Log.d(TAG, "Mock REST validation problem count: " + problems.size());
    }
}
