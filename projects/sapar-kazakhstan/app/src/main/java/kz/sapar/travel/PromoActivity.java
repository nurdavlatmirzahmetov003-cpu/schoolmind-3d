package kz.sapar.travel;

import android.content.*;
import android.graphics.Color;
import android.os.*;
import android.view.*;
import android.widget.*;
import androidx.appcompat.app.AppCompatActivity;
import androidx.recyclerview.widget.*;
import com.google.android.material.card.MaterialCardView;

/** First-entry travel inspiration carousel; all offers remain clearly estimated. */
public class PromoActivity extends AppCompatActivity {
  final int[] ids = {17, 1, 19, 29};
  RecyclerView carousel;
  TextView dots;
  int selected = 0;
  final Handler handler = new Handler(Looper.getMainLooper());
  boolean resumed;
  final Runnable advance =
      new Runnable() {
        public void run() {
          if (!resumed) return;
          selected = (selected + 1) % ids.length;
          carousel.smoothScrollToPosition(selected);
          updateDots();
          handler.postDelayed(this, 6500);
        }
      };

  @Override
  public void onCreate(Bundle state) {
    super.onCreate(state);
    if (state != null) selected = state.getInt("selected", 0);
    LinearLayout root = Ui.column(this);
    root.setBackground(Ui.gradient(this, 0, 0xFFF7F5FE, 0xFFEBEEFC, 0xFFFCEBF2));
    setContentView(root);
    LinearLayout top = Ui.row(this);
    Ui.pad(top, 20);
    top.addView(Ui.brand(this, false), new LinearLayout.LayoutParams(0, -2, 1));
    TextView skip = Ui.text(this, "Каталог  →", 13, Ui.GREEN, true);
    Ui.pad(skip, 10);
    top.addView(skip);
    skip.setOnClickListener(v -> catalog());
    root.addView(top);
    LinearLayout heading = Ui.column(this);
    heading.setPadding(Ui.dp(this, 22), 0, Ui.dp(this, 22), Ui.dp(this, 12));
    heading.addView(Ui.text(this, "Сапарыңа шабыт", 27, Ui.DARK, true));
    Ui.gap(heading, 6);
    heading.addView(Ui.text(this, "ТАНЫМАЛ БАҒЫТТАР • SAPAR ТАҢДАУЫ", 10, Ui.GREEN, true));
    Ui.gap(heading, 6);
    heading.addView(
        Ui.text(this, "Жарнамалық таныстырылым · бағалар болжамды", 11, Ui.MUTED, false));
    root.addView(heading);
    carousel = new RecyclerView(this);
    LinearLayoutManager lm = new LinearLayoutManager(this, RecyclerView.HORIZONTAL, false);
    carousel.setLayoutManager(lm);
    carousel.setClipToPadding(false);
    carousel.setPadding(Ui.dp(this, 20), Ui.dp(this, 4), Ui.dp(this, 20), Ui.dp(this, 8));
    new PagerSnapHelper().attachToRecyclerView(carousel);
    carousel.setAdapter(new Offers());
    root.addView(carousel, new LinearLayout.LayoutParams(-1, 0, 1));
    carousel.scrollToPosition(selected);
    carousel.addOnScrollListener(
        new RecyclerView.OnScrollListener() {
          public void onScrollStateChanged(RecyclerView rv, int state) {
            if (state == RecyclerView.SCROLL_STATE_IDLE) {
              selected = Math.max(0, lm.findFirstCompletelyVisibleItemPosition());
              if (selected >= ids.length) selected = 0;
              updateDots();
            }
            if (state == RecyclerView.SCROLL_STATE_DRAGGING) {
              handler.removeCallbacks(advance);
              handler.postDelayed(advance, 6500);
            }
          }
        });
    LinearLayout bottom = Ui.column(this);
    bottom.setPadding(Ui.dp(this, 22), Ui.dp(this, 4), Ui.dp(this, 22), Ui.dp(this, 16));
    dots = Ui.text(this, "", 18, Ui.GREEN, true);
    dots.setGravity(Gravity.CENTER);
    bottom.addView(dots);
    updateDots();
    Ui.gap(bottom, 8);
    bottom.addView(
        Ui.text(
            this,
            "Көлдер. Көне қалалар. Биік таулар.\nКелесі естелігіңді бірге таңдайық.",
            13,
            Ui.MUTED,
            false));
    Ui.gap(bottom, 10);
    com.google.android.material.button.MaterialButton go =
        Ui.button(this, "Барлық 32 бағытты ашу  →");
    bottom.addView(go, new LinearLayout.LayoutParams(-1, Ui.dp(this, 54)));
    go.setOnClickListener(v -> catalog());
    root.addView(bottom);
  }

