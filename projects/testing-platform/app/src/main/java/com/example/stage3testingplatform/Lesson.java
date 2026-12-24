package com.example.stage3testingplatform;

import java.util.List;

public class Lesson {
    private final String number;
    private final String title;
    private final String answer;
    private final List<String> methods;
    private final String codeLocation;
    private final String accentColor;

    public Lesson(
            String number,
            String title,
            String answer,
            List<String> methods,
            String codeLocation,
            String accentColor
    ) {
        this.number = number;
        this.title = title;
        this.answer = answer;
        this.methods = methods;
        this.codeLocation = codeLocation;
        this.accentColor = accentColor;
    }

    public String getNumber() {
        return number;
    }

    public String getTitle() {
        return title;
    }

    public String getAnswer() {
        return answer;
    }

    public List<String> getMethods() {
        return methods;
    }

    public String getCodeLocation() {
        return codeLocation;
    }

    public String getAccentColor() {
        return accentColor;
    }
}
