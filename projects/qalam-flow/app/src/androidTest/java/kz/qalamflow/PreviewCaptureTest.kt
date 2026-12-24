package kz.qalamflow

import android.content.Context
import android.graphics.Bitmap
import android.view.View
import android.view.inputmethod.InputMethodManager
import androidx.core.widget.NestedScrollView
import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import androidx.test.espresso.Espresso.onView
import androidx.test.espresso.UiController
import androidx.test.espresso.ViewAction
import androidx.test.espresso.action.ViewActions.*
import androidx.test.espresso.assertion.ViewAssertions.matches
import androidx.test.espresso.matcher.ViewMatchers.*
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kz.qalamflow.data.local.entity.NoteEntity
import org.hamcrest.Matcher
import org.hamcrest.Matchers.allOf
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File

/** Native visual QA captures use an isolated real account and real Room notes, never production seeding. */
@RunWith(AndroidJUnit4::class)
class PreviewCaptureTest {
    private fun eventually(action: () -> Unit) {
        val deadline = System.currentTimeMillis() + 10_000
        var last: Throwable? = null
        while (System.currentTimeMillis() < deadline) {
            try { action(); return } catch (error: Throwable) { last = error; android.os.SystemClock.sleep(120) }
        }
        throw last ?: AssertionError("Timed out waiting for preview screen")
    }

    private fun hideIme() = object : ViewAction {
        override fun getConstraints(): Matcher<View> = isAssignableFrom(View::class.java)
        override fun getDescription() = "Hide native keyboard for a readable UI capture"
        override fun perform(controller: UiController, view: View) {
            (view.context.getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager)
                .hideSoftInputFromWindow(view.windowToken, 0)
            view.clearFocus()
            controller.loopMainThreadForAtLeast(600)
        }
    }

    private fun settle() = object : ViewAction {
        override fun getConstraints(): Matcher<View> = isRoot()
        override fun getDescription() = "Allow finite entry animations and counts to finish"
        override fun perform(controller: UiController, view: View) { controller.loopMainThreadForAtLeast(900) }
    }

    private fun topOfScroll() = object : ViewAction {
        override fun getConstraints(): Matcher<View> = isAssignableFrom(NestedScrollView::class.java)
        override fun getDescription() = "Return the journal to its greeting and hero"
        override fun perform(controller: UiController, view: View) {
            (view as NestedScrollView).scrollTo(0, 0)
            controller.loopMainThreadForAtLeast(500)
        }
    }

    private fun centerInScroll() = object : ViewAction {
        override fun getConstraints(): Matcher<View> = isAssignableFrom(View::class.java)
        override fun getDescription() = "Center a real note above the floating action button"
        override fun perform(controller: UiController, view: View) {
            var ancestor = view.parent
            while (ancestor != null && ancestor !is NestedScrollView) ancestor = ancestor.parent
            val scroll = ancestor as? NestedScrollView ?: return
            val item = IntArray(2)
            val viewport = IntArray(2)
            view.getLocationInWindow(item)
            scroll.getLocationInWindow(viewport)
            scroll.scrollBy(0, item[1] + view.height / 2 - viewport[1] - scroll.height / 2)
            controller.loopMainThreadForAtLeast(450)
        }
    }

    private fun capture(name: String) {
        onView(isRoot()).perform(settle())
        val app = ApplicationProvider.getApplicationContext<QalamApp>()
        val folder = File(app.getExternalFilesDir(null), "premium-previews").apply { mkdirs() }
        val screenshot = InstrumentationRegistry.getInstrumentation().uiAutomation.takeScreenshot()
        File(folder, name).outputStream().use { screenshot.compress(Bitmap.CompressFormat.PNG, 100, it) }
        screenshot.recycle()
    }

