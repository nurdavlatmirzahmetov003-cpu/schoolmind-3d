package com.example.studentdigitalprofile;

import android.app.Activity;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.view.*;
import android.widget.*;
import com.google.android.material.button.MaterialButton;
import com.google.android.material.textfield.TextInputLayout;
import com.google.android.material.textfield.TextInputEditText;

final class CampusUi {
    static final int BLUE = Color.rgb(23, 104, 226), CYAN = Color.rgb(59, 188, 245), CORAL = Color.rgb(216, 73, 111);
    final Activity activity;
    final int ink, muted, surface, line;
    CampusUi(Activity activity) {
        this.activity = activity; ink = activity.getColor(R.color.profile_ink); muted = activity.getColor(R.color.profile_muted);
        surface = activity.getColor(R.color.profile_surface); line = activity.getColor(R.color.profile_line);
    }
    int dp(int value) { return Math.round(value * activity.getResources().getDisplayMetrics().density); }
    LinearLayout column() { LinearLayout v = new LinearLayout(activity); v.setOrientation(LinearLayout.VERTICAL); return v; }
    LinearLayout row() { LinearLayout v = new LinearLayout(activity); v.setGravity(Gravity.CENTER_VERTICAL); return v; }
    TextView text(String value, int size, int color, boolean bold) {
        TextView text = new TextView(activity); text.setText(value); text.setTextSize(size); text.setTextColor(color); text.setLetterSpacing(0);
        text.setTypeface(Typeface.create(bold ? "sans-serif-medium" : "sans-serif", Typeface.NORMAL));
        text.setIncludeFontPadding(false); text.setLineSpacing(dp(3), 1); return text;
    }
    void space(LinearLayout parent, int size) { parent.addView(new View(activity), new LinearLayout.LayoutParams(1, dp(size))); }
    TextView label(LinearLayout parent, String text, int size, boolean bold) {
        TextView v = text(text, size, bold ? ink : muted, bold); parent.addView(v); space(parent, 8); return v;
    }
    GradientDrawable solid(int color, int radius) { GradientDrawable g = new GradientDrawable(); g.setColor(color); g.setCornerRadius(dp(radius)); return g; }
    GradientDrawable gradient() { return new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[]{Color.rgb(32, 112, 236), Color.rgb(33, 155, 241), Color.rgb(98, 210, 253)}); }
    void section(LinearLayout parent, String title, String action, Runnable callback) {
        space(parent, 22); LinearLayout row = row(); TextView heading = text(title, 19, ink, true);
        row.addView(heading, new LinearLayout.LayoutParams(0, -2, 1));
        if (action != null) { TextView link = text(action, 13, BLUE, true); link.setMinHeight(dp(48)); link.setGravity(Gravity.CENTER);
            link.setPadding(dp(8), 0, 0, 0); link.setOnClickListener(v -> callback.run()); row.addView(link); }
        else row.setMinimumHeight(dp(40)); parent.addView(row); space(parent, 8);
    }
    MaterialButton button(LinearLayout parent, String title, int icon, boolean primary, Runnable callback) {
        MaterialButton b = new MaterialButton(activity); b.setText(title); b.setTextSize(14); b.setAllCaps(false); b.setLetterSpacing(0);
        b.setCornerRadius(dp(8)); b.setMinHeight(dp(50)); b.setInsetTop(dp(2)); b.setInsetBottom(dp(2)); b.setElevation(0);
        b.setBackgroundTintList(ColorStateList.valueOf(primary ? BLUE : surface)); b.setTextColor(primary ? Color.WHITE : BLUE);
        b.setStrokeWidth(primary ? 0 : dp(1)); b.setStrokeColor(ColorStateList.valueOf(line));
        if (icon != 0) { b.setIconResource(icon); b.setIconTint(ColorStateList.valueOf(primary ? Color.WHITE : BLUE)); }
        b.setOnClickListener(v -> callback.run()); parent.addView(b, new LinearLayout.LayoutParams(-1, -2)); return b;
    }
    ImageButton icon(LinearLayout parent, int image, String description, Runnable action) {
        ImageButton b = new ImageButton(activity); b.setImageResource(image); b.setImageTintList(ColorStateList.valueOf(BLUE));
        b.setBackground(solid(surface, 8)); b.setContentDescription(description);
        if (android.os.Build.VERSION.SDK_INT >= 26) b.setTooltipText(description);
        parent.addView(b, new LinearLayout.LayoutParams(dp(48), dp(48))); b.setOnClickListener(v -> action.run()); return b;
    }
    TextInputEditText input(LinearLayout parent, String hint, String value, int type) {
        TextInputLayout wrap = new TextInputLayout(activity, null, com.google.android.material.R.attr.textInputStyle);
        wrap.setHint(hint); wrap.setBoxBackgroundMode(TextInputLayout.BOX_BACKGROUND_OUTLINE);
        wrap.setBoxCornerRadii(dp(8), dp(8), dp(8), dp(8)); wrap.setBoxStrokeColor(BLUE);
        TextInputEditText field = new TextInputEditText(wrap.getContext()); field.setInputType(type); field.setText(value);
        field.setTextSize(15); field.setTypeface(Typeface.DEFAULT); field.setTextColor(ink); field.setLetterSpacing(0);
        field.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(12000)});
        if (type == 129) wrap.setEndIconMode(TextInputLayout.END_ICON_PASSWORD_TOGGLE);
        if ((type & android.text.InputType.TYPE_TEXT_FLAG_MULTI_LINE) != 0) { field.setMinLines(3); field.setGravity(Gravity.TOP); }
        wrap.addView(field, new LinearLayout.LayoutParams(-1, -2));
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-1, -2); params.setMargins(0, dp(8), 0, dp(8));
        parent.addView(wrap, params); return field;
    }
    LinearLayout item(LinearLayout parent) {
        LinearLayout item = column(); item.setPadding(dp(16), dp(16), dp(16), dp(16));
        GradientDrawable bg = solid(surface, 8); bg.setStroke(dp(1), line); item.setBackground(bg);
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-1, -2); params.bottomMargin = dp(10); parent.addView(item, params); return item;
    }
    void divider(LinearLayout parent) { View v = new View(activity); v.setBackgroundColor(line); parent.addView(v, new LinearLayout.LayoutParams(-1, dp(1))); }
    void animate(View view, boolean depth) {
        if (android.os.Build.VERSION.SDK_INT >= 26 && !android.animation.ValueAnimator.areAnimatorsEnabled()) return;
        view.setAlpha(0); view.setTranslationY(dp(12));
        if (depth) { view.setCameraDistance(dp(8000)); view.setRotationY(-30); }
        view.animate().alpha(1).translationY(0).rotationY(0).setDuration(depth ? 550 : 220).start();
    }
}
