package com.kazakhgames.cityrider3d;

import android.content.Context;
import android.content.Intent;
import android.hardware.display.DisplayManager;
import android.os.Build;
import android.os.Bundle;
import android.view.Display;
import android.view.MotionEvent;
import android.view.Surface;
import android.view.SurfaceHolder;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.ImageButton;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.content.res.ColorStateList;
import androidx.appcompat.app.AppCompatActivity;
import androidx.constraintlayout.widget.ConstraintLayout;
import com.kazakhgames.cityrider3d.character.CharacterController;
import com.kazakhgames.cityrider3d.engine.FpsTracker;
import com.kazakhgames.cityrider3d.engine.GameRenderer;
import com.kazakhgames.cityrider3d.engine.GameSurfaceView;
import com.kazakhgames.cityrider3d.modes.GameMode;
import com.kazakhgames.cityrider3d.modes.GameModeManager;
import com.kazakhgames.cityrider3d.ui.MiniMapView;
import com.kazakhgames.cityrider3d.ui.VirtualJoystickView;
import com.kazakhgames.cityrider3d.vehicle.CarController;

public class GameActivity extends AppCompatActivity {
    private GameSurfaceView surfaceView;
    private GameRenderer renderer;

    // HUD Views
    private TextView tvFpsBadge;
    private TextView tvSpeedKmh;
    private TextView tvGearIndicator;
    private ProgressBar nitroBar;
    private TextView tvModeTitle;
    private TextView tvModeSubtitle;
    private TextView tvDriftPopup;
    private Button btnEnterExitCar;

    private LinearLayout carControlsLeft;
    private ConstraintLayout carControlsRight;
    private VirtualJoystickView virtualJoystick;
    private ConstraintLayout characterControlsRight;
    private MiniMapView miniMapView;
    private View pauseMenuLayout;

    private float lastTouchX = 0f, lastTouchY = 0f;
    private int targetFps = 90;
    private boolean lastInCarState = true;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // 1. Enable 90 FPS / High Refresh Rate Mode
        targetFps = getIntent().getIntExtra(MainActivity.EXTRA_TARGET_FPS, 90);
        applyHighRefreshRate(targetFps);

        setContentView(R.layout.activity_game);
        hideSystemUI();

        // 2. Setup OpenGL Engine & Renderer
        surfaceView = findViewById(R.id.gameSurfaceView);
        renderer = surfaceView.getGameRenderer();

        // Surface frame rate request
        surfaceView.getHolder().addCallback(new SurfaceHolder.Callback() {
            @Override
            public void surfaceCreated(SurfaceHolder holder) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    try {
                        holder.getSurface().setFrameRate((float) targetFps, Surface.FRAME_RATE_COMPATIBILITY_DEFAULT);
                    } catch (Throwable ignored) {}
                }
            }

            @Override
            public void surfaceChanged(SurfaceHolder holder, int format, int width, int height) {}

