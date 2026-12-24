package com.example.studentdigitalprofile;

import java.util.regex.Pattern;

public final class ProfileValidator {
    private static final Pattern EMAIL_PATTERN = Pattern.compile(
            "^[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}$",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern PHONE_PATTERN = Pattern.compile("^\\+?\\d{10,15}$");

    private ProfileValidator() {
    }

    public static boolean isBlank(String value) {
        return value == null || value.trim().isEmpty();
    }

    public static boolean isValidEmail(String email) {
        return !isBlank(email) && EMAIL_PATTERN.matcher(email.trim()).matches();
    }

    public static boolean isValidPhone(String phone) {
        if (isBlank(phone)) {
            return false;
        }
        String normalized = phone.trim()
                .replace(" ", "")
                .replace("-", "")
                .replace("(", "")
                .replace(")", "");
        return PHONE_PATTERN.matcher(normalized).matches();
    }

    public static int totalCharacterCount(String... values) {
        int total = 0;
        for (String value : values) {
            if (value != null) {
                total += value.length();
            }
        }
        return total;
    }

    public static int readinessScore(
            String fullName,
            String group,
            String phone,
            String email,
            int coursePosition,
            int specialtyPosition,
            int selectedSkillCount
    ) {
        int score = 0;
        if (!isBlank(fullName)) {
            score += 15;
        }
        if (!isBlank(group)) {
            score += 15;
        }
        if (coursePosition > 0) {
            score += 15;
        }
        if (specialtyPosition > 0) {
            score += 15;
        }
        if (isValidPhone(phone) || isValidEmail(email)) {
            score += 20;
        }
        if (selectedSkillCount > 0) {
            score += 20;
        }
        return Math.min(score, 100);
    }
}
