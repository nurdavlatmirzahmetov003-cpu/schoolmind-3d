package com.example.stage2serviceplatform;

import com.google.gson.Gson;

public class RemoteArticleParser {
    private static final Gson GSON = new Gson();

    private RemoteArticleParser() {
    }

    public static RemoteArticle fromJson(String json) {
        // СҰРАҚ 15 ЖАУАБЫ: JSON parsing бөлек сыныпқа шығарылды, сондықтан оны Unit test-пен
        // интернетсіз тексеруге болады.
        return GSON.fromJson(json, RemoteArticle.class);
    }
}
