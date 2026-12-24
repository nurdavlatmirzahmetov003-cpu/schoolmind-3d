package com.example.stage2serviceplatform;

import static androidx.test.espresso.Espresso.onView;
import static androidx.test.espresso.assertion.ViewAssertions.matches;
import static androidx.test.espresso.matcher.ViewMatchers.isDisplayed;
import static androidx.test.espresso.matcher.ViewMatchers.withId;
import static androidx.test.espresso.matcher.ViewMatchers.withText;
import static org.hamcrest.CoreMatchers.containsString;

import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;

import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class Stage2UiTest {
    @Test
    public void mainScreenShowsServiceQuestionsWithoutNumbers() {
        // СҰРАҚ 11, 12, 15, 29 ЖАУАБЫ: UI test экранда сұрақтар көрінетінін тексереді.
        try (ActivityScenario<MainActivity> ignored = ActivityScenario.launch(MainActivity.class)) {
            onView(withId(R.id.service_lesson_list)).check(matches(isDisplayed()));
            onView(withText(containsString("Service компонентінің мақсаты"))).check(matches(isDisplayed()));
            onView(withText(containsString("Service компонентін интернеттен деректер алу"))).check(matches(isDisplayed()));
        }
    }
}
