package com.example.stage3testingplatform;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

public class ApiResponseValidator {
    private ApiResponseValidator() {
    }

    public static boolean isValid(ApiResponse<List<ApiLesson>> response) {
        return validate(response).isEmpty();
    }

    public static List<String> validate(ApiResponse<List<ApiLesson>> response) {
        List<String> problems = new ArrayList<>();

        // СҰРАҚ 20 ЖАУАБЫ: Response тексерудің бірінші қадамы - HTTP status code.
        // 200..299 аралығы successful response болып саналады.
        if (response == null) {
            problems.add("Response is null");
            return problems;
        }
        if (response.getStatusCode() < 200 || response.getStatusCode() > 299) {
            problems.add("Status code is not successful: " + response.getStatusCode());
        }

        // СҰРАҚ 20 ЖАУАБЫ: Body бос емес пе және күтілген объектілер келе ме, соны қараймыз.
        List<ApiLesson> body = response.getBody();
        if (body == null || body.isEmpty()) {
            problems.add("Body is empty");
            return problems;
        }

        Set<String> expectedIds = new HashSet<>(Arrays.asList("16", "17", "20"));
        Set<String> actualIds = new HashSet<>();

        for (ApiLesson lesson : body) {
            if (lesson == null) {
                problems.add("Lesson item is null");
                continue;
            }
            actualIds.add(lesson.getId());

            // СҰРАҚ 20 ЖАУАБЫ: Толықтық және дұрыстық бақылауы required field-терді тексереді.
            if (isBlank(lesson.getId())) {
                problems.add("Lesson id is required");
            }
            if (isBlank(lesson.getTitle())) {
                problems.add("Lesson title is required for id=" + lesson.getId());
            }
            if (isBlank(lesson.getAnswer())) {
                problems.add("Lesson answer is required for id=" + lesson.getId());
            }
            if (isBlank(lesson.getType())) {
                problems.add("Lesson type is required for id=" + lesson.getId());
            }
        }

        for (String expectedId : expectedIds) {
            if (!actualIds.contains(expectedId)) {
                problems.add("Expected lesson id is missing: " + expectedId);
            }
        }

        return problems;
    }

    private static boolean isBlank(String value) {
        return value == null || value.trim().isEmpty();
    }
}