    @Test fun capturePremiumScreensUsingRealRoomData() {
        val app = ApplicationProvider.getApplicationContext<QalamApp>()
        val before = runBlocking { app.session.preferences.first() }
        val username = "adilet_${System.currentTimeMillis()}"
        runBlocking { app.session.setUser(null); app.session.setAnimations(true) }
        val scenario = ActivityScenario.launch(MainActivity::class.java)
        try {
            eventually { onView(withId(R.id.loginTab)).check(matches(isDisplayed())) }
            capture("auth.png")
            onView(withId(R.id.registerTab)).perform(click())
            capture("register.png")
            onView(withId(R.id.name)).perform(scrollTo(), replaceText("Әділет"), hideIme())
            onView(withId(R.id.username)).perform(scrollTo(), replaceText(username), hideIme())
            onView(withId(R.id.password)).perform(scrollTo(), replaceText("Qalam12345"), hideIme())
            onView(withId(R.id.confirmation)).perform(scrollTo(), replaceText("Qalam12345"), hideIme())
            onView(withId(R.id.submit)).perform(scrollTo(), click())
            eventually { onView(withId(R.id.welcomeContinue)).check(matches(isDisplayed())) }
            capture("welcome.png")
            onView(withId(R.id.welcomeContinue)).perform(click())
            eventually { onView(withId(R.id.greeting)).check(matches(isDisplayed())) }
            capture("home-empty.png")
            val userId = runBlocking { app.repository.users.findByUsername(username)!!.id }
            val now = System.currentTimeMillis()
            runBlocking {
                app.repository.saveNote(NoteEntity(userId = userId, title = "Кішкентай қуаныштар",
                    content = "Бүгінгі күннің ең жылы сәті — жақын адаммен асықпай сөйлесу. Кішкентай қуаныштарды байқап, осы сезімді сақтап қалғым келеді.",
                    category = "personal", mood = "happy", color = "pink", isFavorite = true,
                    createdAt = now - 2 * 60 * 60 * 1000L, updatedAt = now - 2 * 60 * 60 * 1000L), userId)
                app.repository.saveNote(NoteEntity(userId = userId, title = "Ертеңге бір қадам",
                    content = "Таңғы серуен. Бір жаңа нәрсе үйрену. Өзіме уақыт бөлу. Әр кішкентай қадам ертеңіме жақсы әсер етеді.",
                    category = "plan", mood = "motivated", color = "mint", isPinned = true,
                    createdAt = now - 60 * 60 * 1000L, updatedAt = now - 60 * 60 * 1000L), userId)
                app.repository.saveNote(NoteEntity(userId = userId, title = "Бір жақсы идея",
                    content = "Ойды бірден мінсіз қылудың қажеті жоқ. Алдымен қағазға түсіремін, кейін оны асықпай дамытамын.",
                    category = "idea", mood = "thinking", color = "yellow",
                    createdAt = now - 24 * 60 * 60 * 1000L, updatedAt = now - 24 * 60 * 60 * 1000L), userId)
            }
            eventually { onView(withId(R.id.resultCount)).check(matches(withText("3 жазба"))) }
            onView(withId(R.id.notesScroll)).perform(topOfScroll())
            capture("home.png")
            onView(allOf(withId(R.id.title), withText("Ертеңге бір қадам"))).perform(scrollTo(), centerInScroll())
            capture("home-notes.png")
            onView(withId(R.id.notesScroll)).perform(topOfScroll())
            onView(withId(R.id.addFab)).perform(click())
            eventually { onView(withId(R.id.save)).check(matches(isEnabled())) }
            onView(withId(R.id.title)).perform(scrollTo(), replaceText("Бүгін өзіме уақыт бөлемін"), hideIme())
            onView(withId(R.id.content)).perform(scrollTo(), replaceText("Терең дем алып, ойларымды асықпай жазамын. Бүгін өзімді тыңдауға уақыт бар.\n\nКішкентай үзіліс те — өзіме жасаған қамқорлық."), hideIme())
            onView(withId(R.id.title)).perform(scrollTo())
            capture("editor.png")
            onView(withId(R.id.save)).perform(scrollTo(), click())
            eventually { onView(withId(R.id.greeting)).check(matches(isDisplayed())) }
            onView(allOf(withId(R.id.title), withText("Кішкентай қуаныштар"))).perform(scrollTo(), centerInScroll(), click())
            eventually { onView(withId(R.id.delete)).check(matches(isDisplayed())) }
            capture("detail.png")
            onView(withId(R.id.back)).perform(click())
            eventually { onView(withId(R.id.notesScroll)).check(matches(isDisplayed())) }
            onView(withId(R.id.notesScroll)).perform(topOfScroll())
            onView(withId(R.id.favoritesFragment)).perform(click())
            eventually { onView(withId(R.id.resultCount)).check(matches(withText("1 жазба"))) }
            capture("favorites.png")
            onView(withId(R.id.statisticsFragment)).perform(click())
            eventually { onView(withId(R.id.totalCount)).check(matches(withText("4"))) }
            capture("statistics.png")
            onView(withId(R.id.moodCard)).perform(scrollTo())
            capture("statistics-moods.png")
            onView(withId(R.id.profileFragment)).perform(click())
            eventually { onView(withId(R.id.name)).check(matches(withText("Әділет"))) }
            capture("profile.png")
        } finally {
            scenario.close()
            runBlocking {
                app.session.setUser(before.userId)
                app.session.setAnimations(before.animations)
                app.session.setNotifications(before.notifications)
            }
        }
    }
}

