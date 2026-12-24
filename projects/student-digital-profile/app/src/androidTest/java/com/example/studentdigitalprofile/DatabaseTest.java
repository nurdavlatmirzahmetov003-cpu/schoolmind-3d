package com.example.studentdigitalprofile;

import android.content.Context;
import android.content.ContextWrapper;
import android.content.SharedPreferences;
import androidx.test.core.app.ApplicationProvider;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.json.JSONObject;
import java.io.File;
import java.util.UUID;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class DatabaseTest {
    @Test public void accountsAreIsolatedAndPersistAcrossInstances() throws Exception {
        Context base = ApplicationProvider.getApplicationContext();
        String namespace = "test-" + UUID.randomUUID();
        Context isolated = new ContextWrapper(base) {
            @Override public Context getApplicationContext() { return this; }
            @Override public File getFilesDir() { File dir = new File(base.getCacheDir(), namespace); dir.mkdirs(); return dir; }
            @Override public SharedPreferences getSharedPreferences(String name, int mode) {
                return base.getSharedPreferences(namespace + name, mode);
            }
        };
        JsonDatabase db = new JsonDatabase(isolated);
        try {
            db.authenticate("First", "First@example.com", "Password123!", true);
            db.update("profile", new JSONObject().put("name", "First saved"));
            assertEquals("First saved", new JsonDatabase(isolated).user().getJSONObject("profile").getString("name"));
            db.logout();
            try { db.authenticate("", "first@example.com", "WrongPassword", false); fail(); }
            catch (IllegalArgumentException expected) { assertTrue(db.session().isEmpty()); }
            db.authenticate("Second", "second@example.com", "Password123!", true);
            assertEquals(0, db.user().getJSONObject("profile").length());
            db.deleteAccount(); assertTrue(db.session().isEmpty());
            db.authenticate("", "FIRST@example.com", "Password123!", false);
            assertEquals("First saved", db.user().getJSONObject("profile").getString("name"));
            try { db.authenticate("Duplicate", "first@example.com", "Password123!", true); fail(); }
            catch (IllegalArgumentException expected) { }
            db.deleteAccount();
        } finally { db.logout(); new File(isolated.getFilesDir(), "students.json").delete(); isolated.getFilesDir().delete(); }
    }

    @Test public void longResumeExportsAsMultiplePages() throws Exception {
        Context context = ApplicationProvider.getApplicationContext();
        File file = new File(context.getCacheDir(), "resume-test.pdf");
        try {
            StringBuilder content = new StringBuilder("Demo Student\n");
            for (int i = 0; i < 150; i++) content.append("Жоба ").append(i).append(": Информатика және бағдарламалау\n");
            try (java.io.FileOutputStream out = new java.io.FileOutputStream(file)) { ResumePdf.write(content.toString(), android.graphics.Color.BLACK, out); }
            try (android.os.ParcelFileDescriptor descriptor = android.os.ParcelFileDescriptor.open(file, android.os.ParcelFileDescriptor.MODE_READ_ONLY);
                 android.graphics.pdf.PdfRenderer renderer = new android.graphics.pdf.PdfRenderer(descriptor)) {
                assertTrue(renderer.getPageCount() > 1);
            }
        } finally { file.delete(); }
    }
}
