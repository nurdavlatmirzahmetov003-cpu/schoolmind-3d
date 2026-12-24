package com.example.stage2serviceplatform;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;

import android.content.Context;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class Stage2InstrumentationTest {
    @Test
    public void appContextIsAvailableOnAndroidDevice() {
        // СҰРАҚ 11 ЖАУАБЫ: Instrumentation test Android ортасында Service app context-ін тексереді.
        Context appContext = InstrumentationRegistry.getInstrumentation().getTargetContext();

        assertEquals("com.example.stage2serviceplatform", appContext.getPackageName());
        assertNotNull(appContext.getString(R.string.app_name));
    }
}
