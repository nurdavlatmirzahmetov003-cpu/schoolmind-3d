package com.example.voicecalculator.data

import android.content.Context
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.dataStore by preferencesDataStore(name = "settings")

data class AppSettings(
    val appLanguage: String = "system",       // system | kk | ru | en
    val voiceLanguage: String = "auto",       // auto | kk | ru | en
    val theme: String = "system",             // system | dark | light
    val voiceAnswers: Boolean = true,
    val haptics: Boolean = true,
    val angleDeg: Boolean = true,
    val precision: Int = 10,
    val defaultMode: String = "standard",     // standard | scientific
    val preferOnDevice: Boolean = false
)

class SettingsRepository(private val context: Context) {

    private object Keys {
        val appLanguage = stringPreferencesKey("app_language")
        val voiceLanguage = stringPreferencesKey("voice_language")
        val theme = stringPreferencesKey("theme")
        val voiceAnswers = booleanPreferencesKey("voice_answers")
        val haptics = booleanPreferencesKey("haptics")
        val angleDeg = booleanPreferencesKey("angle_deg")
        val precision = intPreferencesKey("precision")
        val defaultMode = stringPreferencesKey("default_mode")
        val preferOnDevice = booleanPreferencesKey("prefer_on_device")
    }

    val settings: Flow<AppSettings> = context.dataStore.data.map { p ->
        AppSettings(
            appLanguage = p[Keys.appLanguage] ?: "system",
            voiceLanguage = p[Keys.voiceLanguage] ?: "auto",
            theme = p[Keys.theme] ?: "system",
            voiceAnswers = p[Keys.voiceAnswers] ?: true,
            haptics = p[Keys.haptics] ?: true,
            angleDeg = p[Keys.angleDeg] ?: true,
            precision = p[Keys.precision] ?: 10,
            defaultMode = p[Keys.defaultMode] ?: "standard",
            preferOnDevice = p[Keys.preferOnDevice] ?: false
        )
    }

    suspend fun update(transform: (AppSettings) -> AppSettings) {
        context.dataStore.edit { p ->
            val current = AppSettings(
                p[Keys.appLanguage] ?: "system",
                p[Keys.voiceLanguage] ?: "auto",
                p[Keys.theme] ?: "system",
                p[Keys.voiceAnswers] ?: true,
                p[Keys.haptics] ?: true,
                p[Keys.angleDeg] ?: true,
                p[Keys.precision] ?: 10,
                p[Keys.defaultMode] ?: "standard",
                p[Keys.preferOnDevice] ?: false
            )
            val next = transform(current)
            p[Keys.appLanguage] = next.appLanguage
            p[Keys.voiceLanguage] = next.voiceLanguage
            p[Keys.theme] = next.theme
            p[Keys.voiceAnswers] = next.voiceAnswers
            p[Keys.haptics] = next.haptics
            p[Keys.angleDeg] = next.angleDeg
            p[Keys.precision] = next.precision
            p[Keys.defaultMode] = next.defaultMode
            p[Keys.preferOnDevice] = next.preferOnDevice
        }
    }
}
