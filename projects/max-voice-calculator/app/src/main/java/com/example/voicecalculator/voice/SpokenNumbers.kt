package com.example.voicecalculator.voice

import java.math.BigDecimal

/**
 * Spoken-number recognition for Kazakh, Russian and English.
 * Converts runs of number words (with case suffixes attached) into values.
 * Pure Kotlin so it is fully unit-testable.
 */
object SpokenNumbers {

    /** A token produced by the word scan. */
    data class Word(
        val raw: String,
        val number: BigDecimal? = null,
        val isMultiplier: Boolean = false,      // hundred / thousand / million ...
        val isDigitUnit: Boolean = false,       // standalone 0..9 word usable as a digit in base strings
        val suffix: String = "",
        val isNumberWord: Boolean = false
    )

    // Kazakh
    private val KZ_UNITS = mapOf(
        "нөл" to 0L, "бір" to 1L, "екі" to 2L, "үш" to 3L, "төрт" to 4L, "бес" to 5L,
        "алты" to 6L, "жеті" to 7L, "сегіз" to 8L, "тоғыз" to 9L,
        "он" to 10L, "жиырма" to 20L, "отыз" to 30L, "қырық" to 40L, "елу" to 50L,
        "алпыс" to 60L, "жетпіс" to 70L, "сексен" to 80L, "тоқсан" to 90L
    )
    private val KZ_MULTIPLIERS = mapOf(
        "жүз" to 100L, "мың" to 1000L, "миллион" to 1_000_000L,
        "миллиард" to 1_000_000_000L, "триллион" to 1_000_000_000_000L
    )

    // Russian (incl. common oblique forms ASR produces)
    private val RU_UNITS = mapOf(
        "ноль" to 0L, "нуль" to 0L, "один" to 1L, "одна" to 1L, "одно" to 1L,
        "два" to 2L, "две" to 2L, "три" to 3L, "четыре" to 4L, "пять" to 5L,
        "шесть" to 6L, "семь" to 7L, "восемь" to 8L, "девять" to 9L,
        "десять" to 10L, "одиннадцать" to 11L, "двенадцать" to 12L, "тринадцать" to 13L,
        "четырнадцать" to 14L, "пятнадцать" to 15L, "шестнадцать" to 16L,
        "семнадцать" to 17L, "восемнадцать" to 18L, "девятнадцать" to 19L,
        "двадцать" to 20L, "тридцать" to 30L, "сорок" to 40L, "пятьдесят" to 50L,
        "шестьдесят" to 60L, "семьдесят" to 70L, "восемьдесят" to 80L, "девяносто" to 90L,
        "одиннадцати" to 11L, "двенадцати" to 12L, "тринадцати" to 13L,
        "четырнадцати" to 14L, "пятнадцати" to 15L, "шестнадцати" to 16L,
        "семнадцати" to 17L, "восемнадцати" to 18L, "девятнадцати" to 19L,
        "двадцати" to 20L, "тридцати" to 30L, "сорока" to 40L, "пятидесяти" to 50L,
        "шестидесяти" to 60L, "семидесяти" to 70L, "восьмидесяти" to 80L, "девяноста" to 90L,
        "двух" to 2L, "трёх" to 3L, "трех" to 3L, "четырёх" to 4L, "четырех" to 4L,
        "пяти" to 5L, "шести" to 6L, "семи" to 7L, "восьми" to 8L, "девяти" to 9L,
        "десяти" to 10L, "одного" to 1L, "одной" to 1L
    )
    private val RU_MULTIPLIERS = mapOf(
        "сто" to 100L, "ста" to 100L, "двести" to 200L, "двеста" to 200L,
        "триста" to 300L, "треста" to 300L,
        "четыреста" to 400L, "пятьсот" to 500L, "шестьсот" to 600L,
        "семьсот" to 700L, "восемьсот" to 800L, "девятьсот" to 900L,
        "двухсот" to 200L, "трёхсот" to 300L, "трехсот" to 300L, "четырёхсот" to 400L,
        "четырехсот" to 400L, "пятисот" to 500L, "шестисот" to 600L,
        "семисот" to 700L, "восьмисот" to 800L, "девятисот" to 900L,
        "тысяча" to 1000L, "тысячи" to 1000L, "тысяч" to 1000L, "тысяче" to 1000L, "тысячей" to 1000L,
        "миллион" to 1_000_000L, "миллиона" to 1_000_000L, "миллионов" to 1_000_000L,
        "миллиардов" to 1_000_000_000L, "миллиарда" to 1_000_000_000L, "миллиард" to 1_000_000_000L
    )
    // RUHundreds must multiply like 300 = 3*100 handled by explicit values above.

