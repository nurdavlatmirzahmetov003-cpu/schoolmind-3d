package com.kazakhgames.cityrider3d;

import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.widget.Button;
import android.widget.RadioButton;
import android.widget.RadioGroup;
import android.widget.TextView;
import androidx.appcompat.app.AppCompatActivity;
import com.kazakhgames.cityrider3d.modes.GameMode;

public class MainActivity extends AppCompatActivity {
    public static final String EXTRA_MODE = "EXTRA_MODE";
    public static final String EXTRA_TARGET_FPS = "EXTRA_TARGET_FPS";
    public static final String EXTRA_COLOR_R = "EXTRA_COLOR_R";
    public static final String EXTRA_COLOR_G = "EXTRA_COLOR_G";
    public static final String EXTRA_COLOR_B = "EXTRA_COLOR_B";

    private float selectedR = 0.90f, selectedG = 0.15f, selectedB = 0.15f; // Red default
    private int selectedFps = 90;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);
        hideSystemUI();

        // FPS Selection
        RadioGroup rgFps = findViewById(R.id.radioGroupFps);
        TextView badgeFps = findViewById(R.id.badgeFps);

        rgFps.setOnCheckedChangeListener((group, checkedId) -> {
            if (checkedId == R.id.fps120) {
                selectedFps = 120;
                badgeFps.setText("⚡ 120 FPS EXTREME");
            } else if (checkedId == R.id.fps60) {
                selectedFps = 60;
                badgeFps.setText("⚡ 60 FPS STANDARD");
            } else {
                selectedFps = 90;
                badgeFps.setText("⚡ 90 FPS ULTRA");
            }
        });

        // Color selection
        findViewById(R.id.colorRed).setOnClickListener(v -> setColor(0.92f, 0.15f, 0.15f));
        findViewById(R.id.colorBlue).setOnClickListener(v -> setColor(0.12f, 0.55f, 0.95f));
        findViewById(R.id.colorGold).setOnClickListener(v -> setColor(0.98f, 0.75f, 0.10f));
        findViewById(R.id.colorGreen).setOnClickListener(v -> setColor(0.15f, 0.85f, 0.35f));
        findViewById(R.id.colorBlack).setOnClickListener(v -> setColor(0.12f, 0.12f, 0.14f));

        // Start Game Button
        Button btnStart = findViewById(R.id.btnStartGame);
        btnStart.setOnClickListener(v -> {
            GameMode mode = GameMode.FREE_ROAM;
            int modeId = ((RadioGroup) findViewById(R.id.radioGroupModes)).getCheckedRadioButtonId();

            if (modeId == R.id.modeRace) mode = GameMode.RACE;
            else if (modeId == R.id.modeDrift) mode = GameMode.DRIFT;
            else if (modeId == R.id.modePolice) mode = GameMode.POLICE_CHASE;
            else if (modeId == R.id.modeTaxi) mode = GameMode.TAXI_DELIVERY;

            Intent intent = new Intent(MainActivity.this, GameActivity.class);
            intent.putExtra(EXTRA_MODE, mode.name());
            intent.putExtra(EXTRA_TARGET_FPS, selectedFps);
            intent.putExtra(EXTRA_COLOR_R, selectedR);
            intent.putExtra(EXTRA_COLOR_G, selectedG);
            intent.putExtra(EXTRA_COLOR_B, selectedB);
            startActivity(intent);
        });
    }

    private void setColor(float r, float g, float b) {
        selectedR = r; selectedG = g; selectedB = b;
    }

    private void hideSystemUI() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        hideSystemUI();
    }
}
