package com.example.voicecalculator.voice

import java.math.BigDecimal

/**
 * Multilingual voice → math pipeline:
 *   text → language detect → tokenize → number words → values →
 *   intent extraction (expression / base conversion / base arithmetic) →
 *   expression string for the deterministic engine.
 *
 * Pure Kotlin; no Android dependencies.
 */
object VoiceParser {

    // ---------- public API ----------

    sealed class Intent {
        data class Expression(val expression: String) : Intent()
        data class Convert(val fromBase: Int, val number: String, val toBase: Int) : Intent()
        data class BaseArithmetic(val base: Int, val op: Char, val operands: List<String>) : Intent()
    }

    data class Result(
        val intent: Intent?,
        val language: String,
        val cleaned: String
    )

    // ---------- token model ----------

    data class Tok(
        val raw: String,
        val number: BigDecimal? = null,
        val suffix: String = "",
        val role: String = "",        // dat, acc, abl, gen
        val negative: Boolean = false,
        val isNumber: Boolean = false,
        val kind: String = "word"     // word | num | opverb | marker
    )

    // ---------- dictionaries ----------

    private val KZ_PLUS = setOf("қосу", "қос", "қосам", "қосыңыз", "қосыңдар", "қосшы", "плюс", "қосың", "қосады", "қосамын")
    private val KZ_MINUS = setOf("азайт", "азайту", "азайтыңыз", "азайтшы", "азай", "минус", "кетір", "азайтады", "азайтамын", "кеміт", "кеміту", "азайтылған", "ал", "алып")
    private val KZ_MUL = setOf("көбейт", "көбейту", "көбей", "көбейтіңіз", "көбейтшы", "көбейтіңдер", "көбейтеді", "көбейтемін", "есейт", "есейту", "көбейтілген", "көбейткенде")
    private val KZ_DIV = setOf("бөл", "бөлу", "бөліңіз", "бөлшектеңіз", "бөліңдер", "бөледі", "бөлемін", "бөлшекте", "бөлшектеу", "бөлінген", "бөлгенде")
    private val KZ_PERCENT = setOf("пайыз", "пайызы", "пайызын", "пайыздық")
    private val KZ_POWER = setOf("дәреже", "дәрежесі", "дәрежесін", "дәрежеге", "дәрежеге")
    private val KZ_ROOT = setOf("түбір", "түбірі", "түбірінің", "түбірімен")
    private val KZ_SQRT_MOD = setOf("квадрат", "квадраттық", "шаршы")
    private val KZ_CBRT_MOD = setOf("куб", "кубтық")
    private val KZ_FACTORIAL = setOf("факториал", "факториалы", "факториалын")
    private val KZ_OPEN = setOf("ашық", "аш", "ашу")
    private val KZ_CLOSE = setOf("жабық", "жап", "жабу")
    private val KZ_BRACKET = setOf("жақша", "жақшаны", "жақшасы")
    private val KZ_NEG = setOf("минус", "теріс")
    private val KZ_CONVERT = setOf("айналдыр", "айналдыру", "айналдырыңыз", "аудар", "аудару", "аударыңыз", "айыр")
    private val KZ_NOISE = setOf(
        "санын", "саны", "санына", "санының", "сандарын", "сандары", "санды",
        "санның", "санны", "сан", "санда", "сандар", "санымен", "санынан",
        "жүйесіндегі", "жүйедегі", "жүйесінен", "жүйесі", "жүйе", "санау",
        "мен", "және", "болады", "тең", "нәтижесі", "ға", "ге",
        "асты", "астында", "есеп", "есепті", "есептің", "мәні", "керегі", "керек"
    )
    private val KK_DEC_PREFIX = "онд" // ондық, ондыққа, ондықтан ... (decimal base words)
    private val KZ_BASE_BIN = "екілік"
    private val KZ_BASE_OCT = "сегіздік"
    private val KZ_BASE_HEX2 = "алтылық" // heks: "он алтылық" pair

    private val RU_PLUS = setOf("плюс", "прибавь", "прибавить", "прибавьте", "сложить", "сложи", "сложите", "суммируй", "приплюсуй", "прибавлять", "приплюсовать")
    private val RU_MINUS = setOf("минус", "вычти", "вычесть", "вычтите", "отними", "отнять", "убери", "отнимать")
    private val RU_MUL = setOf("умножить", "умножь", "умножьте", "умножать", "перемножь", "перемножить")
    private val RU_DIV = setOf("разделить", "раздели", "разделите", "делить", "дели", "подели", "поделить")
    private val RU_PERCENT = setOf("процент", "процента", "процентов", "проценты", "процентам")
    private val RU_POWER = setOf("степень", "степени", "степенью", "степеней")
    private val RU_ROOT = setOf("корень", "корня", "корню", "корнем")
    private val RU_SQRT_MOD = setOf("квадратный", "квадратного", "квадратные")
    private val RU_CBRT_MOD = setOf("кубический", "кубического")
    private val RU_FACTORIAL = setOf("факториал", "факториала")
    private val RU_NEG = setOf("минус", "отрицательный", "отрицательного")
    private val RU_OPEN = setOf("открывается", "открыть", "открой", "открываем")
    private val RU_CLOSE = setOf("закрывается", "закрыть", "закрой", "закрываем")
    private val RU_BRACKET = setOf("скобка", "скобку", "скобки", "скобках", "скобке")
    private val RU_CONVERT = setOf("переведи", "перевести", "переведите", "конвертируй", "конвертировать", "преобразуй", "преобразовать")
    private val RU_DENOMINATORS = mapOf(
        "десятых" to 10L, "десятая" to 10L, "десятые" to 10L, "десятую" to 10L,
        "сотых" to 100L, "сотая" to 100L, "сотые" to 100L,
        "тысячных" to 1000L, "тысячная" to 1000L, "тысячные" to 1000L
    )

