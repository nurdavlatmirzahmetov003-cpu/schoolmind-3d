package com.example.stage3testingplatform;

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
public class Stage3UiTest {
    @Test
    public void mainScreenShowsTestingAnswerCard() {
        // СҰРАҚ 16 ЖАУАБЫ: UI test экранда RecyclerView және 16-сұрақ жауабы көрінетінін тексереді.
        try (ActivityScenario<MainActivity> ignored = ActivityScenario.launch(MainActivity.class)) {
            onView(withId(R.id.lesson_list)).check(matches(isDisplayed()));
            onView(withText(containsString("3-ші этап"))).check(matches(isDisplayed()));
            onView(withText(containsString("Unit тест"))).check(matches(isDisplayed()));
        }
    }
}
