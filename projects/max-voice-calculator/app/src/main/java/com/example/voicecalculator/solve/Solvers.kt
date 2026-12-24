package com.example.voicecalculator.solve

import java.math.BigDecimal
import java.math.BigInteger
import java.math.MathContext
import java.math.RoundingMode

/** Deterministic school-level solvers: linear/quadratic equations, proportion, percent, statistics. */
object Solvers {

    private val MC = MathContext(20, RoundingMode.HALF_EVEN)

    fun bd(s: String): BigDecimal = BigDecimal(s.trim().replace(',', '.'))

    // ---------- linear equation ax + b = c ----------

    data class LinearResult(val a: BigDecimal, val b: BigDecimal, val c: BigDecimal, val x: BigDecimal, val steps: List<String>)

    /** Solves a*x + b = c. Throws IllegalArgumentException when a == 0 and inconsistent. */
    fun linear(a: BigDecimal, b: BigDecimal, c: BigDecimal): LinearResult {
        if (a.signum() == 0) throw IllegalArgumentException("a_must_not_be_zero")
        val x = c.subtract(b).divide(a, MC)
        val steps = listOf(
            "${fmt(a)}x + ${fmt(b)} = ${fmt(c)}",
            "${fmt(a)}x = ${fmt(c)} − ${fmt(b)} = ${fmt(c.subtract(b))}",
            "x = ${fmt(c.subtract(b))} ÷ ${fmt(a)} = ${fmt(x)}"
        )
        return LinearResult(a, b, c, x, steps)
    }

    /** Parses "2x+3=11", "5 - x = 2", "-3x = 9" style linear equations. */
    fun parseLinear(eq: String): LinearResult? {
        val sides = eq.replace("−", "-").replace("×", "*").replace("÷", "/").split("=")
        if (sides.size != 2) return null
        val left = poly1(sides[0]) ?: return null
        val right = poly1(sides[1]) ?: return null
        // left: a1 x + b1 ; right: a2 x + b2 → (a1-a2)x = b2-b1
        val a = left.first.subtract(right.first)
        val b = left.second
        val c = right.second
        if (a.signum() == 0) return null
        val x = c.subtract(b).divide(a, MC)
        val steps = listOf(
            "(${fmt(left.first)})x + (${fmt(left.second)}) = (${fmt(right.first)})x + (${fmt(right.second)})",
            "(${fmt(a)})x = ${fmt(c)} − (${fmt(b)}) = ${fmt(c.subtract(b))}",
            "x = ${fmt(x)}"
        )
        return LinearResult(a, b, c, x, steps)
    }

    /** Returns (coefficient of x, constant) for one side. */
    private fun poly1(side: String): Pair<BigDecimal, BigDecimal>? {
        var a = BigDecimal.ZERO
        var b = BigDecimal.ZERO
        var i = 0
        val s = side.replace(" ", "").replace("*", "")
        if (s.isEmpty()) return null
        while (i < s.length) {
            var sign = BigDecimal.ONE
            if (s[i] == '+') { i++ } else if (s[i] == '-') { sign = BigDecimal(-1); i++ }
            var num = StringBuilder()
            var hasX = false
            while (i < s.length && (s[i].isDigit() || s[i] == '.')) { num.append(s[i]); i++ }
            if (i < s.length && (s[i] == 'x' || s[i] == 'X')) { hasX = true; i++ }
            val value = if (num.isEmpty()) BigDecimal.ONE else BigDecimal(num.toString())
            val term = value.multiply(sign)
            if (hasX) a = a.add(term) else b = b.add(term)
            if (i < s.length && s[i] != '+' && s[i] != '-') return null
        }
        return a to b
    }

    // ---------- quadratic ax^2 + bx + c = 0 ----------

    data class QuadResult(
        val a: BigDecimal, val b: BigDecimal, val c: BigDecimal,
        val discriminant: BigDecimal,
        val roots: List<BigDecimal>,
        val steps: List<String>
    )

