package com.example.stage2serviceplatform;

public class RemoteArticleValidator {
    private RemoteArticleValidator() {
    }

    public static void requireValid(RemoteArticle article) {
        // СҰРАҚ 15 ЖАУАБЫ: Service response тексеруі деректің толықтығын бақылайды.
        if (article == null) {
            throw new IllegalArgumentException("Article is null");
        }
        if (article.getId() <= 0) {
            throw new IllegalArgumentException("Article id is required");
        }
        if (isBlank(article.getTitle())) {
            throw new IllegalArgumentException("Article title is required");
        }
        if (isBlank(article.getBody())) {
            throw new IllegalArgumentException("Article body is required");
        }
    }

    private static boolean isBlank(String value) {
        return value == null || value.trim().isEmpty();
    }
}
