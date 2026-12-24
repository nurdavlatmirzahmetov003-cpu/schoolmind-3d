package com.example.voicecalculator.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Calculate
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.Storage
import androidx.compose.material.icons.filled.Functions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import com.example.voicecalculator.R
import com.example.voicecalculator.data.AppSettings
import com.example.voicecalculator.data.SettingsRepository
import com.example.voicecalculator.ui.calculator.CalculatorScreen
import com.example.voicecalculator.ui.chat.ChatScreen
import com.example.voicecalculator.ui.history.HistoryScreen
import com.example.voicecalculator.ui.numsys.NumberSystemsScreen
import com.example.voicecalculator.ui.settings.SettingsScreen
import com.example.voicecalculator.ui.solve.SolveScreen
import com.example.voicecalculator.ui.voice.VoiceScreen
import com.example.voicecalculator.ui.common.AmbientBackground
import com.example.voicecalculator.voice.SpeechRecognizerManager
import com.example.voicecalculator.voice.VoiceParser
import com.example.voicecalculator.voice.VoiceLanguage
import kotlinx.coroutines.launch

@Composable
fun MaxApp(settings: AppSettings, settingsRepo: SettingsRepository) {
    val scope = rememberCoroutineScope()
    // long-lived lambdas (recognizer collector) must always see the latest settings,
    // otherwise a changed voice language is ignored and the old one is used for parsing
    val currentSettings by rememberUpdatedState(settings)
    var screen by rememberSaveable { mutableStateOf("calc") }
    var scientific by rememberSaveable { mutableStateOf(settings.defaultMode == "scientific") }

    var voiceUi by remember { mutableStateOf(SpeechRecognizerManager.VoiceUi()) }
    var recognizedText by rememberSaveable { mutableStateOf("") }
    var voiceResult by remember { mutableStateOf<Triple<String, String, String>?>(null) } // expr, result, language
    var sysPrefill by remember { mutableStateOf<Pair<Int, String>?>(null) }

    var historyItems by remember { mutableStateOf<List<com.example.voicecalculator.data.HistoryItem>>(emptyList()) }
    var historyQuery by rememberSaveable { mutableStateOf("") }
    var filterMode by rememberSaveable { mutableStateOf<String?>(null) }
    var chatMessages by remember { mutableStateOf<List<com.example.voicecalculator.data.ChatMessage>>(emptyList()) }

    // Managers (permission gate keeps recognizer created only after grant)
    val context = androidx.compose.ui.platform.LocalContext.current
    var micGranted by remember { mutableStateOf(false) }
    var pendingStart by remember { mutableStateOf(false) }
    val permissionLauncher = androidx.activity.compose.rememberLauncherForActivityResult(
        androidx.activity.result.contract.ActivityResultContracts.RequestPermission()
    ) { granted ->
        micGranted = granted
        pendingStart = granted // start listening automatically once permission is granted
    }

    val micManager = remember(micGranted) {
        if (micGranted) SpeechRecognizerManager(context as android.app.Activity) else null
    }
    val tts = remember { com.example.voicecalculator.voice.TtsManager(context as android.app.Activity) }
    val speechStatus by tts.status.collectAsState()
    val snackbar = remember { SnackbarHostState() }
    val speechErrorMessage = when (speechStatus.error) {
        "muted" -> stringResource(R.string.speech_muted)
        "focus" -> stringResource(R.string.speech_busy)
        "playback" -> stringResource(R.string.speech_failed)
        else -> null
    }
    LaunchedEffect(speechErrorMessage) {
        speechErrorMessage?.let { snackbar.showSnackbar(it) }
    }
    val db = remember { com.example.voicecalculator.data.AppDatabase.get(context) }
    val historyDao = remember { db.historyDao() }
    val chatDao = remember { db.chatDao() }

    // Voice pipeline: auto-start listening right after the permission dialog is accepted
    LaunchedEffect(micGranted, pendingStart) {
        if (micGranted && pendingStart) {
            pendingStart = false
            micManager?.startListening(currentSettings.voiceLanguage, currentSettings.preferOnDevice, currentSettings.appLanguage)
        }
    }

    // observe history
    val fm = filterMode
    LaunchedEffect(historyQuery, fm) {
        val flow = when {
            historyQuery.isNotBlank() -> historyDao.search(historyQuery)
            fm != null -> historyDao.byMode(fm)
            else -> historyDao.all()
        }
        flow.collect { historyItems = it }
    }
    LaunchedEffect(Unit) {
        chatDao.all().collect { chatMessages = it }
    }

    DisposableEffect(micManager) {
        onDispose {
            micManager?.destroy()
        }
    }
    DisposableEffect(tts) { onDispose { tts.destroy() } }

    val lifecycleOwner = androidx.lifecycle.compose.LocalLifecycleOwner.current
    DisposableEffect(lifecycleOwner, tts) {
        val observer = androidx.lifecycle.LifecycleEventObserver { _, event ->
            if (event == androidx.lifecycle.Lifecycle.Event.ON_STOP) tts.stopNow()
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    fun speakAnswer(value: String, questionLanguage: String? = null, expression: String? = null, force: Boolean = false) {
        if (!force && !currentSettings.voiceAnswers) return
        // answer in the language the question was asked in; typed input uses app language
        val language = questionLanguage ?: VoiceLanguage.fallback(currentSettings.appLanguage, java.util.Locale.getDefault().language)
        tts.speakAnswer(value, language, expression)
    }

    fun notUnderstoodError(lang: String): String = when (lang) {
        "kk" -> "Түсінбедім. Мысалы: «он қосу бес»"
        "ru" -> "Не понял. Например: «десять плюс пять»"
        else -> "Didn't get it. Try: “ten plus five”"
    }

    fun mathErrorText(kind: com.example.voicecalculator.math.MathErrorKind?, lang: String): String {
        return when (lang) {
            "kk" -> when (kind) {
                com.example.voicecalculator.math.MathErrorKind.DIVIDE_BY_ZERO -> "Нөлге бөлуге болмайды"
                com.example.voicecalculator.math.MathErrorKind.MODULO_BY_ZERO -> "Нөлге модул есептелмейді"
                com.example.voicecalculator.math.MathErrorKind.FACTORIAL_INVALID -> "Факториал теріс емес бүтін сан қажет"
                com.example.voicecalculator.math.MathErrorKind.DOMAIN -> "Математикалық облыстан шықты (мыс. √теріс)"
                com.example.voicecalculator.math.MathErrorKind.TOO_LARGE,
                com.example.voicecalculator.math.MathErrorKind.OVERFLOW -> "Мән тым үлкен"
                com.example.voicecalculator.math.MathErrorKind.UNBALANCED_PARENS -> "Жақшалар жабылмаған"
                else -> "Өрнек дұрыс емес"
            }
            "ru" -> when (kind) {
                com.example.voicecalculator.math.MathErrorKind.DIVIDE_BY_ZERO -> "Деление на ноль недопустимо"
                com.example.voicecalculator.math.MathErrorKind.MODULO_BY_ZERO -> "Остаток по модулю нуля недопустим"
                com.example.voicecalculator.math.MathErrorKind.FACTORIAL_INVALID -> "Факториал требует неотрицательное целое"
                com.example.voicecalculator.math.MathErrorKind.DOMAIN -> "Вне области определения (например √отрицательного)"
                com.example.voicecalculator.math.MathErrorKind.TOO_LARGE,
                com.example.voicecalculator.math.MathErrorKind.OVERFLOW -> "Значение слишком большое"
                com.example.voicecalculator.math.MathErrorKind.UNBALANCED_PARENS -> "Незакрытые скобки"
                else -> "Некорректное выражение"
            }
            else -> when (kind) {
                com.example.voicecalculator.math.MathErrorKind.DIVIDE_BY_ZERO -> "Division by zero is not allowed"
                com.example.voicecalculator.math.MathErrorKind.MODULO_BY_ZERO -> "Modulo by zero is not allowed"
                com.example.voicecalculator.math.MathErrorKind.FACTORIAL_INVALID -> "Factorial needs a non-negative integer"
                com.example.voicecalculator.math.MathErrorKind.DOMAIN -> "Math domain error (e.g. √negative)"
                com.example.voicecalculator.math.MathErrorKind.TOO_LARGE,
                com.example.voicecalculator.math.MathErrorKind.OVERFLOW -> "Value too large"
                com.example.voicecalculator.math.MathErrorKind.UNBALANCED_PARENS -> "Unbalanced parentheses"
                else -> "Invalid expression"
            }
        }
    }

    fun saveHistory(input: String, expression: String, result: String, mode: String, language: String) {
        scope.launch {
            historyDao.insert(
                com.example.voicecalculator.data.HistoryItem(
                    input = input, expression = expression, result = result,
                    mode = mode, language = language,
                    timestamp = System.currentTimeMillis()
                )
            )
        }
    }

    fun processVoice(text: String, alternatives: List<String> = listOf(text), detectedLanguage: String? = null) {
        // Try the selected/detected language first; if it fails to understand the
        // phrase, retry the other languages so a Kazakh phrase is never answered
        // with a Russian "not understood" and vice versa.
        val primary = VoiceLanguage.resolve(text, currentSettings.voiceLanguage, detectedLanguage,
            currentSettings.appLanguage, java.util.Locale.getDefault().language)
        val attemptOrder = listOf(primary, "kk", "ru", "en").distinct()
        var chosenText = text
        var parsed = VoiceParser.parse(text, attemptOrder.first())
        for (candidate in (listOf(text) + alternatives).distinct()) {
            for (lang in attemptOrder) {
                val alt = VoiceParser.parse(candidate, lang)
                if (alt.intent != null) {
                    parsed = alt
                    chosenText = candidate
                    break
                }
            }
            if (parsed.intent != null) break
        }
        recognizedText = chosenText
        when (val intent = parsed.intent) {
            is VoiceParser.Intent.Expression -> {
                try {
                    val value = com.example.voicecalculator.math.Evaluator.evaluateExpression(
                        intent.expression,
                        com.example.voicecalculator.math.Evaluator.Config(
                            angleMode = if (currentSettings.angleDeg) com.example.voicecalculator.math.Evaluator.AngleMode.DEG
                            else com.example.voicecalculator.math.Evaluator.AngleMode.RAD,
                            precision = currentSettings.precision
                        )
                    )
                    val formatted = com.example.voicecalculator.math.Formatter.format(value, currentSettings.precision)
                    voiceResult = Triple(intent.expression, formatted, parsed.language)
                    speakAnswer(formatted, parsed.language, intent.expression)
                    saveHistory(chosenText, intent.expression, formatted, "voice", parsed.language)
                } catch (e: com.example.voicecalculator.math.MathException) {
                    val msg = mathErrorText(e.kind, parsed.language)
                    voiceResult = Triple(intent.expression, msg, parsed.language)
                    speakAnswer(msg, parsed.language)
                } catch (e: Exception) {
                    val msg = mathErrorText(null, parsed.language)
                    voiceResult = Triple(intent.expression, msg, parsed.language)
                    speakAnswer(msg, parsed.language)
                }
            }
            is VoiceParser.Intent.Convert -> {
                val result = com.example.voicecalculator.numbersystem.NumberSystems.convert(
                    intent.number, intent.fromBase, intent.toBase
                )
                sysPrefill = intent.fromBase to intent.number
                screen = "sys"
                // The displayed conversion may contain hex letters. Speak its exact
                // decimal value, not an error or a different base's interpretation.
                speakAnswer(com.example.voicecalculator.numbersystem.NumberSystems.convert(result, intent.toBase, 10), parsed.language)
                saveHistory(
                    chosenText,
                    "${intent.number}${com.example.voicecalculator.numbersystem.NumberSystems.baseTag(intent.fromBase)} → " +
                        com.example.voicecalculator.numbersystem.NumberSystems.name(intent.toBase),
                    result, "base", parsed.language
                )
            }
            is VoiceParser.Intent.BaseArithmetic -> {
                val ns = com.example.voicecalculator.numbersystem.NumberSystems
                val result = ns.arithmetic(intent.operands[0], intent.operands[1], intent.op, intent.base)
                val decimal = ns.convert(result, intent.base, 10)
                voiceResult = Triple(
                    "${intent.operands[0]} ${intent.op} ${intent.operands[1]} (${ns.name(intent.base)}) = $result",
                    decimal, parsed.language
                )
                speakAnswer(decimal, parsed.language)
                saveHistory(chosenText, "${intent.operands[0]} ${intent.op} ${intent.operands[1]}", result, "base", parsed.language)
            }
            null -> {
                // could not understand in ANY language: give spoken + written feedback
                val msg = notUnderstoodError(parsed.language)
                voiceResult = Triple(chosenText, msg, parsed.language)
                speakAnswer(msg, parsed.language)
            }
        }
    }

    val micPermission = android.Manifest.permission.RECORD_AUDIO

    // Voice events -> UI state; a new listening session clears the previous answer
    LaunchedEffect(micGranted) {
        micManager?.ui?.collect { v ->
            voiceUi = v
            when (v.state) {
                SpeechRecognizerManager.MicState.PREPARING, SpeechRecognizerManager.MicState.LISTENING -> {
                    if (voiceResult != null || recognizedText.isNotEmpty()) {
                        voiceResult = null
                        recognizedText = ""
                    }
                }
                SpeechRecognizerManager.MicState.RECOGNIZED -> {
                    if (v.recognized.isNotBlank()) {
                        recognizedText = v.recognized
                        processVoice(v.recognized, v.alternatives, v.language)
                    }
                }
                else -> { }
            }
        }
    }

    fun requestMic() {
        tts.stopNow() // never let the mic hear the previous spoken answer
        if (micGranted) {
            micManager?.startListening(currentSettings.voiceLanguage, currentSettings.preferOnDevice, currentSettings.appLanguage)
        } else {
            permissionLauncher.launch(micPermission)
        }
    }

    AmbientBackground {
        Scaffold(
            snackbarHost = { SnackbarHost(snackbar) },
            containerColor = androidx.compose.ui.graphics.Color.Transparent,
            // without this, plain Texts outside cards inherit the platform default (black)
            contentColor = MaterialTheme.colorScheme.onBackground,
            bottomBar = {
                NavigationBar(containerColor = com.example.voicecalculator.ui.theme.SurfaceGlass) {
                    listOf(
                        "calc" to Triple(Icons.Default.Calculate, R.string.nav_calculator, R.string.nav_calculator),
                        "voice" to Triple(Icons.Default.Mic, R.string.nav_voice, R.string.nav_voice),
                        "sys" to Triple(Icons.Default.Storage, R.string.nav_systems, R.string.nav_systems),
                        "solve" to Triple(Icons.Default.Functions, R.string.nav_solve, R.string.nav_solve),
                        "history" to Triple(Icons.Default.History, R.string.nav_history, R.string.nav_history)
                    ).forEach { (route, icons) ->
                        NavigationBarItem(
                            selected = screen == route,
                            onClick = { screen = route },
                            icon = { Icon(icons.first, contentDescription = null) },
                            label = { Text(stringResource(icons.second)) },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = MaterialTheme.colorScheme.primary,
                                selectedTextColor = MaterialTheme.colorScheme.primary,
                                unselectedIconColor = com.example.voicecalculator.ui.theme.TextDim,
                                unselectedTextColor = com.example.voicecalculator.ui.theme.TextDim,
                                indicatorColor = MaterialTheme.colorScheme.primary.copy(alpha = 0.18f)
                            )
                        )
                    }
                }
            }
        ) { padding ->
            Box(Modifier.padding(padding)) {
                when (screen) {
                    "voice" -> VoiceScreen(
                        settings = settings,
                        voiceUi = voiceUi,
                        recognizedText = recognizedText,
                        result = voiceResult,
                        speechStatus = speechStatus,
                        onStopSpeaking = { tts.stopNow() },
                        onStartListening = { requestMic() },
                        onStopListening = { micManager?.stopListening() },
                        onCalculate = { text -> processVoice(text) },
                        onRecognizedTextChange = { recognizedText = it },
                        onVoiceLanguageChange = { code ->
                            tts.stopNow()
                            micManager?.destroy()
                            voiceUi = SpeechRecognizerManager.VoiceUi()
                            scope.launch { settingsRepo.update { it.copy(voiceLanguage = code) } }
                        },
                        speak = { expr, value, lang -> speakAnswer(value, lang, expr, force = true) },
                        onSave = { expr, res -> saveHistory(recognizedText, expr, res, "voice", settings.voiceLanguage) }
                    )
                    "sys" -> NumberSystemsScreen(prefill = sysPrefill, onConsumed = { sysPrefill = null })
                    "solve" -> SolveScreen()
                    "history" -> HistoryScreen(
                        items = historyItems,
                        query = historyQuery,
                        onQueryChange = { historyQuery = it },
                        filterMode = filterMode,
                        onFilterModeChange = { filterMode = it },
                        onToggleFavorite = { item ->
                            scope.launch { historyDao.update(item.copy(favorite = !item.favorite)) }
                        },
                        onDelete = { item ->
                            scope.launch { historyDao.delete(item) }
                        },
                        onClearAll = { scope.launch { historyDao.clearAll() } },
                        onReuse = { item -> screen = "calc" }
                    )
                    "settings" -> SettingsScreen(
                        settings = settings,
                        onSettingsChange = { transform -> scope.launch { settingsRepo.update(transform) } },
                        onClearHistory = { scope.launch { historyDao.clearAll() } },
                        onClearChat = { scope.launch { chatDao.clearAll() } },
                        onAppLanguageChanged = { lang ->
                            com.example.voicecalculator.AppLocale.save(context, lang)
                            (context as? android.app.Activity)?.recreate()
                        }
                    )
                    "chat" -> ChatScreen(
                        messages = chatMessages,
                        onSend = { q ->
                            scope.launch {
                                chatDao.insert(
                                    com.example.voicecalculator.data.ChatMessage(
                                        role = "user", text = q, timestamp = System.currentTimeMillis()
                                    )
                                )
                                val answer = com.example.voicecalculator.chat.LocalAssistant.answer(q)
                                chatDao.insert(
                                    com.example.voicecalculator.data.ChatMessage(
                                        role = "assistant", text = answer, timestamp = System.currentTimeMillis()
                                    )
                                )
                            }
                        },
                        onClear = { scope.launch { chatDao.clearAll() } }
                    )
                    else -> CalculatorScreen(
                        settings = settings,
                        scientific = scientific,
                        onToggleScientific = { scientific = it },
                        onOpenChat = { screen = "chat" },
                        onOpenSettings = { screen = "settings" },
                        onOpenSolve = { screen = "solve" },
                        onResult = { expr, res ->
                            saveHistory("", expr, res, "std", "manual")
                            if (settings.voiceAnswers) speakAnswer(res, expression = expr)
                        },
                        speak = { speakAnswer(it, force = true) }
                    )
                }
            }
        }
    }
}

private fun errorText(appLanguage: String, e: Exception): String = when (appLanguage) {
    "kk" -> "Қате: өрнекті есептеу мүмкін болмады"
    "ru" -> "Ошибка: не удалось вычислить выражение"
    else -> "Error: could not evaluate the expression"
}
