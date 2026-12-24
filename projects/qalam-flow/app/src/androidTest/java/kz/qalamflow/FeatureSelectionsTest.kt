package kz.qalamflow

import android.app.NotificationManager
import android.view.View
import android.widget.DatePicker
import android.widget.TimePicker
import android.view.inputmethod.InputMethodManager
import android.content.Context
import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import androidx.test.espresso.Espresso.onView
import androidx.test.espresso.ViewAction
import androidx.test.espresso.UiController
import androidx.test.espresso.action.ViewActions.*
import androidx.test.espresso.assertion.ViewAssertions.matches
import androidx.test.espresso.matcher.ViewMatchers.*
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.google.android.material.chip.Chip
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kz.qalamflow.adapter.NoteAdapter
import kz.qalamflow.data.local.entity.NoteEntity
import kz.qalamflow.data.local.entity.UserEntity
import kz.qalamflow.utils.PasswordHasher
import org.hamcrest.Matcher
import org.hamcrest.Matchers.allOf
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class FeatureSelectionsTest {
    private fun captureReportFeature(app: QalamApp, name: String) {
        onView(isRoot()).perform(object : ViewAction {
            override fun getConstraints(): Matcher<View> = isRoot()
            override fun getDescription() = "Settle the Android feature before a report screenshot"
            override fun perform(controller: UiController, view: View) { controller.loopMainThreadForAtLeast(650) }
        })
        val folder = java.io.File(app.getExternalFilesDir(null), "report-features").apply { mkdirs() }
        val bitmap = InstrumentationRegistry.getInstrumentation().uiAutomation.takeScreenshot()
        java.io.File(folder, "$name.png").outputStream().use {
            bitmap.compress(android.graphics.Bitmap.CompressFormat.PNG, 100, it)
        }
        bitmap.recycle()
    }
    private fun eventually(action: () -> Unit) {
        val deadline = System.currentTimeMillis()+10_000; var last: Throwable? = null
        while (System.currentTimeMillis()<deadline) {
            try { action(); return } catch (e: Throwable) { last=e; android.os.SystemClock.sleep(120) }
        }
        throw last ?: AssertionError("Timed out")
    }
    private fun centerInScroll() = object : ViewAction {
        override fun getConstraints(): Matcher<View> = isAssignableFrom(View::class.java)
        override fun getDescription() = "Center the category or action in the viewport above the floating button"
        override fun perform(controller: UiController, view: View) {
            var ancestor = view.parent
            while (ancestor != null && ancestor !is androidx.core.widget.NestedScrollView) ancestor = ancestor.parent
            val scroll = ancestor as? androidx.core.widget.NestedScrollView ?: return
            val target = IntArray(2)
            val viewport = IntArray(2)
            view.getLocationInWindow(target)
            scroll.getLocationInWindow(viewport)
            scroll.scrollBy(0, target[1] + view.height / 2 - viewport[1] - scroll.height / 2)
            controller.loopMainThreadForAtLeast(450)
        }
    }
    private fun hideIme() = object : ViewAction {
        override fun getConstraints(): Matcher<View> = isAssignableFrom(View::class.java)
        override fun getDescription() = "Hide IME and settle window insets"
        override fun perform(controller: UiController, view: View) {
            (view.context.getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager).hideSoftInputFromWindow(view.windowToken,0)
            view.clearFocus(); controller.loopMainThreadForAtLeast(600)
        }
    }
    @Test fun nativeSelectionsPickersCategoriesSortAndFavoriteScreen() {
        val app = ApplicationProvider.getApplicationContext<QalamApp>()
        val automation = InstrumentationRegistry.getInstrumentation().uiAutomation
        automation.executeShellCommand("pm grant kz.qalamflow android.permission.POST_NOTIFICATIONS").use { descriptor ->
            java.io.FileInputStream(descriptor.fileDescriptor).use { it.readBytes() }
        }
        val before = runBlocking { app.session.preferences.first() }
        val salt = PasswordHasher.salt()
        val userId = runBlocking {
            val id = app.repository.register(UserEntity(name="Әділет",username="adilet_features_${System.currentTimeMillis()}",passwordHash=PasswordHasher.hash("Qalam12345",salt),passwordSalt=salt))
            app.session.setUser(id); app.session.setNotifications(true); id
        }
        val scenario = ActivityScenario.launch(MainActivity::class.java)
        try {
            eventually { onView(withId(R.id.greeting)).check(matches(isDisplayed())) }
            onView(withId(R.id.addFab)).perform(click())
            eventually { onView(withId(R.id.save)).check(matches(isEnabled())) }
            onView(withId(R.id.title)).perform(scrollTo(),replaceText("Android жоспары"),hideIme())
            onView(withId(R.id.content)).perform(scrollTo(),replaceText("Бүгін Room базасын үйренемін. Әр жаңа ой — бір қадам."),hideIme())
            onView(allOf(isAssignableFrom(Chip::class.java),withText(R.string.category_study))).perform(scrollTo(),click())
            captureReportFeature(app, "category")
            onView(withText("🔥 Мотивация")).perform(scrollTo(),click())
            captureReportFeature(app, "mood")
            onView(withContentDescription(R.string.color_mint)).perform(scrollTo(),click())
            captureReportFeature(app, "color")
            onView(withId(R.id.reminderSwitch)).perform(scrollTo(),click())
            captureReportFeature(app, "reminder")
            onView(withId(R.id.dateButton)).perform(scrollTo(),click())
            onView(isAssignableFrom(DatePicker::class.java)).check(matches(isDisplayed()))
            captureReportFeature(app, "date-picker")
            onView(withId(android.R.id.button2)).perform(click())
            onView(withId(R.id.timeButton)).perform(scrollTo(),click())
            onView(isAssignableFrom(TimePicker::class.java)).check(matches(isDisplayed()))
            captureReportFeature(app, "time-picker")
            onView(withId(android.R.id.button2)).perform(click())
            onView(withId(R.id.save)).perform(scrollTo(),click())
            eventually { onView(withId(R.id.greeting)).check(matches(isDisplayed())) }
            val note = runBlocking { app.repository.notesByUser(userId).first().single() }
            assertEquals("study",note.category); assertEquals("motivated",note.mood); assertEquals("mint",note.color)
            assertTrue(note.reminderTime!! > System.currentTimeMillis())
            runBlocking {
                app.repository.saveNote(NoteEntity(userId=userId,title="Zulu idea",content="Second real Room record",category="idea"),userId)
                app.repository.notes.toggleFavorite(note.id,userId,System.currentTimeMillis())
            }
            onView(withId(androidx.appcompat.R.id.search_src_text)).perform(replaceText("Android жоспары"),hideIme())
            eventually { onView(withId(R.id.resultCount)).check(matches(withText("1 жазба"))) }
            captureReportFeature(app, "search")
            onView(withId(androidx.appcompat.R.id.search_src_text)).perform(replaceText(""),hideIme())
            eventually { onView(withId(R.id.resultCount)).check(matches(withText("2 жазба"))) }
            onView(allOf(isAssignableFrom(Chip::class.java),withText(R.string.category_study))).perform(scrollTo(),centerInScroll(),click())
            onView(allOf(isAssignableFrom(Chip::class.java),withText(R.string.category_study))).check(matches(isChecked()))
            scenario.onActivity { activity -> assertEquals("study", activity.model.filter.value.category) }
            eventually { onView(withId(R.id.resultCount)).check(matches(withText("1 жазба"))) }
            captureReportFeature(app, "filter")
            onView(allOf(isAssignableFrom(Chip::class.java),withText(R.string.category_all))).perform(scrollTo(),centerInScroll(),click())
            onView(allOf(isAssignableFrom(Chip::class.java),withText(R.string.category_all))).check(matches(isChecked()))
            scenario.onActivity { activity -> assertEquals("", activity.model.filter.value.category) }
            eventually { onView(withId(R.id.resultCount)).check(matches(withText("2 жазба"))) }
            onView(withId(R.id.sort)).perform(scrollTo(),centerInScroll(),click())
            captureReportFeature(app, "sort")
            onView(withText(R.string.sort_az)).perform(click())
            eventually { onView(withId(R.id.notes)).check { view, error ->
                if (error != null) throw error
                val adapter = (view as androidx.recyclerview.widget.RecyclerView).adapter as NoteAdapter
                assertEquals("Android жоспары",adapter.currentList.first().title)
            } }
            onView(withId(R.id.favoritesFragment)).perform(click())
            eventually { onView(withId(R.id.resultCount)).check(matches(withText("1 жазба"))) }
            onView(withId(R.id.statisticsFragment)).perform(click())
            eventually { onView(withId(R.id.topMood)).check(matches(withText("🔥 Мотивация"))) }
            onView(withId(R.id.moodCard)).perform(scrollTo())
            eventually { onView(withId(R.id.moodBars)).check(matches(allOf(
                hasDescendant(withText(R.string.mood_motivated)), hasDescendant(withText("100%"))
            ))) }
        } catch (error: Throwable) {
            val screenshot = automation.takeScreenshot()
            java.io.File(app.getExternalFilesDir(null), "features-failure.png").outputStream().use {
                screenshot.compress(android.graphics.Bitmap.CompressFormat.PNG, 100, it)
            }
            screenshot.recycle()
            throw error
        } finally {
            scenario.close()
            runBlocking {
                app.database.noteDao().getNotesByUser(userId).first().forEach { app.reminders.cancel(it.id) }
                app.session.setUser(before.userId); app.session.setNotifications(before.notifications)
            }
        }
    }
}