    /** Handles spoken decimals in all three languages. */
    private fun preprocessDecimals(toks: List<Tok>, lang: String): List<Tok> {
        return when (lang) {
            "en" -> {
                val idx = toks.indexOfFirst { it.raw == "point" }
                if (idx == -1) return toks
                val left = toks.getOrNull(idx - 1)?.takeIf { it.isNumber } ?: return toks
                var j = idx + 1
                val digits = StringBuilder()
                while (j < toks.size && toks[j].isNumber &&
                    toks[j].number!!.stripTrailingZeros().scale() <= 0 &&
                    toks[j].number!!.signum() in 0..9
                ) { digits.append(toks[j].number!!.toInt()); j++ }
                if (digits.isEmpty()) return toks
                val combined = Tok(
                    "${left.raw} point $digits",
                    number = BigDecimal(left.number!!.toPlainString() + "." + digits),
                    isNumber = true
                )
                toks.subList(0, idx - 1) + combined + toks.subList(j, toks.size)
            }
            "kk" -> {
                val idx = toks.indexOfFirst { it.raw == "бүтін" }
                if (idx == -1) return toks
                val left = toks.getOrNull(idx - 1)?.takeIf { it.isNumber } ?: return toks
                val den = toks.getOrNull(idx + 1)?.takeIf {
                    it.isNumber && it.number!!.signum() > 0 &&
                        listOf("нан", "нен", "дан", "ден", "тан", "тен").any { s -> it.suffix.endsWith(s) }
                } ?: return toks
                val num = toks.getOrNull(idx + 2)?.takeIf { it.isNumber } ?: return toks
                val denValue = den.number!!.toInt()
                val combined = Tok(
                    "${left.raw} бүтін ${num.raw}/$denValue",
                    number = left.number!!.add(num.number!!.movePointLeft(kotlin.math.log10(denValue.toDouble()).toInt())),
                    isNumber = true
                )
                toks.subList(0, idx - 1) + combined + toks.subList(idx + 3, toks.size)
            }
            else -> {
                val idx = toks.indexOfFirst { it.raw == "целая" || it.raw == "целых" || it.raw == "целую" }
                if (idx == -1) return toks
                val left = toks.getOrNull(idx - 1)?.takeIf { it.isNumber } ?: return toks
                val num = toks.getOrNull(idx + 1)?.takeIf { it.isNumber } ?: return toks
                val denTok = toks.getOrNull(idx + 2)?.takeIf { it.raw in RU_DENOMINATORS } ?: return toks
                val den = RU_DENOMINATORS[denTok.raw]!!
                val combined = Tok(
                    "${left.raw} целая ${num.raw}/$den",
                    number = left.number!!.add(num.number!!.movePointLeft(kotlin.math.log10(den.toDouble()).toInt())),
                    isNumber = true
                )
                toks.subList(0, idx - 1) + combined + toks.subList(idx + 3, toks.size)
            }
        }
    }

    private val RU_ORDINALS = mapOf(
        "второй" to 2L, "третий" to 3L, "четвертой" to 4L, "четвёртой" to 4L, "пятый" to 5L,
        "шестой" to 6L, "седьмой" to 7L, "восьмой" to 8L, "девятый" to 9L, "десятый" to 10L,
        "сотый" to 100L, "тысячный" to 1000L,
        "вторую" to 2L, "третью" to 3L, "четвертую" to 4L, "четвёртую" to 4L, "пятую" to 5L,
        "шестую" to 6L, "седьмую" to 7L, "восьмую" to 8L, "девятую" to 9L, "десятую" to 10L,
        "сотую" to 100L, "тысячную" to 1000L
    )
    private val RU_NOISE = setOf(
        "число", "числа", "числу", "числом", "систему", "системы", "система", "счисления",
        "и", "на", "в", "из", "от", "к", "ко", "было", "равно", "будет", "чему",
        "извлечь", "извлеки", "извлеките", "возвести", "возведи", "возведите",
        "найди", "найдите", "результат"
    )
    private val RU_BASE_PREFIXES = mapOf("двоичн" to 2, "восьмеричн" to 8, "десятичн" to 10, "шестнадцатеричн" to 16)

