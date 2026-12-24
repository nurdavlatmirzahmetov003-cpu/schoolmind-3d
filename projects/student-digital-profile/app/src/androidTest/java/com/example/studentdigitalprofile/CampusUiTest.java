package com.example.studentdigitalprofile;

import android.content.Context;
import android.content.ContentValues;
import android.graphics.Bitmap;
import android.provider.MediaStore;
import android.widget.EditText;
import androidx.test.core.app.ActivityScenario;
import androidx.test.core.app.ApplicationProvider;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.Test;
import org.junit.runner.RunWith;
import static androidx.test.espresso.Espresso.onView;
import static androidx.test.espresso.action.ViewActions.*;
import static androidx.test.espresso.assertion.ViewAssertions.matches;
import static androidx.test.espresso.matcher.ViewMatchers.*;
import static org.hamcrest.Matchers.allOf;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class CampusUiTest {
    private androidx.test.espresso.ViewAction reveal() {
        return new androidx.test.espresso.ViewAction() {
            public org.hamcrest.Matcher<android.view.View> getConstraints() { return isAssignableFrom(android.view.View.class); }
            public String getDescription() { return "Reveal in scroll container"; }
            public void perform(androidx.test.espresso.UiController ui, android.view.View view) {
                android.view.ViewParent parent = view.getParent();
                while (parent != null && !(parent instanceof android.widget.ScrollView)) parent = parent.getParent();
                if (parent instanceof android.widget.ScrollView) {
                    android.widget.ScrollView scroll = (android.widget.ScrollView) parent; android.graphics.Rect rect = new android.graphics.Rect();
                    view.getDrawingRect(rect); scroll.offsetDescendantRectToMyCoords(view, rect); scroll.scrollTo(0, Math.max(0, rect.top - scroll.getPaddingTop()));
                }
                ui.loopMainThreadForAtLeast(150);
            }
        };
    }
    private void clickText(String text) { onView(withText(text)).perform(reveal(), click()); }
    private void fill(String hint, String value) { onView(allOf(isAssignableFrom(EditText.class), withHint(hint))).perform(reveal(), replaceText(value), closeSoftKeyboard()); }
    private void capture(String name) throws Exception {
        if (android.os.Build.VERSION.SDK_INT < 29) return;
        InstrumentationRegistry.getInstrumentation().waitForIdleSync();
        Context context = ApplicationProvider.getApplicationContext();
        ContentValues values = new ContentValues(); values.put(MediaStore.Images.Media.DISPLAY_NAME, name + ".png");
        values.put(MediaStore.Images.Media.MIME_TYPE, "image/png"); values.put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/QadamPreview");
        android.net.Uri uri = context.getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
        Bitmap bitmap = InstrumentationRegistry.getInstrumentation().getUiAutomation().takeScreenshot();
        try (java.io.OutputStream out = context.getContentResolver().openOutputStream(uri)) { bitmap.compress(Bitmap.CompressFormat.PNG, 100, out); }
        bitmap.recycle();
    }
    @Test public void dailyWorkspacePersistsGradesNotesTasksAndSupportsNavigation() throws Exception {
        Context context = ApplicationProvider.getApplicationContext(); JsonDatabase db = new JsonDatabase(context); db.logout();
        db.authenticate("Demo Student", "campus" + System.currentTimeMillis() + "@example.com", "CampusTest2026!", true);
        try (ActivityScenario<CampusActivity> scenario = ActivityScenario.launch(CampusActivity.class)) {
            onView(withText("Qadam")).check(matches(isDisplayed())); capture("qadam-home");
            onView(withId(101)).perform(click()); onView(withText("Сабақ кестесі")).check(matches(isDisplayed())); capture("qadam-schedule");
            onView(withId(102)).perform(click()); capture("qadam-grades");
            clickText("Баға қосу"); fill("Пән", "QA пәні"); fill("Жұмыс атауы", "QA жұмыс"); fill("Балл (0–100)", "101");
            clickText("Сақтау"); onView(withText("Балл 0 мен 100 аралығында болуы керек")).check(matches(isDisplayed()));
            fill("Балл (0–100)", "86"); clickText("Сақтау");
            assertEquals(7, db.user().getJSONObject("campus").getJSONArray("grades").length());
            clickText("Қатысу"); onView(withText("Қатысу журналы")).check(matches(isDisplayed())); capture("qadam-attendance");
            onView(withId(103)).perform(click()); capture("qadam-tools"); clickText("Конспектілер"); clickText("Жазба қосу");
            fill("Жазба атауы", "QA note"); fill("Конспект", "Saved body"); clickText("Сақтау");
            assertEquals("Saved body", db.user().getJSONObject("campus").getJSONArray("notes").getJSONObject(0).getString("body"));
            onView(withId(103)).perform(click()); clickText("Студент жоспары"); clickText("Тапсырма қосу"); fill("Тапсырма атауы", "QA task"); clickText("Сақтау");
            assertEquals(1, db.user().getJSONArray("tasks").length()); clickText("QA task"); assertTrue(db.user().getJSONArray("tasks").getJSONObject(0).getBoolean("done"));
            onView(withId(103)).perform(click()); clickText("Фокус таймері"); clickText("Бастау"); assertTrue(db.user().getJSONObject("campus").getJSONObject("focus").getLong("end") > 0);
            clickText("Үзіліс жасау"); assertEquals(0, db.user().getJSONObject("campus").getJSONObject("focus").getLong("end"));
            onView(withId(104)).perform(click()); capture("qadam-profile");
            scenario.recreate(); onView(withText("Менің профилім")).check(matches(isDisplayed()));
        } finally { db.deleteAccount(); }
    }
}
