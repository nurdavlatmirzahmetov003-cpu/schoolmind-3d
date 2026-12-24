package kz.sapar.travel;

import android.content.*;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.text.*;
import android.view.*;
import android.widget.*;
import androidx.appcompat.app.AppCompatActivity;
import androidx.recyclerview.widget.*;
import com.google.android.material.button.MaterialButton;
import com.google.android.material.card.MaterialCardView;
import java.util.*;
import java.util.regex.*;
import org.json.*;

public class MainActivity extends AppCompatActivity {
  LinearLayout root, body, nav;
  RecyclerView list;
  PlaceAdapter adapter;
  TextView count;
  EditText search;
  String page = "Каталог", category = "Барлығы", query = "";
  int sort = 0, maxPrice = 0, maxDays = 0;
  final List<MaterialButton> chips = new ArrayList<>();

  @Override
  public void onCreate(Bundle state) {
    super.onCreate(state);
    page =
        getIntent().getStringExtra("page") == null ? "Каталог" : getIntent().getStringExtra("page");
    if (state != null) {
      page = state.getString("page", "Каталог");
      category = state.getString("category", "Барлығы");
      query = state.getString("query", "");
      sort = state.getInt("sort");
      maxPrice = state.getInt("maxPrice");
      maxDays = state.getInt("maxDays");
    }
    show();
  }

  @Override
  protected void onNewIntent(Intent intent) {
    super.onNewIntent(intent);
    setIntent(intent);
    if (intent.getStringExtra("page") != null) {
      page = intent.getStringExtra("page");
      show();
    }
  }

  @Override
  protected void onSaveInstanceState(Bundle b) {
    super.onSaveInstanceState(b);
    b.putString("page", page);
    b.putString("category", category);
    b.putString("query", query);
    b.putInt("sort", sort);
    b.putInt("maxPrice", maxPrice);
    b.putInt("maxDays", maxDays);
  }

  @Override
  public void onResume() {
    super.onResume();
    if (adapter != null && (page.equals("Каталог") || page.equals("Таңдаулы"))) filter();
    if (root != null && page.equals("Өтінімдер")) show();
  }

  void show() {
    adapter = null;
    root = Ui.column(this);
    root.setBackground(Ui.gradient(this, 0, 0xFFF5F4FE, 0xFFEDF2FC, 0xFFFDF0F4));
    setContentView(root);
    LinearLayout top = Ui.row(this);
    Ui.pad(top, 18);
    TextView brand = Ui.brand(this, false);
    top.addView(brand, new LinearLayout.LayoutParams(0, -2, 1));
    TextView tagline = Ui.text(this, "KZ · 32 БАҒЫТ", 10, Ui.MUTED, true);
    top.addView(tagline);
    TextView extras = Ui.text(this, "✦", 23, Ui.GREEN, true);
    extras.setGravity(Gravity.CENTER);
    extras.setBackground(Ui.gradient(this, 16, 0xFFE4E0FC, 0xFFF8E3F0));
    extras.setContentDescription("Саяхат төлқұжаты және қосымша мүмкіндіктер");
    LinearLayout.LayoutParams xp = new LinearLayout.LayoutParams(Ui.dp(this, 44), Ui.dp(this, 44));
    xp.setMargins(Ui.dp(this, 12), 0, 0, 0);
    top.addView(extras, xp);
    extras.setOnClickListener(v -> TravelExtras.menu(this));
    root.addView(top);
    body = Ui.column(this);
    root.addView(body, new LinearLayout.LayoutParams(-1, 0, 1));
    if (page.equals("Каталог") || page.equals("Таңдаулы")) catalog();
    else if (page.equals("Өтінімдер")) bookings();
    else help();
    nav = Ui.row(this);
    nav.setBackground(Ui.background(Color.WHITE, 22, this));
    nav.setElevation(Ui.dp(this, 5));
    nav.setPadding(Ui.dp(this, 8), 0, Ui.dp(this, 8), 0);
    String[] labels = {"Каталог", "Таңдаулы", "Өтінімдер", "Көмек"};
    String[] icons = {"⌂", "♡", "▤", "✦"};
    for (int i = 0; i < labels.length; i++) {
      final String label = labels[i];
      TextView b =
          Ui.text(
              this,
              icons[i] + "\n" + label,
              12,
              page.equals(label) ? Ui.GREEN : Ui.MUTED,
              page.equals(label));
      b.setGravity(Gravity.CENTER);
      b.setPadding(0, Ui.dp(this, 9), 0, Ui.dp(this, 9));
      b.setContentDescription(label);
      if (page.equals(label)) b.setBackground(Ui.gradient(this, 18, 0xFFEAE4FF, 0xFFFBE9F1));
      nav.addView(b, new LinearLayout.LayoutParams(0, Ui.dp(this, 64), 1));
      b.setOnClickListener(
          v -> {
            page = label;
            show();
          });
    }
    LinearLayout.LayoutParams navParams = new LinearLayout.LayoutParams(-1, -2);
    navParams.setMargins(Ui.dp(this, 14), Ui.dp(this, 5), Ui.dp(this, 14), Ui.dp(this, 10));
    root.addView(nav, navParams);
    root.setFocusableInTouchMode(true);
    root.requestFocus();
  }