    // English
    private val EN_UNITS = mapOf(
        "zero" to 0L, "oh" to 0L, "one" to 1L, "two" to 2L, "three" to 3L, "four" to 4L,
        "five" to 5L, "six" to 6L, "seven" to 7L, "eight" to 8L, "nine" to 9L,
        "ten" to 10L, "eleven" to 11L, "twelve" to 12L, "thirteen" to 13L, "fourteen" to 14L,
        "fifteen" to 15L, "sixteen" to 16L, "seventeen" to 17L, "eighteen" to 18L, "nineteen" to 19L,
        "twenty" to 20L, "thirty" to 30L, "forty" to 40L, "fifty" to 50L,
        "sixty" to 60L, "seventy" to 70L, "eighty" to 80L, "ninety" to 90L
    )
    private val EN_MULTIPLIERS = mapOf(
        "hundred" to 100L, "thousand" to 1000L, "million" to 1_000_000L,
        "billion" to 1_000_000_000L, "trillion" to 1_000_000_000_000L
    )

    data class Lookup(val value: Long, val multiplier: Boolean)

    /** Language-specific number-word checks used by AUTO language detection. */
    fun isKzNumberWord(w: String) = KZ_UNITS.containsKey(w) || KZ_MULTIPLIERS.containsKey(w)
    fun isRuNumberWord(w: String) = RU_UNITS.containsKey(w) || RU_MULTIPLIERS.containsKey(w)
    fun isEnNumberWord(w: String) = EN_UNITS.containsKey(w) || EN_MULTIPLIERS.containsKey(w)

    private val ALL: Map<String, Lookup> = buildMap {
        fun put(words: Map<String, Long>, mult: Boolean) =
            words.forEach { (w, v) -> put(w, Lookup(v, mult)) }
        put(KZ_UNITS, false); put(KZ_MULTIPLIERS, true)
        put(RU_UNITS, false); put(RU_MULTIPLIERS, true)
        put(EN_UNITS, false); put(EN_MULTIPLIERS, true)
    }

    /** Longest number-word prefix of `word`; returns value + remainder suffix. */
    fun lookupPrefix(word: String): Pair<Lookup, String>? {
        var best: Pair<Lookup, String>? = null
        var bestLen = 0
        for ((w, l) in ALL) {
            if (w.length > bestLen && word.startsWith(w)) {
                val rest = word.substring(w.length)
                // the remainder must be a case ending, not another number word
                if (rest.isNotEmpty() && ALL.containsKey(rest)) continue
                best = l to rest
                bestLen = w.length
            }
        }
        return best
    }

    /** Parse a run of words into a number; returns null if the run is not a number. */
    fun parseRun(words: List<String>): BigDecimal? {
        if (words.isEmpty()) return null
        var result = 0L
        var current = 0L
        var seen = false
        for (w in words) {
            val lu = ALL[w] ?: lookupPrefix(w)?.first ?: return null
            seen = true
            when {
                lu.multiplier -> {
                    val coeff = if (current == 0L) 1L else current
                    result += coeff * lu.value
                    current = 0L
                }
                else -> current += lu.value
            }
        }
        if (!seen) return null
        result += current
        return BigDecimal(result)
    }

    /**
     * Scan a word list; words that are part of number runs are replaced by their
     * decimal representation (suffix preserved on the produced token).
     */
    fun annotate(words: List<Word>): List<Word> {
        val out = mutableListOf<Word>()
        var i = 0
        while (i < words.size) {
            val w = words[i]
            if (w.isNumberWord) {
                var j = i
                val run = mutableListOf<String>()
                while (j < words.size && words[j].isNumberWord) { run += words[j].raw; j++ }
                val value = parseRun(run)
                if (value != null) {
                    val last = words[j - 1]
                    out += w.copy(raw = value.toPlainString(), number = value, suffix = last.suffix, isNumberWord = true)
                    i = j
                } else {
                    out += w
                    i++
                }
            } else { out += w; i++ }
        }
        return out
    }

    /** Classify a raw lowercase word into a Word token. */
    fun classify(raw: String): Word {
        ALL[raw]?.let {
            return Word(raw, number = BigDecimal(it.value), isMultiplier = it.multiplier,
                isDigitUnit = !it.multiplier && it.value in 0..9, isNumberWord = true)
        }
        val pref = lookupPrefix(raw)
        if (pref != null) {
            val (lu, suffix) = pref
            return Word(raw, number = BigDecimal(lu.value), isMultiplier = lu.multiplier,
                isDigitUnit = !lu.multiplier && lu.value in 0..9, suffix = suffix, isNumberWord = true)
        }
        return Word(raw)
    }
}
