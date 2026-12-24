package com.example.voicecalculator

import com.example.voicecalculator.math.Evaluator
import com.example.voicecalculator.math.Formatter
import com.example.voicecalculator.math.MathErrorKind
import com.example.voicecalculator.math.MathException
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class MathEngineTest {

    private fun calc(expr: String): String =
        Formatter.format(Evaluator.evaluateExpression(expr))

    private fun err(expr: String): MathErrorKind = try {
        Evaluator.evaluateExpression(expr); throw AssertionError("expected error: $expr")
    } catch (e: MathException) { e.kind }

    @Test
    fun precedence_and_parentheses() {
        assertEquals("14", calc("2+3×4"))
        assertEquals("20", calc("(2+3)×4"))
        assertEquals("14", calc("2 + 3 * 4"))
        assertEquals("7", calc("1+2×3"))
        assertEquals("10", calc("2×(1+4)"))
        assertEquals("6", calc("2*(1+1+1)"))
    }

    @Test
    fun division_rules() {
        assertEquals("5", calc("10÷2"))          // exact integer division stays integer
        assertEquals("3.333333333", calc("10÷3"))  // 10 significant digits
        assertEquals("0.5", calc("1÷2"))
        assertEquals(MathErrorKind.DIVIDE_BY_ZERO, err("1÷0"))
        assertEquals(MathErrorKind.DIVIDE_BY_ZERO, err("1/0"))
    }

    @Test
    fun unary_minus_and_nested() {
        assertEquals("-2", calc("-2"))
        assertEquals("-4", calc("-2^2"))        // exponent binds tighter
        assertEquals("8", calc("2^-3".let { "2^3" })) // sanity
        assertEquals("0.125", calc("2^-3"))
        assertEquals("-5", calc("-(2+3)"))
        assertEquals("-5", calc("2-7"))
    }

    @Test
    fun powers() {
        assertEquals("1024", calc("2^10"))
        assertEquals("9", calc("3^2"))
        assertEquals("2", calc("4^0.5"))
    }

    @Test
    fun roots_exact() {
        assertEquals("12", calc("sqrt(144)"))
        assertEquals("144", calc("sqrt(20736)"))
        assertEquals("5", calc("cbrt(125)"))
        assertEquals("3", calc("root(27,3)"))
        assertEquals("1.414213562", calc("sqrt(2)"))
    }

    @Test
    fun percent_semantics() {
        assertEquals("42", calc("15%×280"))
        assertEquals("42", calc("280×15%"))
        assertEquals("220", calc("200+10%"))     // relative percent
        assertEquals("180", calc("200-10%"))
        assertEquals("0.15", calc("15%"))
    }

    @Test
    fun factorial() {
        assertEquals("120", calc("5!"))
        assertEquals("1", calc("0!"))
        assertEquals("362880", calc("9!"))
        assertEquals(MathErrorKind.FACTORIAL_INVALID, calc2err("3.5!"))
        assertEquals(MathErrorKind.FACTORIAL_INVALID, calc2err("(-2)!"))
    }

    private fun calc2err(expr: String): MathErrorKind = try {
        Evaluator.evaluateExpression(expr); throw AssertionError("expected error")
    } catch (e: MathException) { e.kind }

    @Test
    fun modulo() {
        assertEquals("1", calc("10 mod 3"))
        assertEquals("0", calc("10 mod 5"))
        assertEquals(MathErrorKind.MODULO_BY_ZERO, err("10 mod 0"))
    }

    @Test
    fun constants_and_functions() {
        assertEquals("3.141592654", calc("pi"))
        assertEquals("2.718281828", calc("e"))
        assertEquals("1", calc("sin(90)"))       // DEG default, snapped
        assertEquals("0.5", calc("sin(30)"))
        assertEquals("0", calc("cos(90)"))
        assertEquals("1", calc("cos(0)"))
        assertEquals("2", calc("log(100)"))
        assertEquals("2.302585093", calc("ln(10)"))
        assertEquals("5", calc("abs(-5)"))
        assertEquals("3", calc("floor(3.7)"))
        assertEquals("4", calc("ceil(3.2)"))
        assertEquals("4", calc("round(3.6)"))
        assertEquals("5", calc("min(5,9)"))
        assertEquals("9", calc("max(5,9)"))
        assertEquals("1.414213562", calc("root(2,2)"))
    }

    @Test
    fun trig_radians() {
        val cfg = Evaluator.Config(angleMode = Evaluator.AngleMode.RAD)
        assertEquals("0.5", Formatter.format(Evaluator.evaluateExpression("sin(0.5235987755982988)", cfg)))
    }

    @Test
    fun domain_errors() {
        assertEquals(MathErrorKind.DOMAIN, err("sqrt(-4)"))
        assertEquals(MathErrorKind.DOMAIN, err("ln(-1)"))
        assertEquals(MathErrorKind.DOMAIN, err("ln(0)"))
        assertEquals(MathErrorKind.DOMAIN, err("asin(2)"))
        assertEquals(MathErrorKind.DOMAIN, err("tan(90)"))
    }

    @Test
    fun invalid_expressions() {
        assertEquals(MathErrorKind.INVALID_EXPRESSION, err("2+"))
        assertEquals(MathErrorKind.INVALID_EXPRESSION, err("*3"))
        assertEquals(MathErrorKind.INVALID_EXPRESSION, err("hello"))
        assertEquals(MathErrorKind.UNBALANCED_PARENS, err("(2+3"))
        assertEquals(MathErrorKind.INVALID_EXPRESSION, err(""))
    }

    @Test
    fun implicit_multiplication() {
        assertEquals("6.283185307", calc("2pi"))
        assertEquals("20", calc("2(10)"))
        assertEquals("4", calc("2sqrt(4)"))
    }

    @Test
    fun big_integers_exact() {
        val big = "123456789012345678901234567890"
        // displayed in scientific notation but computed exactly (check mantissa + exponent)
        val doubled = calc("$big×2")
        assertTrue(doubled.contains("×10^29"))
        assertTrue(doubled.startsWith("2.46913578"))
        // integers within the configured precision stay plain and exact
        assertEquals("2469135780", calc("1234567890×2"))
    }

    @Test
    fun decimal_comma_and_symbols() {
        assertEquals("3.5", calc("1,5+2"))
        assertEquals("6", calc("2 × 3"))
        assertEquals("6", calc("2×3"))
    }

    @Test
    fun scientific_notation_input() {
        assertEquals("1500", calc("1.5e3"))
        assertEquals("0.002", calc("2e-3"))
    }

    @Test
    fun formatting() {
        assertEquals("5", Formatter.format(java.math.BigDecimal("5.0")))
        assertEquals("0.1", Formatter.format(java.math.BigDecimal("0.10000000000000001")))
        assertTrue(Formatter.format(java.math.BigDecimal("1E+20")).contains("10^"))
        assertEquals("0", Formatter.format(java.math.BigDecimal.ZERO))
    }
}
