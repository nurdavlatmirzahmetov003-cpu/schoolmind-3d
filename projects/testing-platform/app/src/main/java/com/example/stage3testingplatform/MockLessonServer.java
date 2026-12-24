package com.example.stage3testingplatform;

import com.google.gson.Gson;
import com.google.gson.reflect.TypeToken;

import java.lang.reflect.Type;
import java.util.List;

public class MockLessonServer {
    private final Gson gson = new Gson();

    public ApiResponse<List<ApiLesson>> fetchLessons() {
        // СҰРАҚ 20 ЖАУАБЫ: Mock server нақты интернет/API жоқ кезде дайын JSON қайтарады.
        // Бұл тестті жылдам, тұрақты және қайталанатын қылады.
        return parseResponse(200, successJson());
    }

    public ApiResponse<List<ApiLesson>> fetchBrokenLessons() {
        // СҰРАҚ 20 ЖАУАБЫ: Қате mock response толықтық пен дұрыстық тексерісін дәлелдеу үшін керек.
        return parseResponse(200, brokenJson());
    }

    private ApiResponse<List<ApiLesson>> parseResponse(int statusCode, String rawJson) {
        Type listType = new TypeToken<List<ApiLesson>>() {
        }.getType();
        List<ApiLesson> lessons = gson.fromJson(rawJson, listType);
        return new ApiResponse<>(statusCode, lessons, "MOCK_RESPONSE");
    }

    private String successJson() {
        return "["
                + "{\"id\":\"16\",\"title\":\"Unit, Instrumentation, UI test\",\"answer\":\"Testing goals and roles\",\"type\":\"testing\"},"
                + "{\"id\":\"17\",\"title\":\"Logcat and Debugging\",\"answer\":\"Debug mode, breakpoints, exception handling\",\"type\":\"debug\"},"
                + "{\"id\":\"20\",\"title\":\"REST API Mock response\",\"answer\":\"Mock server, status code, body completeness\",\"type\":\"api\"}"
                + "]";
    }

    private String brokenJson() {
        return "["
                + "{\"id\":\"16\",\"title\":\"Unit test\",\"answer\":\"\",\"type\":\"testing\"},"
                + "{\"id\":\"20\",\"title\":\"\",\"answer\":\"Missing required title\",\"type\":\"api\"}"
                + "]";
    }
}
