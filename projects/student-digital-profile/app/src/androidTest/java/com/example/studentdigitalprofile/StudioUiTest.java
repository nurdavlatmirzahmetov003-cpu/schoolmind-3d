package com.example.studentdigitalprofile;

import android.widget.EditText;
import androidx.test.core.app.ActivityScenario;
import androidx.test.core.app.ApplicationProvider;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import org.junit.Test;
import org.junit.runner.RunWith;
import static androidx.test.espresso.Espresso.onView;
import static androidx.test.espresso.action.ViewActions.*;
import static androidx.test.espresso.assertion.ViewAssertions.matches;
import static androidx.test.espresso.matcher.ViewMatchers.*;
import static org.hamcrest.Matchers.allOf;
import static org.junit.Assert.fail;

@RunWith(AndroidJUnit4.class)
public class StudioUiTest {
    private androidx.test.espresso.ViewAction scrollTo() {
        return new androidx.test.espresso.ViewAction() {
            public org.hamcrest.Matcher<android.view.View> getConstraints() { return isAssignableFrom(android.view.View.class); }
            public String getDescription() { return "Reveal field in its scroll container"; }
            public void perform(androidx.test.espresso.UiController ui, android.view.View view) {
                android.view.ViewParent parent = view.getParent();
                while (parent != null && !(parent instanceof android.widget.ScrollView)) parent = parent.getParent();
                if (parent instanceof android.widget.ScrollView) {
                    android.widget.ScrollView scroll = (android.widget.ScrollView) parent;
                    android.graphics.Rect rect = new android.graphics.Rect(); view.getDrawingRect(rect);
                    scroll.offsetDescendantRectToMyCoords(view, rect);
                    scroll.scrollTo(0, Math.max(0, rect.top - scroll.getPaddingTop()));
                }
                ui.loopMainThreadForAtLeast(150);
            }
        };
    }
    private void fill(String hint, String text) {
        onView(allOf(isAssignableFrom(EditText.class), withHint(hint))).perform(scrollTo(), replaceText(text), closeSoftKeyboard());
    }
    private void waitForText(String text) throws Exception {
        long deadline = System.currentTimeMillis() + 6000;
        Throwable last = null;
        while (System.currentTimeMillis() < deadline) {
            try {
                onView(withText(text)).check(matches(isDisplayed()));
                return;
            } catch (Throwable t) {
                last = t; Thread.sleep(120);
            }
        }
        if (last != null) throw new AssertionError("Timed out waiting for " + text, last);
        fail("Timed out waiting for " + text);
    }
    @Test public void registrationOpensDashboardAndEditor() throws Exception {
        JsonDatabase database = new JsonDatabase(ApplicationProvider.getApplicationContext());
        database.logout();
        try (ActivityScenario<StudioActivity> scenario = ActivityScenario.launch(StudioActivity.class)) {
            waitForText("Қош келдің студент");
            waitForText("Аккаунт ашу");
            onView(withText("Аккаунт ашу")).perform(scrollTo(), click());
            fill("Аты-жөні", "Test Student");
            fill("Электрондық пошта", "ui" + System.currentTimeMillis() + "@example.com");
            fill("Құпиясөз", "Student2026!");
            fill("Құпиясөзді қайталау", "Student2026!");
            onView(withText("Тіркелу")).perform(scrollTo(), click());
            long deadline = System.currentTimeMillis() + 30000;
            while (database.session().isEmpty() && System.currentTimeMillis() < deadline) Thread.sleep(200);
            androidx.test.platform.app.InstrumentationRegistry.getInstrumentation().waitForIdleSync();
            onView(withText("Резюмені өңдеу")).perform(scrollTo(), click());
            onView(withId(R.id.name_input)).check(matches(withText("Test Student")));
            onView(withId(R.id.phone_input)).perform(scrollTo()).check(matches(withText("")));
            onView(withId(R.id.projects_input)).perform(scrollTo(), replaceText("Android portfolio"), closeSoftKeyboard());
            onView(withId(R.id.back_studio_button)).perform(scrollTo(), click());
            onView(withText("Резюмені өңдеу")).perform(scrollTo(), click());
            onView(withId(R.id.projects_input)).perform(scrollTo()).check(matches(withText("Android portfolio")));
            androidx.test.espresso.Espresso.pressBack();
        } finally { if (!database.session().isEmpty()) database.deleteAccount(); }
    }
}
