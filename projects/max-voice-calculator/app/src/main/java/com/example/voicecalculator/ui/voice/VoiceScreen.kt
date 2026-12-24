package com.example.voicecalculator.ui.voice

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.Save
import androidx.compose.material.icons.filled.Speaker
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.voicecalculator.R
import com.example.voicecalculator.data.AppSettings
import com.example.voicecalculator.ui.common.AccentGradient
import com.example.voicecalculator.ui.common.GlassCard
import com.example.voicecalculator.ui.common.maxChipColors
import com.example.voicecalculator.ui.common.Waveform
import com.example.voicecalculator.ui.theme.Cyan
import com.example.voicecalculator.ui.theme.TextDim
import com.example.voicecalculator.voice.SpeechRecognizerManager
import com.example.voicecalculator.voice.TtsManager
import androidx.compose.material.icons.filled.VolumeUp

@Composable
fun VoiceScreen(
    settings: AppSettings,
    voiceUi: SpeechRecognizerManager.VoiceUi,
    recognizedText: String,
    result: Triple<String, String, String>?,   // expression, result, question language
    speechStatus: TtsManager.Status,
    onStopSpeaking: () -> Unit,
    onStartListening: () -> Unit,
    onStopListening: () -> Unit,
    onCalculate: (String) -> Unit,
    onRecognizedTextChange: (String) -> Unit,
    onVoiceLanguageChange: (String) -> Unit,
    speak: (String, String, String) -> Unit,
    onSave: (String, String) -> Unit
) {
    val clipboard = LocalClipboardManager.current
    val keyboard = androidx.compose.ui.platform.LocalSoftwareKeyboardController.current
    val focus = androidx.compose.ui.platform.LocalFocusManager.current
    val speaking = speechStatus.phase == TtsManager.Phase.PREPARING || speechStatus.phase == TtsManager.Phase.SPEAKING
    val listening = voiceUi.state == SpeechRecognizerManager.MicState.LISTENING ||
            voiceUi.state == SpeechRecognizerManager.MicState.PREPARING

    Column(
        Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Spacer(Modifier.height(12.dp))
        Text(
            stringResource(R.string.nav_voice),
            style = MaterialTheme.typography.headlineSmall,
            color = MaterialTheme.colorScheme.onBackground
        )
        Text(
            stringResource(R.string.voice_examples),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(top = 4.dp, bottom = 10.dp)
        )

        // ---- language selector (fully tappable) ----
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf("auto", "kk", "ru", "en").forEach { code ->
                val label = when (code) {
                    "auto" -> stringResource(R.string.auto)
                    "kk" -> "ҚАЗ"
                    "ru" -> "РУС"
                    else -> "ENG"
                }
                FilterChip(
                    selected = settings.voiceLanguage == code,
                    onClick = { onVoiceLanguageChange(code) },
                    label = { Text(label) },
                    colors = maxChipColors()
                )
            }
        }

        Spacer(Modifier.height(18.dp))

        // ---- mic button with breathing ring ----
        Box(contentAlignment = Alignment.Center) {
            if (listening) {
                val infinite = rememberInfiniteTransition(label = "pulse")
                val scale by infinite.animateFloat(
                    initialValue = 1f, targetValue = 1.45f,
                    animationSpec = infiniteRepeatable(tween(1100), RepeatMode.Reverse),
                    label = "pulseScale"
                )
                val alpha by infinite.animateFloat(
                    initialValue = 0.45f, targetValue = 0.05f,
                    animationSpec = infiniteRepeatable(tween(1100), RepeatMode.Reverse),
                    label = "pulseAlpha"
                )
                Box(
                    Modifier
                        .size(120.dp)
                        .scale(scale)
                        .clip(CircleShape)
                        .background(Cyan.copy(alpha = alpha))
                )
            }
            val micScale by animateFloatAsState(
                targetValue = if (listening) 1.08f else 1f,
                animationSpec = spring(dampingRatio = Spring.DampingRatioMediumBouncy),
                label = "micScale"
            )
            FloatingActionButton(
                onClick = { if (listening) onStopListening() else onStartListening() },
                modifier = Modifier.size(96.dp).scale(micScale),
                shape = CircleShape,
                containerColor = if (listening) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.primary,
                contentColor = if (listening) MaterialTheme.colorScheme.onPrimary else com.example.voicecalculator.ui.theme.Navy0
            ) {
                Icon(
                    if (listening) Icons.Default.Stop else Icons.Default.Mic,
                    contentDescription = stringResource(if (listening) R.string.mic_processing else R.string.mic_idle_hint),
                    modifier = Modifier.size(40.dp)
                )
            }
        }

        Spacer(Modifier.height(12.dp))
        Waveform(active = listening, modifier = Modifier.height(56.dp))
        Spacer(Modifier.height(10.dp))

        // ---- status line ----
        Text(
            text = when (voiceUi.state) {
                SpeechRecognizerManager.MicState.IDLE -> stringResource(R.string.mic_idle_hint)
                SpeechRecognizerManager.MicState.PREPARING -> stringResource(R.string.mic_preparing)
                SpeechRecognizerManager.MicState.LISTENING -> stringResource(R.string.mic_listening)
                SpeechRecognizerManager.MicState.PROCESSING -> stringResource(R.string.mic_processing)
                SpeechRecognizerManager.MicState.RECOGNIZED -> stringResource(R.string.mic_recognized)
                SpeechRecognizerManager.MicState.ERROR ->
                    voiceUi.errorKey?.let { stringResource(errorRes(it)) } ?: stringResource(R.string.err_no_match)
            },
            style = MaterialTheme.typography.bodyMedium,
            color = if (voiceUi.state == SpeechRecognizerManager.MicState.ERROR) MaterialTheme.colorScheme.error
            else if (voiceUi.state == SpeechRecognizerManager.MicState.IDLE) TextDim
            else MaterialTheme.colorScheme.primary,
            textAlign = TextAlign.Center
        )

        // partial text while listening
        if (listening && voiceUi.partial.isNotBlank()) {
            Spacer(Modifier.height(10.dp))
            Text(voiceUi.partial, style = MaterialTheme.typography.titleMedium, textAlign = TextAlign.Center)
        }

        // Also available before recognition, for correction or a typed calculation.
                GlassCard(Modifier.padding(top = 14.dp)) {
                    Text(stringResource(R.string.recognized_hint), style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Spacer(Modifier.height(6.dp))
                    OutlinedTextField(
                        value = recognizedText,
                        onValueChange = onRecognizedTextChange,
                        modifier = Modifier.fillMaxWidth(),
                        placeholder = { Text(stringResource(R.string.expression_hint)) },
                        minLines = 1,
                        maxLines = 4
                    )
                    Button(
                        onClick = {
                            keyboard?.hide()
                            focus.clearFocus()
                            onCalculate(recognizedText)
                        },
                        enabled = recognizedText.isNotBlank() && !listening,
                        modifier = Modifier.align(Alignment.End).padding(top = 6.dp)
                    ) { Text(stringResource(R.string.recalculate)) }
                }

        // ---- answer card with gradient bar ----
        AnimatedContent(targetState = result, transitionSpec = { fadeIn().togetherWith(fadeOut()) }, label = "vres") { r ->
            if (r != null) {
                GlassCard(Modifier.padding(top = 14.dp)) {
                    Text(
                        stringResource(R.string.answer_language, when (r.third) {
                            "kk" -> "Қазақша"
                            "ru" -> "Русский"
                            else -> "English"
                        }),
                        style = MaterialTheme.typography.labelLarge,
                        color = MaterialTheme.colorScheme.primary
                    )
                    Spacer(Modifier.height(8.dp))
                    Text(
                        stringResource(R.string.mic_recognized) + ": " + recognizedText,
                        style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        r.first,
                        style = MaterialTheme.typography.bodyLarge,
                        color = MaterialTheme.colorScheme.onSurface,
                        textAlign = TextAlign.End,
                        modifier = Modifier.fillMaxWidth()
                    )
                    // gradient answer bar
                    Box(
                        Modifier
                            .fillMaxWidth()
                            .padding(vertical = 10.dp)
                            .height(3.dp)
                            .clip(RoundedCornerShape(2.dp))
                            .background(AccentGradient)
                    )
                    Text(
                        r.second,
                        fontSize = if (r.second.length > 14) 22.sp else 42.sp,
                        textAlign = TextAlign.End,
                        modifier = Modifier.fillMaxWidth(),
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                        TextButton(onClick = { clipboard.setText(AnnotatedString(r.second)) }) {
                            Icon(Icons.Default.ContentCopy, contentDescription = null, Modifier.size(16.dp))
                        }
                        TextButton(onClick = { if (speaking) onStopSpeaking() else speak(r.first, r.second, r.third) }) {
                            Icon(if (speaking) Icons.Default.Stop else Icons.Default.VolumeUp,
                                contentDescription = null, Modifier.size(20.dp))
                            Spacer(Modifier.width(6.dp))
                            Text(stringResource(if (speaking) R.string.speech_stop else R.string.speak))
                        }
                        TextButton(onClick = { onSave(r.first, r.second) }) {
                            Icon(Icons.Default.Save, contentDescription = null, Modifier.size(16.dp))
                        }
                    }
                    if (speechStatus.phase != TtsManager.Phase.IDLE) {
                        Text(
                            stringResource(when (speechStatus.phase) {
                                TtsManager.Phase.PREPARING -> R.string.speech_preparing
                                TtsManager.Phase.SPEAKING -> R.string.speech_speaking
                                else -> when (speechStatus.error) {
                                    "muted" -> R.string.speech_muted
                                    "focus" -> R.string.speech_busy
                                    else -> R.string.speech_failed
                                }
                            }),
                            style = MaterialTheme.typography.bodySmall,
                            color = if (speechStatus.phase == TtsManager.Phase.ERROR) MaterialTheme.colorScheme.error
                                else MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }
        Spacer(Modifier.height(20.dp))
    }
}

fun errorRes(key: String): Int = when (key) {
    "err_no_match" -> R.string.err_no_match
    "err_no_speech" -> R.string.err_no_speech
    "err_speech_timeout" -> R.string.err_speech_timeout
    "err_recognizer_busy" -> R.string.err_recognizer_busy
    "err_network" -> R.string.err_network
    "err_speech_unavailable" -> R.string.err_speech_unavailable
    "err_language_unsupported" -> R.string.err_language_unsupported
    "err_client" -> R.string.err_client
    "permission_needed" -> R.string.permission_needed
    else -> R.string.err_no_match
}
