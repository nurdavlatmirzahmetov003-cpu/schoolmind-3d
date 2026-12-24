package com.example.voicecalculator.math

import java.math.BigDecimal
import java.math.BigInteger
import java.math.MathContext
import java.math.RoundingMode

/**
 * Deterministic evaluator. Exact integer arithmetic uses BigInteger; division
 * falls back to BigDecimal; scientific functions use double with result
 * snapped to 12 significant digits so sin(30)=0.5, not 0.4999999...
 */
object Evaluator {

    enum class AngleMode { DEG, RAD }

    class Config(
        val angleMode: AngleMode = AngleMode.DEG,
        val precision: Int = 10
    )

    private val MC = MathContext(34, RoundingMode.HALF_EVEN)

    fun evaluate(node: Node, cfg: Config = Config()): BigDecimal = round(evalRaw(node, cfg), cfg.precision)

    /** Internal: no intermediate rounding — only the final result is rounded. */
    private fun evalRaw(node: Node, cfg: Config): BigDecimal = when (node) {
        is Node.Num -> node.value
        is Node.Neg -> evalRaw(node.inner, cfg).negate()
        is Node.Percent -> evalRaw(node.inner, cfg).divide(BigDecimal(100), MC)
        is Node.Factorial -> factorial(evalRaw(node.inner, cfg))
        is Node.Call -> call(node, cfg)
        is Node.Bin -> binary(node, cfg)
    }

    fun evaluateExpression(expr: String, cfg: Config = Config()): BigDecimal =
        evaluate(Parser.parse(expr), cfg)

    // ---------- operators ----------

    private fun binary(node: Node.Bin, cfg: Config): BigDecimal {
        val l = evalRaw(node.left, cfg)
        // Percent relative semantics for + and -: 200 + 10% = 220, 200 - 10% = 180
        if ((node.op == '+' || node.op == '-') && node.right is Node.Percent) {
            val p = evalRaw(node.right, cfg) // already /100
            val part = l.multiply(p)
            return if (node.op == '+') l.add(part) else l.subtract(part)
        }
        val r = evalRaw(node.right, cfg)
        return when (node.op) {
            '+' -> add(l, r)
            '-' -> sub(l, r)
            '*' -> mul(l, r)
            '/' -> div(l, r)
            'm' -> mod(l, r)
            '^' -> pow(l, r)
            else -> throw MathException(MathErrorKind.INVALID_EXPRESSION, node.op.toString())
        }
    }

    private fun isInt(v: BigDecimal) = v.stripTrailingZeros().scale() <= 0

    private fun add(l: BigDecimal, r: BigDecimal): BigDecimal {
        if (isInt(l) && isInt(r)) return BigDecimal(bigInt(l).add(bigInt(r)))
        return l.add(r, MC)
    }

    private fun sub(l: BigDecimal, r: BigDecimal): BigDecimal {
        if (isInt(l) && isInt(r)) return BigDecimal(bigInt(l).subtract(bigInt(r)))
        return l.subtract(r, MC)
    }

    private fun mul(l: BigDecimal, r: BigDecimal): BigDecimal {
        if (isInt(l) && isInt(r)) return BigDecimal(bigInt(l).multiply(bigInt(r)))
        return l.multiply(r, MC)
    }

    private fun div(l: BigDecimal, r: BigDecimal): BigDecimal {
        if (r.signum() == 0) throw MathException(MathErrorKind.DIVIDE_BY_ZERO)
        if (isInt(l) && isInt(r)) {
            val bi = bigInt(l)
            val br = bigInt(r)
            val qr = bi.divideAndRemainder(br)
            if (qr[1].signum() == 0) return BigDecimal(qr[0])
        }
        return try {
            l.divide(r, MC)
        } catch (e: ArithmeticException) {
            throw MathException(MathErrorKind.DIVIDE_BY_ZERO)
        }
    }

    private fun mod(l: BigDecimal, r: BigDecimal): BigDecimal {
        if (r.signum() == 0) throw MathException(MathErrorKind.MODULO_BY_ZERO)
        if (isInt(l) && isInt(r)) return BigDecimal(bigInt(l).remainder(bigInt(r)))
        return l.subtract(l.divide(r, 0, RoundingMode.FLOOR).multiply(r))
    }

    private fun pow(l: BigDecimal, r: BigDecimal): BigDecimal {
        if (isInt(l) && isInt(r) && r.signum() >= 0) {
            val exp = bigInt(r)
            if (exp.bitLength() > 14) throw MathException(MathErrorKind.TOO_LARGE)
            val e = exp.toInt()
            val base = bigInt(l)
            if (e > 0 && base.signum() != 0 && base.bitLength() * e > 4096)
                throw MathException(MathErrorKind.TOO_LARGE)
            return BigDecimal(base.pow(e))
        }
        if (isInt(r)) {
            val e = try { r.toBigIntegerExact().intValueExact() } catch (e: ArithmeticException) { null }
                ?: throw MathException(MathErrorKind.TOO_LARGE)
            if (kotlin.math.abs(e) <= 999) {
                val p = l.pow(kotlin.math.abs(e), MC)
                return if (e < 0) BigDecimal.ONE.divide(p, MC) else p
            }
        }
        val result = Math.pow(l.toDouble(), r.toDouble())
        if (result.isNaN() || result.isInfinite())
            throw MathException(MathErrorKind.DOMAIN)
        return BigDecimal(result)
    }

    private fun factorial(v: BigDecimal): BigDecimal {
        if (!isInt(v) || v.signum() < 0) throw MathException(MathErrorKind.FACTORIAL_INVALID)
        val n = v.toBigIntegerExact()
        if (n.bitLength() > 12) throw MathException(MathErrorKind.TOO_LARGE) // > 4095!
        var acc = BigInteger.ONE
        var i = BigInteger.TWO
        while (i <= n) { acc = acc.multiply(i); i = i.add(BigInteger.ONE) }
        return BigDecimal(acc)
    }

