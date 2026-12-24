package com.example.voicecalculator.voice

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

/**
 * SpeechRecognizer lifecycle wrapper. Every listening session gets a BRAND-NEW
 * recognizer created after a short release interval — reusing or
 * instantly recreating instances makes the second session fail on many
 * devices (instant ERROR_NO_MATCH / silent results).
 */
class SpeechRecognizerManager(private val activity: Activity) {

    enum class MicState { IDLE, PREPARING, LISTENING, PROCESSING, RECOGNIZED, ERROR }

    data class VoiceUi(
        val state: MicState = MicState.IDLE,
        val partial: String = "",
        val recognized: String = "",
        val alternatives: List<String> = emptyList(),
        val language: String? = null,
        val errorKey: String? = null
    )

    private val _ui = MutableStateFlow(VoiceUi())
    val ui: StateFlow<VoiceUi> = _ui

    private val mainHandler = Handler(Looper.getMainLooper())
    private var recognizer: SpeechRecognizer? = null
    private var pendingStart: Runnable? = null
    private var session = 0

    val isAvailable: Boolean get() = SpeechRecognizer.isRecognitionAvailable(activity)

    fun startListening(languageSetting: String, preferOnDevice: Boolean, appLanguage: String = "system") {
        cancelPending()
        val currentSession = ++session
        if (!isAvailable) {
            _ui.value = VoiceUi(state = MicState.ERROR, errorKey = "err_speech_unavailable")
            return
        }
        // fresh session: destroy whatever is left from the previous one
        try { recognizer?.destroy() } catch (e: Exception) { }
        recognizer = null
        _ui.value = VoiceUi(state = MicState.PREPARING)

        val intent = buildIntent(languageSetting, preferOnDevice, appLanguage)
        val start = Runnable {
            pendingStart = null
            if (currentSession != session) return@Runnable
            val rec = try {
                SpeechRecognizer.createSpeechRecognizer(activity)
            } catch (e: Exception) { null }
            if (rec == null) {
                _ui.value = VoiceUi(state = MicState.ERROR, errorKey = "err_speech_unavailable")
                return@Runnable
            }
            rec.setRecognitionListener(createListener(currentSession, rec,
                VoiceLanguage.normalize(languageSetting) ?: VoiceLanguage.fallback(appLanguage, java.util.Locale.getDefault().language),
                languageSetting == "auto"))
            recognizer = rec
            try {
                rec.startListening(intent)
                _ui.value = _ui.value.copy(state = MicState.LISTENING)
            } catch (e: Exception) {
                try { rec.destroy() } catch (e2: Exception) { }
                recognizer = null
                _ui.value = VoiceUi(state = MicState.ERROR, errorKey = "err_speech_unavailable")
            }
        }
        pendingStart = start
        mainHandler.postDelayed(start, 400)
    }

