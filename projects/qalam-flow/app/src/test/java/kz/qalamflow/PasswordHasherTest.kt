package kz.qalamflow

import kz.qalamflow.utils.PasswordHasher
import org.junit.Assert.*
import org.junit.Test

class PasswordHasherTest {
    @Test fun passwordUsesUniqueSaltsAndRejectsWrongPassword() {
        val first = PasswordHasher.salt(); val second = PasswordHasher.salt()
        assertNotEquals(first, second)
        val hash = PasswordHasher.hash("Qalam123!", first)
        assertNotEquals("Qalam123!", hash)
        assertNotEquals(hash, PasswordHasher.hash("Qalam123!", second))
        assertTrue(PasswordHasher.verify("Qalam123!", first, hash))
        assertFalse(PasswordHasher.verify("wrong", first, hash))
        assertFalse(PasswordHasher.verify("Qalam123!", first, "broken"))
    }
}