    // ---------- functions ----------

    private val TWO_ARG = setOf("root", "min", "max")

    private fun call(node: Node.Call, cfg: Config): BigDecimal {
        val name = node.name
        val expected = if (name in TWO_ARG) 2 else 1
        if (node.args.size != expected) throw MathException(MathErrorKind.INVALID_EXPRESSION, name)
        val a = evalRaw(node.args[0], cfg)
        val b = if (expected == 2) evalRaw(node.args[1], cfg) else null

        // exact integer n-th roots
        when (name) {
            "sqrt" -> return rootExact(a, 2)
            "cbrt" -> return rootExact(a, 3)
            "root" -> {
                val n = try { b!!.toBigIntegerExact().intValueExact() } catch (e: ArithmeticException) { null }
                if (n == null || n < 1) throw MathException(MathErrorKind.DOMAIN)
                return rootExact(a, n)
            }
        }

        val ad = a.toDouble()
        val result = when (name) {
            "abs" -> return a.abs()
            "ln" -> { if (a.signum() <= 0) throw MathException(MathErrorKind.DOMAIN); Math.log(ad) }
            "log10" -> { if (a.signum() <= 0) throw MathException(MathErrorKind.DOMAIN); Math.log10(ad) }
            "log2" -> { if (a.signum() <= 0) throw MathException(MathErrorKind.DOMAIN); Math.log(ad) / Math.log(2.0) }
            "sin" -> Math.sin(toRad(ad, cfg))
            "cos" -> Math.cos(toRad(ad, cfg))
            "tan" -> {
                // tan is undefined at 90В° (+180k) in degrees; double gives huge values
                val rad = toRad(ad, cfg)
                val cos = Math.cos(rad)
                if (kotlin.math.abs(cos) < 1e-15) throw MathException(MathErrorKind.DOMAIN)
                Math.sin(rad) / cos
            }
            "asin" -> { if (ad < -1.0 || ad > 1.0) throw MathException(MathErrorKind.DOMAIN); fromRad(Math.asin(ad), cfg) }
            "acos" -> { if (ad < -1.0 || ad > 1.0) throw MathException(MathErrorKind.DOMAIN); fromRad(Math.acos(ad), cfg) }
            "atan" -> fromRad(Math.atan(ad), cfg)
            "floor" -> return BigDecimal(Math.floor(ad).toBigDecimal().toBigInteger())
            "ceil" -> return BigDecimal(Math.ceil(ad).toBigDecimal().toBigInteger())
            "round" -> return BigDecimal(Math.round(ad).toBigDecimal().toBigInteger())
            "min" -> return minOf(a, b!!)
            "max" -> return maxOf(a, b!!)
            else -> throw MathException(MathErrorKind.INVALID_EXPRESSION, name)
        }
        if (result.isNaN() || result.isInfinite()) throw MathException(MathErrorKind.DOMAIN)
        // snap floating-point residue of trig results: cos(90 deg) -> 0, not 6.1e-17
        val snapped = if (kotlin.math.abs(result) < 1e-12) 0.0 else result
        return BigDecimal(snapped)
    }

    private fun toRad(degOrRad: Double, cfg: Config): Double =
        if (cfg.angleMode == AngleMode.DEG) Math.toRadians(degOrRad) else degOrRad

    private fun fromRad(rad: Double, cfg: Config): Double =
        if (cfg.angleMode == AngleMode.DEG) Math.toDegrees(rad) else rad

    /** Exact integer k-th root when the operand is a perfect k-th power; otherwise double. */
    private fun rootExact(v: BigDecimal, k: Int): BigDecimal {
        if (v.signum() < 0) {
            if (k % 2 == 1) {
                // odd root of negative: compute on magnitude
                val r = rootExact(v.negate(), k).negate()
                return r
            }
            throw MathException(MathErrorKind.DOMAIN)
        }
        if (isInt(v)) {
            val n = v.toBigIntegerExact()
            val root = integerRoot(n, k)
            if (root != null) return BigDecimal(root)
        }
        val result = Math.pow(v.toDouble(), 1.0 / k)
        if (result.isNaN() || result.isInfinite()) throw MathException(MathErrorKind.DOMAIN)
        return BigDecimal(result)
    }

    /** Returns r such that r^k == n, or null if n is not a perfect k-th power. */
    private fun integerRoot(n: BigInteger, k: Int): BigInteger? {
        if (n == BigInteger.ZERO) return BigInteger.ZERO
        if (n == BigInteger.ONE) return BigInteger.ONE
        var lo = BigInteger.ONE
        var hi = n
        while (lo <= hi) {
            val mid = lo.add(hi).shiftRight(1)
            val p = mid.pow(k)
            when (p.compareTo(n)) {
                0 -> return mid
                -1 -> lo = mid.add(BigInteger.ONE)
                else -> hi = mid.subtract(BigInteger.ONE)
            }
        }
        return null
    }

    // ---------- helpers ----------

    private fun bigInt(v: BigDecimal): BigInteger = v.toBigIntegerExact()

    /** Round to `precision` significant digits; snap tiny floating residue (0.30000000000000004 -> 0.3). */
    fun round(v: BigDecimal, precision: Int): BigDecimal {
        if (v.signum() == 0) return BigDecimal.ZERO
        val rounded = v.round(MathContext(precision.coerceIn(1, 15), RoundingMode.HALF_EVEN))
        val stripped = rounded.stripTrailingZeros()
        return if (stripped.scale() < 0) stripped.setScale(0) else stripped
    }
}

