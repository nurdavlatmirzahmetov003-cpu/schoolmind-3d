package com.example.voicecalculator.ui.calculator

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.spring
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Forum
import androidx.compose.material.icons.filled.Functions
import androidx.compose.material.icons.filled.Save
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Speaker
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.voicecalculator.R
import com.example.voicecalculator.data.AppSettings
import com.example.voicecalculator.math.Evaluator
import com.example.voicecalculator.math.Formatter
import com.example.voicecalculator.math.MathErrorKind
import com.example.voicecalculator.math.MathException
import com.example.voicecalculator.ui.common.GlassCard
import com.example.voicecalculator.ui.common.KeyButton
import com.example.voicecalculator.ui.theme.TextDim

private data class Key(
    val label: String,
    val insert: String? = null,
    val action: String? = null,     // clear | back | equals | angle
    val accent: Boolean = false,
    val danger: Boolean = false,
    val small: Boolean = false
)

private val STD_KEYS: List<List<Key>> = listOf(
    listOf(Key("C", action = "clear", danger = true), Key("(", "("), Key(")", ")"), Key("÷", "÷")),
    listOf(Key("7", "7"), Key("8", "8"), Key("9", "9"), Key("×", "×")),
    listOf(Key("4", "4"), Key("5", "5"), Key("6", "6"), Key("−", "-")),
    listOf(Key("1", "1"), Key("2", "2"), Key("3", "3"), Key("+", "+")),
    listOf(Key("%", "%"), Key("0", "0"), Key(".", "."), Key("=", accent = true, action = "equals"))
)

private val SCI_KEYS: List<List<Key>> = listOf(
    listOf(Key("sin", "sin("), Key("cos", "cos("), Key("tan", "tan("), Key("ln", "ln("), Key("log", "log(")),
    listOf(Key("√", "sqrt("), Key("xʸ", "^"), Key("n!", "!"), Key("π", "π"), Key("e", "e")),
    listOf(Key("C", action = "clear", danger = true), Key("(", "("), Key(")", ")"), Key("⌫", action = "back", danger = true), Key("%", "%")),
    listOf(Key("7", "7"), Key("8", "8"), Key("9", "9"), Key("÷", "÷"), Key("mod", " mod ")),
    listOf(Key("4", "4"), Key("5", "5"), Key("6", "6"), Key("×", "×"), Key("x²", "^2")),
    listOf(Key("1", "1"), Key("2", "2"), Key("3", "3"), Key("−", "-"), Key("x³", "^3")),
    listOf(Key("0", "0"), Key(".", "."), Key("±", "-"), Key("+", "+"), Key("=", accent = true, action = "equals"))
)

