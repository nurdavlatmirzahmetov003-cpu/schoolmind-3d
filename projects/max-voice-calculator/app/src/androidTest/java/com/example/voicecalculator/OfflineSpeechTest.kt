package com.example.voicecalculator

import android.media.AudioManager
import android.os.SystemClock
import android.os.Bundle
import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.core.app.ActivityScenario
import androidx.test.platform.app.InstrumentationRegistry
import com.example.voicecalculator.data.SettingsRepository
import com.example.voicecalculator.voice.TtsManager
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.flow.first
import org.junit.Assert.*
import org.junit.Test

/** Exercises real AudioTrack playback on Android, with no TextToSpeech engine. */
class OfflineSpeechTest {
    private fun node(predicate: (AccessibilityNodeInfo) -> Boolean): AccessibilityNodeInfo? {
        fun walk(n: AccessibilityNodeInfo): AccessibilityNodeInfo? {
            if (predicate(n)) return n
            for (i in 0 until n.childCount) n.getChild(i)?.let { walk(it)?.let { found -> return found } }
            return null
        }
        return InstrumentationRegistry.getInstrumentation().uiAutomation.rootInActiveWindow?.let { walk(it) }
    }

    private fun awaitNode(predicate: (AccessibilityNodeInfo) -> Boolean): AccessibilityNodeInfo {
        val deadline = SystemClock.uptimeMillis() + 8000
        while (SystemClock.uptimeMillis() < deadline) {
            node(predicate)?.let { return it }
            SystemClock.sleep(100)
        }
        throw AssertionError("Expected UI element was not found")
    }

    private fun clickText(text: String) {
        var item: AccessibilityNodeInfo? = awaitNode { it.text?.toString() == text }
        while (item != null) {
            if (item.isClickable) {
                assertTrue("Could not click $text", item.performAction(AccessibilityNodeInfo.ACTION_CLICK))
                return
            }
            item = item.parent
        }
        fail("No clickable parent for $text")
    }

    @Test fun voiceScreenUsesSelectedLanguageAndSpeaksActualCalculatedAnswer() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val repository = SettingsRepository(context)
        val original = runBlocking { repository.settings.first() }
        val audio = context.getSystemService(AudioManager::class.java)
        val originalVolume = audio.getStreamVolume(AudioManager.STREAM_MUSIC)
        runBlocking { repository.update { it.copy(voiceAnswers = true) } }
        audio.setStreamVolume(AudioManager.STREAM_MUSIC, 5.coerceAtMost(audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC)), 0)
        try {
            ActivityScenario.launch(MainActivity::class.java).use { scenario ->
                var voiceLabel = ""
                var calculate = ""
                var answerCaption = ""
                scenario.onActivity {
                    voiceLabel = it.getString(R.string.nav_voice)
                    calculate = it.getString(R.string.recalculate)
                    answerCaption = it.getString(R.string.answer_language, "%s")
                }
                clickText(voiceLabel)
                for ((chip, language) in listOf("ҚАЗ" to "Қазақша", "РУС" to "Русский", "ENG" to "English")) {
                    clickText(chip)
                    SystemClock.sleep(300)
                    val field = awaitNode { it.isEditable }
                    assertTrue(field.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, Bundle().apply {
                        putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, "8 + 10")
                    }))
                    clickText(calculate)
                    awaitNode { it.text?.toString() == answerCaption.format(language) }
                    awaitNode { it.text?.toString() == "18" }
                    val until = SystemClock.uptimeMillis() + 5000
                    while (!audio.isMusicActive && SystemClock.uptimeMillis() < until) SystemClock.sleep(25)
                    assertTrue("The voice screen did not play $language", audio.isMusicActive)
                }
            }
        } finally {
            runBlocking { repository.update { original } }
            audio.setStreamVolume(AudioManager.STREAM_MUSIC, originalVolume, 0)
        }
    }

    private fun waitFor(manager: TtsManager, expected: TtsManager.Phase, timeout: Long = 8000) {
        val until = SystemClock.uptimeMillis() + timeout
        while (SystemClock.uptimeMillis() < until) {
            val state = manager.status.value
            assertNotEquals("Audio error: ${state.error}", TtsManager.Phase.ERROR, state.phase)
            if (state.phase == expected) return
            SystemClock.sleep(25)
        }
        fail("Expected $expected, got ${manager.status.value}")
    }

    @Test fun playsEachLanguageAndCanRepeatCancelAndReplaceAnswers() {
        ActivityScenario.launch(MainActivity::class.java).use { scenario ->
            lateinit var manager: TtsManager
            lateinit var audio: AudioManager
            var originalVolume = 0
            scenario.onActivity { activity ->
                audio = activity.getSystemService(AudioManager::class.java)
                originalVolume = audio.getStreamVolume(AudioManager.STREAM_MUSIC)
                audio.setStreamVolume(AudioManager.STREAM_MUSIC, 5.coerceAtMost(audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC)), 0)
                manager = TtsManager(activity)
            }
            try {
                for (language in listOf("kk", "ru", "en", "kk")) {
                    scenario.onActivity { manager.speakAnswer("18", language, "8 + 10") }
                    waitFor(manager, TtsManager.Phase.SPEAKING)
                    SystemClock.sleep(300)
                    assertTrue("No active media playback for $language", audio.isMusicActive)
                    waitFor(manager, TtsManager.Phase.IDLE, 20000)
                }
                // Immediate cancellation while assets may still be loading.
                scenario.onActivity {
                    manager.speakAnswer("123456789.012345", "kk")
                    manager.stopNow()
                }
                SystemClock.sleep(500)
                assertEquals(TtsManager.Phase.IDLE, manager.status.value.phase)
                // Replacing requests must not replay the superseded answer.
                scenario.onActivity {
                    manager.speakAnswer("123456789", "ru")
                    manager.speakAnswer("9", "en", "sqrt(81)")
                }
                waitFor(manager, TtsManager.Phase.SPEAKING)
                waitFor(manager, TtsManager.Phase.IDLE, 15000)
                scenario.onActivity {
                    audio.setStreamVolume(AudioManager.STREAM_MUSIC, 0, 0)
                    manager.speakAnswer("18", "kk")
                }
                assertEquals("muted", manager.status.value.error)
            } finally {
                scenario.onActivity {
                    manager.destroy()
                    audio.setStreamVolume(AudioManager.STREAM_MUSIC, originalVolume, 0)
                }
            }
        }
    }
}