            @Override
            public void surfaceDestroyed(SurfaceHolder holder) {}
        });

        // Setup Car Color & Mode
        String modeName = getIntent().getStringExtra(MainActivity.EXTRA_MODE);
        if (modeName != null) {
            try {
                GameMode mode = GameMode.valueOf(modeName);
                renderer.setGameMode(mode);
            } catch (Exception ignored) {}
        }

        float r = getIntent().getFloatExtra(MainActivity.EXTRA_COLOR_R, 0.9f);
        float g = getIntent().getFloatExtra(MainActivity.EXTRA_COLOR_G, 0.15f);
        float b = getIntent().getFloatExtra(MainActivity.EXTRA_COLOR_B, 0.15f);
        renderer.setCarColor(r, g, b);

        // 3. Bind HUD Views
        initHudViews();

        // 4. Setup Controls and Listeners
        setupCarTouchControls();
        setupCharacterTouchControls();
        setupActionButtons();

        // 5. Connect FPS & State Callbacks
        renderer.getFpsTracker().setListener((currentFps, frameTimeMs) -> {
            runOnUiThread(() -> {
                if (tvFpsBadge != null) {
                    tvFpsBadge.setText(String.format(java.util.Locale.US, "FPS: %.1f | %.1fms", currentFps, frameTimeMs));
                }
            });
        });

        renderer.setStateListener((car, character, inCar) -> {
            runOnUiThread(() -> updateHudState(car, character, inCar));
        });

        // Drift Callback
        renderer.car.setDriftListener((score, multiplier, isDrifting) -> {
            runOnUiThread(() -> {
                if (isDrifting && score > 0) {
                    tvDriftPopup.setVisibility(View.VISIBLE);
                    tvDriftPopup.setText(String.format(java.util.Locale.US, "DRIFT +%d (x%d)", score, multiplier));
                } else if (!isDrifting && tvDriftPopup.getVisibility() == View.VISIBLE) {
                    tvDriftPopup.postDelayed(() -> tvDriftPopup.setVisibility(View.GONE), 1000);
                }
            });
        });
    }

    private void applyHighRefreshRate(int targetFps) {
        Window window = getWindow();
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        // Display Mode switching for 90Hz / 120Hz displays
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            Display display = null;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                display = getDisplay();
            } else {
                DisplayManager dm = (DisplayManager) getSystemService(Context.DISPLAY_SERVICE);
                if (dm != null) display = dm.getDisplay(Display.DEFAULT_DISPLAY);
            }

            if (display != null) {
                Display.Mode[] modes = display.getSupportedModes();
                Display.Mode bestMode = null;
                float closestDiff = 999f;
                for (Display.Mode mode : modes) {
                    float diff = Math.abs(mode.getRefreshRate() - targetFps);
                    if (diff < closestDiff) {
                        closestDiff = diff;
                        bestMode = mode;
                    }
                }
                if (bestMode != null && closestDiff < 10f) {
                    WindowManager.LayoutParams params = window.getAttributes();
                    params.preferredDisplayModeId = bestMode.getModeId();
                    window.setAttributes(params);
                }
            }
        }
    }

    private void initHudViews() {
        tvFpsBadge = findViewById(R.id.tvFpsBadge);
        tvSpeedKmh = findViewById(R.id.tvSpeedKmh);
        tvGearIndicator = findViewById(R.id.tvGearIndicator);
        nitroBar = findViewById(R.id.nitroBar);
        tvModeTitle = findViewById(R.id.tvModeTitle);
        tvModeSubtitle = findViewById(R.id.tvModeSubtitle);
        tvDriftPopup = findViewById(R.id.tvDriftPopup);
        btnEnterExitCar = findViewById(R.id.btnEnterExitCar);

        carControlsLeft = findViewById(R.id.carControlsLeft);
        carControlsRight = findViewById(R.id.carControlsRight);
        virtualJoystick = findViewById(R.id.virtualJoystick);
        characterControlsRight = findViewById(R.id.characterControlsRight);
        miniMapView = findViewById(R.id.miniMapView);
        pauseMenuLayout = findViewById(R.id.pauseMenuLayout);

        // Set mode title
        GameMode mode = renderer.modeManager.getMode();
        tvModeTitle.setText(mode.getTitle());
        tvModeSubtitle.setText(mode.getDescription());
    }

    private void setupCarTouchControls() {
        // Gas pedal
        bindTouch(findViewById(R.id.btnGas), (down) -> renderer.car.inputThrottle = down ? 1.0f : 0.0f);

        // Brake pedal
        bindTouch(findViewById(R.id.btnBrake), (down) -> renderer.car.inputBrake = down ? 1.0f : 0.0f);

        // Steer left
        bindTouch(findViewById(R.id.btnSteerLeft), (down) -> {
            if (down) renderer.car.inputSteer = -1.0f;
            else if (renderer.car.inputSteer < 0f) renderer.car.inputSteer = 0f;
        });

        // Steer right
        bindTouch(findViewById(R.id.btnSteerRight), (down) -> {
            if (down) renderer.car.inputSteer = 1.0f;
            else if (renderer.car.inputSteer > 0f) renderer.car.inputSteer = 0f;
        });

        // Handbrake / Drift
        bindTouch(findViewById(R.id.btnHandbrake), (down) -> {
            renderer.car.inputHandbrake = down;
            if (down) renderer.soundManager.playTireScreech();
        });

        // Nitro NOS
        bindTouch(findViewById(R.id.btnNitro), (down) -> {
            renderer.car.inputNitro = down;
            if (down && renderer.car.nitroPercent > 5.0f) {
                renderer.soundManager.playNitroBoost();
            }
        });
    }

    private void setupCharacterTouchControls() {
        // Virtual Joystick for walking/running
        virtualJoystick.setListener((normX, normY) -> {
            renderer.character.moveX = normX;
            renderer.character.moveZ = normY;
        });

        // Jump button
        findViewById(R.id.btnJump).setOnClickListener(v -> renderer.character.jump());

        // Sprint button
        findViewById(R.id.btnSprint).setOnClickListener(v -> {
            renderer.character.isSprinting = !renderer.character.isSprinting;
            ((Button) v).setText(renderer.character.isSprinting ? "рџЏѓ Р–Т®Р“Р†Р РЈ" : "рџљ¶ Р–Т®Р РЈ");
        });

        // 360 Camera Drag Area
        View cameraTouchPad = findViewById(R.id.cameraTouchPad);
        cameraTouchPad.setOnTouchListener((v, event) -> {
            switch (event.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    lastTouchX = event.getX();
                    lastTouchY = event.getY();
                    return true;
                case MotionEvent.ACTION_MOVE:
                    float dx = event.getX() - lastTouchX;
                    float dy = event.getY() - lastTouchY;
                    renderer.character.cameraYaw += dx * 0.45f;
                    renderer.character.cameraPitch = Math.max(-10f, Math.min(65f, renderer.character.cameraPitch - dy * 0.35f));
                    lastTouchX = event.getX();
                    lastTouchY = event.getY();
                    return true;
            }
            return false;
        });
    }

    private void setupActionButtons() {
        // "РљУЁР›Р†РљРўР•Рќ РўТ®РЎРЈ / РљУЁР›Р†РљРљР• РњР†РќРЈ" (Exit / Enter Car)
        btnEnterExitCar.setOnClickListener(v -> {
            renderer.togglePlayerCarState();
            boolean inCar = renderer.isPlayerInCar;
            syncControlsVisibility(inCar);
        });

        // Lights toggle (Day/Night & Headlights)
        ImageButton btnLights = findViewById(R.id.btnLights);
        btnLights.setOnClickListener(v -> {
            renderer.isNightMode = !renderer.isNightMode;
            renderer.isHeadlightsOn = renderer.isNightMode;
            btnLights.setColorFilter(renderer.isNightMode ? 0xFFFFD600 : 0xFF00E5FF);
        });

        // Camera Switch (Chase -> Hood -> Top-down)
        findViewById(R.id.btnCamSwitch).setOnClickListener(v -> {
            renderer.cameraMode = (renderer.cameraMode + 1) % 3;
        });

        // Pause Menu
        findViewById(R.id.btnPause).setOnClickListener(v -> {
            pauseMenuLayout.setVisibility(View.VISIBLE);
        });
        findViewById(R.id.btnResume).setOnClickListener(v -> {
            pauseMenuLayout.setVisibility(View.GONE);
            hideSystemUI();
        });
        findViewById(R.id.btnRestart).setOnClickListener(v -> {
            renderer.car.reset(0f, 0f, 0f);
            pauseMenuLayout.setVisibility(View.GONE);
            hideSystemUI();
        });
        findViewById(R.id.btnQuitMenu).setOnClickListener(v -> finish());
    }

    private void updateHudState(CarController car, CharacterController character, boolean inCar) {
        if (inCar != lastInCarState) {
            lastInCarState = inCar;
            syncControlsVisibility(inCar);
        }

        // Speed & Gear
        tvSpeedKmh.setText(String.valueOf((int) car.speedKmh));
        tvGearIndicator.setText(car.gearName);
        nitroBar.setProgress((int) car.nitroPercent);

        // Exit / Enter car button text & state
        if (inCar) {
            btnEnterExitCar.setVisibility(View.VISIBLE);
            btnEnterExitCar.setText(R.string.hud_exit_car);
            btnEnterExitCar.setBackgroundTintList(android.content.res.ColorStateList.valueOf(0xFF2979FF));
        } else {
            boolean near = character.isNearCar(car.x, car.z);
            btnEnterExitCar.setVisibility(near ? View.VISIBLE : View.GONE);
            btnEnterExitCar.setText(R.string.hud_enter_car);
            btnEnterExitCar.setBackgroundTintList(android.content.res.ColorStateList.valueOf(0xFF00E676));
        }

        // Update MiniMap
        miniMapView.bindState(car, renderer.city, renderer.modeManager, inCar,
                character.x, character.z, character.yaw);

        // Update Mode Title/Subtitle info
        updateModeBanner(renderer.modeManager);
    }

    private void updateModeBanner(GameModeManager mm) {
        switch (mm.getMode()) {
            case RACE:
                if (mm.raceFinished) {
                    tvModeSubtitle.setText(getString(R.string.race_finished) + " " + String.format(java.util.Locale.US, "%.1fs", mm.raceTimer));
                } else {
                    tvModeSubtitle.setText(String.format(java.util.Locale.US, "Чекпоинт: %d / 10 | %.1fs",
                            mm.currentCheckpointIdx, mm.raceTimer));
                }
                break;
            case DRIFT:
                tvModeSubtitle.setText(String.format(java.util.Locale.US, "Дрифт: %d | %.0fs",
                        renderer.car.driftScore, mm.driftChallengeTimer));
                break;
            case POLICE_CHASE:
                if (mm.isBusted) {
                    tvModeSubtitle.setText(R.string.police_busted);
                } else if (mm.isEscaped) {
                    tvModeSubtitle.setText(R.string.police_escaped);
                } else {
                    tvModeSubtitle.setText("Полициядан қашыңыз! (★★★☆☆)");
                }
                break;
            case TAXI_DELIVERY:
                if (mm.deliverySuccess) {
                    tvModeSubtitle.setText("Жеткізілді! +$" + mm.scoreCash);
                } else {
                    tvModeSubtitle.setText(String.format(java.util.Locale.US, "Тапсырыс: %.0fs", mm.deliveryTimer));
                }
                break;
            case FREE_ROAM:
            default:
                tvModeSubtitle.setText(R.string.desc_free_roam);
                break;
        }
    }

    private void syncControlsVisibility(boolean inCar) {
        if (inCar) {
            carControlsLeft.setVisibility(View.VISIBLE);
            carControlsRight.setVisibility(View.VISIBLE);
            virtualJoystick.setVisibility(View.GONE);
            characterControlsRight.setVisibility(View.GONE);
        } else {
            carControlsLeft.setVisibility(View.GONE);
            carControlsRight.setVisibility(View.GONE);
            virtualJoystick.setVisibility(View.VISIBLE);
            characterControlsRight.setVisibility(View.VISIBLE);
        }
    }

    interface TouchAction {
        void onAction(boolean isDown);
    }

    private void bindTouch(View view, TouchAction action) {
        view.setOnTouchListener((v, event) -> {
            switch (event.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    action.onAction(true);
                    return true;
                case MotionEvent.ACTION_UP:
                case MotionEvent.ACTION_CANCEL:
                    action.onAction(false);
                    return true;
            }
            return false;
        });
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
        if (surfaceView != null) surfaceView.onResume();
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (surfaceView != null) surfaceView.onPause();
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (renderer != null && renderer.soundManager != null) {
            renderer.soundManager.destroy();
        }
    }
}