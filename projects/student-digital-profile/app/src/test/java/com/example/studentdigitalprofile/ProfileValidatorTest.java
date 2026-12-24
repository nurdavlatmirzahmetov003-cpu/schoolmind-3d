package com.example.studentdigitalprofile;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class ProfileValidatorTest {
    @Test
    public void validatesKazakhstanPhoneWithPlusPrefix() {
        assertTrue(ProfileValidator.isValidPhone("+70000000000"));
    }

    @Test
    public void rejectsShortPhone() {
        assertFalse(ProfileValidator.isValidPhone("12345"));
    }

    @Test
    public void validatesEmail() {
        assertTrue(ProfileValidator.isValidEmail("student@example.com"));
    }

    @Test
    public void calculatesReadinessScore() {
        int score = ProfileValidator.readinessScore(
                "Demo Student",
                "ЖИА-311",
                "+70000000000",
                "student@example.com",
                3,
                1,
                4
        );

        assertEquals(100, score);
    }
}
