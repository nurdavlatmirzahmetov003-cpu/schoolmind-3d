package com.example.voicecalculator

import android.content.Context
import android.content.res.Configuration
import android.os.LocaleList

/**
 * In-app language override. SharedPreferences is used because
 * attachBaseContext needs a synchronous read before DataStore is available.
 */
object AppLocale {

    private const val PREFS = "locale_prefs"
    private const val KEY = "app_language"

    fun save(context: Context, lang: String) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit().putString(KEY, lang).apply()
    }

    fun load(context: Context): String =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getString(KEY, "system") ?: "system"

    fun wrap(base: Context): Context {
        val lang = load(base)
        if (lang == "system") return base
        val tag = when (lang) {
            "kk" -> "kk-KZ"
            "ru" -> "ru-RU"
            else -> "en-US"
        }
        val config = Configuration(base.resources.configuration)
        config.setLocales(LocaleList.forLanguageTags(tag))
        return base.createConfigurationContext(config)
    }
}
