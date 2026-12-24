package com.example.voicecalculator

import com.example.voicecalculator.numbersystem.NumberSystems
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import java.math.BigInteger

class NumberSystemsTest {

    @Test fun conversions() {
        assertEquals("45", NumberSystems.convert("101101", 2, 10))
        assertEquals("55", NumberSystems.convert("101101", 2, 8))
        assertEquals("2D", NumberSystems.convert("101101", 2, 16))
        assertEquals("11111111", NumberSystems.convert("255", 10, 2))
        assertEquals("377", NumberSystems.convert("255", 10, 8))
        assertEquals("FF", NumberSystems.convert("255", 10, 16))
        assertEquals("101101", NumberSystems.convert("45", 10, 2))
        assertEquals("FF", NumberSystems.convert("ff", 16, 16))
        assertEquals("AF", NumberSystems.convert("aF", 16, 16))
    }

    @Test fun validation() {
        assertTrue(NumberSystems.isValid("1010", 2))
        assertFalse(NumberSystems.isValid("10201", 2))   // digit 2 invalid in binary
        assertFalse(NumberSystems.isValid("18", 8))
        assertFalse(NumberSystems.isValid("GG", 16))
        assertTrue(NumberSystems.isValid("AF12", 16))
        assertTrue(NumberSystems.isValid("777", 8))
        assertFalse(NumberSystems.isValid("", 10))
    }

    @Test fun big_values() {
        val big = BigInteger("123456789012345678901234567890")
        val bin = NumberSystems.fromDecimal(big, 2)
        assertEquals(big, NumberSystems.toDecimal(bin, 2))
        val hex = NumberSystems.fromDecimal(big, 16)
        assertEquals(big, NumberSystems.toDecimal(hex, 16))
    }

    @Test fun base_arithmetic() {
        assertEquals("10111", NumberSystems.arithmetic("1010", "1101", '+', 2))
        assertEquals("23", NumberSystems.arithmetic("1010", "1101", '+', 2).let {
            NumberSystems.convert(it, 2, 10)
        })
        assertEquals("FE0", NumberSystems.arithmetic("1000", "20", '-', 16))
        assertEquals("242", NumberSystems.arithmetic("22", "11", '×', 8))
        assertEquals("100", NumberSystems.arithmetic("FF", "1", '+', 16))
    }

    @Test fun bitwise() {
        assertEquals("8", NumberSystems.bitwise("12", "10", "AND", 10, 8))
        assertEquals("14", NumberSystems.bitwise("12", "10", "OR", 10, 8))
        assertEquals("6", NumberSystems.bitwise("12", "10", "XOR", 10, 8))
        assertEquals("A5", NumberSystems.bitwise("5A", null, "NOT", 16, 8))  // ~0x5A & 0xFF = 0xA5
        assertEquals("40", NumberSystems.bitwise("10", "2", "SHL", 10, 64))
        assertEquals("5", NumberSystems.bitwise("10", "1", "SHR", 10, 64))
    }

    @Test fun twos_complement() {
        // 8-bit NOT(0) = FF = -1 signed
        val notZero = NumberSystems.toSigned(NumberSystems.toDecimal(NumberSystems.bitwise("0", null, "NOT", 10, 8), 10), 8)
        assertEquals(-1L, notZero.toLong())
        // 16-bit NOT(0x0000) = FFFF
        assertEquals("FFFF", NumberSystems.bitwise("0", null, "NOT", 16, 16))
    }

    @Test fun steps_present() {
        val steps = NumberSystems.conversionSteps("101101", 2, 10)
        assertTrue(steps.isNotEmpty())
        assertTrue(steps.last().contains("45"))
        val steps2 = NumberSystems.conversionSteps("255", 10, 16)
        assertTrue(steps2.isNotEmpty())
        assertTrue(steps2.last().contains("FF"))
    }
}
