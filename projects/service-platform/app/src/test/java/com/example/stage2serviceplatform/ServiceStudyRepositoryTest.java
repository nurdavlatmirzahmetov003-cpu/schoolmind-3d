package com.example.stage2serviceplatform;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.util.List;

public class ServiceStudyRepositoryTest {
    @Test
    public void platformShowsFourQuestionsWithoutNumberPrefix() {
        // СҰРАҚ 11, 12, 15, 29 ЖАУАБЫ: UI карточкаларда номер емес, сұрақтың өзі тұрады.
        List<ServiceLesson> lessons = ServiceStudyRepository.createLessons();

        assertEquals(4, lessons.size());
        for (ServiceLesson lesson : lessons) {
            assertFalse(lesson.getQuestion().matches("^\\d+\\..*"));
        }
    }

    @Test
    public void servicePurposeAnswerMentionsBackgroundWork() {
        // СҰРАҚ 11 ЖАУАБЫ: Service мақсаты фондық процеспен байланысты екенін тексереміз.
        ServiceLesson firstLesson = ServiceStudyRepository.createLessons().get(0);

        assertTrue(firstLesson.getAnswer().contains("фондық"));
        assertTrue(firstLesson.getAnswer().contains("Activity"));
    }
}