    private val EN_PLUS = setOf("plus", "add", "adding", "added")
    private val EN_MINUS = setOf("minus", "subtract", "subtracted", "subtracting")
    private val EN_MUL = setOf("times", "multiplied", "multiply", "multiplying")
    private val EN_DIV = setOf("divided", "divide", "dividing", "over")
    private val EN_PERCENT = setOf("percent", "percentage")
    private val EN_POWER = setOf("power", "powered")
    private val EN_ROOT = setOf("root")
    private val EN_FACTORIAL = setOf("factorial")
    private val EN_NEG = setOf("minus", "negative")
    private val EN_OPEN = setOf("open", "opening")
    private val EN_CLOSE = setOf("close", "closing")
    private val EN_BRACKET = setOf("bracket", "brackets", "parenthesis", "parentheses", "paren")
    private val EN_CONVERT = setOf("convert", "converted", "conversion")
    private val EN_ORDINALS = mapOf(
        "first" to 1L, "second" to 2L, "third" to 3L, "fourth" to 4L, "fifth" to 5L,
        "sixth" to 6L, "seventh" to 7L, "eighth" to 8L, "ninth" to 9L, "tenth" to 10L,
        "hundredth" to 100L, "thousandth" to 1000L
    )
    private val EN_NOISE = setOf("the", "of", "by", "to", "from", "and", "is", "are", "what", "number", "in", "into", "system", "equals")
    private val EN_BASES = mapOf("binary" to 2, "octal" to 8, "decimal" to 10, "hexadecimal" to 16, "hex" to 16)

    private val KZ_PLUS_EXCL = KZ_PLUS - setOf("плюс")
    private val KZ_MINUS_EXCL = KZ_MINUS - setOf("минус")
    private val RU_PLUS_EXCL = RU_PLUS - setOf("плюс")
    private val RU_MINUS_EXCL = RU_MINUS - setOf("минус")
    private val EN_PLUS_EXCL = EN_PLUS
    private val EN_MINUS_EXCL = EN_MINUS

    private val QUESTION_WORDS = setOf(
        "what", "whats", "how", "much", "many", "calculate", "compute", "tell", "me", "please",
        "сколько", "чему", "равно", "будет", "посчитай", "вычисли", "вычислить", "рассчитай", "пожалуйста",
        "неше", "несі", "қанша", "есепте", "есептеп", "шығар", "шығарып", "бер", "беріңіз", "ма", "ме", "ба", "бе"
    )

    // ---------- main entry ----------

    fun parse(rawText: String, selectedLang: String): Result {
        val cleaned = rawText.lowercase()
            .replace('ё', 'е')
            // protect decimal separators ("2.5", "2,5") from punctuation stripping
            .replace(Regex("(?<=\\d)[.,](?=\\d)"), "\u0001")
            .replace(Regex("[.,;:!?«»\"'()\\[\\]{}]+"), " ")
            .replace("\u0001", ".")
            .replace(Regex("\\s+"), " ")
            .trim()
        if (cleaned.isEmpty()) return Result(null, selectedLang, cleaned)

        val lang = if (selectedLang == "auto") detectLanguage(cleaned) else selectedLang
        val words = cleaned.split(" ").filter { it.isNotBlank() }

        // 1) number-system conversion / base arithmetic (must run before number annotation:
        //    base words like ондық/сегіздік contain number-word prefixes)
        parseBasePhrases(words, lang)?.let { return Result(it, lang, cleaned) }

        // 2) classify tokens (negation markers consumed, following number negated)
        val toks = mutableListOf<Tok>()
        var negateNext = false
        for (w in words) {
            // "минус" between operands means subtraction; at the start it is a sign.
            if (isNegWord(w, lang) && (w != "минус" && w != "minus" ||
                        toks.lastOrNull()?.isNumber != true)) { negateNext = true; continue }
            val t = classify(w, lang) ?: continue
            val nt = if (negateNext && t.isNumber) t.copy(number = t.number!!.negate(), negative = true) else t
            if (t.isNumber) negateNext = false
            toks += nt
        }

        // 3) merge consecutive number words into single number tokens (with roles)
        val merged = mergeNumberRuns(toks, lang)

        // 3b) decimal phrases: "one point five" / "бір бүтін оннан бес" / "одна целая пять десятых"
        val decimals = preprocessDecimals(merged, lang)
        // 3c) "two squared" / "three cubed" → ^2 / ^3
        val final = mutableListOf<Tok>()
        for (t in decimals) {
            when (t.raw) {
                "squared" -> { final += Tok("^", kind = "opverb"); final += Tok("2", number = java.math.BigDecimal(2), isNumber = true) }
                "cubed" -> { final += Tok("^", kind = "opverb"); final += Tok("3", number = java.math.BigDecimal(3), isNumber = true) }
                else -> final += t
            }
        }

        // 4) phrase extraction
        var exprTokens: List<Tok> = final
        exprTokens = extractPercent(exprTokens, lang)
        exprTokens = extractPower(exprTokens, lang)
        exprTokens = extractRoot(exprTokens, lang)
        exprTokens = extractFactorial(exprTokens, lang)
        exprTokens = extractBrackets(exprTokens, lang)

        // 5) verb-command or infix expression
        val expression = buildExpression(exprTokens, lang)
        return if (expression != null) Result(Intent.Expression(expression), lang, cleaned)
        else Result(null, lang, cleaned)
    }