  void catalog() {
    boolean fav = page.equals("Таңдаулы");
    LinearLayout intro = Ui.column(this);
    intro.setPadding(Ui.dp(this, 20), 0, Ui.dp(this, 20), 0);
    FrameLayout banner =
        Ui.hero(
            this,
            fav ? "Жүрекке жақын\nбағыттарың" : "Әр сапар —\nжаңа тарих.",
            fav ? "Өзіңе ұнаған мекендерді сақта" : "Қазақстанның 32 керемет мекені");
    intro.addView(banner, new LinearLayout.LayoutParams(-1, Ui.dp(this, 110)));
    if (!fav) {
      banner.setContentDescription("Танымал турлардың жарнамалық беті");
      banner.setOnClickListener(v -> startActivity(new Intent(this, PromoActivity.class)));
    }
    Ui.gap(intro, 12);
    search =
        Ui.field(this, "Орын, аймақ немесе қала іздеу…", android.text.InputType.TYPE_CLASS_TEXT);
    search.setContentDescription("Орын іздеу");
    search.setText(query);
    intro.addView(search, new LinearLayout.LayoutParams(-1, Ui.dp(this, 52)));
    root.setFocusableInTouchMode(true);
    root.requestFocus();
    body.addView(intro);
    HorizontalScrollView scroll = new HorizontalScrollView(this);
    scroll.setHorizontalScrollBarEnabled(false);
    LinearLayout row = Ui.row(this);
    row.setPadding(Ui.dp(this, 16), Ui.dp(this, 5), Ui.dp(this, 16), 0);
    chips.clear();
    for (String cat : new String[] {"Барлығы", "Демалыс", "Тарих", "Парктер", "Қалалар"}) {
      MaterialButton b = Ui.button(this, cat);
      b.setTextSize(12);
      b.setMinWidth(0);
      b.setInsetTop(Ui.dp(this, 4));
      b.setInsetBottom(Ui.dp(this, 4));
      LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-2, Ui.dp(this, 46));
      lp.setMargins(Ui.dp(this, 3), 0, Ui.dp(this, 3), 0);
      row.addView(b, lp);
      chips.add(b);
      b.setOnClickListener(
          v -> {
            category = cat;
            filter();
          });
    }
    scroll.addView(row);
    body.addView(scroll);
    LinearLayout options = Ui.row(this);
    options.setPadding(Ui.dp(this, 20), 0, Ui.dp(this, 18), 0);
    count = Ui.text(this, "", 12, Ui.MUTED, false);
    options.addView(count, new LinearLayout.LayoutParams(0, -2, 1));
    TextView filter = Ui.text(this, "Сүзгі ⚙", 13, Ui.GREEN, true);
    filter.setPadding(Ui.dp(this, 8), Ui.dp(this, 14), Ui.dp(this, 8), Ui.dp(this, 14));
    options.addView(filter);
    filter.setOnClickListener(v -> filters());
    TextView ordering = Ui.text(this, "Реттеу ↕", 13, Ui.GREEN, true);
    ordering.setPadding(Ui.dp(this, 8), Ui.dp(this, 14), 0, Ui.dp(this, 14));
    options.addView(ordering);
    ordering.setOnClickListener(
        v ->
            new androidx.appcompat.app.AlertDialog.Builder(this)
                .setTitle("Реттеу")
                .setSingleChoiceItems(
                    new String[] {
                      "Ұсынылған бағыттар", "Арзанынан бастап", "Қымбатынан бастап", "Қысқа турлар"
                    },
                    sort,
                    (d, which) -> {
                      sort = which;
                      filter();
                      d.dismiss();
                    })
                .show());
    body.addView(options);
    list = new RecyclerView(this);
    list.setLayoutManager(new LinearLayoutManager(this));
    list.setClipToPadding(false);
    list.setPadding(0, 0, 0, Ui.dp(this, 14));
    adapter =
        new PlaceAdapter(
            () -> {
              if (page.equals("Таңдаулы")) filter();
            });
    list.setAdapter(adapter);
    body.addView(list, new LinearLayout.LayoutParams(-1, 0, 1));
    search.addTextChangedListener(
        new TextWatcher() {
          public void beforeTextChanged(CharSequence s, int st, int co, int af) {}

          public void onTextChanged(CharSequence s, int st, int before, int co) {
            query = s.toString();
            filter();
          }

          public void afterTextChanged(Editable e) {}
        });
    filter();
  }

  void filter() {
    if (adapter == null) return;
    List<Place> selected = new ArrayList<>();
    String q = query.toLowerCase(Locale.ROOT).trim();
    for (Place p : Store.places(this)) {
      String hay =
          (p.name + " " + p.region + " " + p.departure + " " + p.category + " " + p.description)
              .toLowerCase(Locale.ROOT);
      if ((category.equals("Барлығы") || category.equals(p.category))
          && hay.contains(q)
          && (!page.equals("Таңдаулы") || Store.favorite(this, p.id))
          && (maxPrice == 0 || p.price <= maxPrice)
          && (maxDays == 0 || p.days <= maxDays)) selected.add(p);
    }
    if (sort == 1) selected.sort(Comparator.comparingInt(p -> p.price));
    if (sort == 2) selected.sort((a, b) -> Integer.compare(b.price, a.price));
    if (sort == 3) selected.sort(Comparator.comparingInt(p -> p.days));
    adapter.submit(selected);
    count.setText(
        selected.isEmpty()
            ? "Орын табылмады. Сүзгіні өзгертіңіз."
            : selected.size() + " бағыт  •  бағалар шамамен");
    for (MaterialButton b : chips) {
      boolean active = b.getText().toString().equals(category);
      if (active) Ui.gradientButton(b);
      else Ui.outlineButton(b);
      b.setTextColor(active ? Color.WHITE : Ui.DARK);
    }
  }

  void filters() {
    LinearLayout form = Ui.column(this);
    Ui.pad(form, 20);
    EditText budget =
        Ui.field(this, "Ең жоғары баға / адам, ₸", android.text.InputType.TYPE_CLASS_NUMBER);
    EditText days = Ui.field(this, "Ең көп күн саны", android.text.InputType.TYPE_CLASS_NUMBER);
    if (maxPrice > 0) budget.setText("" + maxPrice);
    if (maxDays > 0) days.setText("" + maxDays);
    form.addView(budget);
    Ui.gap(form, 12);
    form.addView(days);
    Ui.gap(form, 10);
    form.addView(
        Ui.text(this, "Бос өріс — шектеусіз. Баға бір ересекке арналған.", 13, Ui.MUTED, false));
    androidx.appcompat.app.AlertDialog d =
        new androidx.appcompat.app.AlertDialog.Builder(this)
            .setTitle("Сапарға сай сүзгі")
            .setView(form)
            .setPositiveButton("Қолдану", null)
            .setNeutralButton(
                "Тазалау",
                (x, w) -> {
                  maxPrice = 0;
                  maxDays = 0;
                  filter();
                })
            .setNegativeButton("Жабу", null)
            .create();
    d.setOnShowListener(
        x ->
            d.getButton(-1)
                .setOnClickListener(
                    v -> {
                      try {
                        int bp =
                            budget.getText().toString().trim().isEmpty()
                                ? 0
                                : Integer.parseInt(budget.getText().toString());
                        int dd =
                            days.getText().toString().trim().isEmpty()
                                ? 0
                                : Integer.parseInt(days.getText().toString());
                        if (bp < 0 || dd < 0) throw new NumberFormatException();
                        maxPrice = bp;
                        maxDays = dd;
                        filter();
                        d.dismiss();
                      } catch (NumberFormatException e) {
                        budget.setError("Санды дұрыс енгізіңіз");
                      }
                    }));
    d.show();
  }

  LinearLayout scrollBody() {
    ScrollView s = new ScrollView(this);
    s.setFillViewport(true);
    LinearLayout content = Ui.column(this);
    content.setPadding(Ui.dp(this, 20), 0, Ui.dp(this, 20), Ui.dp(this, 24));
    s.addView(content);
    body.addView(s, new LinearLayout.LayoutParams(-1, -1));
    return content;
  }

  void bookings() {
    LinearLayout content = scrollBody();
    content.addView(Ui.text(this, "Менің өтінімдерім", 27, Ui.DARK, true));
    Ui.paragraph(
        content,
        "Жергілікті брондау",
        "Өтінім телефонда сақталады. Ол операторға жіберілмейді және төленген билет болып"
            + " саналмайды.");
    JSONArray a = Store.bookings(this);
    if (a.length() == 0)
      Ui.paragraph(
          content,
          "Алғашқы сапарыңды таңда",
          "Каталогтан орын ашып, күн мен қонақ санын көрсетіңіз.");
    for (int i = a.length() - 1; i >= 0; i--) {
      JSONObject o = a.optJSONObject(i);
      if (o == null) continue;
      Place p = Store.find(this, o.optInt("place"));
      if (p == null) continue;
      Ui.gap(content, 16);
      MaterialCardView card = Ui.card(this);
      LinearLayout box = Ui.column(this);
      Ui.pad(box, 16);
      box.addView(Ui.text(this, p.name, 21, Ui.DARK, true));
      Ui.gap(box, 6);
      box.addView(
          Ui.text(
              this,
              o.optString("date")
                  + "  •  "
                  + o.optInt("adults")
                  + " ересек, "
                  + o.optInt("children")
                  + " бала",
              14,
              Ui.MUTED,
              false));
      box.addView(Ui.text(this, "≈ " + Store.money(o.optLong("total")), 20, Ui.GREEN, true));
      box.addView(
          Ui.text(this, o.optString("status") + "\n№ " + o.optString("id"), 12, Ui.MUTED, false));
      MaterialButton details = Ui.button(this, "Өтінімді ашу");
      box.addView(details);
      details.setOnClickListener(v -> voucher(o, p));
      card.addView(box);
      content.addView(card);
    }
    MaterialButton clear = Ui.button(this, "Жеке деректерді өшіру");
    content.addView(clear);
    clear.setOnClickListener(
        v ->
            new androidx.appcompat.app.AlertDialog.Builder(this)
                .setTitle("Барлық өтінімді өшіру?")
                .setMessage("Телефондағы брондау деректері өшіріледі. Таңдаулылар сақталады.")
                .setNegativeButton("Қалдыру", null)
                .setPositiveButton(
                    "Өшіру",
                    (d, w) -> {
                      Store.prefs(this).edit().remove("bookings").apply();
                      show();
                    })
                .show());
  }

  void voucher(JSONObject o, Place p) {
    String summary =
        "SAPAR • Жергілікті өтінім\n№ "
            + o.optString("id")
            + "\n"
            + p.name
            + "\nКүні: "
            + o.optString("date")
            + "\nҰзақтығы: "
            + p.days
            + " күн\n"
            + o.optInt("adults")
            + " ересек, "
            + o.optInt("children")
            + " бала\nБолжам: "
            + Store.money(o.optLong("total"))
            + "\nМәртебе: "
            + o.optString("status")
            + "\n\nБұл төленген билет емес. Операторға жіберілген жоқ.";
    androidx.appcompat.app.AlertDialog.Builder b =
        new androidx.appcompat.app.AlertDialog.Builder(this)
            .setTitle(p.name)
            .setMessage(summary)
            .setPositiveButton("Бөлісу", (d, w) -> Ui.share(this, summary))
            .setNegativeButton("Жабу", null);
    if (!o.optString("status").equals("Бас тартылды"))
      b.setNeutralButton(
          "Бас тарту",
          (d, w) ->
              new androidx.appcompat.app.AlertDialog.Builder(this)
                  .setTitle("Өтінімнен бас тарту?")
                  .setPositiveButton(
                      "Иә",
                      (x, y) -> {
                        Store.cancel(this, o.optString("id"));
                        show();
                      })
                  .setNegativeButton("Жоқ", null)
                  .show());
    b.show();
  }

  void help() {
    LinearLayout content = scrollBody();
    content.addView(Ui.text(this, "Sapar көмекшісі", 27, Ui.DARK, true));
    Ui.gap(content, 6);
    content.addView(
        Ui.text(this, "Интернетсіз жұмыс істейтін каталог көмекшісі", 13, Ui.MUTED, false));
    final LinearLayout chat = Ui.column(this);
    Ui.gap(content, 16);
    content.addView(chat);
    bubble(
        chat,
        "Сәлем! Баға, бағыт немесе брондау туралы сұраңыз. Мысалы: «50 000 теңгеге тур», «тарихи"
            + " орындар», «Бурабай».",
        false);
    LinearLayout quick = Ui.row(this);
    for (String s : new String[] {"Арзан турлар", "Тарих", "Брондау"}) {
      MaterialButton b = Ui.button(this, s);
      b.setTextSize(11);
      quick.addView(b, new LinearLayout.LayoutParams(0, -2, 1));
      b.setOnClickListener(v -> answer(chat, s));
    }
    content.addView(quick);
    EditText input = Ui.field(this, "Сұрағыңызды жазыңыз", android.text.InputType.TYPE_CLASS_TEXT);
    content.addView(input);
    MaterialButton send = Ui.button(this, "Көмекшіден сұрау  ↗");
    content.addView(send);
    send.setOnClickListener(
        v -> {
          String q = input.getText().toString().trim();
          if (!q.isEmpty()) {
            answer(chat, q);
            input.setText("");
          }
        });
    Ui.paragraph(
        content,
        "Байланыс және пайдалы сілтемелер",
        "Sapar — оқу жобасы. Өз туроператорымыз әлі қосылмаған. Төмендегі Kazakh Tourism байланысы"
            + " жалпы туристік ақпаратқа арналған; ол Sapar өтінімдерін қабылдамайды.");
    contact(content, "Kazakh Tourism • +7 (7172) 91-95-38", "tel:+77172919538");
    contact(content, "info@qaztourism.kz", "mailto:info@qaztourism.kz");
    contact(
        content,
        "Астана, Мәңгілік Ел даңғылы 55/14",
        "https://www.google.com/maps/search/?api=1&query=Kazakh+Tourism+Astana");
    contact(content, "Ресми байланыс дереккөзі", "https://qaztourism.kz/kz/");
    contact(content, "Қазақстанның туристік порталы", "https://kazakhstan.travel/");
    Ui.paragraph(
        content,
        "Жиі қойылатын сұрақтар",
        "• Бағалар: оқу жобасына арналған болжамды пакет құны. Нақты ұсыныс пен қолжетімді орындар"
            + " операторда тексеріледі.\n\n"
            + "• Бала бағасы: есептегі үлгі коэффициент — 60%; оператордың тарифі басқа болуы"
            + " мүмкін.\n\n"
            + "• Интернет: каталог пен фотолар офлайн; карталар мен сыртқы сайттарға интернет"
            + " керек.\n\n"
            + "• Деректер: брондау аты, телефон және email осы құрылғыда ғана сақталады."
            + " «Өтінімдер» бөлімінен өшіруге болады.\n\n"
            + "• Бот: каталогтағы ақпаратқа сүйенетін ережелік көмекші; нақты уақыттағы AI немесе"
            + " диспетчер емес.");
    MaterialButton credits = Ui.button(this, "Фотосуреттердің авторлары және лицензиялар");
    content.addView(credits);
    credits.setOnClickListener(v -> credits());
    Ui.paragraph(
        content,
        "Sapar • Қазақстанды таны",
        "8 демалыс орны · 8 тарихи нысан · 8 ұлттық парк · 8 қала\n"
            + "Контент: Қазақстанның туристік порталы, UNESCO, Wikipedia. Фотолар: Wikimedia"
            + " Commons.\n"
            + "Бағдарлама нұсқасы 2.0 • Қазақ тіліндегі каталог");
  }

  void contact(LinearLayout box, String label, String uri) {
    MaterialButton b = Ui.button(this, label);
    b.setTextSize(12);
    box.addView(b);
    b.setOnClickListener(
        v -> {
          if (uri.startsWith("tel:")) {
            try {
              startActivity(new Intent(Intent.ACTION_DIAL, Uri.parse(uri)));
            } catch (ActivityNotFoundException e) {
              Toast.makeText(this, "Телефон қолданбасы табылмады", Toast.LENGTH_SHORT).show();
            }
          } else if (uri.startsWith("mailto:")) {
            try {
              startActivity(new Intent(Intent.ACTION_SENDTO, Uri.parse(uri)));
            } catch (ActivityNotFoundException e) {
              Toast.makeText(this, "Пошта қолданбасы табылмады", Toast.LENGTH_SHORT).show();
            }
          } else Ui.open(this, uri);
        });
  }

  void bubble(LinearLayout box, String s, boolean user) {
    TextView t =
        Ui.text(this, (user ? "Сіз\n" : "✦ Sapar\n") + s, 14, user ? Color.WHITE : Ui.DARK, false);
    Ui.pad(t, 14);
    t.setBackground(Ui.background(user ? Ui.GREEN : Color.WHITE, 16, this));
    LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2);
    lp.setMargins(0, 0, 0, Ui.dp(this, 10));
    box.addView(t, lp);
  }

  void answer(LinearLayout chat, String question) {
    bubble(chat, question, true);
    String q = question.toLowerCase(Locale.ROOT);
    List<Place> matches = new ArrayList<>();
    if (q.contains("брон") || q.contains("билет") || q.contains("төлем")) {
      bubble(
          chat,
          "Орынды ашып «Турды жоспарлау» батырмасын басыңыз. Күн мен адам санын көрсетіп,"
              + " жергілікті өтінім сақтай аласыз. Төлем алынбайды, нақты билет шығарылмайды;"
              + " оператор интеграциясы қажет.",
          false);
      return;
    }
    if (q.contains("байланыс") || q.contains("почта")) {
      bubble(
          chat,
          "Төменде ресми туристік ақпарат телефоны, email және сайты бар. Sapar операторына"
              + " арналған жеке байланыс әзірге қосылмаған.",
          false);
      return;
    }
    Matcher m = Pattern.compile("(\\d[\\d\\s]{2,})").matcher(q);
    long budget = 0;
    if (m.find())
      try {
        budget = Long.parseLong(m.group(1).replaceAll("\\s", ""));
      } catch (Exception ignored) {
      }
    if (budget > 0 && budget < 1000 && (q.contains("мың") || q.contains("тыс"))) budget *= 1000;
    for (Place p : Store.places(this)) {
      boolean match =
          q.contains(p.name.toLowerCase(Locale.ROOT))
              || p.name.toLowerCase(Locale.ROOT).contains(q)
              || (q.contains("тарих") && p.category.equals("Тарих"))
              || ((q.contains("парк") || q.contains("табиғат")) && p.category.equals("Парктер"))
              || (q.contains("қала") && p.category.equals("Қалалар"))
              || ((q.contains("демал") || q.contains("отбас")) && p.category.equals("Демалыс"))
              || (budget > 0 && p.price <= budget)
              || ((q.contains("арзан") || q.contains("дешев")) && p.price <= 35000);
      if (match) matches.add(p);
    }
    matches.sort(Comparator.comparingInt(p -> p.price));
    if (matches.isEmpty()) {
      bubble(
          chat,
          "Сұрақты каталог тақырыбына нақтылаңыз: орын атауы, «тарих», «парк», «қалалар», бюджет"
              + " немесе «брондау». Бағалар мен мерзімдер нақты операторда расталуы керек.",
          false);
      return;
    }
    bubble(chat, "Сізге сәйкес бағыттар (бір ересекке болжам):", false);
    for (Place p : matches.subList(0, Math.min(3, matches.size()))) {
      MaterialButton b =
          Ui.button(this, p.name + " • ≈ " + Store.money(p.price) + " • " + p.days + " күн");
      chat.addView(b);
      b.setOnClickListener(v -> Ui.detail(this, p));
    }
  }

  void credits() {
    try {
      JSONArray a = new JSONArray(Store.asset(this, "photo_credits.json"));
      String[] labels = new String[a.length()];
      for (int i = 0; i < a.length(); i++) labels[i] = a.getJSONObject(i).optString("name");
      new androidx.appcompat.app.AlertDialog.Builder(this)
          .setTitle("Фотосуретті таңдаңыз")
          .setItems(
              labels,
              (d, w) -> {
                JSONObject o = a.optJSONObject(w);
                JSONObject meta = o.optJSONObject("metadata");
                String artist = clean(meta == null ? "" : meta.optJSONObject("Artist"));
                String license = clean(meta == null ? "" : meta.optJSONObject("LicenseShortName"));
                String attribution = clean(meta == null ? "" : meta.optJSONObject("Attribution"));
                new androidx.appcompat.app.AlertDialog.Builder(this)
                    .setTitle(o.optString("name"))
                    .setMessage(
                        "Автор: "
                            + artist
                            + "\nЛицензия: "
                            + license
                            + "\n"
                            + attribution
                            + "\nФайл: "
                            + o.optString("file")
                            + "\n"
                            + "Жобаға өлшемі кішірейтіліп, JPEG ретінде сақталды; карточкада қиылып"
                            + " көрсетіледі.")
                    .setPositiveButton(
                        "Түпнұсқа және лицензия", (x, y) -> Ui.open(this, o.optString("page")))
                    .setNegativeButton("Жабу", null)
                    .show();
              })
          .setNegativeButton("Жабу", null)
          .show();
    } catch (Exception e) {
      Toast.makeText(this, "Дерек оқылмады", Toast.LENGTH_SHORT).show();
    }
  }

  String clean(Object o) {
    if (!(o instanceof JSONObject)) return "Wikimedia Commons файл бетін қараңыз";
    return android.text.Html.fromHtml(
            ((JSONObject) o).optString("value"), android.text.Html.FROM_HTML_MODE_LEGACY)
        .toString();
  }
}
