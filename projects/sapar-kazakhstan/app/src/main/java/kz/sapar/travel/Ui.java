package kz.sapar.travel;

import android.app.*;
import android.content.*;
import android.graphics.*;
import android.graphics.drawable.*;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.widget.*;
import androidx.appcompat.app.AppCompatActivity;
import com.google.android.material.button.MaterialButton;
import com.google.android.material.card.MaterialCardView;
import java.util.concurrent.*;

public final class Ui {
  public static final int GREEN = Color.rgb(105, 76, 221),
      DARK = Color.rgb(30, 33, 68),
      MUTED = Color.rgb(105, 111, 141),
      BG = Color.rgb(246, 246, 253),
      GOLD = Color.rgb(228, 157, 54),
      CYAN = Color.rgb(76, 199, 220),
      CORAL = Color.rgb(231, 117, 168);
  private static final java.util.Map<String, Typeface> fonts = new java.util.HashMap<>();

  public static synchronized Typeface font(Context c, boolean bold) {
    String file = bold ? "montserrat_700.ttf" : "montserrat_400.ttf";
    if (!fonts.containsKey(file)) {
      try {
        fonts.put(file,c.getResources().getFont(bold?R.font.montserrat_bold:R.font.montserrat_regular));
      } catch (Exception e) {
        fonts.put(file, Typeface.create("sans-serif", bold ? Typeface.BOLD : Typeface.NORMAL));
      }
    }
    return fonts.get(file);
  }

  public static Typeface displayFont(Context c) {
    try {
      return Typeface.createFromAsset(c.getAssets(), "fonts/unbounded_700.ttf");
    } catch (Exception e) {
      return font(c, true);
    }
  }

  static final android.util.LruCache<String, Bitmap> cache =
      new android.util.LruCache<String, Bitmap>(24 * 1024 * 1024) {
        protected int sizeOf(String k, Bitmap b) {
          return b.getByteCount();
        }
      };
  static final ExecutorService images = Executors.newFixedThreadPool(2);

  public static int dp(Context c, float n) {
    return (int) (n * c.getResources().getDisplayMetrics().density + .5f);
  }

  public static LinearLayout column(Context c) {
    LinearLayout l = new LinearLayout(c);
    l.setOrientation(LinearLayout.VERTICAL);
    return l;
  }

  public static LinearLayout row(Context c) {
    LinearLayout l = new LinearLayout(c);
    l.setOrientation(LinearLayout.HORIZONTAL);
    l.setGravity(Gravity.CENTER_VERTICAL);
    return l;
  }

  public static TextView text(Context c, String s, int size, int color, boolean bold) {
    TextView t = new TextView(c);
    t.setText(s);
    t.setTextSize(size);
    t.setTextColor(color);
    t.setLineSpacing(dp(c, 3), 1);
    t.setTypeface(font(c, bold));
    if (bold) t.setLetterSpacing(-.025f);
    return t;
  }

  public static void pad(View v, int n) {
    int p = dp(v.getContext(), n);
    v.setPadding(p, p, p, p);
  }

  public static void gap(LinearLayout l, int n) {
    View v = new View(l.getContext());
    l.addView(v, new LinearLayout.LayoutParams(1, dp(l.getContext(), n)));
  }

  public static MaterialButton button(Context c, String label) {
    MaterialButton b = new MaterialButton(c);
    b.setText(label);
    b.setAllCaps(false);
    b.setTextSize(14);
    b.setCornerRadius(dp(c, 18));
    b.setTypeface(font(c, true));
    b.setLetterSpacing(-.02f);
    b.setElevation(dp(c, 2));
    gradientButton(b);
    b.setTextColor(Color.WHITE);
    b.setMinHeight(dp(c, 48));
    return b;
  }

  public static MaterialCardView card(Context c) {
    MaterialCardView v = new MaterialCardView(c);
    v.setRadius(dp(c, 25));
    v.setCardElevation(dp(c, 2));
    v.setStrokeColor(Color.rgb(230, 230, 244));
    v.setStrokeWidth(dp(c, 1));
    v.setCardBackgroundColor(Color.WHITE);
    return v;
  }

  public static GradientDrawable background(int color, int radius, Context c) {
    GradientDrawable d = new GradientDrawable();
    d.setColor(color);
    d.setCornerRadius(dp(c, radius));
    return d;
  }

  public static GradientDrawable gradient(Context c, int radius, int... colors) {
    GradientDrawable d = new GradientDrawable(GradientDrawable.Orientation.TL_BR, colors);
    d.setCornerRadius(dp(c, radius));
    return d;
  }

  public static void gradientButton(MaterialButton b) {
    b.setBackgroundTintList(null);
    b.setBackground(
        new RippleDrawable(
            android.content.res.ColorStateList.valueOf(0x33FFFFFF),
            gradient(b.getContext(), 18, 0xFF6253DA, 0xFF9560DD, 0xFFCA79BB),
            null));
    b.setTextColor(Color.WHITE);
  }

  public static void outlineButton(MaterialButton b) {
    b.setBackgroundTintList(null);
    GradientDrawable d = background(Color.WHITE, 18, b.getContext());
    d.setStroke(dp(b.getContext(), 1), 0xFFE3E1F4);
    b.setBackground(
        new RippleDrawable(android.content.res.ColorStateList.valueOf(0x226953DE), d, null));
    b.setTextColor(DARK);
    b.setElevation(0);
  }

