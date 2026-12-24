package kz.sapar.travel;

import android.animation.*;
import android.content.*;
import android.graphics.*;
import android.os.*;
import android.view.*;
import android.widget.*;
import androidx.appcompat.app.AppCompatActivity;

public class WelcomeActivity extends AppCompatActivity {
  GlobeView globe;
  boolean launched;
  final java.util.List<Animator> animators = new java.util.ArrayList<>();

  @Override
  public void onCreate(Bundle state) {
    super.onCreate(state);
    getWindow().setStatusBarColor(0xFF181B49);
    getWindow().setNavigationBarColor(0xFF271E58);
    getWindow().getDecorView().setSystemUiVisibility(0);
    LinearLayout root = Ui.column(this);
    root.setBackground(Ui.gradient(this, 0, 0xFF181B49, 0xFF34245F, 0xFF252F62));
    setContentView(root);
    LinearLayout top = Ui.row(this);
    top.setPadding(Ui.dp(this, 24), Ui.dp(this, 16), Ui.dp(this, 24), 0);
    top.addView(Ui.brand(this, true), new LinearLayout.LayoutParams(0, -2, 1));
    TextView skip = Ui.text(this, "Өткізу  ›", 13, 0xFFE7DBFF, true);
    Ui.pad(skip, 12);
    top.addView(skip);
    skip.setOnClickListener(v -> enter());
    root.addView(top);
    FrameLayout scene = new FrameLayout(this);
    globe = new GlobeView(this);
    scene.addView(globe, new FrameLayout.LayoutParams(-1, -1));
    root.addView(scene, new LinearLayout.LayoutParams(-1, 0, 1));
    TextView label = Ui.text(this, "✦  ЖАҢА ӘСЕРЛЕРГЕ ҚАДАМ", 10, 0xFFBCD4FF, true);
    label.setGravity(Gravity.CENTER);
    root.addView(label);
    LinearLayout intro = Ui.column(this);
    intro.setPadding(Ui.dp(this, 26), Ui.dp(this, 16), Ui.dp(this, 26), Ui.dp(this, 24));
    TextView title = Ui.text(this, "Sapar-мен бірге\nсаяхатта!", 29, Color.WHITE, true);
    title.setGravity(Gravity.CENTER);
    Ui.gradientText(title, 0xFFFFFFFF, 0xFFFFD5A0, 0xFFE0CDFF);
    intro.addView(title);
    Ui.gap(intro, 12);
    TextView sub =
        Ui.text(
            this, "Әр сапар — жаңа тарих.\nӨз Қазақстаныңды қайта таны.", 14, 0xFFD2D5EB, false);
    sub.setGravity(Gravity.CENTER);
    intro.addView(sub);
    Ui.gap(intro, 20);
    com.google.android.material.button.MaterialButton go = Ui.button(this, "Саяхатқа шығу  →");
    intro.addView(go, new LinearLayout.LayoutParams(-1, Ui.dp(this, 56)));
    go.setOnClickListener(v -> enter());
    Ui.gap(intro, 10);
    TextView foot = Ui.text(this, "32 мекен  •  мыңдаған жаңа әсер", 11, 0xFFBDC2DE, false);
    foot.setGravity(Gravity.CENTER);
    intro.addView(foot);
    root.addView(intro);
    boolean motion =
        android.provider.Settings.Global.getFloat(
                getContentResolver(), android.provider.Settings.Global.ANIMATOR_DURATION_SCALE, 1)
            > 0;
    globe.scene.animated = motion;
    if (motion) {
      title.setAlpha(0);
      title.setTranslationY(Ui.dp(this, 22));
      title.animate().alpha(1).translationY(0).setDuration(1000).setStartDelay(200);
      ObjectAnimator floaty = ObjectAnimator.ofFloat(label, "alpha", .55f, 1f, .55f);
      floaty.setDuration(2200);
      floaty.setRepeatCount(ValueAnimator.INFINITE);
      animators.add(floaty);
      floaty.start();
    }
  }

  void enter() {
    if (launched) return;
    launched = true;
    startActivity(new Intent(this, PromoActivity.class));
    overridePendingTransition(android.R.anim.fade_in, android.R.anim.fade_out);
    finish();
  }

  @Override
  protected void onResume() {
    super.onResume();
    if (globe != null) globe.onResume();
    for (Animator a : animators) if (a.isPaused()) a.resume();
  }

  @Override
  protected void onPause() {
    for (Animator a : animators) a.pause();
    if (globe != null) globe.onPause();
    super.onPause();
  }

  @Override
  protected void onDestroy() {
    for (Animator a : animators) a.cancel();
    super.onDestroy();
  }
}
