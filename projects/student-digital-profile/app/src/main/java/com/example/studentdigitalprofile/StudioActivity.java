package com.example.studentdigitalprofile;

import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.widget.*;
import androidx.appcompat.app.AppCompatActivity;
import androidx.appcompat.app.AppCompatDelegate;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.google.android.material.button.MaterialButton;
import com.google.android.material.textfield.TextInputEditText;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class StudioActivity extends AppCompatActivity {
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final Handler handler = new Handler(Looper.getMainLooper());
    private JsonDatabase database;
    private boolean registration, busy, introShown, introRunning;
    @Override public void onCreate(Bundle state) {
        boolean dark = getSharedPreferences("digital_profile_preferences", 0).getBoolean("dark_mode", false);
        AppCompatDelegate.setDefaultNightMode(dark ? AppCompatDelegate.MODE_NIGHT_YES : AppCompatDelegate.MODE_NIGHT_NO);
        super.onCreate(state); database = new JsonDatabase(this);
        registration = state != null && state.getBoolean("registration");
        introShown = state != null && state.getBoolean("intro");
    }
    @Override protected void onResume() {
        super.onResume();
        if (busy || introRunning) return;
        if (!introShown) welcome();
        else if (database.session().isEmpty()) auth();
        else openCampus();
    }
    @Override protected void onSaveInstanceState(Bundle out) {
        out.putBoolean("registration", registration); out.putBoolean("intro", introShown); super.onSaveInstanceState(out);
    }
    private void openCampus() { startActivity(new Intent(this, CampusActivity.class)); finish(); }
    private void welcome() {
        introRunning = true; CampusUi ui = new CampusUi(this);
        FrameLayout frame = new FrameLayout(this); frame.setBackground(ui.gradient()); setContentView(frame);
        ViewCompat.setOnApplyWindowInsetsListener(frame, (v, insets) -> {
            androidx.core.graphics.Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars());
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom); return insets;
        }); ViewCompat.requestApplyInsets(frame);

        LinearLayout stage = ui.column(); stage.setGravity(Gravity.CENTER); stage.setPadding(ui.dp(26), ui.dp(32), ui.dp(26), ui.dp(32));
        frame.addView(stage, new FrameLayout.LayoutParams(-1, -1));
        ImageView logo = new ImageView(this); logo.setImageResource(R.drawable.ic_profile_mark); logo.setContentDescription("Qadam логотипі");
        logo.setCameraDistance(ui.dp(9000)); logo.setAlpha(0f); logo.setScaleX(.82f); logo.setScaleY(.82f); logo.setRotationY(-48f);
        stage.addView(logo, new LinearLayout.LayoutParams(ui.dp(132), ui.dp(132)));
        ui.space(stage, 24);
        TextView title = ui.text("Қош келдің студент", 30, Color.WHITE, true); title.setGravity(Gravity.CENTER); title.setAlpha(0f); title.setTranslationY(ui.dp(14)); stage.addView(title);
        ui.space(stage, 10);
        TextView caption = ui.text("Qadam · оқу, жоспар, баға, резюме", 14, Color.WHITE, false); caption.setGravity(Gravity.CENTER); caption.setAlpha(0f); caption.setTranslationY(ui.dp(12)); stage.addView(caption);
        ui.space(stage, 28);
        ProgressBar progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal); progress.setIndeterminate(true); progress.setAlpha(.85f);
        stage.addView(progress, new LinearLayout.LayoutParams(ui.dp(156), ui.dp(5)));

        logo.animate().alpha(1f).scaleX(1f).scaleY(1f).rotationY(0f).setDuration(760).start();
        handler.postDelayed(() -> logo.animate().rotationY(18f).rotationX(4f).setDuration(260).withEndAction(() ->
                logo.animate().rotationY(0f).rotationX(0f).setDuration(300).start()).start(), 620);
        title.animate().alpha(1f).translationY(0f).setStartDelay(260).setDuration(420).start();
        caption.animate().alpha(1f).translationY(0f).setStartDelay(430).setDuration(420).start();
        handler.postDelayed(() -> {
            if (isFinishing() || isDestroyed()) return;
            introShown = true; introRunning = false;
            if (database.session().isEmpty()) auth(); else openCampus();
        }, 1750);
    }
    private void auth() {
        CampusUi ui = new CampusUi(this); ScrollView scroll = new ScrollView(this); scroll.setFillViewport(true);
        scroll.setBackgroundColor(getColor(R.color.profile_background)); LinearLayout page = ui.column(); scroll.addView(page); setContentView(scroll);
        ViewCompat.setOnApplyWindowInsetsListener(scroll, (v, insets) -> {
            androidx.core.graphics.Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.ime());
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom); return insets;
        }); ViewCompat.requestApplyInsets(scroll);
        LinearLayout header = ui.column(); header.setBackground(ui.gradient()); header.setPadding(ui.dp(26), ui.dp(24), ui.dp(26), ui.dp(28)); page.addView(header);
        LinearLayout brand = ui.row(); ImageView icon = new ImageView(this); icon.setImageResource(R.drawable.ic_profile_mark); icon.setContentDescription("Qadam");
        brand.addView(icon, new LinearLayout.LayoutParams(ui.dp(58), ui.dp(58))); TextView word = ui.text("Qadam", 30, Color.WHITE, true); word.setPadding(ui.dp(12), 0, 0, 0); brand.addView(word); header.addView(brand);
        ui.space(header, 22); header.addView(ui.text("Студенттік өмір.\nБір кеңістікте.", 27, Color.WHITE, true)); ui.space(header, 10);
        header.addView(ui.text("Сенің күнің. Сенің болашағың.", 14, Color.WHITE, false)); ui.animate(icon, true);
        LinearLayout form = ui.column(); form.setPadding(ui.dp(24), ui.dp(24), ui.dp(24), ui.dp(26)); page.addView(form);
        ui.label(form, registration ? "Жеке аккаунт ашу" : "Қайта оралуыңызбен", 23, true);
        TextInputEditText name = registration ? ui.input(form, "Аты-жөні", "", 97) : null;
        TextInputEditText email = ui.input(form, "Электрондық пошта", "", 33);
        TextInputEditText password = ui.input(form, "Құпиясөз", "", 129);
        TextInputEditText confirmation = registration ? ui.input(form, "Құпиясөзді қайталау", "", 129) : null;
        TextView status = ui.text("", 13, CampusUi.CORAL, false); status.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE); form.addView(status);
        MaterialButton submit = ui.button(form, registration ? "Тіркелу" : "Кіру", R.drawable.ic_person, true, () -> {});
        MaterialButton toggle = ui.button(form, registration ? "Менде аккаунт бар" : "Аккаунт ашу", R.drawable.ic_group, false, () -> { registration = !registration; auth(); });
        submit.setOnClickListener(v -> {
            String mail = email.getText().toString().trim(), pass = password.getText().toString();
            if (name != null && name.getText().toString().trim().isEmpty()) { name.setError("Аты-жөніңізді енгізіңіз"); return; }
            if (!android.util.Patterns.EMAIL_ADDRESS.matcher(mail).matches()) { email.setError("Поштаны дұрыс енгізіңіз"); return; }
            if (pass.length() < 8 || pass.length() > 128) { password.setError("8–128 таңба енгізіңіз"); return; }
            if (confirmation != null && !pass.equals(confirmation.getText().toString())) { confirmation.setError("Құпиясөздер сәйкес емес"); return; }
            busy = true; submit.setEnabled(false); toggle.setEnabled(false); status.setText("Тексерілуде…");
            boolean create = registration; String fullName = name == null ? "" : name.getText().toString();
            worker.execute(() -> {
                String error = null;
                try { database.authenticate(fullName, mail, pass, create); }
                catch (IllegalArgumentException e) { error = e.getMessage(); }
                catch (Exception e) { error = "Деректерді сақтау мүмкін болмады. Қайта көріңіз."; }
                String message = error;
                runOnUiThread(() -> { busy = false; if (isFinishing() || isDestroyed()) return;
                    if (message == null) openCampus(); else { status.setText(message); submit.setEnabled(true); toggle.setEnabled(true); }
                });
            });
        });
        ui.space(form, 18); ui.label(form, "Жеке аккаунт · Құрылғыда сақтау", 12, false);
    }
    @Override protected void onDestroy() { handler.removeCallbacksAndMessages(null); worker.shutdown(); super.onDestroy(); }
}