    private fun mergeNumberRuns(toks: List<Tok>, lang: String): List<Tok> {
        val out = mutableListOf<Tok>()
        var i = 0
        while (i < toks.size) {
            val t = toks[i]
            if (t.isNumber) {
                var j = i
                val run = mutableListOf<String>()
                while (j < toks.size && toks[j].isNumber) {
                    run += toks[j].raw
                    val hadSuffix = toks[j].suffix.isNotEmpty()
                    j++
                    if (hadSuffix) break // case-marked word ends the run ("жиырма беске | он үшті")
                }
                if (run.size > 1) {
                    val value = SpokenNumbers.parseRun(run)
                    if (value != null) {
                        val lastSuffix = SpokenNumbers.classify(run.last()).suffix
                        var v = value
                        if (t.negative) v = v.negate()
                        out += Tok(run.joinToString(" "), number = v, suffix = lastSuffix,
                            role = roleOf(lastSuffix, lang), negative = v.signum() < 0, isNumber = true)
                        i = j
                        continue
                    }
                }
                out += t
                i++
            } else { out += t; i++ }
        }
        return out
    }


    // ---------- language ----------

    fun detectLanguage(text: String, fallback: String = "kk"): String {
        // Kazakh/Russian/English share "плюс"/"минус", so those carry no signal.
        var kk = 0; var ru = 0; var en = 0
        for (w in text.split(" ")) {
            if (w in KZ_PLUS_EXCL || w in KZ_MINUS_EXCL || w in KZ_MUL || w in KZ_DIV ||
                w.startsWith("пайыз") || w.startsWith("дәреже") || w.startsWith("түбір") ||
                w.startsWith("саны") || w == "жақша" || w == "екілік" || w.startsWith("онд") ||
                w.startsWith("сегіздік") || w == "азайт" || w.startsWith("көбейт") ||
                w.startsWith("бөл") || w.startsWith("қос")
            ) kk++
            if (w in RU_PLUS_EXCL || w in RU_MINUS_EXCL || w in RU_MUL || w in RU_DIV ||
                w.startsWith("процент") || w.startsWith("степен") || w.startsWith("корен") ||
                w.startsWith("числ") || w.startsWith("скобк") || w.startsWith("умнож") ||
                w.startsWith("раздели") || w.startsWith("прибав") || w.startsWith("вычт") ||
                w.startsWith("слож") || w.startsWith("перевед")
            ) ru++
            if (w in EN_PLUS_EXCL || w in EN_MINUS_EXCL || w in EN_MUL || w in EN_DIV ||
                w.startsWith("percent") || w.startsWith("power") || w.startsWith("root") ||
                w == "number" || w == "bracket" || w.startsWith("multipl") ||
                w.startsWith("divid") || w.startsWith("subtract") || w.startsWith("conver")
            ) en++
            if (SpokenNumbers.isKzNumberWord(w)) kk++
            if (SpokenNumbers.isRuNumberWord(w)) ru++
            if (SpokenNumbers.isEnNumberWord(w)) en++
        }
        if (maxOf(kk, ru, en) == 0) return fallback
        return when {
            kk >= ru && kk >= en -> "kk"
            ru >= en -> "ru"
            else -> "en"
        }
    }

    // ---------- token helpers ----------

    private fun isNegWord(w: String, lang: String) = w in (if (lang == "kk") KZ_NEG else if (lang == "ru") RU_NEG else EN_NEG)

    private fun classify(w: String, lang: String): Tok? {
        if (Regex("^-?\\d+(\\.\\d+)?$").matches(w)) {
            return Tok(w, number = BigDecimal(w), isNumber = true, kind = "num")
        }
        // digit with Kazakh case suffix: "25-ке", "13ті" → number + role
        val withSuffix = Regex("^(\\d+)(-?)([а-яәғқңөұүі]+)$", RegexOption.IGNORE_CASE).find(w)
        if (withSuffix != null) {
            val suffix = withSuffix.groupValues[3]
            return Tok(w, number = BigDecimal(withSuffix.groupValues[1]), suffix = suffix,
                role = roleOf(suffix, lang), isNumber = true)
        }
        val sn = SpokenNumbers.classify(w)
        if (sn.isNumberWord) {
            return Tok(w, number = sn.number, suffix = sn.suffix, role = roleOf(sn.suffix, lang), isNumber = true)
        }
        // ordinals (ru/en full words)
        RU_ORDINALS[w]?.let { return Tok(w, number = BigDecimal(it), isNumber = true) }
        EN_ORDINALS[w]?.let { return Tok(w, number = BigDecimal(it), isNumber = true) }
        // kazakh ordinals via suffix
        val ord = kzOrdinal(w)
        if (ord != null) return Tok(w, number = ord, isNumber = true)
        return Tok(w)
    }

