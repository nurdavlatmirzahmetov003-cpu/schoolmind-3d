package com.example.stage3testingplatform;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.util.List;

public class ApiResponseValidatorTest {
    @Test
    public void validMockResponsePassesValidation() {
        // СҰРАҚ 20 ЖАУАБЫ: Mock server қайтарған дұрыс REST response validator-дан өтеді.
        MockLessonServer server = new MockLessonServer();
        ApiResponse<List<ApiLesson>> response = server.fetchLessons();

        assertTrue(ApiResponseValidator.isValid(response));
    }

    @Test
    public void brokenMockResponseShowsProblems() {
        // СҰРАҚ 20 ЖАУАБЫ: Толық емес response required field және missing id қатесін береді.
        MockLessonServer server = new MockLessonServer();
        ApiResponse<List<ApiLesson>> response = server.fetchBrokenLessons();

        assertFalse(ApiResponseValidator.validate(response).isEmpty());
    }

    @Test
    public void errorStatusCodeFailsValidation() {
        // СҰРАҚ 20 ЖАУАБЫ: Response тексеруде status code successful емес болса, тест өтпейді.
        ApiResponse<List<ApiLesson>> response = new ApiResponse<>(500, null, "SERVER_ERROR");

        assertFalse(ApiResponseValidator.isValid(response));
    }
}
