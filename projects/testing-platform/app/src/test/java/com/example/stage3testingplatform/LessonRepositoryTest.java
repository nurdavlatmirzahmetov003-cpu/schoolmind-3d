package com.example.stage3testingplatform;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.util.List;

public class LessonRepositoryTest {
    @Test
    public void repositoryContainsThreeStage3Questions() {
        // СҰРАҚ 16 ЖАУАБЫ: Unit test Android құрылғысынсыз repository логикасын тексереді.
        List<Lesson> lessons = LessonRepository.createStage3Lessons();

        assertEquals(3, lessons.size());
        assertNotNull(LessonRepository.findByNumber("16"));
        assertNotNull(LessonRepository.findByNumber("17"));
        assertNotNull(LessonRepository.findByNumber("20"));
    }

    @Test
    public void question16ExplainsTestingTypes() {
        // СҰРАҚ 16 ЖАУАБЫ: Бұл Unit тест жауапта Unit, Instrumentation, UI test барын дәлелдейді.
        Lesson question16 = LessonRepository.findByNumber("16");

        assertNotNull(question16);
        assertTrue(question16.getAnswer().contains("Unit"));
        assertTrue(question16.getAnswer().contains("Instrumentation"));
        assertTrue(question16.getAnswer().contains("UI"));
    }
}
