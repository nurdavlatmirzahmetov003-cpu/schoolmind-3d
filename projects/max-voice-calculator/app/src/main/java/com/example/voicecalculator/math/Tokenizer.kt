package com.example.voicecalculator.math

import java.math.BigDecimal

sealed class Token {
    data class Num(val value: BigDecimal) : Token()
    data class Op(val symbol: Char) : Token()          // + - * / ^ %(mod handled as func) 
    data class Func(val name: String) : Token()        // sqrt, sin, min, root ...
    object LParen : Token()
    object RParen : Token()
    object Comma : Token()
    object Bang : Token()                              // factorial postfix
    object Percent : Token()                           // percent postfix
}

/**
 * Pure-Kotlin tokenizer. Accepts a human-friendly expression using symbols
 * (× ÷ − √ π), the words "mod", "pi", "e", scientific notation and decimal
 * commas. Throws MathException(INVALID_EXPRESSION) on garbage.
 */
object Tokenizer {

    private val FUNCS = setOf(
        "sqrt", "cbrt", "root", "abs", "ln", "log", "log10", "log2",
        "sin", "cos", "tan", "asin", "acos", "atan",
        "floor", "ceil", "round", "min", "max"
    )

    fun normalize(input: String): String = input
        .replace('×', '*')
        .replace('·', '*')
        .replace('⋅', '*')
        .replace('÷', '/')
        .replace(':', '/')
        .replace('−', '-')
        .replace('–', '-')
        .replace('—', '-')
        .replace("√", "sqrt")
        .replace("π", "pi")
        .replace("ⅇ", "e")
        .replace(';', ',')

    fun tokenize(input: String): List<Token> {
        val s = normalize(input)
        val tokens = mutableListOf<Token>()
        var i = 0
        var parenDepth = 0
        while (i < s.length) {
            val c = s[i]
            when {
                c.isWhitespace() -> i++

                c.isDigit() || (c == '.' && i + 1 < s.length && s[i + 1].isDigit()) -> {
                    val start = i
                    var seenDot = false
                    while (i < s.length && (s[i].isDigit() || (s[i] == '.' && !seenDot))) {
                        if (s[i] == '.') seenDot = true
                        i++
                    }
                    // scientific notation: 1.5e-7 / 2E10
                    if (i < s.length && (s[i] == 'e' || s[i] == 'E')) {
                        var j = i + 1
                        if (j < s.length && (s[j] == '+' || s[j] == '-')) j++
                        if (j < s.length && s[j].isDigit()) {
                            while (j < s.length && s[j].isDigit()) j++
                            // "e" must not be followed by another letter (avoid eating "e" constant)
                            i = j
                        }
                    }
                    // locale decimal comma outside function args: 1,5 -> 1.5
                    if (!seenDot && parenDepth == 0 && i < s.length && s[i] == ',' &&
                        i + 1 < s.length && s[i + 1].isDigit()
                    ) {
                        i++ // consume the comma as decimal point
                        while (i < s.length && s[i].isDigit()) i++
                    }
                    val text = s.substring(start, i).replace(',', '.').replaceFirst(Regex("^\\."), "0.")
                    tokens += Token.Num(try { BigDecimal(text) } catch (e: NumberFormatException) {
                        throw MathException(MathErrorKind.INVALID_EXPRESSION, text)
                    })
                }

                c.isLetter() -> {
                    val start = i
                    while (i < s.length && s[i].isLetter()) i++
                    val word = s.substring(start, i).lowercase()
                    when (word) {
                        "pi" -> tokens += Token.Num(BigDecimal("3.14159265358979323846"))
                        "e" -> tokens += Token.Num(BigDecimal("2.71828182845904523536"))
                        "mod" -> tokens += Token.Op('m')
                        else -> {
                            val f = when (word) {
                                "log" -> "log10"
                                else -> word
                            }
                            if (f in FUNCS) tokens += Token.Func(f)
                            else throw MathException(MathErrorKind.INVALID_EXPRESSION, word)
                        }
                    }
                }

                c == '(' -> { tokens += Token.LParen; parenDepth++; i++ }
                c == ')' -> { if (parenDepth == 0) throw MathException(MathErrorKind.UNBALANCED_PARENS); tokens += Token.RParen; parenDepth--; i++ }
                c == ',' -> { tokens += Token.Comma; i++ }
                c == '!' -> { tokens += Token.Bang; i++ }
                c == '%' -> { tokens += Token.Percent; i++ }
                c == '+' || c == '-' || c == '*' || c == '/' || c == '^' -> { tokens += Token.Op(c); i++ }

                else -> throw MathException(MathErrorKind.INVALID_EXPRESSION, c.toString())
            }
        }
        if (parenDepth != 0) throw MathException(MathErrorKind.UNBALANCED_PARENS)
        return tokens
    }
}