    private fun kzOrdinal(w: String): BigDecimal? {
        val suffixes = listOf("ыншы", "інші", "ншы", "нші", "сыншы", "сінші")
        for (s in suffixes) {
            if (w.length > s.length && w.endsWith(s)) {
                val stem = w.dropLast(s.length)
                val sn = SpokenNumbers.classify(stem)
                if (sn.isNumberWord && sn.suffix.isEmpty()) return sn.number
            }
        }
        return null
    }

    private fun roleOf(suffix: String, lang: String): String {
        if (lang != "kk") return ""
        return when {
            listOf("нан", "нен", "дан", "ден", "тан", "тен").any { suffix.endsWith(it) } -> "abl"
            listOf("ның", "нің", "дың", "дің", "тың", "тің").any { suffix.endsWith(it) } -> "gen"
            listOf("ға", "ге", "қа", "ке", "на", "не").any { suffix.endsWith(it) } -> "dat"
            listOf("ны", "ні", "ды", "ді", "ты", "ті").any { suffix.endsWith(it) } -> "acc"
            else -> ""
        }
    }

    // ---------- percent / power / root / factorial / brackets ----------

    private fun numbersIn(toks: List<Tok>) = toks.filter { it.isNumber }

    private fun extractPercent(toks: List<Tok>, lang: String): List<Tok> {
        val pctStem = if (lang == "kk") "пайыз" else if (lang == "ru") "процент" else "percent"
        val idx = toks.indexOfFirst { it.raw.startsWith(pctStem) }
        if (idx == -1) return toks
        val p = toks.subList(0, idx).lastOrNull { it.isNumber } ?: return toks
        val pIndex = toks.indexOfLast { it === p }
        val ofMarker = setOf("of", "от", "из")
        val after = toks.drop(idx + 1)
        val firstAfter = after.firstOrNull()
        val nAfter = firstAfter != null && firstAfter.raw in ofMarker && after.any { it.isNumber }
        val n = if (nAfter) after.firstOrNull { it.isNumber }!!
        else toks.subList(0, pIndex).lastOrNull { it.isNumber } ?: return toks
        val noise = noiseWords(lang)
        val before = toks.subList(0, pIndex)
            .filter { !it.isNumber && it !== n && it.raw !in ofMarker && it.raw !in noise && it.raw !in QUESTION_WORDS && !it.raw.startsWith(pctStem) }
        val pctToken = Tok("(${p.number!!.toPlainString()}÷100)", kind = "opverb")
        val mulTok = Tok("×", kind = "opverb")
        val out = mutableListOf<Tok>()
        out += before
        out += pctToken
        out += mulTok
        out += n
        val restStart = if (nAfter) toks.indexOfLast { it === n } + 1 else idx + 1
        out += toks.subList(restStart, toks.size).filter { it !== n && !it.raw.startsWith(pctStem) && it.raw !in ofMarker && it.raw !in noise && it.raw !in QUESTION_WORDS }
        return out
    }

    private fun extractPower(toks: List<Tok>, lang: String): List<Tok> {
        val powStem = if (lang == "kk") "дәреже" else if (lang == "ru") "степен" else "power"
        val powWords = if (lang == "kk") KZ_POWER else if (lang == "ru") RU_POWER else EN_POWER
        val idx = toks.indexOfFirst { it.raw in powWords || it.raw.startsWith(powStem) }
        if (idx == -1) return toks
        val before = toks.subList(0, idx)
        val after = toks.drop(idx + 1)
        val numsBefore = before.filter { it.isNumber }
        // base = first number; exponent = second number before the word, else first after
        val base = numsBefore.firstOrNull() ?: return toks
        val exp = numsBefore.getOrNull(1) ?: after.firstOrNull { it.isNumber } ?: return toks
        val expIsAfter = exp in after
        val noise = noiseWords(lang)
        val out = mutableListOf<Tok>()
        out += before.filter { !it.isNumber && it.raw !in noise && it.raw !in QUESTION_WORDS }
        out += base
        out += Tok("^", kind = "opverb")
        out += exp
        if (expIsAfter) {
            out += after.filter { it !== exp && !it.isNumber && it.raw !in noise && it.raw !in QUESTION_WORDS && it.raw !in powWords && !it.raw.startsWith(powStem) }
        }
        return out
    }

