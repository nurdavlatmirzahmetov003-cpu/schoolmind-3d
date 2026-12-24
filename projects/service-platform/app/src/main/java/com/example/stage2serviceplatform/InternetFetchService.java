package com.example.stage2serviceplatform;

import android.app.Service;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.IBinder;
import android.util.Log;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class InternetFetchService extends Service {
    public static final String ACTION_FETCH_COMPLETE = "com.example.stage2serviceplatform.FETCH_COMPLETE";
    public static final String EXTRA_TITLE = "extra_title";
    public static final String EXTRA_ERROR = "extra_error";

    private static final String TAG = "InternetFetchService";
    private static final String ENDPOINT = "https://jsonplaceholder.typicode.com/posts/1";
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        // СҰРАҚ 15 ЖАУАБЫ: HTTP сұрауы Service ішінде background thread-те орындалады.
        // Main thread блокталмайды, сондықтан UI қатып қалмайды.
        executor.execute(() -> fetchParseStoreAndNotify(startId));
        return START_NOT_STICKY;
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onDestroy() {
        super.onDestroy();
        executor.shutdownNow();
    }

    private void fetchParseStoreAndNotify(int startId) {
        try {
            String json = performHttpGet(ENDPOINT);

            // СҰРАҚ 15 ЖАУАБЫ: JSON дерек model объектісіне parser арқылы айналады.
            RemoteArticle article = RemoteArticleParser.fromJson(json);
            RemoteArticleValidator.requireValid(article);

            // СҰРАҚ 15 ЖАУАБЫ: Нәтижені UI-ға бірден тықпай, алдымен storage-қа сақтаймыз.
            saveArticle(article);

            // СҰРАҚ 15 ЖАУАБЫ: UI компоненті Service нәтижесін Broadcast арқылы қабылдайды.
            sendFetchResult(article.getTitle(), null);
        } catch (Exception exception) {
            Log.e(TAG, "Fetch failed", exception);
            sendFetchResult(null, exception.getMessage());
        } finally {
            stopSelf(startId);
        }
    }

    private String performHttpGet(String endpoint) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(endpoint).openConnection();
        connection.setRequestMethod("GET");
        connection.setConnectTimeout(5000);
        connection.setReadTimeout(5000);

        int code = connection.getResponseCode();
        if (code < 200 || code > 299) {
            throw new IllegalStateException("HTTP status code: " + code);
        }

        try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(connection.getInputStream(), StandardCharsets.UTF_8))) {
            StringBuilder body = new StringBuilder();
            String line;
            while ((line = reader.readLine()) != null) {
                body.append(line);
            }
            return body.toString();
        } finally {
            connection.disconnect();
        }
    }

    private void saveArticle(RemoteArticle article) {
        SharedPreferences preferences = getSharedPreferences("service_cache", MODE_PRIVATE);
        preferences.edit()
                .putInt("last_article_id", article.getId())
                .putString("last_article_title", article.getTitle())
                .putString("last_article_body", article.getBody())
                .apply();
    }

    private void sendFetchResult(String title, String error) {
        Intent result = new Intent(ACTION_FETCH_COMPLETE);
        result.setPackage(getPackageName());
        result.putExtra(EXTRA_TITLE, title);
        result.putExtra(EXTRA_ERROR, error);
        sendBroadcast(result);
    }
}
