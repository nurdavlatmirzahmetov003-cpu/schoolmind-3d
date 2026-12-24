package com.example.studentdigitalprofile;

import org.junit.Test;
import static org.junit.Assert.*;

public class PasswordHashTest {
    @Test public void acceptsCorrectPasswordAndRejectsWrongPassword() throws Exception {
        byte[] salt = PasswordHash.salt();
        byte[] hash = PasswordHash.derive("Student-2026!", salt);
        assertTrue(PasswordHash.matches("Student-2026!", salt, hash));
        assertFalse(PasswordHash.matches("student-2026!", salt, hash));
    }
    @Test public void independentSaltsProduceDifferentHashes() throws Exception {
        byte[] first = PasswordHash.derive("Student-2026!", PasswordHash.salt());
        byte[] second = PasswordHash.derive("Student-2026!", PasswordHash.salt());
        assertFalse(java.util.Arrays.equals(first, second));
    }
}