    private fun extractRoot(toks: List<Tok>, lang: String): List<Tok> {
        val rootStem = if (lang == "kk") "түбір" else if (lang == "ru") "корен" else "root"
        val rootWords = if (lang == "kk") KZ_ROOT else if (lang == "ru") RU_ROOT else EN_ROOT
        val idx = toks.indexOfFirst { it.raw in rootWords || it.raw.startsWith(rootStem) }
        if (idx == -1) return toks
        val cbrtMod = if (lang == "kk") KZ_CBRT_MOD else if (lang == "ru") RU_CBRT_MOD else setOf("cube")
        val sqrtMod = if (lang == "kk") KZ_SQRT_MOD else if (lang == "ru") RU_SQRT_MOD else setOf("square")
        val func = if (toks.any { it.raw in cbrtMod }) "cbrt" else "sqrt"
        val before = toks.subList(0, idx)
        val after = toks.drop(idx + 1)
        val operand = before.lastOrNull { it.isNumber && (it.role == "gen" || it.role == "abl") }
            ?: after.firstOrNull { it.isNumber }
            ?: before.lastOrNull { it.isNumber }
            ?: return toks
        val srcIndex = toks.indexOfLast { it === operand }
        val noise = noiseWords(lang)
        val out = mutableListOf<Tok>()
        out += toks.subList(0, srcIndex).filter { !it.isNumber && it.raw !in rootWords && !it.raw.startsWith(rootStem) && it.raw !in cbrtMod && it.raw !in sqrtMod && it.raw !in noise && it.raw !in QUESTION_WORDS }
        out += Tok("$func(", kind = "opverb")
        out += operand
        out += Tok(")", kind = "opverb")
        out += toks.drop(srcIndex + 1).filter { it !== operand && it.raw !in rootWords && !it.raw.startsWith(rootStem) && it.raw !in cbrtMod && it.raw !in sqrtMod && it.raw !in noise && it.raw !in QUESTION_WORDS }
        return out
    }

    private fun extractFactorial(toks: List<Tok>, lang: String): List<Tok> {
        val factWord = if (lang == "kk") KZ_FACTORIAL else if (lang == "ru") RU_FACTORIAL else EN_FACTORIAL
        val idx = toks.indexOfFirst { it.raw in factWord }
        if (idx == -1) return toks
        // ru: "факториал пяти" (number after); kk/en: "бес факториал" (number before)
        val n = toks.getOrNull(idx + 1)?.takeIf { it.isNumber }
            ?: toks.getOrNull(idx - 1)?.takeIf { it.isNumber }
            ?: return toks
        val isBefore = toks.getOrNull(idx - 1) === n
        val out = mutableListOf<Tok>()
        out += toks.subList(0, if (isBefore) idx - 1 else idx)
        out += Tok("${n.number!!.toPlainString()}!", kind = "opverb")
        out += toks.subList(if (isBefore) idx + 1 else idx + 2, toks.size)
        return out
    }

    private fun extractBrackets(toks: List<Tok>, lang: String): List<Tok> {
        val open = if (lang == "kk") KZ_OPEN else if (lang == "ru") RU_OPEN else EN_OPEN
        val close = if (lang == "kk") KZ_CLOSE else if (lang == "ru") RU_CLOSE else EN_CLOSE
        val bracketNoun = if (lang == "kk") KZ_BRACKET else if (lang == "ru") RU_BRACKET else EN_BRACKET
        val out = mutableListOf<Tok>()
        for (i in toks.indices) {
            val t = toks[i]
            val next = toks.getOrNull(i + 1)
            when {
                t.raw in open && next?.raw in bracketNoun -> out += Tok("(", kind = "opverb")
                t.raw in close -> out += Tok(")", kind = "opverb")
                t.raw in bracketNoun -> {}
                t.raw in open || t.raw in close -> {} // stray open/close word without noun
                else -> out += t
            }
        }
        return out
    }

    // ---------- expression building ----------

    private fun opSymbol(word: String, lang: String): Char? = when (word) {
        "+" -> '+'
        "-", "−" -> '-'
        "*", "×" -> '×'
        "/", "÷" -> '÷'
        else -> languageOpSymbol(word, lang)
    }

    private fun languageOpSymbol(word: String, lang: String): Char? = when (lang) {
        "kk" -> when {
            word in KZ_PLUS -> '+'
            word in KZ_MINUS -> '-'
            word in KZ_MUL -> '×'
            word in KZ_DIV -> '÷'
            else -> null
        }
        "ru" -> when {
            word in RU_PLUS -> '+'
            word in RU_MINUS -> '-'
            word in RU_MUL -> '×'
            word in RU_DIV -> '÷'
            else -> null
        }
        else -> when {
            word in EN_PLUS -> '+'
            word in EN_MINUS -> '-'
            word in EN_MUL -> '×'
            word in EN_DIV -> '÷'
            else -> null
        }
    }

    private fun isOpVerb(word: String, lang: String) = opSymbol(word, lang) != null

    private fun noiseWords(lang: String): Set<String> =
        if (lang == "kk") KZ_NOISE else if (lang == "ru") RU_NOISE else EN_NOISE