  void updateDots() {
    if (dots == null) return;
    StringBuilder s = new StringBuilder();
    for (int i = 0; i < ids.length; i++) s.append(i == selected ? "●  " : "○  ");
    dots.setText(s.toString().trim());
  }

  void catalog() {
    startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP));
    finish();
  }

  @Override
  protected void onResume() {
    super.onResume();
    resumed = true;
    if (android.provider.Settings.Global.getFloat(
            getContentResolver(), android.provider.Settings.Global.ANIMATOR_DURATION_SCALE, 1)
        > 0) handler.postDelayed(advance, 6500);
  }

  @Override
  protected void onPause() {
    resumed = false;
    handler.removeCallbacks(advance);
    super.onPause();
  }

  @Override
  protected void onSaveInstanceState(Bundle b) {
    super.onSaveInstanceState(b);
    b.putInt("selected", selected);
  }

  static final class OfferHolder extends RecyclerView.ViewHolder {
    final ImageView image;
    final TextView category, title, caption, price, rating;
    final com.google.android.material.button.MaterialButton go;

    OfferHolder(
        View v,
        ImageView image,
        TextView category,
        TextView title,
        TextView caption,
        TextView price,
        TextView rating,
        com.google.android.material.button.MaterialButton go) {
      super(v);
      this.image = image;
      this.category = category;
      this.title = title;
      this.caption = caption;
      this.price = price;
      this.rating = rating;
      this.go = go;
    }
  }

  final class Offers extends RecyclerView.Adapter<OfferHolder> {
    public int getItemCount() {
      return ids.length;
    }

    public OfferHolder onCreateViewHolder(ViewGroup parent, int kind) {
      Context c = parent.getContext();
      MaterialCardView card = Ui.card(c);
      int width = c.getResources().getDisplayMetrics().widthPixels - Ui.dp(c, 48);
      RecyclerView.LayoutParams lp = new RecyclerView.LayoutParams(width, -1);
      lp.setMargins(Ui.dp(c, 4), 0, Ui.dp(c, 4), 0);
      card.setLayoutParams(lp);
      FrameLayout frame = new FrameLayout(c);
      ImageView photo = new ImageView(c);
      frame.addView(photo, new FrameLayout.LayoutParams(-1, -1));
      View shade = new View(c);
      android.graphics.drawable.GradientDrawable overlay =
          new android.graphics.drawable.GradientDrawable(
              android.graphics.drawable.GradientDrawable.Orientation.TOP_BOTTOM,
              new int[] {0x11232552, 0x22232552, 0xEE24224F});
      shade.setBackground(overlay);
      frame.addView(shade, new FrameLayout.LayoutParams(-1, -1));
      TextView category = Ui.text(c, "", 10, Color.WHITE, true);
      Ui.pad(category, 11);
      category.setBackground(Ui.background(0x886955C8, 16, c));
      FrameLayout.LayoutParams badge =
          new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.START);
      badge.setMargins(Ui.dp(c, 16), Ui.dp(c, 16), 0, 0);
      frame.addView(category, badge);
      LinearLayout info = Ui.column(c);
      Ui.pad(info, 22);
      TextView rating = Ui.text(c, "★★★★★  Үлгі пікірлер", 11, 0xFFFFD39C, true),
          title = Ui.text(c, "", 24, Color.WHITE, true),
          caption = Ui.text(c, "", 12, 0xFFE5E3F9, false),
          price = Ui.text(c, "", 23, 0xFFFFD39C, true);
      info.addView(rating);
      Ui.gap(info, 8);
      info.addView(title);
      Ui.gap(info, 8);
      info.addView(caption);
      Ui.gap(info, 12);
      info.addView(price);
      Ui.gap(info, 10);
      com.google.android.material.button.MaterialButton go = Ui.button(c, "Бағытпен танысу  ↗");
      info.addView(go);
      frame.addView(info, new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM));
      card.addView(frame);
      return new OfferHolder(card, photo, category, title, caption, price, rating, go);
    }

    public void onBindViewHolder(OfferHolder h, int pos) {
      Place p = Store.find(PromoActivity.this, ids[pos]);
      Ui.image(h.image, p.photo);
      h.image.setContentDescription(p.name + " танымал турының фотосы");
      h.category.setText(
          p.category.toUpperCase(java.util.Locale.ROOT) + "  /  " + (pos + 1) + " OF 4");
      h.title.setText(p.name);
      h.caption.setText(p.days + " күн  •  " + p.departure + " қаласынан\n" + p.highlights.get(0));
      h.price.setText("≈ " + Store.money(p.price) + " / ересек");
      h.go.setOnClickListener(v -> Ui.detail(PromoActivity.this, p));
      h.itemView.setOnClickListener(v -> Ui.detail(PromoActivity.this, p));
    }
  }
}
