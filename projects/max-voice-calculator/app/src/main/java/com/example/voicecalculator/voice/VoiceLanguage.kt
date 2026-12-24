package com.example.voicecalculator.voice

object VoiceLanguage {
    private val supported = setOf("kk", "ru", "en")

    fun normalize(tag: String?): String? = tag?.substringBefore('-')?.substringBefore('_')
        ?.lowercase()?.takeIf { it in supported }

    fun fallback(appLanguage: String, systemLanguage: String): String =
        normalize(appLanguage) ?: normalize(systemLanguage) ?: "en"

    fun resolve(text: String, selected: String, detected: String?, appLanguage: String, systemLanguage: String): String {
        normalize(selected)?.let { return it }
        val fallback = normalize(detected) ?: fallback(appLanguage, systemLanguage)
        return VoiceParser.detectLanguage(text.lowercase(), fallback)
    }
}
