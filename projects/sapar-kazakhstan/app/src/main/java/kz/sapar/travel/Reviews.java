package kz.sapar.travel;

import android.content.Context;
import android.widget.*;
import java.util.*;
import org.json.*;

public final class Reviews {
  public static JSONArray personal(Context c, int id) {
    try {
      return new JSONArray(Store.prefs(c).getString("reviews_" + id, "[]"));
    } catch (JSONException e) {
      return new JSONArray();
    }
  }

  public static void save(Context c, int id, String name, String comment, int stars) {
    if (stars < 1 || stars > 5 || name.trim().length() < 2 || comment.trim().length() < 10)
      throw new IllegalArgumentException("Жарамсыз пікір");
    try {
      JSONArray a = personal(c, id);
      a.put(
          new JSONObject()
              .put("name", name.trim())
              .put("comment", comment.trim())
              .put("stars", stars)
              .put("created", System.currentTimeMillis()));
      Store.prefs(c).edit().putString("reviews_" + id, a.toString()).apply();
    } catch (JSONException e) {
      throw new IllegalStateException(e);
    }
  }

  public static String stars(int n) {
    int count = Math.max(0, Math.min(5, n));
    return "★★★★★".substring(0, count) + "☆☆☆☆☆".substring(0, 5 - count);
  }

  public static String summary(Context c, int id) {
    JSONArray a = personal(c, id);
    if (a.length() == 0) return "★★★★★  5.0 · 2 үлгі пікір";
    double sum = 0;
    for (int i = 0; i < a.length(); i++) sum += a.optJSONObject(i).optInt("stars");
    return String.format(Locale.ROOT, "★ %.1f · %d жеке пікір", sum / a.length(), a.length());
  }

  public static String sample(Place p) {
    switch (p.category) {
      case "Тарих":
        return "Тарихи орынға арналған маршрут өте қызықты көрінеді. Гидпен аралауға жақсы идея!";
      case "Қалалар":
        return "Қаладағы көрікті орындар бір маршрутқа жинақталған. Демалысты жоспарлауға ыңғайлы!";
      case "Парктер":
        return "Табиғат пен фотосеруенді бірге қамтитын әдемі бағыт. Тауды ұнататындарға жақсы"
                   + " таңдау!";
      default:
        return "Көл мен табиғат көріністері керемет. Отбасылық демалысқа ұнайтын бағыт!";
    }
  }

  public static void section(LinearLayout parent, Place p) {
    Context c = parent.getContext();
    LinearLayout reviews = Ui.column(c);
    parent.addView(reviews);
    render(reviews, p);
  }

  static void render(LinearLayout box, Place p) {
    Context c = box.getContext();
    box.removeAllViews();
    Ui.paragraph(box, "Саяхатшылар пікірі", summary(c, p.id));
    box.addView(
        Ui.text(
            c,
            "Алғашқы екі пікір — интерфейс үшін жазылған үлгілер. Жеке пікір осы телефонда"
                + " сақталады; тексерілген сатып алу емес.",
            11,
            Ui.MUTED,
            false));
    review(box, "Айдана · Үлгі пікір", sample(p), 5, true);
    review(
        box,
        "Ерлан · Үлгі пікір",
        "Бағдарлама мен болжамды шығын бір жерде көрсетілген. Сапарға дайындалуға ыңғайлы.",
        5,
        true);
    JSONArray a = personal(c, p.id);
    for (int i = a.length() - 1; i >= 0; i--) {
      JSONObject o = a.optJSONObject(i);
      if (o != null)
        review(
            box,
            o.optString("name") + " · Жеке пікір",
            o.optString("comment"),
            o.optInt("stars"),
            false);
    }
    com.google.android.material.button.MaterialButton write = Ui.button(c, "★  Өз пікірімді жазу");
    box.addView(write);
    write.setOnClickListener(v -> dialog(box, p));
    if (a.length() > 0) {
      com.google.android.material.button.MaterialButton remove =
          Ui.button(c, "Осы турдағы жеке пікірлерімді өшіру");
      Ui.outlineButton(remove);
      box.addView(remove);
      remove.setOnClickListener(
          v ->
              new androidx.appcompat.app.AlertDialog.Builder(c)
                  .setTitle("Жеке пікірлерді өшіру?")
                  .setNegativeButton("Қалдыру", null)
                  .setPositiveButton(
                      "Өшіру",
                      (d, w) -> {
                        Store.prefs(c).edit().remove("reviews_" + p.id).apply();
                        render(box, p);
                      })
                  .show());
    }
  }

  static void review(LinearLayout box, String author, String comment, int stars, boolean demo) {
    Context c = box.getContext();
    Ui.gap(box, 12);
    com.google.android.material.card.MaterialCardView card = Ui.card(c);
    LinearLayout inner = Ui.column(c);
    Ui.pad(inner, 16);
    inner.addView(Ui.text(c, author, 13, Ui.DARK, true));
    Ui.gap(inner, 4);
    inner.addView(Ui.text(c, stars(stars), 19, Ui.GOLD, true));
    Ui.gap(inner, 6);
    inner.addView(Ui.text(c, comment, 13, Ui.MUTED, false));
    card.addView(inner);
    box.addView(card);
  }

  static void dialog(LinearLayout box, Place p) {
    Context c = box.getContext();
    LinearLayout form = Ui.column(c);
    Ui.pad(form, 20);
    EditText name = Ui.field(c, "Атыңыз", android.text.InputType.TYPE_CLASS_TEXT);
    EditText comment =
        Ui.field(
            c,
            "Пікіріңіз (кемінде 10 таңба)",
            android.text.InputType.TYPE_CLASS_TEXT
                | android.text.InputType.TYPE_TEXT_FLAG_MULTI_LINE);
    comment.setSingleLine(false);
    comment.setMinLines(3);
    name.setFilters(new android.text.InputFilter[] {new android.text.InputFilter.LengthFilter(60)});
    comment.setFilters(
        new android.text.InputFilter[] {new android.text.InputFilter.LengthFilter(600)});
    RatingBar rating = new RatingBar(c);
    rating.setNumStars(5);
    rating.setStepSize(1);
    rating.setRating(5);
    form.addView(name);
    Ui.gap(form, 10);
    form.addView(rating, new LinearLayout.LayoutParams(-2, -2));
    Ui.gap(form, 10);
    form.addView(comment);
    Ui.gap(form, 8);
    form.addView(
        Ui.text(c, "Пікір құрылғыда сақталады. Интернетке жарияланбайды.", 11, Ui.MUTED, false));
    androidx.appcompat.app.AlertDialog d =
        new androidx.appcompat.app.AlertDialog.Builder(c)
            .setTitle("Бағытты бағалаңыз")
            .setView(form)
            .setNegativeButton("Жабу", null)
            .setPositiveButton("Сақтау", null)
            .create();
    d.setOnShowListener(
        x ->
            d.getButton(-1)
                .setOnClickListener(
                    v -> {
                      try {
                        save(
                            c,
                            p.id,
                            name.getText().toString(),
                            comment.getText().toString(),
                            Math.round(rating.getRating()));
                        render(box, p);
                        d.dismiss();
                      } catch (IllegalArgumentException e) {
                        if (name.getText().toString().trim().length() < 2)
                          name.setError("Атыңызды енгізіңіз");
                        if (comment.getText().toString().trim().length() < 10)
                          comment.setError("Кемінде 10 таңба жазыңыз");
                        if (rating.getRating() < 1)
                          Toast.makeText(c, "1–5 жұлдыз таңдаңыз", Toast.LENGTH_SHORT).show();
                      }
                    }));
    d.show();
  }
}
