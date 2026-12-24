package kz.qalamflow

import android.content.Context
import android.view.View
import android.view.inputmethod.InputMethodManager
import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import androidx.test.espresso.Espresso.onView
import androidx.test.espresso.UiController
import androidx.test.espresso.ViewAction
import androidx.test.espresso.action.ViewActions.*
import androidx.test.espresso.assertion.ViewAssertions.doesNotExist
import androidx.test.espresso.assertion.ViewAssertions.matches
import androidx.test.espresso.matcher.ViewMatchers.*
import androidx.test.ext.junit.runners.AndroidJUnit4
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import org.hamcrest.Matcher
import org.hamcrest.Matchers.containsString
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class PremiumExperienceTest {
    private fun eventually(action: () -> Unit) {
        val deadline = System.currentTimeMillis() + 10_000
        var last: Throwable? = null
        while (System.currentTimeMillis() < deadline) {
            try { action(); return } catch (error: Throwable) {
                last = error
                android.os.SystemClock.sleep(120)
            }
        }
        throw last ?: AssertionError("Timed out waiting for premium experience")
    }

    private fun hideIme() = object : ViewAction {
        override fun getConstraints(): Matcher<View> = isAssignableFrom(View::class.java)
        override fun getDescription() = "Hide IME and allow native form insets to settle"
        override fun perform(controller: UiController, view: View) {
            (view.context.getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager)
                .hideSoftInputFromWindow(view.windowToken, 0)
            view.clearFocus()
            controller.loopMainThreadForAtLeast(600)
        }
    }

    @Test fun registrationWelcomeUsesRealNameAndAnimationPreferenceSurvivesRecreationAndLogin() {
        val app = ApplicationProvider.getApplicationContext<QalamApp>()
        val before = runBlocking { app.session.preferences.first() }
        val displayName = "Айсәуле"
        val username = "premium_${System.currentTimeMillis()}"
        val password = "Qalam12345"
        runBlocking { app.session.setUser(null); app.session.setAnimations(true) }
        val scenario = ActivityScenario.launch(MainActivity::class.java)
        try {
            eventually { onView(withId(R.id.loginTab)).check(matches(isDisplayed())) }
            onView(withId(R.id.registerTab)).perform(click())
            onView(withId(R.id.name)).perform(scrollTo(), replaceText(displayName), hideIme())
            onView(withId(R.id.username)).perform(scrollTo(), replaceText(username), hideIme())
            onView(withId(R.id.password)).perform(scrollTo(), replaceText(password), hideIme())
            onView(withId(R.id.confirmation)).perform(scrollTo(), replaceText(password), hideIme())
            onView(withId(R.id.submit)).perform(scrollTo(), click())
            eventually {
                onView(withId(R.id.welcomeContinue)).check(matches(isDisplayed()))
                onView(withId(R.id.welcomeTitle)).check(matches(withText(containsString(displayName))))
            }
            val user = runBlocking { app.repository.users.findByUsername(username)!! }
            assertEquals(displayName, user.name)
            assertEquals(user.id, runBlocking { app.session.preferences.first().userId })
            // Rotating/recreating during onboarding must keep the personalized welcome usable.
            scenario.recreate()
            eventually {
                onView(withId(R.id.welcomeContinue)).check(matches(isDisplayed()))
                onView(withId(R.id.welcomeTitle)).check(matches(withText(containsString(displayName))))
            }
            onView(withId(R.id.welcomeContinue)).perform(click())
            eventually { onView(withId(R.id.greeting)).check(matches(withText(containsString(displayName)))) }
            onView(withId(R.id.welcomeContinue)).check(doesNotExist())
            assertTrue(runBlocking { app.repository.notesByUser(user.id).first().isEmpty() })

            onView(withId(R.id.profileFragment)).perform(click())
            onView(withId(R.id.animations)).perform(scrollTo())
            onView(withId(R.id.animations)).check(matches(isChecked()))
            onView(withId(R.id.animations)).perform(click())
            eventually {
                onView(withId(R.id.animations)).check(matches(isNotChecked()))
                assertFalse(runBlocking { app.session.preferences.first().animations })
            }
            scenario.recreate()
            eventually {
                scenario.onActivity { activity ->
                    assertTrue(activity.model.session.value.loaded)
                    assertFalse(activity.model.session.value.preferences.animations)
                    assertFalse(activity.animationsEnabled)
                }
            }
            onView(withId(R.id.profileFragment)).perform(click())
            onView(withId(R.id.animations)).perform(scrollTo())
            onView(withId(R.id.animations)).check(matches(isNotChecked()))
            onView(withId(R.id.logout)).perform(scrollTo(), click())
            onView(withId(android.R.id.button1)).perform(click())
            eventually { onView(withId(R.id.loginTab)).check(matches(isDisplayed())) }
            onView(withId(R.id.username)).perform(scrollTo(), replaceText(username), hideIme())
            onView(withId(R.id.password)).perform(scrollTo(), replaceText(password), hideIme())
            onView(withId(R.id.submit)).perform(scrollTo(), click())
            eventually { onView(withId(R.id.greeting)).check(matches(withText(containsString(displayName)))) }
            onView(withId(R.id.welcomeContinue)).check(doesNotExist())
            scenario.onActivity { activity -> assertFalse(activity.animationsEnabled) }
            assertEquals(user.id, runBlocking { app.session.preferences.first().userId })
        } catch (error: Throwable) {
            val screenshot = androidx.test.platform.app.InstrumentationRegistry.getInstrumentation().uiAutomation.takeScreenshot()
            java.io.File(app.getExternalFilesDir(null), "premium-failure.png").outputStream().use {
                screenshot.compress(android.graphics.Bitmap.CompressFormat.PNG, 100, it)
            }
            throw error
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

