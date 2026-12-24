package kz.qalamflow

import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import androidx.test.espresso.Espresso.onView
import androidx.test.espresso.action.ViewActions.*
import androidx.test.espresso.assertion.ViewAssertions.matches
import androidx.test.espresso.matcher.ViewMatchers.*
import androidx.test.espresso.ViewAction
import androidx.test.espresso.UiController
import android.view.View
import android.view.inputmethod.InputMethodManager
import android.content.Context
import org.hamcrest.Matcher
import androidx.test.ext.junit.runners.AndroidJUnit4
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import org.hamcrest.Matchers.allOf
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class JournalJourneyTest {
    private fun centerInScroll() = object : ViewAction {
        override fun getConstraints(): Matcher<View> = isAssignableFrom(View::class.java)
        override fun getDescription() = "Center the target in the scroll viewport above the floating button"
        override fun perform(uiController: UiController, view: View) {
            var ancestor = view.parent
            while (ancestor != null && ancestor !is androidx.core.widget.NestedScrollView) ancestor = ancestor.parent
            val scroll = ancestor as? androidx.core.widget.NestedScrollView ?: return
            val item = IntArray(2); val container = IntArray(2)
            view.getLocationInWindow(item); scroll.getLocationInWindow(container)
            scroll.scrollBy(0,item[1]+view.height/2-container[1]-scroll.height/2)
            uiController.loopMainThreadForAtLeast(400)
        }
    }
    private fun hideIme() = object : ViewAction {
        override fun getConstraints(): Matcher<View> = isAssignableFrom(View::class.java)
        override fun getDescription() = "Hide the IME without Android 16 result-receiver timeout"
        override fun perform(uiController: UiController, view: View) {
            (view.context.getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager).hideSoftInputFromWindow(view.windowToken,0)
            view.clearFocus(); uiController.loopMainThreadForAtLeast(600)
        }
    }
    private fun eventually(action: () -> Unit) {
        val end = System.currentTimeMillis()+10_000
        var last: Throwable? = null
        while (System.currentTimeMillis()<end) {
            try { action(); return } catch (e: Throwable) { last=e; android.os.SystemClock.sleep(120) }
        }
        throw last ?: AssertionError("Timed out")
    }
    @Test fun registrationThreeNotesLogoutRelaunchLoginAndCrud() {
        val app = ApplicationProvider.getApplicationContext<QalamApp>()
        runBlocking { app.session.setUser(null) }
        val username = "journey_${System.currentTimeMillis()}"
        var scenario = ActivityScenario.launch(MainActivity::class.java)
        try {
            eventually { onView(withId(R.id.loginTab)).check(matches(isDisplayed())) }
            onView(withId(R.id.registerTab)).perform(click())
            onView(withId(R.id.name)).perform(scrollTo(),replaceText("Qalam Test"),hideIme())
            onView(withId(R.id.username)).perform(scrollTo(),replaceText(username),hideIme())
            onView(withId(R.id.password)).perform(scrollTo(),replaceText("Qalam12345"),hideIme())
            onView(withId(R.id.confirmation)).perform(scrollTo(),replaceText("Qalam12345"),hideIme())
            onView(withId(R.id.submit)).perform(scrollTo(),click())
            eventually { onView(withId(R.id.welcomeContinue)).check(matches(isDisplayed())) }
            onView(withId(R.id.welcomeContinue)).perform(click())
            eventually { onView(withId(R.id.greeting)).check(matches(isDisplayed())) }
            for (i in 1..3) {
                onView(withId(R.id.addFab)).perform(click())
                eventually { onView(withId(R.id.title)).check(matches(isDisplayed())) }
                eventually { onView(withId(R.id.save)).check(matches(isEnabled())) }
                if (i==1) {
                    onView(withId(R.id.save)).perform(scrollTo(),click())
                    onView(withText(R.string.title_required)).check(matches(isDisplayed()))
                }
                onView(withId(R.id.title)).perform(scrollTo(),replaceText("Persist $i"),hideIme())
                onView(withId(R.id.content)).perform(scrollTo(),replaceText("Android Room journal $i"),hideIme())
                onView(withId(R.id.save)).perform(scrollTo(),click())
                eventually { onView(withId(R.id.greeting)).check(matches(isDisplayed())) }
            }
            val userId = runBlocking { app.repository.users.findByUsername(username)!!.id }
            assertEquals(3,runBlocking { app.repository.notesByUser(userId).first().size })
            onView(withId(R.id.profileFragment)).perform(click())
            onView(withId(R.id.logout)).perform(scrollTo(),click())
            onView(withId(android.R.id.button1)).perform(click())
            eventually { onView(withId(R.id.loginTab)).check(matches(isDisplayed())) }
            scenario.close()
            scenario = ActivityScenario.launch(MainActivity::class.java)
            eventually { onView(withId(R.id.loginTab)).check(matches(isDisplayed())) }
            onView(withId(R.id.username)).perform(scrollTo(),replaceText(username),hideIme())
            onView(withId(R.id.password)).perform(scrollTo(),replaceText("wrongpass"),hideIme())
            onView(withId(R.id.submit)).perform(scrollTo(),click())
            eventually { onView(withText(R.string.invalid_credentials)).check(matches(isDisplayed())) }
            onView(withId(R.id.password)).perform(scrollTo(),replaceText("Qalam12345"),hideIme())
            onView(withId(R.id.submit)).perform(scrollTo(),click())
            eventually { onView(withId(R.id.greeting)).check(matches(isDisplayed())) }
            assertEquals(3,runBlocking { app.repository.notesByUser(userId).first().size })
            onView(withId(androidx.appcompat.R.id.search_src_text)).perform(replaceText("Persist 1"),hideIme())
            eventually { onView(withId(R.id.resultCount)).check(matches(withText("1 жазба"))) }
            onView(withId(R.id.favorite)).perform(scrollTo(),centerInScroll(),click())
            eventually { assertTrue(runBlocking { app.repository.notes.getFavoriteNotes(userId).first().isNotEmpty() }) }
            onView(withId(R.id.pin)).perform(scrollTo(),centerInScroll(),click())
            eventually { assertTrue(runBlocking { app.repository.notes.getPinnedNotes(userId).first().isNotEmpty() }) }
            onView(allOf(withId(R.id.title),withText("Persist 1"))).perform(scrollTo(),centerInScroll(),click())
            onView(withId(R.id.edit)).perform(click())
            onView(withId(R.id.title)).perform(scrollTo(),replaceText("Updated thought"),hideIme())
            onView(withId(R.id.save)).perform(scrollTo(),click())
            eventually {
                onView(withId(R.id.delete)).check(matches(isDisplayed()))
                onView(withId(R.id.title)).check(matches(withText("Updated thought")))
            }
            onView(withId(R.id.delete)).perform(click())
            onView(withId(android.R.id.button2)).perform(click())
            assertEquals(3,runBlocking { app.repository.notesByUser(userId).first().size })
            onView(withId(R.id.delete)).perform(click())
            onView(withId(android.R.id.button1)).perform(click())
            eventually { assertEquals(2,runBlocking { app.repository.notesByUser(userId).first().size }) }
            onView(withId(R.id.statisticsFragment)).perform(click())
            eventually { onView(withId(R.id.totalCount)).check(matches(withText("2"))) }
        } catch (error: Throwable) {
            val screenshot = androidx.test.platform.app.InstrumentationRegistry.getInstrumentation().uiAutomation.takeScreenshot()
            java.io.File(app.getExternalFilesDir(null), "journey-failure.png").outputStream().use {
                screenshot.compress(android.graphics.Bitmap.CompressFormat.PNG,100,it)
            }
            throw error
        } finally { scenario.close() }
    }
}


