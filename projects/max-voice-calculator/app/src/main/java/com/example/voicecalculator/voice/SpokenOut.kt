package com.example.voicecalculator.voice

import java.math.BigDecimal

/**
 * Converts a formatted result into speech-friendly text. Kazakh gets real
 * number words ("отыз сегіз") because most devices lack a kk-KZ TTS voice and
 * would otherwise read digits with a Russian/English voice.
 */
object SpokenOut {

    private val KZ_UNITS = arrayOf(
        "", "бір", "екі", "үш", "төрт", "бес", "алты", "жеті", "сегіз", "тоғыз"
    )
    private val KZ_TENS = arrayOf(
        "", "", "жиырма", "отыз", "қырық", "елу", "алпыс", "жетпіс", "сексен", "тоқсан"
    )
    private val KZ_DIGIT_WORDS = arrayOf(
        "нөл", "бір", "екі", "үш", "төрт", "бес", "алты", "жеті", "сегіз", "тоғыз"
    )

    fun kazakh(formatted: String): String {
        val s = formatted.trim()
        if (s.isEmpty()) return s
        if (s.contains("×10^") || !Regex("^-?\\d+(\\.\\d+)?$").matches(s)) return s
        val negative = s.startsWith("-")
        val body = s.removePrefix("-")
        val intPart = body.substringBefore(".")
        val fracPart = body.substringAfter(".", "")
        val sb = StringBuilder()
        if (negative) sb.append("минус ")
        val whole = intPart.toLongOrNull() ?: return s
        sb.append(kzInt(whole))
        if (fracPart.isNotEmpty()) {
            val denominator = mapOf(1 to "оннан", 2 to "жүзден", 3 to "мыңнан",
                4 to "он мыңнан", 5 to "жүз мыңнан", 6 to "миллионнан")
            if (fracPart.length <= 6) {
                sb.append(" бүтін ").append(denominator[fracPart.length]).append(" ")
                sb.append(kzInt(fracPart.toLong()))
            } else {
                sb.append(" бүтін ")
                fracPart.forEach { c -> sb.append(KZ_DIGIT_WORDS[c - '0']).append(" ") }
            }
        }
        return sb.toString().replace(Regex("\\s+"), " ").trim()
    }

    private fun three(n: Int): String {
        val sb = StringBuilder()
        val h = n / 100
        val t = (n % 100) / 10
        val u = n % 10
        if (h > 0) {
            if (h > 1) sb.append(KZ_UNITS[h]).append(" ")
            sb.append("жүз ")
        }
        if (t > 0) sb.append(if (t == 1) "он" else KZ_TENS[t]).append(" ")
        if (u > 0) sb.append(KZ_UNITS[u]).append(" ")
        return sb.toString().trim()
    }

    private fun kzInt(v: Long): String {
        if (v == 0L) return "нөл"
        val sb = StringBuilder()
        val billions = v / 1_000_000_000
        val millions = (v / 1_000_000) % 1000
        val thousands = (v / 1000) % 1000
        val rest = v % 1000
        if (billions > 0) sb.append(three(billions.toInt())).append(" миллиард ")
        if (millions > 0) sb.append(three(millions.toInt())).append(" миллион ")
        if (thousands > 0) sb.append(three(thousands.toInt())).append(" мың ")
        if (rest > 0) sb.append(three(rest.toInt()))
        return sb.toString().replace(Regex("\\s+"), " ").trim()
    }
}
