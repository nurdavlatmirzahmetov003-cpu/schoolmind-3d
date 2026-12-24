package kz.sapar.travel;

import android.content.*;
import android.widget.*;
import java.util.*;

public final class TravelExtras {
  public static boolean visited(Context c, int id) {
    return Store.prefs(c).getBoolean("visited_" + id, false);
  }

  public static int visits(Context c) {
    int count = 0;
    for (Place p : Store.places(c)) if (visited(c, p.id)) count++;
    return count;
  }

  public static String level(int count) {
    return count == 0
        ? "Саяхат алда!"
        : count < 4
            ? "Алғашқы қадам"
            : count < 8
                ? "Зерттеуші"
                : count < 16 ? "Елтанушы" : count < 32 ? "Сапар шебері" : "Қазақстан білгірі";
  }

  public static void passport(Context c) {
    ScrollView scroll = new ScrollView(c);
    LinearLayout content = Ui.column(c);
    Ui.pad(content, 20);
    scroll.addView(content);
    int n = visits(c);
    content.addView(Ui.hero(c, "Саяхат төлқұжаты", "Әр сапардың ізі осында сақталады"));
    Ui.gap(content,12);
    TextView status=Ui.text(c,n+" / 32 орын  •  "+level(n),17,Ui.GREEN,true);
    content.addView(status);
    Ui.paragraph(
        content,
        "Әр мекен — бір естелік",
        "Барған жеріңізді белгілеңіз. Жетістік жеке белгілерге негізделеді, геолокация арқылы"
            + " тексерілмейді.");
    ProgressBar progress = new ProgressBar(c, null, android.R.attr.progressBarStyleHorizontal);
    progress.setMax(32);
    progress.setProgress(n);
    content.addView(progress);
    Ui.paragraph(
        content,
        "Жетістік белгілері",
        "✦ 1 орын — Алғашқы қадам\n"
            + "✦ 4 орын — Зерттеуші\n"
            + "✦ 8 орын — Елтанушы\n"
            + "✦ 16 орын — Сапар шебері\n"
            + "✦ 32 орын — Қазақстан білгірі");
    for (Place p : Store.places(c)) {
      CheckBox box = new CheckBox(c);
      box.setTypeface(Ui.font(c, false));
      box.setText(p.name);
      box.setTextColor(Ui.DARK);
      box.setChecked(visited(c, p.id));
      content.addView(box);
      box.setOnCheckedChangeListener(
          (b, checked) -> {Store.prefs(c).edit().putBoolean("visited_" + p.id, checked).apply();int current=visits(c);progress.setProgress(current);status.setText(current+" / 32 орын  •  "+level(current));});
    }
    new androidx.appcompat.app.AlertDialog.Builder(c)
        .setView(scroll)
        .setPositiveButton("Дайын", null)
        .show();
  }

  public static String[] essentials(Place p) {
    return new String[] {
      "Жеке куәлік және брондау мәліметтері",
      "Су және жолға жеңіл тағам",
      "Маусымға сай киім",
      "Ыңғайлы аяқ киім",
      "Күннен қорғайтын құрал",
      "Телефон қуаттағышы / power bank",
      p.category.equals("Тарих")
          ? "Мәдени орынға лайық киім"
          : p.category.equals("Қалалар")
              ? "Қала картасы және көлік жоспары"
              : "Жеңіл күрте және табиғатқа арналған керек-жарақ"
    };
  }

  public static void checklist(Context c, Place p) {
    LinearLayout form = Ui.column(c);
    Ui.pad(form, 18);
    form.addView(Ui.text(c, p.name + " сапарына дайындық", 17, Ui.DARK, true));
    Ui.gap(form, 12);
    String[] items = essentials(p);
    for (int i = 0; i < items.length; i++) {
      final String key = "packing_" + p.id + "_" + i;
      CheckBox b = new CheckBox(c);
      b.setText(items[i]);
      b.setTextColor(Ui.DARK);
      b.setTypeface(Ui.font(c, false));
      b.setChecked(Store.prefs(c).getBoolean(key, false));
      form.addView(b);
      b.setOnCheckedChangeListener(
          (button, on) -> Store.prefs(c).edit().putBoolean(key, on).apply());
    }
    ScrollView packingScroll=new ScrollView(c);packingScroll.addView(form);
    new androidx.appcompat.app.AlertDialog.Builder(c)
        .setView(packingScroll)
        .setPositiveButton("Дайын", null)
        .show();
  }

  public static void detail(LinearLayout parent, Place p) {
    Context c = parent.getContext();
    Ui.gap(parent, 18);
    com.google.android.material.button.MaterialButton packing =
        Ui.button(c, "✓  Сапарға дайындық чек-парағы");
    Ui.outlineButton(packing);
    parent.addView(packing);
    packing.setOnClickListener(v -> checklist(c, p));
    com.google.android.material.button.MaterialButton been =
        Ui.button(
            c,
            visited(c, p.id)
                ? "✦ Бардым • төлқұжатта белгіленді"
                : "✦ Осы орынға барғанымды белгілеу");
    parent.addView(been);
    been.setOnClickListener(
        v -> {
          boolean next = !visited(c, p.id);
          Store.prefs(c).edit().putBoolean("visited_" + p.id, next).apply();
          been.setText(
              next ? "✦ Бардым • төлқұжатта белгіленді" : "✦ Осы орынға барғанымды белгілеу");
        });
  }

  public static void menu(Context c) {
    new androidx.appcompat.app.AlertDialog.Builder(c)
        .setTitle("Сапарыңды қызықты ет")
        .setItems(
            new String[] {"✦ Саяхат төлқұжатым", "↗ Танымал турлар", "✧ Кездейсоқ бағыт таңдау"},
            (d, i) -> {
              if (i == 0) passport(c);
              else if (i == 1) c.startActivity(new Intent(c, PromoActivity.class));
              else {
                List<Place> a = Store.places(c);
                Ui.detail(c, a.get(new Random().nextInt(a.size())));
              }
            })
        .setNegativeButton("Жабу", null)
        .show();
  }
}
