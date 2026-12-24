package com.example.voicecalculator

import android.content.Context
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.lifecycle.lifecycleScope
import com.example.voicecalculator.data.AppSettings
import com.example.voicecalculator.data.SettingsRepository
import com.example.voicecalculator.ui.MaxApp
import com.example.voicecalculator.ui.theme.MaxTheme
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {

    val settingsRepo by lazy { SettingsRepository(this) }

    override fun attachBaseContext(newBase: Context) {
        super.attachBaseContext(AppLocale.wrap(newBase))
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val settings = MutableStateFlow(AppSettings())
        lifecycleScope.launch {
            settingsRepo.settings.collect { settings.value = it }
        }
        setContent {
            val s by settings.collectAsState()
            MaxTheme(theme = s.theme) {
                MaxApp(settings = s, settingsRepo = settingsRepo)
            }
        }
    }
}
