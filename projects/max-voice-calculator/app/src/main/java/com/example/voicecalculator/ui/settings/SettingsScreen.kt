package com.example.voicecalculator.ui.settings

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.voicecalculator.R
import com.example.voicecalculator.data.AppSettings
import com.example.voicecalculator.ui.common.GlassCard
import com.example.voicecalculator.ui.common.maxChipColors
import com.example.voicecalculator.ui.theme.TextDim

@Composable
fun SettingsScreen(
    settings: AppSettings,
    onSettingsChange: ((AppSettings) -> AppSettings) -> Unit,
    onClearHistory: () -> Unit,
    onClearChat: () -> Unit,
    onAppLanguageChanged: (String) -> Unit
) {
    var showAbout by remember { mutableStateOf(false) }
    var confirmHistory by remember { mutableStateOf(false) }
    var confirmChat by remember { mutableStateOf(false) }

    Column(
        Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp)
    ) {
        Spacer(Modifier.height(10.dp))
        Text(stringResource(R.string.settings_title), style = MaterialTheme.typography.headlineSmall, color = MaterialTheme.colorScheme.onBackground)
        Spacer(Modifier.height(12.dp))

        GlassCard {
            OptionLabel(stringResource(R.string.app_language))
            ChoiceRow(
                options = listOf("system" to R.string.system_default, "kk" to R.string.kazakh, "ru" to R.string.russian, "en" to R.string.english),
                selected = settings.appLanguage
            ) { lang ->
                onSettingsChange { it.copy(appLanguage = lang) }
                onAppLanguageChanged(lang)
            }
        }
        Spacer(Modifier.height(10.dp))

        GlassCard {
            OptionLabel(stringResource(R.string.voice_language))
            ChoiceRow(
                options = listOf("auto" to R.string.auto, "kk" to R.string.kazakh, "ru" to R.string.russian, "en" to R.string.english),
                selected = settings.voiceLanguage
            ) { onSettingsChange { s -> s.copy(voiceLanguage = it) } }
        }
        Spacer(Modifier.height(10.dp))

        GlassCard {
            OptionLabel(stringResource(R.string.theme))
            ChoiceRow(
                options = listOf("system" to R.string.theme_system, "dark" to R.string.theme_dark, "light" to R.string.theme_light),
                selected = settings.theme
            ) { onSettingsChange { s -> s.copy(theme = it) } }
        }
        Spacer(Modifier.height(10.dp))

        GlassCard {
            SwitchRow(stringResource(R.string.voice_answers), settings.voiceAnswers) {
                onSettingsChange { s -> s.copy(voiceAnswers = it) }
            }
            SwitchRow(stringResource(R.string.haptics), settings.haptics) {
                onSettingsChange { s -> s.copy(haptics = it) }
            }
            SwitchRow(stringResource(R.string.on_device_speech), settings.preferOnDevice) {
                onSettingsChange { s -> s.copy(preferOnDevice = it) }
            }
        }
        Spacer(Modifier.height(10.dp))

        GlassCard {
            OptionLabel(stringResource(R.string.angle_mode))
            ChoiceRow(
                options = listOf("deg" to R.string.deg, "rad" to R.string.rad),
                selected = if (settings.angleDeg) "deg" else "rad"
            ) { deg -> onSettingsChange { s -> s.copy(angleDeg = deg == "deg") } }
            Spacer(Modifier.height(8.dp))
            OptionLabel(stringResource(R.string.decimal_precision, settings.precision))
            Slider(
                value = settings.precision.toFloat(),
                onValueChange = { v -> onSettingsChange { s -> s.copy(precision = v.toInt()) } },
                valueRange = 2f..14f,
                steps = 11
            )
            OptionLabel(stringResource(R.string.default_mode))
            ChoiceRow(
                options = listOf("standard" to R.string.mode_standard, "scientific" to R.string.mode_scientific),
                selected = settings.defaultMode
            ) { onSettingsChange { s -> s.copy(defaultMode = it) } }
        }
        Spacer(Modifier.height(10.dp))

        GlassCard {
            TextButton(onClick = { confirmHistory = true }) {
                Text(stringResource(R.string.clear_calc_history), color = MaterialTheme.colorScheme.error)
            }
            TextButton(onClick = { confirmChat = true }) {
                Text(stringResource(R.string.clear_chat_history), color = MaterialTheme.colorScheme.error)
            }
            TextButton(onClick = { showAbout = true }) {
                Text(stringResource(R.string.about))
            }
        }
        Spacer(Modifier.height(24.dp))
    }

    if (showAbout) {
        AlertDialog(
            onDismissRequest = { showAbout = false },
            title = { Text(stringResource(R.string.app_name)) },
            text = { Text(stringResource(R.string.about_text) + "\n\n" + stringResource(R.string.voice_credits),
                modifier = Modifier.verticalScroll(rememberScrollState())) },
            confirmButton = { TextButton(onClick = { showAbout = false }) { Text("OK") } }
        )
    }
    if (confirmHistory) {
        AlertDialog(
            onDismissRequest = { confirmHistory = false },
            title = { Text(stringResource(R.string.clear_history_confirm)) },
            confirmButton = {
                TextButton(onClick = { confirmHistory = false; onClearHistory() }) {
                    Text(stringResource(R.string.delete), color = MaterialTheme.colorScheme.error)
                }
            },
            dismissButton = { TextButton(onClick = { confirmHistory = false }) { Text(stringResource(R.string.clear)) } }
        )
    }
    if (confirmChat) {
        AlertDialog(
            onDismissRequest = { confirmChat = false },
            title = { Text(stringResource(R.string.clear_chat_history)) },
            confirmButton = {
                TextButton(onClick = { confirmChat = false; onClearChat() }) {
                    Text(stringResource(R.string.delete), color = MaterialTheme.colorScheme.error)
                }
            },
            dismissButton = { TextButton(onClick = { confirmChat = false }) { Text(stringResource(R.string.clear)) } }
        )
    }
}

@Composable
private fun OptionLabel(text: String) {
    Text(text, style = MaterialTheme.typography.labelLarge, color = TextDim)
}

@Composable
private fun ChoiceRow(
    options: List<Pair<String, Int>>,
    selected: String,
    map: (String) -> String = { it },
    onSelect: (String) -> Unit
) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        options.forEach { (value, res) ->
            val sel = map(selected) == value
            FilterChip(
                colors = maxChipColors(),
                selected = sel,
                onClick = { onSelect(value) },
                label = { Text(stringResource(res), fontSize = 11.sp) }
            )
        }
    }
}

@Composable
private fun SwitchRow(label: String, checked: Boolean, onChange: (Boolean) -> Unit) {
    Row(
        Modifier.fillMaxWidth().padding(vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(label, modifier = Modifier.weight(1f))
        Switch(checked = checked, onCheckedChange = onChange)
    }
}