    private fun buildExpression(toks: List<Tok>, lang: String): String? {
        val opVerbs = toks.filter { isOpVerb(it.raw, lang) }
        if (opVerbs.isEmpty()) return infixJoin(toks, lang)

        // If op words sit strictly between numbers (infix), simple replacement works.
        val infixable = opVerbs.all { v ->
            val i = toks.indexOf(v)
            i > 0 && i < toks.size - 1
        }
        if (infixable && opVerbs.size >= 1) {
            val joined = infixJoin(toks, lang)
            if (joined != null) return joined
        }

        // command form: single verb
        if (opVerbs.size == 1) {
            val verb = opVerbs.first()
            val sym = opSymbol(verb.raw, lang)!!
            val nums = toks.filter { it.isNumber }
            if (nums.size < 2) return null
            val (a, b) = when (lang) {
                "kk" -> {
                    val dat = nums.firstOrNull { it.role == "dat" }
                    val acc = nums.firstOrNull { it !== dat && it.role == "acc" }
                    when (sym) {
                        '+' -> (dat ?: nums[0]) to (acc ?: nums.firstOrNull { it !== (dat ?: nums[0]) } ?: nums[1])
                        '-' -> (nums.firstOrNull { it.role == "abl" } ?: nums[0]) to (acc ?: nums.firstOrNull { it !== nums[0] } ?: nums[1])
                        '×', '÷' -> (acc ?: nums[0]) to (dat ?: nums.firstOrNull { it !== (acc ?: nums[0]) } ?: nums[1])
                        else -> nums[0] to nums[1]
                    }
                }
                "ru" -> when (sym) {
                    '-' -> {
                        val izIdx = toks.indexOfFirst { it.raw == "из" }
                        val minuend = if (izIdx != -1) toks.drop(izIdx + 1).firstOrNull { it.isNumber } else null
                        (minuend ?: nums[0]) to (nums.firstOrNull { it !== (minuend ?: nums[0]) } ?: nums[1])
                    }
                    else -> nums[0] to nums[1]
                }
                else -> when (sym) {
                    '-' -> {
                        val fromIdx = toks.indexOfFirst { it.raw == "from" }
                        val minuend = if (fromIdx != -1) toks.drop(fromIdx + 1).firstOrNull { it.isNumber } else null
                        (minuend ?: nums[0]) to (nums.firstOrNull { it !== (minuend ?: nums[0]) } ?: nums[1])
                    }
                    else -> nums[0] to nums[1]
                }
            }
            if (a != null && b != null) {
                val rest = toks.filter { it !== a && it !== b && it !== verb && !isOpVerb(it.raw, lang) }
                    .filter { it.raw !in noiseWords(lang) && it.raw !in QUESTION_WORDS }
                val prefix = rest.joinToString(" ") { it.raw }
                val expr = (if (prefix.isBlank()) "" else prefix + " ") + "${numStr(a)} $sym ${numStr(b)}"
                return expr.trim()
            }
        }
        return infixJoin(toks, lang)
    }

    private fun infixJoin(toks: List<Tok>, lang: String): String? {
        val sb = StringBuilder()
        var lastWasValue = false
        var anyValue = false
        val noise = noiseWords(lang)
        for (t in toks) {
            when {
                t.isNumber -> { sb.append(if (lastWasValue) "×" else "").append(numStr(t)).append(" "); lastWasValue = true; anyValue = true }
                isOpVerb(t.raw, lang) -> { sb.append(opSymbol(t.raw, lang)).append(" "); lastWasValue = false }
                t.kind == "opverb" || t.raw in setOf("(", ")", "^", "×", "÷") -> { sb.append(t.raw).append(" "); lastWasValue = t.raw == ")" }
                t.raw == "на" && lang == "ru" -> {}
                t.raw in noise || t.raw in QUESTION_WORDS -> {}
                opSymbol(t.raw, lang) != null -> { sb.append(opSymbol(t.raw, lang)).append(" "); lastWasValue = false }
                else -> return null // unknown word -> cannot build safely
            }
        }
        val s = sb.toString().replace(Regex("\\s+"), " ").trim()
        if (!anyValue) return null
        val hasOp = Regex("[+\\-×÷^%!]").containsMatchIn(s) || s.contains("sqrt(") || s.contains("cbrt(")
        if (!hasOp) {
            // a bare spoken number is a valid "expression" (e.g. "one hundred twenty five")
            val onlyNumbers = toks.all { it.isNumber }
            return if (onlyNumbers) s else null
        }
        // validate: only math chars / known function names remain
        if (!Regex("^[0-9a-z\\.\\s\\+\\-×÷\\^%!()]+$").matches(s)) return null
        return s
    }

    private fun numStr(t: Tok): String {
        val v = t.number!!
        return v.stripTrailingZeros().let { if (it.scale() < 0) it.setScale(0) else it }.toPlainString()
    }

    // ---------- number systems via voice ----------

    private fun baseOf(word: String, lang: String): Int? = when (lang) {
        "kk" -> when {
            word.startsWith(KZ_BASE_BIN) -> 2
            word.startsWith(KZ_BASE_OCT) -> 8
            word.startsWith(KZ_BASE_HEX2) -> 16
            word.startsWith(KK_DEC_PREFIX) && word.length > 4 -> 10
            else -> null
        }
        "ru" -> RU_BASE_PREFIXES.entries.firstOrNull { word.startsWith(it.key) }?.value
        else -> EN_BASES[word]
    }

