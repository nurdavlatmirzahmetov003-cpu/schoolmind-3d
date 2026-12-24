package com.example.stage3testingplatform;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;

import android.content.Context;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class Stage3InstrumentationTest {
    @Test
    public void appContextIsAvailableOnAndroidDevice() {
        // СҰРАҚ 16 ЖАУАБЫ: Instrumentation test нақты Android ортасында Context тексереді.
        Context appContext = InstrumentationRegistry.getInstrumentation().getTargetContext();

        assertEquals("com.example.stage3testingplatform", appContext.getPackageName());
        assertNotNull(appContext.getString(R.string.app_name));
    }
}