@Composable
fun CalculatorScreen(
    settings: AppSettings,
    scientific: Boolean,
    onToggleScientific: (Boolean) -> Unit,
    onOpenChat: () -> Unit,
    onOpenSettings: () -> Unit,
    onOpenSolve: () -> Unit,
    onResult: (expression: String, result: String) -> Unit,
    speak: (String) -> Unit
) {
    var expression by rememberSaveable { mutableStateOf("") }
    var errorKey by remember { mutableStateOf<String?>(null) }
    var toast by remember { mutableStateOf<String?>(null) }
    val clipboard = LocalClipboardManager.current

    val angleMode = if (settings.angleDeg) Evaluator.AngleMode.DEG else Evaluator.AngleMode.RAD
    val cfg = Evaluator.Config(angleMode = angleMode, precision = settings.precision)

    val preview: String? = remember(expression) {
        if (expression.isBlank()) null else try {
            Formatter.format(Evaluator.evaluateExpression(expression, cfg))
        } catch (e: Exception) { null }
    }

    fun equals() {
        if (expression.isBlank()) return
        try {
            val value = Evaluator.evaluateExpression(expression, cfg)
            val formatted = Formatter.format(value, settings.precision)
            onResult(expression, formatted)
            expression = formatted
            errorKey = null
        } catch (e: MathException) {
            errorKey = when (e.kind) {
                MathErrorKind.DIVIDE_BY_ZERO -> "err_divide_by_zero"
                MathErrorKind.MODULO_BY_ZERO -> "err_modulo_by_zero"
                MathErrorKind.UNBALANCED_PARENS -> "err_unbalanced_parens"
                MathErrorKind.FACTORIAL_INVALID -> "err_factorial"
                MathErrorKind.TOO_LARGE, MathErrorKind.OVERFLOW -> "err_too_large"
                MathErrorKind.DOMAIN -> "err_domain"
                else -> "err_invalid_expression"
            }
        } catch (e: Exception) {
            errorKey = "err_invalid_expression"
        }
    }

    fun handle(key: Key) {
        errorKey = null
        when {
            key.action == "clear" -> expression = ""
            key.action == "back" -> expression = expression.dropLast(1)
            key.action == "equals" -> equals()
            key.insert != null -> expression += key.insert
        }
    }

    Column(
        Modifier
            .fillMaxSize()
            .padding(horizontal = 14.dp)
    ) {
        // ---- top bar ----
        Row(
            Modifier.fillMaxWidth().padding(vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("MAX", style = MaterialTheme.typography.titleLarge, color = MaterialTheme.colorScheme.primary)
            Spacer(Modifier.width(8.dp))
            TwoSegmentToggle(
                left = stringResource(R.string.mode_standard),
                right = stringResource(R.string.mode_scientific),
                rightSelected = scientific,
                onSelect = { onToggleScientific(it) }
            )
            Spacer(Modifier.weight(1f))
            IconButton(onClick = onOpenSolve) {
                Icon(Icons.Default.Functions, contentDescription = stringResource(R.string.nav_solve),
                    tint = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            IconButton(onClick = onOpenChat) {
                Icon(Icons.Filled.Forum, contentDescription = stringResource(R.string.nav_chat),
                    tint = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            IconButton(onClick = onOpenSettings) {
                Icon(Icons.Default.Settings, contentDescription = stringResource(R.string.nav_settings),
                    tint = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }

        // ---- display ----
        GlassCard(corner = 28.dp) {
            Text(
                text = if (expression.isBlank()) stringResource(R.string.expression_hint) else expression,
                style = MaterialTheme.typography.titleMedium,
                color = if (expression.isBlank()) TextDim else MaterialTheme.colorScheme.onSurface,
                maxLines = 3,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.fillMaxWidth().heightIn(min = 44.dp),
                textAlign = TextAlign.End
            )
            AnimatedContent(
                targetState = errorKey to preview,
                transitionSpec = {
                    (slideInVertically(spring(dampingRatio = 0.6f, stiffness = 300f)) { it / 3 } + fadeIn())
                        .togetherWith(fadeOut())
                },
                label = "result"
            ) { (err, value) ->
                Text(
                    text = when {
                        err != null -> stringResource(errorKeyRes(err))
                        value == null -> "0"
                        else -> value
                    },
                    fontSize = if ((value?.length ?: 2) > 12) 30.sp else 44.sp,
                    color = if (err != null) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurface,
                    textAlign = TextAlign.End,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.fillMaxWidth()
                )
            }
            if (errorKey == null && preview != null) {
                val copiedText = stringResource(R.string.copied)
                val savedText = stringResource(R.string.saved)
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                    TextButton(onClick = { clipboard.setText(AnnotatedString(preview)); toast = copiedText }) {
                        Icon(Icons.Default.ContentCopy, contentDescription = null, Modifier.size(16.dp))
                        Spacer(Modifier.width(4.dp))
                        Text(stringResource(R.string.copy), fontSize = 12.sp)
                    }
                    TextButton(onClick = { onResult(expression, preview); toast = savedText }) {
                        Icon(Icons.Default.Save, contentDescription = null, Modifier.size(16.dp))
                        Spacer(Modifier.width(4.dp))
                        Text(stringResource(R.string.save), fontSize = 12.sp)
                    }
                    TextButton(onClick = { speak(preview) }) {
                        Icon(Icons.Default.Speaker, contentDescription = null, Modifier.size(16.dp))
                        Spacer(Modifier.width(4.dp))
                        Text(stringResource(R.string.speak), fontSize = 12.sp)
                    }
                }
            }
        }

        toast?.let { t ->
            Text(
                t, style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.primary,
                modifier = Modifier.align(Alignment.CenterHorizontally).padding(2.dp)
            )
            LaunchedEffect(t) { kotlinx.coroutines.delay(1500); toast = null }
        }

        Spacer(Modifier.height(10.dp))

        // ---- keypad ----
        val layout = if (scientific) SCI_KEYS else STD_KEYS
        Column(verticalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
            layout.forEach { row ->
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                    row.forEach { k ->
                        KeyButton(
                            k.label,
                            Modifier.weight(1f),
                            accent = k.accent,
                            danger = k.danger,
                            haptics = settings.haptics,
                            aspect = if (scientific) 1.6f else 1.15f
                        ) { handle(k) }
                    }
                }
            }
        }
        Spacer(Modifier.height(10.dp))
    }
}

fun errorKeyRes(key: String): Int = when (key) {
    "err_divide_by_zero" -> R.string.err_divide_by_zero
    "err_modulo_by_zero" -> R.string.err_modulo_by_zero
    "err_unbalanced_parens" -> R.string.err_unbalanced_parens
    "err_factorial" -> R.string.err_factorial
    "err_too_large" -> R.string.err_too_large
    "err_domain" -> R.string.err_domain
    else -> R.string.err_invalid_expression
}

@Composable
fun TwoSegmentToggle(left: String, right: String, rightSelected: Boolean, onSelect: (Boolean) -> Unit) {
    Row(
        Modifier
            .clip(RoundedCornerShape(14.dp))
            .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f))
            .padding(3.dp)
    ) {
        SegmentText(left, selected = !rightSelected) { onSelect(false) }
        SegmentText(right, selected = rightSelected) { onSelect(true) }
    }
}

@Composable
fun SegmentText(text: String, selected: Boolean, onClick: () -> Unit) {
    TextButton(onClick = onClick, contentPadding = PaddingValues(horizontal = 12.dp, vertical = 2.dp)) {
        Text(
            text,
            fontSize = 12.sp,
            color = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}
