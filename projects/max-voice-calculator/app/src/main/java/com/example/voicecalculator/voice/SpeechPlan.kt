package com.example.voicecalculator.voice

import com.example.voicecalculator.math.Token
import com.example.voicecalculator.math.Tokenizer

/** Deterministic spoken arithmetic using audio already included in the APK. */
object SpeechPlan {
    data class Utterance(val language: String, val clips: List<String>)

    fun answer(value: String, language: String, expression: String? = null): Utterance {
        val lang = language.takeIf { it in setOf("kk", "ru", "en") } ?: "en"
        val result = number(value, lang)
        if (result == null) return Utterance(lang, listOf(errorClip(value)))
        val question = expression?.let { expression(it, lang) }?.takeIf { it.size <= 80 }
        return Utterance(lang, if (question.isNullOrEmpty()) listOf("answer") + result
            else question + "equals" + result)
    }

    /** Every fractional digit is retained, including leading and trailing zeroes. */
    fun number(value: String, language: String): List<String>? {
        val text = value.trim().replace('−', '-').replace(',', '.')
        if (text.length > 512) return null
        val scientific = Regex("^([+-]?\\d+(?:\\.\\d+)?)(?:×10\\^|[eE])([+-]?\\d+)$").matchEntire(text)
        if (scientific != null) {
            return (number(scientific.groupValues[1], language) ?: return null) +
                listOf("multiply", "n10", "power") +
                (number(scientific.groupValues[2], language) ?: return null)
        }
        val match = Regex("^([+-]?)(\\d+)(?:\\.(\\d+))?$").matchEntire(text) ?: return null
        val out = mutableListOf<String>()
        if (match.groupValues[1] == "-") out += "negative"
        val whole = match.groupValues[2].trimStart('0').ifEmpty { "0" }
        if (whole.length > 15) {
            out += whole.map { "n$it" }
        } else {
            val groups = whole.reversed().chunked(3).map { it.reversed().toInt() }.reversed()
            for ((index, group) in groups.withIndex()) {
                val scale = (groups.lastIndex - index) * 3
                if (group == 0) continue
                out += underThousand(group, language == "ru" && scale == 3)
                if (scale > 0) {
                    val form = if (language != "ru") "" else when {
                        group % 100 in 11..14 -> "_many"
                        group % 10 == 1 -> ""
                        group % 10 in 2..4 -> "_few"
                        else -> "_many"
                    }
                    out += "scale$scale$form"
                }
            }
            if (whole == "0") out += "n0"
        }
        val fraction = match.groupValues[3]
        if (fraction.isNotEmpty()) {
            out += "point"
            out += fraction.map { "n$it" }
        }
        return out
    }

    private fun underThousand(value: Int, feminine: Boolean): List<String> = buildList {
        if (value >= 100) add("n${value / 100 * 100}")
        val rest = value % 100
        if (rest == 0) return@buildList
        if (feminine && rest !in 11..12 && rest % 10 in 1..2) {
            if (rest >= 20) add("n${rest / 10 * 10}")
            add("n${rest % 10}_f")
        } else add("n$rest")
    }

    fun expression(value: String, language: String): List<String>? {
        val tokens = try { Tokenizer.tokenize(value) } catch (_: Exception) { return null }
        if (tokens.isEmpty()) return null
        if (tokens.size == 4 && tokens[0] is Token.Func && tokens[1] == Token.LParen &&
            tokens[2] is Token.Num && tokens[3] == Token.RParen) {
            val name = (tokens[0] as Token.Func).name
            if (name in setOf("sqrt", "cbrt")) {
                return listOf(name) + (number((tokens[2] as Token.Num).value.toString(), language) ?: return null)
            }
        }
        val out = mutableListOf<String>()
        for ((index, token) in tokens.withIndex()) {
            when (token) {
                is Token.Num -> out += number(token.value.toString(), language) ?: return null
                is Token.Op -> out += when (token.symbol) {
                    '+' -> "plus"
                    '-' -> if (index == 0 || tokens[index - 1] is Token.Op || tokens[index - 1] == Token.LParen) "negative" else "minus"
                    '*' -> "multiply"
                    '/' -> "divide"
                    '^' -> "power"
                    else -> return null
                }
                is Token.Func -> if (token.name in setOf("sqrt", "cbrt")) out += token.name else return null
                Token.LParen -> out += "open"
                Token.RParen -> out += "close"
                Token.Percent -> out += "percent"
                Token.Bang -> out += "factorial"
                Token.Comma -> return null
            }
        }
        return out
    }

    private fun errorClip(text: String): String = when {
        text.contains("Нөлге", true) || text.contains("нөл", true) || text.contains("ноль", true) ||
            text.contains("нуля", true) || text.contains("zero", true) -> "err_zero"
        text.contains("облыс", true) || text.contains("област", true) || text.contains("domain", true) -> "err_domain"
        text.contains("үлкен", true) || text.contains("больш", true) || text.contains("large", true) -> "err_large"
        text.contains("Факториал", true) || text.contains("Factorial", true) -> "err_factorial"
        text.contains("Жақша", true) || text.contains("скоб", true) || text.contains("parenthes", true) -> "err_brackets"
        text.contains("Түсінбедім", true) || text.contains("Не понял", true) || text.contains("get it", true) -> "err_understood"
        else -> "err_invalid"
    }
}
