package com.example.stage2serviceplatform;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class ServiceTypeGuideTest {
    @Test
    public void guideContainsMainServiceTypes() {
        // СҰРАҚ 12 ЖАУАБЫ және СҰРАҚ 29 ЖАУАБЫ: Негізгі 4 Service түрі бар.
        assertEquals(4, ServiceTypeGuide.coreTypes().size());
        assertTrue(ServiceTypeGuide.coreTypes().contains("Started Service"));
        assertTrue(ServiceTypeGuide.coreTypes().contains("Bound Service"));
        assertTrue(ServiceTypeGuide.coreTypes().contains("IntentService"));
        assertTrue(ServiceTypeGuide.coreTypes().contains("Foreground Service"));
    }

    @Test
    public void foregroundExplanationMentionsNotification() {
        // СҰРАҚ 12 ЖАУАБЫ және СҰРАҚ 29 ЖАУАБЫ: Foreground Service notification көрсетеді.
        assertTrue(ServiceTypeGuide.usageFor("Foreground Service").contains("Notification"));
    }
}
