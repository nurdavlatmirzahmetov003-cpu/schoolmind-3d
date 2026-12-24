package kz.sapar.travel;

import android.app.DatePickerDialog;
import android.content.Intent;
import android.os.Bundle;
import android.text.*;
import android.widget.*;
import androidx.appcompat.app.AppCompatActivity;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;
import org.json.*;

public class BookingActivity extends AppCompatActivity {
  Place place;
  EditText name, phone, email, note;
  Spinner adults, children;
  CheckBox consent;
  TextView total, dateText;
  LocalDate date;
  boolean submitted = false;
  androidx.appcompat.app.AlertDialog confirmation;

  @Override
  public void onCreate(Bundle state) {
    super.onCreate(state);
    submitted = state != null && state.getBoolean("submitted", false);
    place = Store.find(this, getIntent().getIntExtra("place", -1));
    if (place == null) {
      finish();
      return;
    }
    LinearLayout root = Ui.column(this);
    root.setBackgroundColor(Ui.BG);
    root.setFocusableInTouchMode(true);
    setContentView(root);
    Ui.toolbar(this, root, "Турды жоспарлау");
    ScrollView scroll = new ScrollView(this);
    root.addView(scroll, new LinearLayout.LayoutParams(-1, 0, 1));
    LinearLayout form = Ui.column(this);
    Ui.pad(form, 20);
    scroll.addView(form);
    form.addView(Ui.text(this, place.name, 26, Ui.DARK, true));
    Ui.gap(form, 6);
    form.addView(
        Ui.text(
            this,
            place.days
                + " күн  •  "
                + place.departure
                + " қаласынан\n≈ "
                + Store.money(place.price)
                + " / ересек",
            15,
            Ui.MUTED,
            false));
    Ui.paragraph(
        form,
        "1. Күні және қонақтар",
        "Күн — қалауыңыз. Нақты бос орын мен маусымдық қолжетімділік тексерілген жоқ.");
    date =
        state == null
            ? LocalDate.now(ZoneId.of("Asia/Qyzylorda")).plusDays(7)
            : LocalDate.parse(state.getString("date"));
    dateText = Ui.text(this, "", 16, Ui.GREEN, true);
    Ui.pad(dateText, 14);
    dateText.setBackground(Ui.background(android.graphics.Color.WHITE, 14, this));
    form.addView(dateText);
    updateDate();
    dateText.setOnClickListener(v -> pickDate());
    Ui.gap(form, 12);
    form.addView(Ui.text(this, "Ересектер (12+) — толық баға", 14, Ui.DARK, true));
    adults = spinner(1, 20);
    form.addView(adults);
    form.addView(Ui.text(this, "Балалар (0–11) — үлгі бағаның 60%-ы", 14, Ui.DARK, true));
    children = spinner(0, 20);
    form.addView(children);
    total = Ui.text(this, "", 24, Ui.GREEN, true);
    form.addView(total);
    Ui.gap(form, 5);
    form.addView(
        Ui.text(
            this,
            "Кіру билеттері мен бөлек қызметтер бұл есепке кірмейді. Балалар тарифі — есептік"
                + " үлгі.",
            12,
            Ui.MUTED,
            false));
    Ui.paragraph(form, "2. Байланыс деректері", "Бұл мәліметтер осы құрылғыда сақталады.");
    name =
        Ui.field(
            this,
            "Аты-жөніңіз *",
            InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PERSON_NAME);
    phone = Ui.field(this, "Телефон: +7 7xx xxx xx xx *", InputType.TYPE_CLASS_PHONE);
    email =
        Ui.field(
            this,
            "Email *",
            InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
    note = Ui.field(this, "Қосымша тілектер (міндетті емес)", InputType.TYPE_CLASS_TEXT);
    note.setSingleLine(false);
    note.setMinLines(2);
    for (EditText e : new EditText[] {name, phone, email, note}) {
      e.setFilters(new InputFilter[] {new InputFilter.LengthFilter(e == note ? 500 : 100)});
      form.addView(e);
      Ui.gap(form, 12);
    }
    consent = new CheckBox(this);
    consent.setText(
        "Байланыс деректерімнің телефонда сақталуына келісемін. Бұл жергілікті өтінім және төленген"
            + " билет емес екенін түсінемін.");
    consent.setTextColor(Ui.DARK);
    consent.setTextSize(13);
    form.addView(consent);
    com.google.android.material.button.MaterialButton save =
        Ui.button(this, "Өтінімді телефонға сақтау");
    form.addView(save);
    save.setOnClickListener(v -> submit(save));
    if (submitted) {
      save.setEnabled(false);
      save.setText("Өтінім сақталған • тізімнен қараңыз");
    }
    Ui.paragraph(
        form,
        "Төлем және растау",
        "Қолданба ақша алмайды. Операторға автоматты жіберу және нақты билет беру әлі қосылмаған."
            + " Өтінім «Өтінімдер» бөлімінде сақталады.");
    AdapterView.OnItemSelectedListener changed =
        new AdapterView.OnItemSelectedListener() {
          public void onItemSelected(AdapterView<?> p, android.view.View v, int pos, long id) {
            updateTotal();
          }

          public void onNothingSelected(AdapterView<?> p) {}
        };
    adults.setOnItemSelectedListener(changed);
    children.setOnItemSelectedListener(changed);
    if (state != null) {
      adults.setSelection(state.getInt("adults", 0));
      children.setSelection(state.getInt("children", 0));
      name.setText(state.getString("name"));
      phone.setText(state.getString("phone"));
      email.setText(state.getString("email"));
      note.setText(state.getString("note"));
      consent.setChecked(state.getBoolean("consent"));
    }
    updateTotal();
    root.requestFocus();
  }

  Spinner spinner(int start, int end) {
    Spinner s = new Spinner(this);
    List<String> values = new ArrayList<>();
    for (int i = start; i <= end; i++) values.add(String.valueOf(i));
    ArrayAdapter<String> a =
        new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, values);
    s.setAdapter(a);
    s.setMinimumHeight(Ui.dp(this, 52));
    return s;
  }

