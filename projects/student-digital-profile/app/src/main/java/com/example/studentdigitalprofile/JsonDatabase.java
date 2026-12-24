package com.example.studentdigitalprofile;

import android.content.Context;
import android.util.AtomicFile;
import android.util.Base64;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.UUID;

/** App-private local database. All mutations use atomic replacement. */
final class JsonDatabase {
    private static final Object LOCK = new Object();
    private final Context context;
    private final AtomicFile file;
    JsonDatabase(Context context) {
        this.context = context.getApplicationContext();
        file = new AtomicFile(new File(context.getFilesDir(), "students.json"));
    }
    private JSONObject read() throws Exception {
        if (!file.getBaseFile().exists()) return new JSONObject().put("version", 1).put("users", new JSONArray());
        return new JSONObject(new String(file.readFully(), StandardCharsets.UTF_8));
    }
    private void write(JSONObject data) throws Exception {
        FileOutputStream out = null;
        try {
            out = file.startWrite();
            out.write(data.toString(2).getBytes(StandardCharsets.UTF_8));
            file.finishWrite(out);
        } catch (Exception e) { if (out != null) file.failWrite(out); throw e; }
    }
    String session() { return context.getSharedPreferences("session", 0).getString("user", ""); }
    void logout() { context.getSharedPreferences("session", 0).edit().clear().commit(); }
    void authenticate(String name, String email, String password, boolean register) throws Exception {
        String normalized = email.trim().toLowerCase(Locale.ROOT);
        synchronized (LOCK) {
            JSONObject root = read();
            JSONArray users = root.getJSONArray("users");
            JSONObject found = null;
            for (int i = 0; i < users.length(); i++) {
                JSONObject user = users.getJSONObject(i);
                if (normalized.equals(user.getString("email"))) found = user;
            }
            if (register) {
                if (found != null) throw new IllegalArgumentException("Бұл пошта тіркелген. Кіру бөлімін таңдаңыз.");
                byte[] salt = PasswordHash.salt();
                found = new JSONObject().put("id", UUID.randomUUID().toString()).put("name", name.trim())
                        .put("email", normalized).put("salt", Base64.encodeToString(salt, Base64.NO_WRAP))
                        .put("hash", Base64.encodeToString(PasswordHash.derive(password, salt), Base64.NO_WRAP))
                        .put("profile", new JSONObject()).put("tasks", new JSONArray());
                users.put(found);
                write(root);
            } else if (found == null || !PasswordHash.matches(password,
                    Base64.decode(found.getString("salt"), Base64.NO_WRAP),
                    Base64.decode(found.getString("hash"), Base64.NO_WRAP))) {
                throw new IllegalArgumentException("Пошта немесе құпиясөз қате.");
            }
            context.getSharedPreferences("session", 0).edit().putString("user", found.getString("id")).commit();
        }
    }
    JSONObject user() throws Exception {
        synchronized (LOCK) {
            JSONArray users = read().getJSONArray("users");
            for (int i = 0; i < users.length(); i++) {
                if (session().equals(users.getJSONObject(i).getString("id"))) return users.getJSONObject(i);
            }
            throw new IllegalStateException("Аккаунтқа қайта кіріңіз.");
        }
    }
    void update(String key, Object value) throws Exception {
        synchronized (LOCK) {
            JSONObject root = read();
            JSONArray users = root.getJSONArray("users");
            for (int i = 0; i < users.length(); i++) {
                JSONObject user = users.getJSONObject(i);
                if (session().equals(user.getString("id"))) { user.put(key, value); write(root); return; }
            }
            throw new IllegalStateException("Аккаунтқа қайта кіріңіз.");
        }
    }
    void deleteAccount() throws Exception {
        synchronized (LOCK) {
            JSONObject root = read();
            JSONArray users = root.getJSONArray("users");
            for (int i = users.length() - 1; i >= 0; i--) {
                if (session().equals(users.getJSONObject(i).getString("id"))) users.remove(i);
            }
            write(root); logout();
        }
    }
}
