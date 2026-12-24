package kz.sapar.travel;

import android.content.*;
import android.graphics.Color;
import android.text.TextUtils;
import android.view.*;
import android.widget.*;
import androidx.recyclerview.widget.RecyclerView;
import com.google.android.material.card.MaterialCardView;
import java.util.*;

public final class PlaceAdapter extends RecyclerView.Adapter<PlaceAdapter.Holder> {
  private final List<Place> data = new ArrayList<>();
  private final Runnable changed;

  public PlaceAdapter(Runnable changed) {
    this.changed = changed;
  }

  public void submit(List<Place> list) {
    data.clear();
    data.addAll(list);
    notifyDataSetChanged();
  }

  public int getItemCount() {
    return data.size();
  }

  public static final class Holder extends RecyclerView.ViewHolder {
    final ImageView photo;
    final TextView title, region, price, meta, heart, badge, rating, quote;

    Holder(
        MaterialCardView card,
        ImageView photo,
        TextView title,
        TextView region,
        TextView price,
        TextView meta,
        TextView heart,
        TextView badge,
        TextView rating,
        TextView quote) {
      super(card);
      this.photo = photo;
      this.title = title;
      this.region = region;
      this.price = price;
      this.meta = meta;
      this.heart = heart;
      this.badge = badge;
      this.rating = rating;
      this.quote = quote;
    }
  }

  public Holder onCreateViewHolder(ViewGroup parent, int type) {
    Context c = parent.getContext();
    MaterialCardView card = Ui.card(c);
    RecyclerView.LayoutParams lp = new RecyclerView.LayoutParams(-1, -2);
    lp.setMargins(Ui.dp(c, 20), Ui.dp(c, 8), Ui.dp(c, 20), Ui.dp(c, 8));
    card.setLayoutParams(lp);
    LinearLayout box = Ui.column(c);
    FrameLayout frame = new FrameLayout(c);
    ImageView image = new ImageView(c);
    frame.addView(image, new FrameLayout.LayoutParams(-1, Ui.dp(c, 180)));
    View tint = new View(c);
    tint.setBackground(
        new android.graphics.drawable.GradientDrawable(
            android.graphics.drawable.GradientDrawable.Orientation.TOP_BOTTOM,
            new int[] {0x18222260, 0x00222260, 0x66353374}));
    frame.addView(tint, new FrameLayout.LayoutParams(-1, -1));
    TextView badge = Ui.text(c, "", 10, Color.WHITE, true);
    Ui.pad(badge, 10);
    badge.setBackground(Ui.gradient(c, 13, 0xCC5251A5, 0xCC976DBD));
    FrameLayout.LayoutParams bp = new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.START);
    bp.setMargins(Ui.dp(c, 12), Ui.dp(c, 12), Ui.dp(c, 68), 0);
    frame.addView(badge, bp);
    TextView heart = Ui.text(c, "♡", 25, Ui.GREEN, true);
    heart.setGravity(Gravity.CENTER);
    heart.setBackground(Ui.background(0xEEFFFFFF, 23, c));
    FrameLayout.LayoutParams hp =
        new FrameLayout.LayoutParams(Ui.dp(c, 46), Ui.dp(c, 46), Gravity.TOP | Gravity.END);
    hp.setMargins(0, Ui.dp(c, 10), Ui.dp(c, 10), 0);
    frame.addView(heart, hp);
    box.addView(frame);
    LinearLayout info = Ui.column(c);
    info.setPadding(Ui.dp(c, 16), Ui.dp(c, 14), Ui.dp(c, 16), Ui.dp(c, 16));
    TextView title = Ui.text(c, "", 20, Ui.DARK, true),
        region = Ui.text(c, "", 11, Ui.MUTED, false),
        price = Ui.text(c, "", 19, Ui.GREEN, true),
        meta = Ui.text(c, "", 11, Ui.MUTED, false),
        rating = Ui.text(c, "", 11, Ui.GOLD, true),
        quote = Ui.text(c, "", 11, Ui.MUTED, false);
    for (TextView line : new TextView[] {title, region, price, meta, rating}) {
      line.setMaxLines(1);
      line.setEllipsize(TextUtils.TruncateAt.END);
    }
    quote.setMaxLines(2);
    quote.setMinLines(2);
    quote.setEllipsize(TextUtils.TruncateAt.END);
    info.addView(title);
    Ui.gap(info, 3);
    info.addView(region);
    Ui.gap(info, 8);
    info.addView(price);
    info.addView(meta);
    Ui.gap(info, 12);
    LinearLayout review = Ui.column(c);
    review.setBackground(Ui.gradient(c, 14, 0xFFF3EEFD, 0xFFFFF2F5));
    Ui.pad(review, 10);
    review.addView(rating);
    Ui.gap(review, 4);
    review.addView(quote);
    info.addView(review);
    box.addView(info);
    card.addView(box);
    return new Holder(card, image, title, region, price, meta, heart, badge, rating, quote);
  }

  public void onBindViewHolder(Holder h, int position) {
    Place p = data.get(position);
    Context c = h.itemView.getContext();
    Ui.image(h.photo, p.photo);
    h.title.setText(p.name);
    h.region.setText(p.region);
    h.price.setText("≈ " + Store.money(p.price) + " / ересек");
    h.meta.setText(p.days + " күн · " + p.departure + " қаласынан · болжамды пакет");
    h.badge.setText(p.category + "  /  " + p.days + " күн");
    h.rating.setText(Reviews.summary(c, p.id));
    org.json.JSONArray reviews = Reviews.personal(c, p.id);
    h.quote.setText(
        reviews.length() > 0
            ? reviews.optJSONObject(reviews.length() - 1).optString("comment")
            : "Үлгі: " + Reviews.sample(p));
    h.heart.setText(Store.favorite(c, p.id) ? "♥" : "♡");
    h.heart.setContentDescription(p.name + " — таңдаулыларға қосу немесе алып тастау");
    h.heart.setOnClickListener(
        v -> {
          Store.toggle(c, p.id);
          h.heart.setText(Store.favorite(c, p.id) ? "♥" : "♡");
          changed.run();
        });
    h.itemView.setOnClickListener(v -> Ui.detail(c, p));
    h.photo.setContentDescription(p.name + " фотосуреті");
  }
}