    private fun isConvertVerb(word: String, lang: String): Boolean = when (lang) {
        "kk" -> word in KZ_CONVERT
        "ru" -> word in RU_CONVERT
        else -> word in EN_CONVERT
    }

    private fun isBaseOpVerb(word: String, lang: String): Boolean = isOpVerb(word, lang) &&
            (word in KZ_PLUS || word in KZ_MINUS || word in KZ_MUL || word in KZ_DIV ||
             word in RU_PLUS || word in RU_MINUS || word in RU_MUL || word in RU_DIV ||
             word in EN_PLUS || word in EN_MINUS || word in EN_MUL || word in EN_DIV)

    private fun parseBasePhrases(words: List<String>, lang: String): Intent? {
        val baseWords = words.filter { baseOf(it, lang) != null }
        val convertVerb = words.any { isConvertVerb(it, lang) }
        val baseOpVerb = words.firstOrNull { isBaseOpVerb(it, lang) }

        // base arithmetic: one base + op verb + 2 numbers ("екілік 1010 мен 1101 санын қос")
        if (baseWords.size == 1 && baseOpVerb != null && !convertVerb) {
            val base = baseOf(baseWords[0], lang)!!
            val nums = extractBaseNumbers(words, lang, base)
            if (nums.size >= 2) {
                val sym = opSymbol(baseOpVerb, lang)!!
                return Intent.BaseArithmetic(base, sym, nums.take(2))
            }
        }

        // conversion: convert verb + base words (source first, target second)
        if (convertVerb && baseWords.size >= 2) {
            val from = baseOf(baseWords[0], lang)!!
            val to = baseOf(baseWords[1], lang)!!
            val nums = extractBaseNumbers(words, lang, from)
            if (nums.size >= 1) return Intent.Convert(from, nums[0], to)
            // number might be in target base words region too
            val nums2 = extractAnyNumber(words, lang)
            if (nums2.size >= 1) return Intent.Convert(from, nums2[0], to)
        }
        if (convertVerb && baseWords.size == 1) {
            // "convert binary 101101 to decimal" where target was noise-swallowed
            val from = baseOf(baseWords[0], lang)!!
            val nums = extractBaseNumbers(words, lang, from)
            if (nums.size >= 1) {
                // guess target: decimal unless from is decimal
                val to = if (from == 10) 2 else 10
                return Intent.Convert(from, nums[0], to)
            }
        }
        return null
    }

    private fun isNoise(word: String, lang: String): Boolean {
        if (word in QUESTION_WORDS || word in noiseWords(lang)) return true
        if (isConvertVerb(word, lang)) return true
        if (isOpVerb(word, lang)) return true
        if (lang == "kk" && (word in KZ_BRACKET || word in KZ_OPEN || word in KZ_CLOSE)) return true
        if (lang == "ru" && (word in RU_BRACKET || word in RU_OPEN || word in RU_CLOSE)) return true
        if (lang == "en" && (word in EN_BRACKET || word in EN_OPEN || word in EN_CLOSE)) return true
        return false
    }

    private fun extractBaseNumbers(words: List<String>, lang: String, base: Int): List<String> {
        val out = mutableListOf<String>()
        var i = 0
        while (i < words.size) {
            val w = words[i]
            if (baseOf(w, lang) != null) { i++; continue }
            if (isNoise(w, lang)) { i++; continue }
            // digit token
            if (Regex("^\\d+$").matches(w)) {
                if (validDigits(w, base)) { out += w.uppercase(); i++; continue } else { i++; continue }
            }
            // run of digit-words 0..9 ("бір нөл бір нөл бір")
            if (SpokenNumbers.classify(w).isDigitUnit) {
                val digits = StringBuilder()
                var j = i
                while (j < words.size && !isNoise(words[j], lang) && baseOf(words[j], lang) == null) {
                    val c = SpokenNumbers.classify(words[j])
                    if (c.isDigitUnit) { digits.append(c.number!!.toInt()); j++ } else break
                }
                if (digits.isNotEmpty() && validDigits(digits.toString(), base)) { out += digits.toString(); i = j; continue }
                i = maxOf(j, i + 1); continue
            }
            // hex letter inside text like "AF" (en/ru) — accept [0-9A-Fa-f]+
            if (Regex("^[0-9A-Fa-f]+$").matches(w) && validDigits(w, base)) { out += w.uppercase(); i++; continue }
            i++
        }
        return out
    }

    private fun extractAnyNumber(words: List<String>, lang: String): List<String> {
        val out = mutableListOf<String>()
        for (w in words) {
            if (Regex("^\\d+$").matches(w)) out += w.uppercase()
        }
        return out
    }

    private fun validDigits(s: String, base: Int): Boolean = try {
        java.math.BigInteger(s, base); true
    } catch (e: NumberFormatException) { false }
}
