package com.example.voicecalculator.numbersystem

import java.math.BigInteger

/** Deterministic base conversion and bitwise arithmetic for BIN/OCT/DEC/HEX. */
object NumberSystems {

    val BASES = listOf(2, 8, 10, 16)

    fun name(base: Int) = when (base) {
        2 -> "BIN"; 8 -> "OCT"; 10 -> "DEC"; 16 -> "HEX"; else -> "BASE$base"
    }

    fun isValid(text: String, base: Int): Boolean {
        val t = text.trim().replace("_", "").uppercase()
        if (t.isEmpty() || t == "-") return false
        return try { BigInteger(t, base); true } catch (e: NumberFormatException) { false }
    }

    fun toDecimal(text: String, base: Int): BigInteger =
        BigInteger(text.trim().replace("_", "").uppercase(), base)

    fun fromDecimal(value: BigInteger, base: Int): String =
        value.toString(base).uppercase()

    fun convert(text: String, from: Int, to: Int): String =
        fromDecimal(toDecimal(text, from), to)

    /**
     * Human-readable conversion steps.
     * to decimal: positional expansion; from decimal: repeated division.
     */
    fun conversionSteps(text: String, from: Int, to: Int): List<String> {
        val steps = mutableListOf<String>()
        val value = toDecimal(text, from)
        if (to == 10 && from != 10) {
            val digits = text.trim().replace("_", "").uppercase()
            val parts = mutableListOf<String>()
            for ((i, ch) in digits.withIndex()) {
                val d = BigInteger(ch.toString(), from)
                val power = (digits.length - 1 - i)
                val term = if (power == 0) "${digitLabel(ch, from)}"
                else "${digitLabel(ch, from)}×${from}^$power"
                parts += "$term = ${d.multiply(BigInteger(from.toString()).pow(power))}"
            }
            steps += parts
            steps += "Σ = ${value.toString(10)}"
        } else if (from == 10 && to != 10) {
            var n = value
            val b = BigInteger(to.toString())
            if (n == BigInteger.ZERO) steps += "0 ÷ $to = 0, remainder 0"
            while (n > BigInteger.ZERO) {
                val div = n.divide(b)
                val rem = n.remainder(b)
                steps += "${n.toString(10)} ÷ $to = ${div.toString(10)}, remainder ${rem.toString(to).uppercase()}"
                n = div
            }
            steps += "read remainders bottom-up: ${value.toString(to).uppercase()}"
        } else if (from != 10 && to != 10) {
            steps += "${text.uppercase()}${baseTag(from)} = ${value.toString(10)} (DEC)"
            steps += "${value.toString(10)} (DEC) = ${value.toString(to).uppercase()}${baseTag(to)}"
        }
        return steps
    }

    fun baseTag(base: Int) = when (base) {
        2 -> "₂"; 8 -> "₈"; 10 -> "₁₀"; 16 -> "₁₆"; else -> ""
    }

    private fun digitLabel(ch: Char, base: Int) = ch.toString().uppercase()

    // ---------- arithmetic in a base ----------

    fun arithmetic(aText: String, bText: String, op: Char, base: Int): String {
        val a = toDecimal(aText, base)
        val b = toDecimal(bText, base)
        if (op == '÷' && b.signum() == 0) throw ArithmeticException("DIV0")
        val r = when (op) {
            '+' -> a.add(b)
            '-' -> a.subtract(b)
            '×' -> a.multiply(b)
            '÷' -> a.divide(b)
            else -> throw IllegalArgumentException("op")
        }
        return fromDecimal(r, base)
    }

    // ---------- bitwise with fixed width (two's complement) ----------

    val WIDTHS = listOf(8, 16, 32, 64)

    private fun mask(width: Int) = BigInteger.ONE.shiftLeft(width).subtract(BigInteger.ONE)

    private fun wrap(v: BigInteger, width: Int): BigInteger {
        val m = mask(width)
        return v.and(m)
    }

    fun toSigned(v: BigInteger, width: Int): BigInteger =
        if (v.testBit(width - 1)) v.subtract(BigInteger.ONE.shiftLeft(width)) else v

    fun fromSigned(v: BigInteger, width: Int): BigInteger = wrap(v, width)

    fun bitwise(aText: String, bText: String?, op: String, base: Int, width: Int): String {
        val a = fromSigned(toDecimal(aText, base), width)
        val result = when (op) {
            "AND" -> a.and(fromSigned(toDecimal(bText!!, base), width))
            "OR" -> a.or(fromSigned(toDecimal(bText!!, base), width))
            "XOR" -> a.xor(fromSigned(toDecimal(bText!!, base), width))
            "NOT" -> a.not().and(mask(width))
            "SHL" -> a.shiftLeft(bText!!.toInt()).and(mask(width))
            "SHR" -> a.shiftRight(bText!!.toInt())
            else -> throw IllegalArgumentException("op")
        }
        return fromDecimal(wrap(result, width), base)
    }
}
