package kz.sapar.travel;

import android.content.Intent;
import android.os.Bundle;
import android.widget.*;
import androidx.appcompat.app.AppCompatActivity;

public class DetailActivity extends AppCompatActivity {
  Place place;
  com.google.android.material.button.MaterialButton favorite;

  @Override
  public void onCreate(Bundle b) {
    super.onCreate(b);
    place = Store.find(this, getIntent().getIntExtra("place", -1));
    if (place == null) {
      finish();
      return;
    }
    LinearLayout root = Ui.column(this);
    root.setBackground(Ui.gradient(this, 0, 0xFFF5F4FE, 0xFFEDF2FC, 0xFFFDF0F4));
    setContentView(root);
    Ui.toolbar(this, root, "Бағыт туралы");
    ScrollView scroll = new ScrollView(this);
    root.addView(scroll, new LinearLayout.LayoutParams(-1, 0, 1));
    LinearLayout content = Ui.column(this);
    scroll.addView(content);
    ImageView image = new ImageView(this);
    Ui.image(image, place.photo);
    image.setContentDescription(place.name + " фотосуреті");
    content.addView(image, new LinearLayout.LayoutParams(-1, Ui.dp(this, 260)));
    LinearLayout info = Ui.column(this);
    Ui.pad(info, 20);
    content.addView(info);
    info.addView(
        Ui.text(
            this,
            place.category.toUpperCase(java.util.Locale.ROOT) + "  /  " + place.region,
            12,
            Ui.GREEN,
            true));
    Ui.gap(info, 6);
    info.addView(Ui.text(this, place.name, 27, Ui.DARK, true));
    Ui.gap(info, 8);
    info.addView(Ui.text(this, Reviews.summary(this, place.id), 13, Ui.GOLD, true));
    Ui.gap(info, 10);
    info.addView(Ui.text(this, "≈ " + Store.money(place.price) + " / ересек", 25, Ui.GREEN, true));
    info.addView(
        Ui.text(
            this,
            place.days + " күн  •  " + place.departure + " қаласынан басталады",
            14,
            Ui.MUTED,
            false));
    Ui.gap(info, 8);
    info.addView(
        Ui.text(
            this,
            "Баға — оқу жобасындағы болжам. Бұл расталған коммерциялық ұсыныс емес.",
            12,
            Ui.MUTED,
            false));
    favorite = Ui.button(this, "");
    info.addView(favorite);
    updateFavorite();
    favorite.setOnClickListener(
        v -> {
          Store.toggle(this, place.id);
          updateFavorite();
        });
    Ui.paragraph(info, "Орын туралы", place.description);
    Ui.paragraph(info, "Не көреміз?", "• " + String.join("\n• ", place.highlights));
    Ui.paragraph(info, "Қашан барған ыңғайлы?", place.season);
    TravelExtras.detail(info, place);
    Reviews.section(info, place);
    Ui.gap(info, 20);
    info.addView(Ui.text(this, "Сапар бағдарламасы", 20, Ui.DARK, true));
    for (int i = 0; i < place.itinerary.size(); i++)
      Ui.paragraph(info, (i + 1) + "-күн", place.itinerary.get(i));
    Ui.paragraph(
        info,
        "Болжамды пакетке кіреді",
        "• Көрсетілген бастапқы қаладан топтық трансфер\n• Негізгі бағытта гид қызметі\n• "
            + (place.days > 1
                ? (place.days - 1) + " түн стандартты орналастыру\n• Таңғы ас"
                : "Бір күндік экскурсия бағдарламасы"));
    Ui.paragraph(
        info,
        "Бөлек есептеледі",
        "Бастапқы қалаға ұшу немесе пойыз, кіру билеттері мен парк алымдары, канат жолы, арнайы"
            + " көлік, жабдық жалдау, түскі/кешкі ас және жеке шығындар. Қызметтердің нақты құрамы"
            + " оператор келісімінде расталады.");
    Ui.paragraph(
        info,
        "Сапарға дайындық",
        "Ыңғайлы аяқ киім, су, маусымға сай киім және жеке куәлік алыңыз. Балалар ересекпен бірге"
            + " қатысады. Тау және су бағыттарында гид талабын сақтаңыз. Ауа райына, жолға және"
            + " рұқсаттарға байланысты бағдарлама өзгеруі мүмкін.");
    Ui.paragraph(
        info,
        "Брондау және бас тарту",
        "Осы қолданбада жергілікті өтінім сақталады. Оператор растауы, нақты қолжетімділік, төлем"
            + " және қайтару шарттары интеграцияланбаған. Сақталған өтінімнен «Өтінімдер» бөлімінде"
            + " бас тартуға болады.");
    com.google.android.material.button.MaterialButton map = Ui.button(this, "Картада көру  ↗");
    info.addView(map);
    map.setOnClickListener(
        v ->
            Ui.open(
                this,
                "https://www.google.com/maps/search/?api=1&query="
                    + android.net.Uri.encode(place.name + " Қазақстан")));
    com.google.android.material.button.MaterialButton share = Ui.button(this, "Бағытпен бөлісу");
    info.addView(share);
    share.setOnClickListener(
        v ->
            Ui.share(
                this,
                place.name
                    + " • Қазақстан\n"
                    + place.description
                    + "\n"
                    + place.days
                    + " күн • ≈ "
                    + Store.money(place.price)
                    + " / ересек. Оқу жобасының болжамы.\n"
                    + place.source));
    com.google.android.material.button.MaterialButton source =
        Ui.button(this, "Орын туралы дереккөз");
    info.addView(source);
    source.setOnClickListener(v -> Ui.open(this, place.source));
    LinearLayout bar = Ui.column(this);
    bar.setPadding(Ui.dp(this, 20), Ui.dp(this, 4), Ui.dp(this, 20), Ui.dp(this, 8));
    com.google.android.material.button.MaterialButton book = Ui.button(this, "Турды жоспарлау  →");
    bar.addView(book);
    book.setOnClickListener(
        v -> startActivity(new Intent(this, BookingActivity.class).putExtra("place", place.id)));
    root.addView(bar);
  }

  void updateFavorite() {
    favorite.setText(
        Store.favorite(this, place.id) ? "♥ Таңдаулыларда • алып тастау" : "♡ Таңдаулыларға қосу");
  }
}
