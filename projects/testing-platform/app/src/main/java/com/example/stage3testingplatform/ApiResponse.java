package com.example.stage3testingplatform;

public class ApiResponse<T> {
    private final int statusCode;
    private final T body;
    private final String message;

    public ApiResponse(int statusCode, T body, String message) {
        this.statusCode = statusCode;
        this.body = body;
        this.message = message;
    }

    public int getStatusCode() {
        return statusCode;
    }

    public T getBody() {
        return body;
    }

    public String getMessage() {
        return message;
    }
}