    fun quadratic(a: BigDecimal, b: BigDecimal, c: BigDecimal): QuadResult {
        if (a.signum() == 0) throw IllegalArgumentException("a_must_not_be_zero")
        val d = b.multiply(b).subtract(a.multiply(c).multiply(BigDecimal(4)))
        val steps = mutableListOf(
            "D = b² − 4ac = (${fmt(b)})² − 4·${fmt(a)}·${fmt(c)} = ${fmt(d)}"
        )
        val roots: List<BigDecimal> = when {
            d.signum() > 0 -> {
                val sqrtD = sqrtBd(d)
                val r1 = b.negate().add(sqrtD).divide(a.multiply(BigDecimal(2)), MC)
                val r2 = b.negate().subtract(sqrtD).divide(a.multiply(BigDecimal(2)), MC)
                steps += "x₁ = (−b + √D) / 2a = (${fmt(b.negate())} + ${fmt(sqrtD)}) / ${fmt(a.multiply(BigDecimal(2)))} = ${fmt(r1)}"
                steps += "x₂ = (−b − √D) / 2a = (${fmt(b.negate())} − ${fmt(sqrtD)}) / ${fmt(a.multiply(BigDecimal(2)))} = ${fmt(r2)}"
                listOf(r1, r2)
            }
            d.signum() == 0 -> {
                val r = b.negate().divide(a.multiply(BigDecimal(2)), MC)
                steps += "x = −b / 2a = ${fmt(r)}"
                listOf(r)
            }
            else -> emptyList()
        }
        return QuadResult(a, b, c, d, roots, steps)
    }

    private fun sqrtBd(v: BigDecimal): BigDecimal {
        // integer perfect square shortcut, otherwise double
        try {
            val bi = v.toBigIntegerExact()
            if (bi.signum() >= 0) {
                var x = bi
                var y = x.add(BigInteger.ONE).divide(BigInteger.TWO)
                while (y < x) { x = y; y = x.add(bi.divide(x)).divide(BigInteger.TWO) }
                if (x.multiply(x) == bi) return BigDecimal(x)
            }
        } catch (e: ArithmeticException) { /* not integer */ }
        return BigDecimal(kotlin.math.sqrt(v.toDouble()))
    }

    // ---------- proportion a/b = c/x ----------

    fun proportion(a: BigDecimal, b: BigDecimal, c: BigDecimal): BigDecimal {
        if (a.signum() == 0) throw IllegalArgumentException("a_must_not_be_zero")
        return b.multiply(c).divide(a, MC)
    }

    // ---------- percent ----------

    fun percentOf(p: BigDecimal, of: BigDecimal): BigDecimal =
        of.multiply(p).divide(BigDecimal(100), MC)

    fun percentWhatIs(part: BigDecimal, whole: BigDecimal): BigDecimal {
        if (whole.signum() == 0) throw IllegalArgumentException("zero")
        return part.multiply(BigDecimal(100)).divide(whole, MC)
    }

    fun percentWhole(p: BigDecimal, part: BigDecimal): BigDecimal {
        if (p.signum() == 0) throw IllegalArgumentException("zero")
        return part.multiply(BigDecimal(100)).divide(p, MC)
    }

    // ---------- statistics ----------

    data class Stats(
        val count: Long, val mean: BigDecimal, val median: BigDecimal,
        val min: BigDecimal, val max: BigDecimal, val stddev: BigDecimal
    )

    fun statistics(values: List<BigDecimal>): Stats {
        if (values.isEmpty()) throw IllegalArgumentException("empty")
        val sorted = values.sorted()
        val n = values.size
        val sum = values.reduce { acc, v -> acc.add(v) }
        val mean = sum.divide(BigDecimal(n), MC)
        val median = if (n % 2 == 1) sorted[n / 2]
        else sorted[n / 2 - 1].add(sorted[n / 2]).divide(BigDecimal(2), MC)
        val variance = values.map { it.subtract(mean).pow(2) }.reduce { acc, v -> acc.add(v) }
            .divide(BigDecimal(n), MC)
        val stddev = BigDecimal(kotlin.math.sqrt(variance.toDouble()))
        return Stats(n.toLong(), mean, median, sorted.first(), sorted.last(), stddev)
    }

    fun fmt(v: BigDecimal): String {
        val s = v.stripTrailingZeros().let { if (it.scale() < 0) it.setScale(0) else it }.toPlainString()
        return s
    }
}