  public static void gradientText(TextView t, int... colors) {
    t.addOnLayoutChangeListener(
        (v, l, top, r, b, ol, ot, or, ob) -> {
          t.getPaint()
              .setShader(
                  new LinearGradient(
                      0,
                      0,
                      Math.max(t.getWidth(), 1),
                      t.getHeight(),
                      colors,
                      null,
                      Shader.TileMode.CLAMP));
          t.invalidate();
        });
  }

  public static TextView brand(Context c, boolean white) {
    TextView t = text(c, "Sapar", 26, white ? Color.WHITE : GREEN, true);
    t.setTypeface(displayFont(c));
    if (!white) gradientText(t, 0xFF6652D7, 0xFFBD76BA, 0xFF458DDC);
    return t;
  }

  public static FrameLayout hero(Context c, String title, String subtitle) {
    FrameLayout frame = new FrameLayout(c);
    frame.setBackground(gradient(c, 24, 0xFF5358C5, 0xFF8F62DA, 0xFFCC87BA));
    frame.setClipToOutline(true);
    View art =
        new View(c) {
          final Paint p = new Paint(3);

          protected void onDraw(Canvas canvas) {
            float w = getWidth(), h = getHeight();
            p.setColor(0x30FFFFFF);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(dp(c, 1));
            for (int i = 0; i < 3; i++) canvas.drawCircle(w * .92f, h * .5f, dp(c, 30 + i * 23), p);
            p.setStyle(Paint.Style.FILL);
            p.setColor(0xFFFFD18A);
            canvas.drawCircle(w * .88f, h * .27f, dp(c, 5), p);
            p.setColor(0x90FFFFFF);
            canvas.drawCircle(w * .72f, h * .65f, dp(c, 3), p);
          }
        };
    frame.addView(art, new FrameLayout.LayoutParams(-1, -1));
    LinearLayout text = column(c);
    text.setPadding(dp(c, 18), dp(c, 14), dp(c, 58), dp(c, 14));
    TextView h = text(c, title, 19, Color.WHITE, true);
    text.addView(h);
    gap(text, 6);
    text.addView(text(c, subtitle, 11, 0xEEFFFFFF, false));
    frame.addView(text);
    frame.setElevation(dp(c, 3));
    return frame;
  }

  public static EditText field(Context c, String hint, int type) {
    EditText e = new EditText(c);
    e.setSingleLine(true);
    e.setTextSize(15);
    e.setTextColor(DARK);
    e.setHintTextColor(MUTED);
    e.setHint(hint);
    e.setInputType(type);
    e.setTypeface(font(c, false));
    GradientDrawable field = background(Color.WHITE, 18, c);
    field.setStroke(dp(c, 1), 0xFFE6E3F6);
    e.setBackground(field);
    pad(e, 14);
    return e;
  }

  public static void image(ImageView v, String path) {
    v.setTag(path);
    v.setScaleType(ImageView.ScaleType.CENTER_CROP);
    v.setBackgroundColor(Color.rgb(211, 226, 219));
    Bitmap cached = cache.get(path);
    if (cached != null) {
      v.setImageBitmap(cached);
      return;
    }
    v.setImageDrawable(null);
    images.execute(
        () -> {
          try (java.io.InputStream in = v.getContext().getAssets().open(path)) {
            BitmapFactory.Options opt = new BitmapFactory.Options();
            opt.inPreferredConfig = Bitmap.Config.RGB_565;
            Bitmap b = BitmapFactory.decodeStream(in, null, opt);
            if (b != null) {
              cache.put(path, b);
              v.post(
                  () -> {
                    if (path.equals(v.getTag())) v.setImageBitmap(b);
                  });
            }
          } catch (Exception ignored) {
            v.post(
                () -> {
                  if (path.equals(v.getTag()))
                    v.setImageResource(kz.sapar.travel.R.drawable.ic_sapar);
                });
          }
        });
  }

  public static void open(Context c, String uri) {
    try {
      c.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(uri)));
    } catch (ActivityNotFoundException e) {
      Toast.makeText(c, "Бұл әрекетке қолданба табылмады", Toast.LENGTH_LONG).show();
    }
  }

  public static void detail(Context c, Place p) {
    c.startActivity(new Intent(c, DetailActivity.class).putExtra("place", p.id));
  }

  public static void toolbar(AppCompatActivity a, LinearLayout root, String title) {
    LinearLayout r = row(a);
    pad(r, 12);
    MaterialButton back = button(a, "‹");
    back.setContentDescription("Артқа");
    r.addView(back, new LinearLayout.LayoutParams(dp(a, 52), dp(a, 48)));
    back.setOnClickListener(v -> a.finish());
    TextView t = text(a, title, 18, DARK, true);
    t.setPadding(dp(a, 12), 0, 0, 0);
    r.addView(t, new LinearLayout.LayoutParams(0, -2, 1));
    root.addView(r);
  }

  public static void paragraph(LinearLayout l, String title, String body) {
    Context c = l.getContext();
    gap(l, 18);
    l.addView(text(c, title, 19, DARK, true));
    gap(l, 8);
    l.addView(text(c, body, 15, MUTED, false));
  }

  public static void share(Context c, String content) {
    Intent i = new Intent(Intent.ACTION_SEND);
    i.setType("text/plain");
    i.putExtra(Intent.EXTRA_TEXT, content);
    c.startActivity(Intent.createChooser(i, "Бөлісу"));
  }
}
