package com.example.voicecalculator.math

import java.math.BigDecimal

/**
 * Produces clean, display-ready results: no trailing ".0", configurable
 * precision, scientific notation only for extreme magnitudes.
 */
object Formatter {

    fun format(value: BigDecimal, precision: Int = 10): String {
        if (value.signum() == 0) return "0"
        val v = Evaluator.round(value, precision)
        if (v.signum() == 0) return "0"
        val abs = v.abs()
        return if (abs >= BigDecimal("1e15") || abs < BigDecimal("1e-9")) {
            scientific(v, precision)
        } else {
            v.stripTrailingZeros().let { if (it.scale() < 0) it.setScale(0) else it }.toPlainString()
        }
    }

    private fun scientific(v: BigDecimal, precision: Int): String {
        val e = expOf(v)
        val mantissa = Evaluator.round(v.movePointLeft(e.toInt()), precision.coerceAtMost(10))
        val m = mantissa.stripTrailingZeros().let { if (it.scale() < 0) it.setScale(0) else it }
        return "${m.toPlainString()}×10^$e"
    }

    private fun expOf(v: BigDecimal): Long {
        val stripped = v.stripTrailingZeros()
        // adjusted exponent: unscaledValue digits - scale - 1
        val digits = stripped.unscaledValue().abs().toString().length
        return (digits.toLong() - stripped.scale() - 1)
    }

    /** Format used by TTS: plain, no symbols beyond minus and dot. */
    fun speakable(value: BigDecimal, precision: Int = 10): String =
        format(value, precision).replace("×10^", "e")
}
