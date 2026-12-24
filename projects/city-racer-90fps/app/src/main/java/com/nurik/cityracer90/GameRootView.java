package com.nurik.cityracer90;

import android.app.Activity;
import android.content.Context;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.SeekBar;
import android.widget.TextView;
import android.widget.ImageView;

public final class GameRootView extends FrameLayout {
    private final GameGLSurfaceView gameView;
    private final GameHudView hudView;
    private final ImageView lobbyPhoto;
    private final LinearLayout lobbyPanel;
    private final LinearLayout settingsPanel;
    private final TextView qualityLabel;
    private boolean qualityMode = true;

    public GameRootView(Context context) {
        super(context);
        setBackgroundColor(Color.BLACK);

        gameView = new GameGLSurfaceView(context);
        addView(gameView, new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT));

        lobbyPhoto = new ImageView(context);
        lobbyPhoto.setImageResource(R.drawable.lobby_city);
        lobbyPhoto.setScaleType(ImageView.ScaleType.CENTER_CROP);
        addView(lobbyPhoto, new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT));

        hudView = new GameHudView(context, gameView);
        hudView.setVisibility(GONE);
        addView(hudView, new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT));

        lobbyPanel = createLobby(context);
        addView(lobbyPanel, centeredPanelParams());

        settingsPanel = createSettings(context);
        settingsPanel.setVisibility(GONE);
        addView(settingsPanel, centeredPanelParams());

        qualityLabel = (TextView) settingsPanel.findViewWithTag("qualityLabel");
        showLobby();
    }

    public void onHostResume() {
        gameView.onResume();
        if (lobbyPanel.getVisibility() == VISIBLE || settingsPanel.getVisibility() == VISIBLE) {
            gameView.setMenuPaused(true);
        }
    }

    public void onHostPause() {
        gameView.onPause();
    }

    public boolean handleBack() {
        if (settingsPanel.getVisibility() == VISIBLE) {
            showLobby();
            return true;
        }
        if (hudView.getVisibility() == VISIBLE) {
            showLobby();
            return true;
        }
        return false;
    }

    private void showLobby() {
        lobbyPhoto.setVisibility(VISIBLE);
        gameView.setMenuPaused(true);
        hudView.setVisibility(GONE);
        settingsPanel.setVisibility(GONE);
        lobbyPanel.setVisibility(VISIBLE);
    }

    private void startGame() {
        lobbyPhoto.setVisibility(GONE);
        gameView.startNewRun();
        lobbyPanel.setVisibility(GONE);
        settingsPanel.setVisibility(GONE);
        hudView.setVisibility(VISIBLE);
        gameView.setMenuPaused(false);
    }

    private void showSettings() {
        lobbyPanel.setVisibility(GONE);
        hudView.setVisibility(GONE);
        settingsPanel.setVisibility(VISIBLE);
        gameView.setMenuPaused(true);
    }

    private LinearLayout createLobby(Context context) {
        LinearLayout panel = basePanel(context);

        TextView badge = text(context, "ҚАЛА КӨШЕЛЕРІ", 13, Color.rgb(203, 228, 217), true);
        badge.setGravity(Gravity.CENTER);
        panel.addView(badge, matchWrap());

        TextView title = text(context, "ҚАЛА\nVELOCITY", 32, Color.WHITE, true);
        title.setGravity(Gravity.CENTER);
        panel.addView(title, matchWrap());

        panel.addView(spacer(context, 8));
        panel.addView(menuButton(context, "БАСТАУ", v -> startGame()), buttonParams());
        panel.addView(menuButton(context, "БАПТАУ", v -> showSettings()), buttonParams());
        panel.addView(menuButton(context, "ШЫҒУ", v -> finishHost()), buttonParams());

        return panel;
    }

    private LinearLayout createSettings(Context context) {
        LinearLayout panel = basePanel(context);

        TextView title = text(context, "БАПТАУЛАР", 34, Color.WHITE, true);
        title.setGravity(Gravity.CENTER);
        panel.addView(title, matchWrap());

        TextView sensitivity = text(context, "Руль сезімталдығы", 16, Color.rgb(218, 230, 235), true);
        panel.addView(sensitivity, matchWrap());

        SeekBar seekBar = new SeekBar(context);
        seekBar.setMax(80);
        seekBar.setProgress(40);
        seekBar.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override
            public void onProgressChanged(SeekBar seekBar, int progress, boolean fromUser) {
                gameView.setSteeringSensitivity(0.65f + progress / 80f * 0.9f);
            }

            @Override
            public void onStartTrackingTouch(SeekBar seekBar) {
            }

            @Override
            public void onStopTrackingTouch(SeekBar seekBar) {
            }
        });
        panel.addView(seekBar, matchWrap());

        TextView quality = text(context, "Графика: жоғары сапа", 16, Color.rgb(218, 230, 235), true);
        quality.setTag("qualityLabel");
        panel.addView(quality, matchWrap());

        panel.addView(menuButton(context, "САПАНЫ АУЫСТЫРУ", v -> {
            qualityMode = !qualityMode;
            gameView.setQualityMode(qualityMode);
            qualityLabel.setText(qualityMode ? "Графика: жоғары сапа" : "Графика: өнімділік");
        }), buttonParams());
        panel.addView(menuButton(context, "АРТҚА", v -> showLobby()), buttonParams());
        return panel;
    }

    private LinearLayout basePanel(Context context) {
        LinearLayout panel = new LinearLayout(context);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setGravity(Gravity.CENTER);
        panel.setPadding(dp(20), dp(12), dp(20), dp(12));
        GradientDrawable background = new GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                new int[]{Color.argb(190, 16, 22, 24), Color.argb(170, 16, 22, 24)}
        );
        panel.setBackground(background);
        return panel;
    }

    private Button menuButton(Context context, String label, OnClickListener listener) {
        Button button = new Button(context);
        button.setText(label);
        button.setTextSize(15);
        button.setTypeface(Typeface.DEFAULT_BOLD);
        button.setTextColor(Color.rgb(8, 17, 21));
        button.setAllCaps(false);
        GradientDrawable bg = new GradientDrawable(
                GradientDrawable.Orientation.LEFT_RIGHT,
                new int[]{Color.rgb(223, 232, 226), Color.rgb(223, 232, 226)}
        );
        bg.setCornerRadius(dp(3));
        button.setBackground(bg);
        button.setOnClickListener(listener);
        return button;
    }

    private TextView text(Context context, String value, int sp, int color, boolean bold) {
        TextView text = new TextView(context);
        text.setText(value);
        text.setTextColor(color);
        text.setTextSize(sp);
        text.setIncludeFontPadding(true);
        if (bold) {
            text.setTypeface(Typeface.DEFAULT_BOLD);
        }
        return text;
    }

    private View spacer(Context context, int heightDp) {
        View view = new View(context);
        view.setLayoutParams(new LinearLayout.LayoutParams(1, dp(heightDp)));
        return view;
    }

    private LinearLayout.LayoutParams matchWrap() {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT);
        params.setMargins(0, dp(4), 0, dp(4));
        return params;
    }

    private LinearLayout.LayoutParams buttonParams() {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(LayoutParams.MATCH_PARENT, dp(44));
        params.setMargins(0, dp(4), 0, dp(4));
        return params;
    }

    private LayoutParams centeredPanelParams() {
        LayoutParams params = new LayoutParams(dp(310), LayoutParams.WRAP_CONTENT);
        params.gravity = Gravity.CENTER_VERTICAL | Gravity.START;
        params.leftMargin = dp(28);
        return params;
    }

    private int dp(int value) {
        return (int) (value * getResources().getDisplayMetrics().density + 0.5f);
    }

    private void finishHost() {
        Context context = getContext();
        if (context instanceof Activity) {
            ((Activity) context).finish();
        }
    }
}
