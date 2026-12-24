package com.example.stage2serviceplatform;

import java.util.List;

public class ServiceLesson {
    private final String topic;
    private final String question;
    private final String answer;
    private final List<String> keywords;
    private final String codeLocation;
    private final String accentColor;

    public ServiceLesson(
            String topic,
            String question,
            String answer,
            List<String> keywords,
            String codeLocation,
            String accentColor
    ) {
        this.topic = topic;
        this.question = question;
        this.answer = answer;
        this.keywords = keywords;
        this.codeLocation = codeLocation;
        this.accentColor = accentColor;
    }

    public String getTopic() {
        return topic;
    }

    public String getQuestion() {
        return question;
    }

    public String getAnswer() {
        return answer;
    }

    public List<String> getKeywords() {
        return keywords;
    }

    public String getCodeLocation() {
        return codeLocation;
    }

    public String getAccentColor() {
        return accentColor;
    }
}
