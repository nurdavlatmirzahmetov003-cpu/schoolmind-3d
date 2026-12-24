package com.example.voicecalculator

import com.example.voicecalculator.solve.Solvers
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.math.BigDecimal

class SolversTest {

    private fun bd(s: String) = BigDecimal(s)

    @Test fun linear_parse_and_solve() {
        val r = Solvers.parseLinear("2x+3=11")
        assertNotNull(r)
        assertEquals(0, r!!.x.compareTo(bd("4")))
        val r2 = Solvers.parseLinear("5-x=2")
        assertNotNull(r2)
        assertEquals(0, r2!!.x.compareTo(bd("3")))
        val r3 = Solvers.parseLinear("-3x=9")
        assertNotNull(r3)
        assertEquals(0, r3!!.x.compareTo(bd("-3")))
    }

    @Test fun linear_steps() {
        val r = Solvers.linear(bd("2"), bd("3"), bd("11"))
        assertTrue(r.steps.size >= 3)
    }

    @Test fun quadratic_two_roots() {
        val r = Solvers.quadratic(bd("1"), bd("-5"), bd("6")) // x²-5x+6 → 2,3
        assertEquals(0, r.discriminant.compareTo(bd("1")))
        assertEquals(2, r.roots.size)
        assertEquals(0, r.roots[0].compareTo(bd("3")))
        assertEquals(0, r.roots[1].compareTo(bd("2")))
        assertTrue(r.steps.isNotEmpty())
    }

    @Test fun quadratic_one_root_and_complex() {
        val r = Solvers.quadratic(bd("1"), bd("-2"), bd("1")) // (x-1)² → 1
        assertEquals(1, r.roots.size)
        assertEquals(0, r.roots[0].compareTo(bd("1")))
        val r2 = Solvers.quadratic(bd("1"), bd("0"), bd("1")) // x²+1 → no real roots
        assertEquals(0, r2.roots.size)
        assertTrue(r2.discriminant.signum() < 0)
    }

    @Test fun proportion() {
        assertEquals(0, Solvers.proportion(bd("2"), bd("3"), bd("4")).compareTo(bd("6")))
    }

    @Test fun percent() {
        assertEquals(0, Solvers.percentOf(bd("15"), bd("280")).compareTo(bd("42")))
        assertEquals(0, Solvers.percentWhatIs(bd("42"), bd("280")).compareTo(bd("15")))
        assertEquals(0, Solvers.percentWhole(bd("15"), bd("42")).compareTo(bd("280")))
    }

    @Test fun statistics() {
        val s = Solvers.statistics(listOf(bd("2"), bd("4"), bd("4"), bd("4"), bd("5"), bd("5"), bd("7"), bd("9")))
        assertEquals(8L, s.count)
        assertEquals(0, s.mean.compareTo(bd("5")))
        assertEquals(0, s.median.compareTo(bd("4.5")))
        assertEquals(0, s.min.compareTo(bd("2")))
        assertEquals(0, s.max.compareTo(bd("9")))
        assertEquals(2.0, s.stddev.toDouble(), 1e-6)
    }
}