    private fun buildIntent(languageSetting: String, preferOnDevice: Boolean, appLanguage: String): Intent =
        Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
            if (preferOnDevice) putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
            when (languageSetting) {
                "kk" -> putExtra(RecognizerIntent.EXTRA_LANGUAGE, "kk-KZ")
                "ru" -> putExtra(RecognizerIntent.EXTRA_LANGUAGE, "ru-RU")
                "en" -> putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-US")
                else -> {
                    // The recognizer still needs a usable starting locale. Do not force
                    // Russian for Kazakh/English devices on older Android versions.
                    val fallback = VoiceLanguage.fallback(appLanguage, java.util.Locale.getDefault().language)
                    putExtra(RecognizerIntent.EXTRA_LANGUAGE, when (fallback) {
                        "kk" -> "kk-KZ"
                        "en" -> "en-US"
                        else -> "ru-RU"
                    })
                    if (android.os.Build.VERSION.SDK_INT >= 34) {
                        putExtra(RecognizerIntent.EXTRA_ENABLE_LANGUAGE_DETECTION, true)
                        putStringArrayListExtra(RecognizerIntent.EXTRA_LANGUAGE_DETECTION_ALLOWED_LANGUAGES,
                            arrayListOf("kk-KZ", "ru-RU", "en-US"))
                    }
                }
            }
        }

    private fun cancelPending() {
        pendingStart?.let { mainHandler.removeCallbacks(it) }
        pendingStart = null
    }

    fun stopListening() {
        cancelPending()
        if (_ui.value.state == MicState.PREPARING) {
            _ui.value = VoiceUi()
        } else {
            try { recognizer?.stopListening() } catch (e: Exception) { }
        }
    }

    fun destroy() {
        session++
        cancelPending()
        try { recognizer?.destroy() } catch (e: Exception) { }
        recognizer = null
    }

    private fun createListener(id: Int, rec: SpeechRecognizer, initialLanguage: String, auto: Boolean) = object : RecognitionListener {
        private var spokenLanguage = initialLanguage
        private fun active() = id == session && recognizer === rec
        private fun finish() {
            if (!active()) return
            recognizer = null
            // Let the recognition service finish its callback before releasing it.
            mainHandler.postDelayed({ try { rec.destroy() } catch (_: Exception) { } }, 250)
        }
        override fun onReadyForSpeech(params: Bundle?) {
            if (!active()) return
            _ui.value = VoiceUi(state = MicState.LISTENING)
        }
        override fun onBeginningOfSpeech() {
            if (!active()) return
            _ui.value = _ui.value.copy(state = MicState.LISTENING)
        }
        override fun onRmsChanged(rmsdB: Float) { /* waveform is animated from partials */ }
        override fun onBufferReceived(buffer: ByteArray?) { }
        override fun onEndOfSpeech() {
            if (!active()) return
            _ui.value = _ui.value.copy(state = MicState.PROCESSING)
        }
        override fun onError(error: Int) {
            if (!active()) return
            val key = when (error) {
                SpeechRecognizer.ERROR_NO_MATCH -> "err_no_match"
                SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "err_speech_timeout"
                SpeechRecognizer.ERROR_RECOGNIZER_BUSY -> "err_recognizer_busy"
                SpeechRecognizer.ERROR_NETWORK_TIMEOUT, SpeechRecognizer.ERROR_NETWORK -> "err_network"
                SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "permission_needed"
                SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED,
                SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE -> "err_language_unsupported"
                else -> "err_client"
            }
            _ui.value = VoiceUi(state = MicState.ERROR, errorKey = key)
            // session is over — next tap builds a fresh recognizer
            finish()
        }
        override fun onResults(results: Bundle?) {
            if (!active()) return
            val list = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
            val best = list?.firstOrNull().orEmpty()
            _ui.value = if (best.isBlank()) {
                VoiceUi(state = MicState.ERROR, errorKey = "err_no_match")
            } else {
                VoiceUi(state = MicState.RECOGNIZED, recognized = best,
                    alternatives = list.orEmpty().filter { it.isNotBlank() }, language = spokenLanguage)
            }
            finish()
        }
        override fun onPartialResults(partialResults: Bundle?) {
            if (!active()) return
            val list = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
            val partial = list?.firstOrNull().orEmpty()
            if (partial.isNotBlank()) {
                _ui.value = _ui.value.copy(partial = partial, state = MicState.LISTENING)
            }
        }
        override fun onEvent(eventType: Int, params: Bundle?) { }
        override fun onLanguageDetection(results: Bundle) {
            if (!active() || !auto || android.os.Build.VERSION.SDK_INT < 34) return
            if (results.getInt(SpeechRecognizer.LANGUAGE_DETECTION_CONFIDENCE_LEVEL) >=
                SpeechRecognizer.LANGUAGE_DETECTION_CONFIDENCE_LEVEL_CONFIDENT) {
                VoiceLanguage.normalize(results.getString(SpeechRecognizer.DETECTED_LANGUAGE))?.let { spokenLanguage = it }
            }
        }
    }
}