  void updateDate() {
    dateText.setText(
        "▦  " + date.format(DateTimeFormatter.ofPattern("dd.MM.yyyy")) + "  •  өзгерту");
  }

  void pickDate() {
    DatePickerDialog d =
        new DatePickerDialog(
            this,
            (v, y, m, day) -> {
              date = LocalDate.of(y, m + 1, day);
              updateDate();
            },
            date.getYear(),
            date.getMonthValue() - 1,
            date.getDayOfMonth());
    Calendar min = Calendar.getInstance();
    min.set(Calendar.HOUR_OF_DAY, 0);
    min.set(Calendar.MINUTE, 0);
    min.set(Calendar.SECOND, 0);
    min.set(Calendar.MILLISECOND, 0);
    d.getDatePicker().setMinDate(min.getTimeInMillis());
    d.show();
  }

  void updateTotal() {
    if (adults == null || children == null || total == null) return;
    total.setText(
        "Барлығы ≈ "
            + Store.money(
                Store.total(
                    place,
                    adults.getSelectedItemPosition() + 1,
                    children.getSelectedItemPosition())));
  }

  void submit(com.google.android.material.button.MaterialButton button) {
    if (submitted) return;
    String nm = name.getText().toString().trim(),
        ph = phone.getText().toString().replaceAll("[^0-9+]", ""),
        em = email.getText().toString().trim();
    boolean valid = true;
    if (nm.length() < 2) {
      name.setError("Аты-жөніңізді енгізіңіз");
      valid = false;
    }
    if (!ph.matches("(?:\\+7|8|7)[0-9]{10}")) {
      phone.setError("Қазақстан нөмірін енгізіңіз: +7 және 10 сан");
      valid = false;
    }
    if (!android.util.Patterns.EMAIL_ADDRESS.matcher(em).matches()) {
      email.setError("Email дұрыс емес");
      valid = false;
    }
    if (date.isBefore(LocalDate.now(ZoneId.of("Asia/Qyzylorda")))) {
      Toast.makeText(this, "Өткен күнді таңдауға болмайды", Toast.LENGTH_LONG).show();
      valid = false;
    }
    if (!consent.isChecked()) {
      Toast.makeText(this, "Деректерді сақтауға келісімді белгілеңіз", Toast.LENGTH_LONG).show();
      valid = false;
    }
    if (!valid) return;
    try {
      JSONObject o = new JSONObject();
      String id = "SP-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT);
      int ad = adults.getSelectedItemPosition() + 1, ch = children.getSelectedItemPosition();
      o.put("id", id);
      o.put("place", place.id);
      o.put("date", date.toString());
      o.put("name", nm);
      o.put("phone", ph);
      o.put("email", em);
      o.put("note", note.getText().toString().trim());
      o.put("adults", ad);
      o.put("children", ch);
      o.put("total", Store.total(place, ad, ch));
      o.put("status", "Жергілікті өтінім • расталмаған");
      o.put("created", System.currentTimeMillis());
      Store.save(this, o);
      submitted = true;
      button.setEnabled(false);
      confirmation =
          new androidx.appcompat.app.AlertDialog.Builder(this)
              .setTitle("Өтінім сақталды ✓")
              .setMessage(
                  "№ "
                      + id
                      + "\n"
                      + place.name
                      + "\n"
                      + date
                      + "\n≈ "
                      + Store.money(Store.total(place, ad, ch))
                      + "\n\n"
                      + "Бұл төленген билет емес. Өтінім операторға жіберілген жоқ. Оны «Өтінімдер»"
                      + " бөлімінен көре аласыз.")
              .setCancelable(false)
              .setPositiveButton(
                  "Дайын",
                  (d, w) -> {
                    Intent i = new Intent(this, MainActivity.class);
                    i.putExtra("page", "Өтінімдер");
                    i.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
                    startActivity(i);
                    finish();
                  })
              .show();
    } catch (JSONException e) {
      Toast.makeText(this, "Өтінімді сақтау қатесі", Toast.LENGTH_LONG).show();
    }
  }

  @Override
  public void onSaveInstanceState(Bundle b) {
    super.onSaveInstanceState(b);
    b.putBoolean("submitted", submitted);
    b.putString("date", date.toString());
    b.putInt("adults", adults.getSelectedItemPosition());
    b.putInt("children", children.getSelectedItemPosition());
    b.putString("name", name.getText().toString());
    b.putString("phone", phone.getText().toString());
    b.putString("email", email.getText().toString());
    b.putString("note", note.getText().toString());
    b.putBoolean("consent", consent.isChecked());
  }

  @Override
  protected void onDestroy() {
    if (confirmation != null) confirmation.dismiss();
    super.onDestroy();
  }
}
