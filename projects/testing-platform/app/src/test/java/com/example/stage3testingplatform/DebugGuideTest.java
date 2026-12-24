package com.example.stage3testingplatform;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class DebugGuideTest {
    @Test
    public void safeDivideReturnsResultForValidInput() {
        // СҰРАҚ 17 ЖАУАБЫ: Unit test debugging helper логикасын бөлек тексереді.
        assertEquals(8, DebugGuide.safeDivide(16, 2));
    }

    @Test
    public void safeDivideHandlesExceptionWithoutCrash() {
        // СҰРАҚ 17 ЖАУАБЫ: Exception Handling crash орнына қауіпсіз default мән қайтарады.
        assertEquals(0, DebugGuide.safeDivide(16, 0));
    }

    @Test
    public void debugModeTextMentionsBreakpoints() {
        // СҰРАҚ 17 ЖАУАБЫ: Debug режимінің негізгі құралдары жауап мәтінінде бар.
        assertTrue(DebugGuide.debugModeExplanation(true).contains("breakpoint"));
    }
}
