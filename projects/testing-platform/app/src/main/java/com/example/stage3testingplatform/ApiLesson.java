package com.example.stage3testingplatform;

public class ApiLesson {
    private String id;
    private String title;
    private String answer;
    private String type;

    private ApiLesson() {
        // Required for Gson.
    }

    public ApiLesson(String id, String title, String answer, String type) {
        this.id = id;
        this.title = title;
        this.answer = answer;
        this.type = type;
    }

    public String getId() {
        return id;
    }

    public String getTitle() {
        return title;
    }

    public String getAnswer() {
        return answer;
    }

    public String getType() {
        return type;
    }
}
