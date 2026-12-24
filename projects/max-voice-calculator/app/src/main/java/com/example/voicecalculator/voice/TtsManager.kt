package com.example.voicecalculator.voice

import android.app.Activity
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import android.os.Build
import android.os.Handler
import android.os.Looper
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import java.io.ByteArrayOutputStream

/** Offline calculator speech: no installed TTS engine, voice pack, API key or network. */
class TtsManager(activity: Activity) {
    enum class Phase { IDLE, PREPARING, SPEAKING, ERROR }
    data class Status(val phase: Phase = Phase.IDLE, val error: String? = null)

    private val context = activity.applicationContext
    private val audioManager = context.getSystemService(AudioManager::class.java)
    private val handler = Handler(Looper.getMainLooper())
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val mutableStatus = MutableStateFlow(Status())
    val status: StateFlow<Status> = mutableStatus
    private var loadJob: Job? = null
    private var track: AudioTrack? = null
    private var generation = 0L
    private var closed = false
    private var focusRequest: AudioFocusRequest? = null
    private var watchdog: Runnable? = null
    private val attributes = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_MEDIA)
        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()
    private val focusListener = AudioManager.OnAudioFocusChangeListener { change ->
        if (change == AudioManager.AUDIOFOCUS_LOSS || change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) stopNow()
    }

    /** Call from the main thread. A new answer replaces any pending/playing answer. */
    fun speakAnswer(value: String, language: String, expression: String? = null) {
        if (closed) return
        stopNow()
        if (audioManager.getStreamVolume(AudioManager.STREAM_MUSIC) == 0) {
            mutableStatus.value = Status(Phase.ERROR, "muted")
            return
        }
        val request = generation
        mutableStatus.value = Status(Phase.PREPARING)
        loadJob = scope.launch {
            try {
                val plan = SpeechPlan.answer(value, language, expression)
                val pcm = withContext(Dispatchers.IO) {
                    val bytes = ByteArrayOutputStream()
                    for (clip in plan.clips) {
                        ensureActive()
                        context.assets.open("speech/${plan.language}/$clip.pcm").use { it.copyTo(bytes) }
                    }
                    bytes.toByteArray()
                }
                if (closed || request != generation) return@launch
                require(pcm.isNotEmpty() && pcm.size % 2 == 0)
                if (!requestFocus()) {
                    mutableStatus.value = Status(Phase.ERROR, "focus")
                    return@launch
                }
                val player = AudioTrack.Builder().setAudioAttributes(attributes)
                    .setAudioFormat(AudioFormat.Builder().setSampleRate(22050)
                        .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                        .setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
                    .setTransferMode(AudioTrack.MODE_STATIC).setBufferSizeInBytes(pcm.size).build()
                track = player
                check(player.state != AudioTrack.STATE_UNINITIALIZED)
                check(player.write(pcm, 0, pcm.size) == pcm.size)
                check(player.state == AudioTrack.STATE_INITIALIZED)
                player.setPlaybackPositionUpdateListener(object : AudioTrack.OnPlaybackPositionUpdateListener {
                    override fun onMarkerReached(audioTrack: AudioTrack) {
                        if (request == generation) stopNow()
                    }
                    override fun onPeriodicNotification(audioTrack: AudioTrack) = Unit
                }, handler)
                check(player.setNotificationMarkerPosition(pcm.size / 2) == AudioTrack.SUCCESS)
                player.play()
                mutableStatus.value = Status(Phase.SPEAKING)
                val done = Runnable { if (request == generation) stopNow() }
                watchdog = done
                handler.postDelayed(done, pcm.size.toLong() * 1000 / 44100 + 1500)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                if (request == generation) {
                    stopNow()
                    mutableStatus.value = Status(Phase.ERROR, "playback")
                }
            }
        }
    }

    @Suppress("DEPRECATION")
    private fun requestFocus(): Boolean {
        val result = if (Build.VERSION.SDK_INT >= 26) {
            val request = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
                .setAudioAttributes(attributes).setOnAudioFocusChangeListener(focusListener, handler).build()
            focusRequest = request
            audioManager.requestAudioFocus(request)
        } else audioManager.requestAudioFocus(focusListener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
        return result == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
    }

    /** Cancels loading too, so a late answer can never start after the microphone. */
    @Suppress("DEPRECATION")
    fun stopNow() {
        generation++
        loadJob?.cancel()
        loadJob = null
        watchdog?.let(handler::removeCallbacks)
        watchdog = null
        val old = track
        track = null
        try { old?.pause() } catch (_: Exception) { }
        try { old?.flush() } catch (_: Exception) { }
        try { old?.release() } catch (_: Exception) { }
        if (Build.VERSION.SDK_INT >= 26) focusRequest?.let { audioManager.abandonAudioFocusRequest(it) }
        else audioManager.abandonAudioFocus(focusListener)
        focusRequest = null
        mutableStatus.value = Status()
    }

    fun destroy() {
        closed = true
        stopNow()
        scope.cancel()
    }
}
