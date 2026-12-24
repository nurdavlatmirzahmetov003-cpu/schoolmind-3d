package com.example.studentdigitalprofile;

import android.app.DatePickerDialog;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.*;
import android.widget.*;
import androidx.appcompat.app.AppCompatActivity;
import androidx.appcompat.app.AppCompatDelegate;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.google.android.material.bottomnavigation.BottomNavigationView;
import com.google.android.material.chip.Chip;
import com.google.android.material.chip.ChipGroup;
import com.google.android.material.dialog.MaterialAlertDialogBuilder;
import com.google.android.material.switchmaterial.SwitchMaterial;
import com.google.android.material.textfield.TextInputEditText;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.*;

public class CampusActivity extends AppCompatActivity {
    private JsonDatabase database;
    private JSONObject user, data;
    private CampusUi ui;
    private LinearLayout root, page;
    private String section = "home", attendanceDate = CampusData.today();
    private int day = CampusData.weekday(CampusData.today()), taskFilter = 0, pdfColor = CampusUi.BLUE;
    private String exportText = "";
    private boolean stopped;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private TextView timerText;
    private final Runnable tick = new Runnable() {
        public void run() {
            if (stopped || data == null) return;
            try {
                JSONObject focus = data.getJSONObject("focus"); long end = focus.optLong("end");
                if (end > 0 && end <= System.currentTimeMillis()) {
                    focus.put("end", 0).put("remaining", 0).put("sessions", focus.optInt("sessions") + 1); save();
                    if (section.equals("focus")) render("focus");
                    toast("Фокус сессиясы аяқталды. Үзіліс уақыты!");
                }
                updateTimer();
            } catch (Exception e) { toast("Таймерді сақтау мүмкін болмады"); }
            handler.postDelayed(this, 1000);
        }
    };

    @Override public void onCreate(Bundle state) {
        boolean night = getSharedPreferences("digital_profile_preferences", 0).getBoolean("dark_mode", false);
        AppCompatDelegate.setDefaultNightMode(night ? AppCompatDelegate.MODE_NIGHT_YES : AppCompatDelegate.MODE_NIGHT_NO);
        super.onCreate(state); database = new JsonDatabase(this);
        if (state != null) {
            section = state.getString("section", "home"); attendanceDate = state.getString("date", CampusData.today());
            day = state.getInt("day", day); exportText = state.getString("export", ""); pdfColor = state.getInt("pdf", CampusUi.BLUE);
        }
        getOnBackPressedDispatcher().addCallback(this, new androidx.activity.OnBackPressedCallback(true) {
            public void handleOnBackPressed() { if (!section.equals("home")) render("home"); else finish(); }
        });
    }
    @Override protected void onResume() {
        super.onResume(); stopped = false;
        if (database.session().isEmpty()) { startActivity(new Intent(this, StudioActivity.class)); finish(); return; }
        try { user = database.user(); data = CampusData.load(database); render(section); handler.post(tick); }
        catch (Exception e) { new MaterialAlertDialogBuilder(this).setTitle("Деректер ашылмады")
                .setMessage("Қайта кіріп көріңіз. Сақталған файл өзгертілмеді.")
                .setPositiveButton("Кіру", (d, w) -> { database.logout(); startActivity(new Intent(this, StudioActivity.class)); finish(); }).show(); }
    }
    @Override protected void onPause() { stopped = true; handler.removeCallbacks(tick); super.onPause(); }
    @Override protected void onSaveInstanceState(Bundle out) {
        out.putString("section", section); out.putString("date", attendanceDate); out.putInt("day", day);
        out.putString("export", exportText); out.putInt("pdf", pdfColor); super.onSaveInstanceState(out);
    }
    private boolean save() {
        try { database.update("campus", data); return true; }
        catch (Exception e) { toast("Сақталмады. Қайта көріңіз."); return false; }
    }
    private void toast(String message) { Toast.makeText(this, message, Toast.LENGTH_SHORT).show(); }
    private void render(String target) {
        section = target; timerText = null; ui = new CampusUi(this);
        root = ui.column(); root.setBackgroundColor(getColor(R.color.profile_background)); setContentView(root);
        LinearLayout top = ui.row(); top.setPadding(ui.dp(20), ui.dp(10), ui.dp(16), ui.dp(10));
        TextView brand = ui.text("Qadam", 25, ui.ink, true); top.addView(brand, new LinearLayout.LayoutParams(0, -2, 1));
        TextView group = ui.text(user.optJSONObject("profile").optString("group", "ЖИА-311"), 12, CampusUi.BLUE, true);
        group.setPadding(ui.dp(10), ui.dp(8), ui.dp(10), ui.dp(8)); group.setBackground(ui.solid(getColor(R.color.profile_surface_soft), 6)); top.addView(group);
        root.addView(top); ui.divider(root);
        ScrollView scroll = new ScrollView(this); scroll.setFillViewport(true); scroll.setClipToPadding(false);
        page = ui.column(); page.setPadding(ui.dp(20), ui.dp(18), ui.dp(20), ui.dp(24)); scroll.addView(page);
        root.addView(scroll, new LinearLayout.LayoutParams(-1, 0, 1));
        BottomNavigationView nav = new BottomNavigationView(this); nav.setBackgroundColor(ui.surface); nav.setElevation(ui.dp(8));
        nav.setLabelVisibilityMode(com.google.android.material.navigation.NavigationBarView.LABEL_VISIBILITY_LABELED);
        nav.setItemIconTintList(new android.content.res.ColorStateList(new int[][]{new int[]{android.R.attr.state_checked}, new int[]{}}, new int[]{CampusUi.BLUE, ui.muted}));
        nav.setItemTextColor(nav.getItemIconTintList());
        String[] labels = {"Басты", "Кесте", "Оқу", "Құралдар", "Профиль"};
        int[] icons = {R.drawable.ic_home, R.drawable.ic_calendar, R.drawable.ic_study, R.drawable.ic_tools, R.drawable.ic_person};
        String[] targets = {"home", "schedule", "grades", "tools", "profile"};
        for (int i = 0; i < 5; i++) nav.getMenu().add(0, 100 + i, i, labels[i]).setIcon(icons[i]);
        int selected = target.equals("home") ? 100 : target.equals("schedule") ? 101 : target.equals("grades") || target.equals("attendance") ? 102 : target.equals("profile") || target.equals("resume") ? 104 : 103;
        nav.setSelectedItemId(selected); nav.setOnItemSelectedListener(item -> { render(targets[item.getItemId() - 100]); return true; });
        root.addView(nav);
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
            androidx.core.graphics.Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.ime());
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom); return insets;
        }); ViewCompat.requestApplyInsets(root);
        try {
            switch (target) {
                case "schedule": schedule(); break;
                case "grades": grades(); break;
                case "attendance": attendance(); break;
                case "tools": toolsPage(); break;
                case "tasks": tasks(); break;
                case "notes": notes(""); break;
                case "links": links(); break;
                case "focus": focus(); break;
                case "profile": profile(); break;
                case "resume": resume(); break;
                default: home();
            }
            ui.animate(page, false);
        } catch (Exception e) { ui.label(page, "Бөлімді ашу мүмкін болмады", 18, true); }
    }
    private void title(String heading, String subtitle) { ui.label(page, heading, 26, true); if (subtitle != null) ui.label(page, subtitle, 13, false); ui.space(page, 8); }
    private void sampleLabel() { ui.label(page, data.optBoolean("sample") ? "ҮЛГІ ДЕРЕКТЕР · Жеке оқу журналы" : "ЖЕКЕ ОҚУ ЖУРНАЛЫ · Ресми ведомость емес", 11, false); }
    private void home() throws Exception {
        page.setPadding(0, 0, 0, ui.dp(24));
        LinearLayout hero = ui.column(); hero.setPadding(ui.dp(20), ui.dp(22), ui.dp(20), ui.dp(22)); hero.setBackground(ui.gradient());
        page.addView(hero, new LinearLayout.LayoutParams(-1, -2));
        String name = user.optString("name", "Студент");
        TextView date = ui.text(CampusData.DAYS[CampusData.weekday(CampusData.today())] + " · " + CampusData.today(), 13, Color.WHITE, false); hero.addView(date); ui.space(hero, 14);
        hero.addView(ui.text("Сәлем, " + name + "!", 25, Color.WHITE, true)); ui.space(hero, 8);
        hero.addView(ui.text("Бүгінгі қадам. Ертеңгі мүмкіндік.", 14, Color.WHITE, false)); ui.space(hero, 18);
        LinearLayout heroLine = ui.row(); ImageView mark = new ImageView(this); mark.setImageResource(R.drawable.ic_profile_mark); mark.setContentDescription("Qadam студент платформасы");
        heroLine.addView(mark, new LinearLayout.LayoutParams(ui.dp(60), ui.dp(60)));
        TextView term = ui.text("2026 / 2027\nКүзгі семестр · үлгі", 14, Color.WHITE, true); term.setPadding(ui.dp(16), 0, 0, 0); heroLine.addView(term); hero.addView(heroLine);
        LinearLayout content = ui.column(); content.setPadding(ui.dp(20), 0, ui.dp(20), 0); page.addView(content);
        page = content;
        ui.space(page, 18);
        LinearLayout stats = ui.row(); page.addView(stats);
        int attendance = CampusData.attendancePercent(data.getJSONObject("attendance"));
        stat(stats, String.format(Locale.ROOT, "%.1f", CampusData.average(data.getJSONArray("grades"), null)), "Орташа балл", CampusUi.BLUE);
        stat(stats, attendance < 0 ? "—" : attendance + "%", "Қатысу", CampusUi.CORAL);
        JSONArray tasks = database.user().getJSONArray("tasks"); int pending = 0;
        for (int i = 0; i < tasks.length(); i++) if (!tasks.getJSONObject(i).optBoolean("done")) pending++;
        stat(stats, String.valueOf(pending), "Тапсырма", Color.rgb(164, 111, 12));
        sampleLabel();
        ui.section(page, "Бүгінгі сабақтар", "Апта →", () -> render("schedule"));
        List<JSONObject> lessons = CampusData.lessons(data, CampusData.weekday(CampusData.today()));
        if (lessons.isEmpty()) empty("Бүгін сабақ жоқ", "Жоспарға немесе жеке жобаларыңызға уақыт бөліңіз.");
        for (JSONObject lesson : lessons) lessonRow(lesson, false);
        ui.section(page, "Жылдам әрекеттер", null, null);
        actionRow("Қатысуды белгілеу", "Бүгінгі сабақтар", R.drawable.ic_check, () -> render("attendance"));
        actionRow("Студент жоспары", pending + " аяқталмаған тапсырма", R.drawable.ic_calendar, () -> render("tasks"));
        actionRow("Резюмені өңдеу", "Портфолио және PDF", R.drawable.ic_about, () -> startActivity(new Intent(this, MainActivity.class)));
        ui.section(page, "Жақын мерзімдер", null, null);
        List<JSONObject> due = new ArrayList<>();
        for (int i = 0; i < tasks.length(); i++) if (!tasks.getJSONObject(i).optBoolean("done")) due.add(tasks.getJSONObject(i));
        due.sort(Comparator.comparing(o -> o.optString("due", "9999")));
        if (due.isEmpty()) empty("Барлығы реттелген", "Жаңа тапсырмаларды жоспарға қосыңыз.");
        for (int i = 0; i < Math.min(3, due.size()); i++) { JSONObject task = due.get(i); actionRow(task.optString("title"), task.optString("due", "Мерзімсіз"), R.drawable.ic_calendar, () -> render("tasks")); }
    }
    private void stat(LinearLayout row, String value, String label, int color) {
        LinearLayout col = ui.column(); col.setPadding(ui.dp(4), ui.dp(8), ui.dp(4), ui.dp(12));
        col.addView(ui.text(value, 23, color, true)); ui.space(col, 7); col.addView(ui.text(label, 11, ui.muted, false)); row.addView(col, new LinearLayout.LayoutParams(0, -2, 1));
    }
    private void empty(String title, String detail) { ui.label(page, title, 16, true); ui.label(page, detail, 13, false); }
    private void actionRow(String title, String subtitle, int icon, Runnable action) {
        LinearLayout item = ui.row(); item.setPadding(0, ui.dp(10), 0, ui.dp(10)); item.setMinimumHeight(ui.dp(68));
        ImageView image = new ImageView(this); image.setImageResource(icon); image.setImageTintList(android.content.res.ColorStateList.valueOf(CampusUi.BLUE));
        image.setPadding(ui.dp(10), ui.dp(10), ui.dp(10), ui.dp(10)); image.setBackground(ui.solid(getColor(R.color.profile_surface_soft), 8));
        item.addView(image, new LinearLayout.LayoutParams(ui.dp(44), ui.dp(44)));
        LinearLayout copy = ui.column(); copy.setPadding(ui.dp(14), 0, ui.dp(6), 0); copy.addView(ui.text(title, 15, ui.ink, true)); ui.space(copy, 5); copy.addView(ui.text(subtitle, 12, ui.muted, false));
        item.addView(copy, new LinearLayout.LayoutParams(0, -2, 1)); item.addView(ui.text("›", 24, CampusUi.BLUE, false));
        item.setOnClickListener(v -> action.run()); item.setBackgroundResource(android.R.drawable.list_selector_background); page.addView(item); ui.divider(page);
    }
    private void schedule() throws Exception {
        title("Сабақ кестесі", "Апталық жоспар"); sampleLabel();
        HorizontalScrollView days = new HorizontalScrollView(this); days.setHorizontalScrollBarEnabled(false); LinearLayout daysRow = ui.row(); days.addView(daysRow); page.addView(days);
        String[] shortDays = {"Дс", "Сс", "Ср", "Бс", "Жм", "Сб", "Жс"};
        for (int i = 0; i < 7; i++) {
            final int chosen = i; TextView chip = ui.text(shortDays[i], 14, i == day ? Color.WHITE : ui.muted, true); chip.setGravity(Gravity.CENTER);
            chip.setBackground(ui.solid(i == day ? CampusUi.BLUE : ui.surface, 8)); LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(ui.dp(46), ui.dp(48)); params.rightMargin = ui.dp(6); daysRow.addView(chip, params);
            chip.setOnClickListener(v -> { day = chosen; render("schedule"); });
        }
        ui.section(page, CampusData.DAYS[day], "Сабақ қосу", () -> editLesson(null));
        List<JSONObject> lessons = CampusData.lessons(data, day);
        if (lessons.isEmpty()) empty("Сабақ жоқ", "Осы күнге жаңа сабақ қосуға болады.");
        for (JSONObject lesson : lessons) lessonRow(lesson, true);
    }
    private void lessonRow(JSONObject lesson, boolean editable) {
        LinearLayout item = ui.item(page); LinearLayout heading = ui.row(); item.addView(heading);
        TextView time = ui.text(lesson.optString("start") + " — " + lesson.optString("end"), 13, CampusUi.BLUE, true);
        heading.addView(time, new LinearLayout.LayoutParams(0, -2, 1));
        heading.addView(ui.text(lesson.optString("type"), 11, ui.muted, false)); ui.space(item, 10);
        item.addView(ui.text(lesson.optString("subject"), 18, ui.ink, true)); ui.space(item, 8);
        item.addView(ui.text(lesson.optString("room") + " · " + lesson.optString("teacher"), 12, ui.muted, false));
        if (editable) { ui.space(item, 10); LinearLayout actions = ui.row(); item.addView(actions);
            ui.icon(actions, android.R.drawable.ic_menu_edit, "Сабақты өңдеу", () -> editLesson(lesson));
            ui.icon(actions, android.R.drawable.ic_menu_delete, "Сабақты жою", () -> confirm("Сабақ жойылсын ба?", () -> {
                remove(data.optJSONArray("lessons"), lesson.optString("id")); if (save()) render("schedule");
            }));
        }
    }
    private void editLesson(JSONObject lesson) {
        LinearLayout form = form(); Spinner dayInput = spinner(form, "Апта күні", CampusData.DAYS, lesson == null ? day : lesson.optInt("day"));
        TextInputEditText subject = ui.input(form, "Пән атауы", value(lesson, "subject"), 1);
        TextInputEditText start = ui.input(form, "Басталуы (09:00)", lesson == null ? "09:00" : value(lesson, "start"), 1);
        TextInputEditText end = ui.input(form, "Аяқталуы (10:30)", lesson == null ? "10:30" : value(lesson, "end"), 1);
        TextInputEditText room = ui.input(form, "Аудитория", value(lesson, "room"), 1);
        TextInputEditText teacher = ui.input(form, "Оқытушы", value(lesson, "teacher"), 1);
        Spinner type = spinner(form, "Сабақ түрі", new String[]{"Дәріс", "Практика", "Зертхана"}, lesson != null && lesson.optString("type").equals("Практика") ? 1 : lesson != null && lesson.optString("type").equals("Зертхана") ? 2 : 0);
        dialog("Сабақ", form, () -> {
            if (text(subject).isEmpty()) throw new IllegalArgumentException("Пән атауын енгізіңіз");
            int from = CampusData.minutes(text(start)), to = CampusData.minutes(text(end));
            if (from >= to) throw new IllegalArgumentException("Аяқталу уақыты басталуынан кейін болуы керек");
            for (JSONObject other : CampusData.lessons(data, dayInput.getSelectedItemPosition())) {
                if (lesson != null && other.optString("id").equals(lesson.optString("id"))) continue;
                if (from < CampusData.minutes(other.optString("end")) && to > CampusData.minutes(other.optString("start"))) throw new IllegalArgumentException("Бұл уақыт басқа сабақпен қабаттасады");
            }
            JSONObject updated = lesson == null ? new JSONObject().put("id", UUID.randomUUID().toString()) : lesson;
            updated.put("subject", text(subject)).put("day", dayInput.getSelectedItemPosition()).put("start", text(start)).put("end", text(end))
                    .put("room", text(room)).put("teacher", text(teacher)).put("type", type.getSelectedItem().toString());
            if (lesson == null) data.getJSONArray("lessons").put(updated); day = dayInput.getSelectedItemPosition(); if (!save()) return false; render("schedule"); return true;
        });
    }
    private void studyTabs() {
        LinearLayout row = ui.row(); page.addView(row); String[] names = {"Бағалар", "Қатысу"};
        for (int i = 0; i < 2; i++) { final String target = i == 0 ? "grades" : "attendance";
            TextView tab = ui.text(names[i], 15, section.equals(target) ? CampusUi.BLUE : ui.muted, true); tab.setGravity(Gravity.CENTER); tab.setMinHeight(ui.dp(48));
            tab.setBackground(ui.solid(section.equals(target) ? getColor(R.color.profile_surface_soft) : ui.surface, 6));
            row.addView(tab, new LinearLayout.LayoutParams(0, -2, 1)); tab.setOnClickListener(v -> render(target)); }
        ui.space(page, 18);
    }
    private void grades() throws Exception {
        title("Оқу нәтижелері", null); studyTabs(); sampleLabel(); JSONArray grades = data.getJSONArray("grades");
        LinearLayout metrics = ui.row(); page.addView(metrics); stat(metrics, String.format(Locale.ROOT, "%.1f", CampusData.average(grades, null)), "Орташа / 100", CampusUi.BLUE); stat(metrics, String.valueOf(grades.length()), "Бағалау саны", CampusUi.CORAL);
        ui.button(page, "Баға қосу", R.drawable.ic_study, true, () -> editGrade(null));
        Set<String> subjects = new LinkedHashSet<>(); for (int i = 0; i < grades.length(); i++) subjects.add(grades.getJSONObject(i).optString("subject"));
        if (subjects.isEmpty()) empty("Бағалар әлі жоқ", "Алғашқы нәтижеңізді қосыңыз.");
        for (String subject : subjects) {
            ui.section(page, subject, null, null); double mean = CampusData.average(grades, subject);
            ProgressBar bar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal); bar.setProgress((int) mean); bar.setProgressTintList(android.content.res.ColorStateList.valueOf(CampusUi.BLUE)); page.addView(bar, new LinearLayout.LayoutParams(-1, ui.dp(6))); ui.space(page, 8);
            for (int i = 0; i < grades.length(); i++) { JSONObject grade = grades.getJSONObject(i); if (!subject.equals(grade.optString("subject"))) continue;
                LinearLayout item = ui.item(page); LinearLayout row = ui.row(); item.addView(row); LinearLayout copy = ui.column();
                copy.addView(ui.text(grade.optString("title"), 14, ui.ink, true)); ui.space(copy, 5); copy.addView(ui.text(grade.optString("date"), 12, ui.muted, false)); row.addView(copy, new LinearLayout.LayoutParams(0, -2, 1));
                row.addView(ui.text(grade.optInt("score") + "", 24, grade.optInt("score") >= 70 ? CampusUi.BLUE : CampusUi.CORAL, true));
                ui.icon(row, android.R.drawable.ic_menu_edit, "Бағаны өңдеу", () -> editGrade(grade));
            }
        }
    }
    private void editGrade(JSONObject grade) {
        LinearLayout form = form(); TextInputEditText subject = ui.input(form, "Пән", value(grade, "subject"), 1);
        TextInputEditText title = ui.input(form, "Жұмыс атауы", value(grade, "title"), 1);
        TextInputEditText score = ui.input(form, "Балл (0–100)", value(grade, "score"), 2);
        final String[] date = {grade == null ? CampusData.today() : grade.optString("date")}; dateButton(form, date);
        if (grade != null) ui.button(form, "Бағаны жою", android.R.drawable.ic_menu_delete, false, () -> confirm("Баға жойылсын ба?", () -> {
            remove(data.optJSONArray("grades"), grade.optString("id")); if (save()) { if (activeDialog != null) activeDialog.dismiss(); render("grades"); }
        }));
        dialog("Бағалау", form, () -> {
            if (text(subject).isEmpty() || text(title).isEmpty()) throw new IllegalArgumentException("Пән мен жұмыс атауын толтырыңыз");
            int mark; try { mark = Integer.parseInt(text(score)); } catch (Exception e) { throw new IllegalArgumentException("Бүтін балл енгізіңіз"); }
            if (mark < 0 || mark > 100) throw new IllegalArgumentException("Балл 0 мен 100 аралығында болуы керек");
            JSONObject updated = grade == null ? new JSONObject().put("id", UUID.randomUUID().toString()) : grade;
            updated.put("subject", text(subject)).put("title", text(title)).put("score", mark).put("date", date[0]);
            if (grade == null) data.getJSONArray("grades").put(updated); if (!save()) return false; render("grades"); return true;
        });
    }
    private void attendance() throws Exception {
        title("Қатысу журналы", null); studyTabs(); sampleLabel();
        ui.button(page, attendanceDate + " · Күнді таңдау", R.drawable.ic_calendar, false, () -> pickDate(attendanceDate, selected -> { attendanceDate = selected; render("attendance"); }));
        int percent = CampusData.attendancePercent(data.getJSONObject("attendance")); ui.label(page, "Қатысу: " + (percent < 0 ? "белгіленбеген" : percent + "%"), 20, true);
        ui.label(page, "Үлес: қатысқан / (қатысқан + қатыспаған). Себепті және белгісіз күндер есепке кірмейді.", 12, false);
        List<JSONObject> lessons = CampusData.lessons(data, CampusData.weekday(attendanceDate));
        if (lessons.isEmpty()) empty("Бұл күнге сабақ жоқ", "Басқа күнді таңдаңыз.");
        for (JSONObject lesson : lessons) {
            LinearLayout item = ui.item(page); item.addView(ui.text(lesson.optString("subject"), 17, ui.ink, true)); ui.space(item, 7);
            item.addView(ui.text(lesson.optString("start") + " · " + lesson.optString("room"), 12, ui.muted, false));
            String key = attendanceDate + "/" + lesson.optString("id");
            String[] states = {"unknown", "present", "absent", "excused"}; String[] names = {"Белгісіз", "Қатыстым", "Қатыспадым", "Себепті"};
            String current = data.getJSONObject("attendance").optString(key, "unknown"); int position = Arrays.asList(states).indexOf(current);
            Spinner picker = spinner(item, "Қатысу күйі", names, Math.max(position, 0));
            picker.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
                public void onNothingSelected(AdapterView<?> parent) { }
                public void onItemSelected(AdapterView<?> parent, View view, int index, long id) {
                    try {
                        if (states[index].equals(data.getJSONObject("attendance").optString(key, "unknown"))) return;
                        if (attendanceDate.compareTo(CampusData.today()) > 0) { toast("Болашақ сабаққа қатысуды белгілеу мүмкін емес"); render("attendance"); return; }
                        data.getJSONObject("attendance").put(key, states[index]); if (save()) render("attendance");
                    } catch (Exception e) { toast("Сақтау мүмкін болмады"); }
                }
            });
        }
    }
    private void toolsPage() throws Exception {
        title("Күнделікті құралдар", "Оқу, жоспар және жеке даму");
        actionRow("Студент жоспары", "Мерзімдер, басымдықтар, орындалу", R.drawable.ic_calendar, () -> render("tasks"));
        actionRow("Конспектілер", data.getJSONArray("notes").length() + " жазба", R.drawable.ic_about, () -> render("notes"));
        actionRow("Фокус таймері", "25 минут оқу · 5 минут үзіліс", R.drawable.ic_clock, () -> render("focus"));
        actionRow("Жеке кітапхана", "Оқу сілтемелері мен материалдар", R.drawable.ic_study, () -> render("links"));
        actionRow("Резюме", "Жобалар, жетістіктер және PDF", R.drawable.ic_person, () -> render("resume"));
    }
    private void tasks() throws Exception {
        title("Студент жоспары", "Бір уақытта бір маңызды қадам");
        JSONArray tasks = database.user().getJSONArray("tasks");
        String[] filters = {"Барлығы", "Белсенді", "Орындалған", "Кешіккен"}; Spinner filter = spinner(page, "Сүзгі", filters, taskFilter);
        filter.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            public void onNothingSelected(AdapterView<?> p) { }
            public void onItemSelected(AdapterView<?> p, View v, int position, long id) { if (position != taskFilter) { taskFilter = position; render("tasks"); } }
        });
        ui.button(page, "Тапсырма қосу", R.drawable.ic_calendar, true, () -> editTask(tasks, null)); ui.space(page, 14);
        int visible = 0;
        for (int i = 0; i < tasks.length(); i++) {
            JSONObject task = tasks.getJSONObject(i); boolean done = task.optBoolean("done");
            if (taskFilter == 1 && done || taskFilter == 2 && !done || taskFilter == 3 && !CampusData.overdue(task, CampusData.today())) continue;
            visible++; LinearLayout item = ui.item(page); LinearLayout row = ui.row(); item.addView(row);
            CheckBox check = new CheckBox(this); check.setText(task.optString("title")); check.setTextSize(15); check.setTextColor(ui.ink); check.setChecked(done);
            row.addView(check, new LinearLayout.LayoutParams(0, -2, 1));
            check.setOnCheckedChangeListener((v, checked) -> { try { task.put("done", checked); database.update("tasks", tasks); render("tasks"); } catch (Exception e) { toast("Сақталмады"); } });
            ui.icon(row, android.R.drawable.ic_menu_edit, "Тапсырманы өңдеу", () -> editTask(tasks, task));
            TextView detail = ui.text(task.optString("due", "Мерзімсіз") + " · " + task.optString("priority", "Қалыпты"), 12, CampusData.overdue(task, CampusData.today()) ? CampusUi.CORAL : ui.muted, false); item.addView(detail);
        }
        if (visible == 0) empty("Тапсырмалар жоқ", "Осы сүзгіге сәйкес тапсырма табылмады.");
    }
    private void editTask(JSONArray tasks, JSONObject task) {
        LinearLayout form = form(); TextInputEditText name = ui.input(form, "Тапсырма атауы", value(task, "title"), 1);
        final String[] due = {task == null ? CampusData.today() : task.optString("due", CampusData.today())}; dateButton(form, due);
        Spinner priority = spinner(form, "Басымдық", new String[]{"Қалыпты", "Маңызды", "Шұғыл"}, task == null ? 0 : Math.max(0, Arrays.asList("Қалыпты", "Маңызды", "Шұғыл").indexOf(task.optString("priority"))));
        if (task != null) ui.button(form, "Тапсырманы жою", android.R.drawable.ic_menu_delete, false, () -> confirm("Тапсырма жойылсын ба?", () -> {
            try { for (int i = tasks.length() - 1; i >= 0; i--) if (tasks.optJSONObject(i) == task) tasks.remove(i); database.update("tasks", tasks); if (activeDialog != null) activeDialog.dismiss(); render("tasks"); } catch (Exception e) { toast("Жойылмады"); }
        }));
        dialog("Тапсырма", form, () -> {
            if (text(name).isEmpty()) throw new IllegalArgumentException("Тапсырма атауын енгізіңіз");
            JSONObject updated = task == null ? new JSONObject().put("id", UUID.randomUUID().toString()).put("done", false) : task;
            updated.put("title", text(name)).put("due", due[0]).put("priority", priority.getSelectedItem().toString());
            if (task == null) tasks.put(updated); database.update("tasks", tasks); render("tasks"); return true;
        });
    }
    private void notes(String query) throws Exception {
        title("Конспектілер", "Ойлар мен сабақ жазбалары");
        TextInputEditText search = ui.input(page, "Жазбаны іздеу", query, 1);
        ui.button(page, "Жазба қосу", R.drawable.ic_about, true, () -> editNote(null));
        LinearLayout list = ui.column(); page.addView(list); renderNotes(list, query);
        search.addTextChangedListener(new SimpleTextWatcher() { public void afterTextChanged(android.text.Editable e) { try { renderNotes(list, e.toString()); } catch (Exception ignored) { } } });
    }
    private void renderNotes(LinearLayout list, String query) throws Exception {
        list.removeAllViews(); ui.space(list, 14); JSONArray notes = data.getJSONArray("notes"); int visible = 0;
        for (int i = notes.length() - 1; i >= 0; i--) {
            JSONObject note = notes.getJSONObject(i); if (!(note.optString("title") + note.optString("body")).toLowerCase(Locale.ROOT).contains(query.toLowerCase(Locale.ROOT))) continue;
            visible++; LinearLayout item = ui.item(list); item.addView(ui.text(note.optString("title"), 17, ui.ink, true)); ui.space(item, 7);
            TextView body = ui.text(note.optString("body"), 13, ui.muted, false); body.setMaxLines(3); body.setEllipsize(android.text.TextUtils.TruncateAt.END); item.addView(body); ui.space(item, 7);
            item.addView(ui.text(note.optString("date"), 11, CampusUi.BLUE, false)); item.setOnClickListener(v -> editNote(note));
        }
        if (visible == 0) ui.label(list, "Жазба табылмады", 16, false);
    }
    private void editNote(JSONObject note) {
        LinearLayout form = form(); TextInputEditText title = ui.input(form, "Жазба атауы", value(note, "title"), 1);
        TextInputEditText body = ui.input(form, "Конспект", value(note, "body"), 131073);
        if (note != null) ui.button(form, "Жазбаны жою", android.R.drawable.ic_menu_delete, false, () -> confirm("Жазба жойылсын ба?", () -> {
            remove(data.optJSONArray("notes"), note.optString("id")); if (save()) { if (activeDialog != null) activeDialog.dismiss(); render("notes"); }
        }));
        dialog("Конспект", form, () -> {
            if (text(title).isEmpty()) throw new IllegalArgumentException("Жазба атауын енгізіңіз");
            JSONObject updated = note == null ? new JSONObject().put("id", UUID.randomUUID().toString()) : note;
            updated.put("title", text(title)).put("body", text(body)).put("date", CampusData.today());
            if (note == null) data.getJSONArray("notes").put(updated); if (!save()) return false; render("notes"); return true;
        });
    }
    private void links() throws Exception {
        title("Жеке кітапхана", "Сақталған оқу материалдары");
        ui.button(page, "Сілтеме қосу", R.drawable.ic_study, true, () -> {
            LinearLayout form = form(); TextInputEditText title = ui.input(form, "Материал атауы", "", 1), url = ui.input(form, "https:// сілтемесі", "", 17);
            dialog("Материал", form, () -> {
                Uri parsed = Uri.parse(text(url));
                if (text(title).isEmpty() || !"https".equals(parsed.getScheme()) || parsed.getHost() == null) throw new IllegalArgumentException("Атау мен жарамды https:// сілтемесін енгізіңіз");
                data.getJSONArray("links").put(new JSONObject().put("id", UUID.randomUUID().toString()).put("title", text(title)).put("url", text(url)));
                if (!save()) return false; render("links"); return true;
            });
        }); ui.space(page, 16);
        JSONArray links = data.getJSONArray("links"); if (links.length() == 0) empty("Кітапхана бос", "Курс, мақала немесе бейнесабақ сілтемесін сақтаңыз.");
        for (int i = 0; i < links.length(); i++) { JSONObject link = links.getJSONObject(i); LinearLayout item = ui.item(page); item.addView(ui.text(link.optString("title"), 16, ui.ink, true)); ui.space(item, 6);
            item.addView(ui.text(link.optString("url"), 12, ui.muted, false)); LinearLayout row = ui.row(); item.addView(row);
            ui.icon(row, android.R.drawable.ic_menu_view, "Материалды ашу", () -> { try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(link.optString("url")))); } catch (Exception e) { toast("Браузер табылмады"); } });
            ui.icon(row, android.R.drawable.ic_menu_delete, "Материалды жою", () -> confirm("Сілтеме жойылсын ба?", () -> { remove(data.optJSONArray("links"), link.optString("id")); if (save()) render("links"); }));
        }
    }
    private void focus() throws Exception {
        title("Фокус уақыты", "Бір сабаққа толық зейін"); JSONObject focus = data.getJSONObject("focus");
        timerText = ui.text("25:00", 60, CampusUi.BLUE, true); timerText.setGravity(Gravity.CENTER); timerText.setMinHeight(ui.dp(150)); page.addView(timerText); updateTimer();
        ui.label(page, "Аяқталған сессиялар: " + focus.optInt("sessions"), 16, true);
        boolean running = focus.optLong("end") > 0;
        ui.button(page, running ? "Үзіліс жасау" : "Бастау", R.drawable.ic_clock, true, () -> {
            try {
                if (focus.optLong("end") > 0) focus.put("remaining", Math.max(0, focus.optLong("end") - System.currentTimeMillis())).put("end", 0);
                else focus.put("end", System.currentTimeMillis() + (focus.optLong("remaining") > 0 ? focus.optLong("remaining") : 1500000));
                if (save()) render("focus");
            } catch (Exception e) { toast("Таймер ашылмады"); }
        });
        ui.button(page, "25 минутқа қайтару", R.drawable.ic_refresh, false, () -> resetTimer(25));
        ui.button(page, "5 минуттық үзіліс", R.drawable.ic_clock, false, () -> resetTimer(5));
        ui.space(page, 16); ui.label(page, "Қосымшадан шыққанда уақыт есептеле береді. Аяқталуы қайта ашқанда көрсетіледі; фондық хабарлама жіберілмейді.", 12, false);
    }
    private void updateTimer() throws Exception {
        if (timerText == null) return; JSONObject focus = data.getJSONObject("focus");
        long ms = focus.optLong("end") > 0 ? Math.max(0, focus.optLong("end") - System.currentTimeMillis()) : focus.optLong("remaining");
        long seconds = (ms + 999) / 1000; timerText.setText(String.format(Locale.ROOT, "%02d:%02d", seconds / 60, seconds % 60));
    }
    private void resetTimer(int minutes) { try { data.getJSONObject("focus").put("end", 0).put("remaining", minutes * 60000L); if (save()) render("focus"); } catch (Exception e) { toast("Таймер жаңартылмады"); } }
    private void profile() throws Exception {
        title("Менің профилім", user.optString("email"));
        ImageView avatar = new ImageView(this); avatar.setImageResource(R.drawable.avatar_placeholder); avatar.setContentDescription("Профиль суреті"); page.addView(avatar, new LinearLayout.LayoutParams(-1, ui.dp(90)));
        ui.space(page, 14); ui.label(page, user.optString("name"), 23, true);
        actionRow("Резюмені өңдеу", "Жеке мәліметтер және портфолио", R.drawable.ic_about, () -> startActivity(new Intent(this, MainActivity.class)));
        actionRow("Резюмені қарау", "PDF сақтау және бөлісу", R.drawable.ic_person, () -> render("resume"));
        SwitchMaterial theme = new SwitchMaterial(this); theme.setText("Қараңғы тақырып"); theme.setTextColor(ui.ink);
        theme.setChecked(getSharedPreferences("digital_profile_preferences", 0).getBoolean("dark_mode", false)); page.addView(theme);
        theme.setOnCheckedChangeListener((v, checked) -> {
            getSharedPreferences("digital_profile_preferences", 0).edit().putBoolean("dark_mode", checked).apply();
            AppCompatDelegate.setDefaultNightMode(checked ? AppCompatDelegate.MODE_NIGHT_YES : AppCompatDelegate.MODE_NIGHT_NO);
        });
        ui.section(page, "Деректер мен аккаунт", null, null);
        ui.button(page, "Оқу деректерін JSON экспорттау", R.drawable.ic_copy, false, () -> {
            try { exportText = new JSONObject().put("campus", data).put("tasks", database.user().getJSONArray("tasks")).put("profile", database.user().getJSONObject("profile")).toString(2);
                startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE, "Qadam-backup.json"), 502);
            } catch (Exception e) { toast("Экспорт ашылмады"); }
        });
        ui.button(page, "Үлгі кесте мен бағаларды тазалау", android.R.drawable.ic_menu_delete, false, () -> confirm("Кесте, бағалар және қатысу жазбалары тазалансын ба? Жеке өзгерістер де өшеді.", () -> {
            try { data.put("lessons", new JSONArray()).put("grades", new JSONArray()).put("attendance", new JSONObject()).put("sample", false); if (save()) render("profile"); } catch (Exception e) { toast("Тазалау орындалмады"); }
        }));
        ui.button(page, "Құпиялық", R.drawable.ic_person, false, () -> new MaterialAlertDialogBuilder(this).setTitle("Жеке деректер")
                .setMessage("Аккаунт, кесте, баға, қатысу, жазбалар және тапсырмалар телефонда сақталады. Университет жүйесіне қосылмаған. Қатысу мен бағалар жеке есепке арналған. Экспортта құпиясөз бен оның хэші болмайды. Қосымшаны жою жергілікті деректерді өшіреді.")
                .setPositiveButton("Түсінікті", null).show());
        ui.button(page, "Аккаунттан шығу", R.drawable.ic_refresh, false, () -> { database.logout(); startActivity(new Intent(this, StudioActivity.class)); finish(); });
        ui.button(page, "Аккаунтты жою", android.R.drawable.ic_menu_delete, false, () -> confirm("Осы аккаунт пен оның барлық жергілікті деректері жойылсын ба?", () -> {
            try { database.deleteAccount(); startActivity(new Intent(this, StudioActivity.class)); finish(); } catch (Exception e) { toast("Жою орындалмады"); }
        }));
    }
    private void resume() throws Exception {
        title("Менің резюмем", "Білім. Тәжірибе. Келесі қадам."); JSONObject profile = database.user().getJSONObject("profile"); String cv = profile.optString("text");
        ui.button(page, "Резюмені өңдеу", R.drawable.ic_about, true, () -> startActivity(new Intent(this, MainActivity.class)));
        if (cv.isEmpty()) { empty("Резюме әлі толтырылмаған", "Профиль редакторында мәліметтерді қосыңыз."); return; }
        ui.section(page, "PDF түсі", null, null); LinearLayout colors = ui.row(); page.addView(colors);
        int[] palette = {CampusUi.BLUE, Color.rgb(45, 52, 63), CampusUi.CORAL}; String[] names = {"Ашық көк", "Графит", "Қызғылт"};
        for (int i = 0; i < palette.length; i++) { final int selected = palette[i]; RadioButton option = new RadioButton(this); option.setContentDescription(names[i]); option.setButtonTintList(android.content.res.ColorStateList.valueOf(selected)); option.setChecked(pdfColor == selected);
            colors.addView(option, new LinearLayout.LayoutParams(ui.dp(56), ui.dp(48))); option.setOnClickListener(v -> { pdfColor = selected; render("resume"); }); }
        ui.space(page, 16); TextView preview = ui.text(cv, 15, ui.ink, false); preview.setTextIsSelectable(true); page.addView(preview); ui.space(page, 20);
        ui.button(page, "PDF сақтау", R.drawable.ic_copy, true, () -> { exportText = cv; startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/pdf").putExtra(Intent.EXTRA_TITLE, "Qadam-CV.pdf"), 501); });
        ui.button(page, "Мәтінмен бөлісу", R.drawable.ic_email, false, () -> startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, cv), "Резюме")));
    }
    @Override protected void onActivityResult(int request, int result, Intent intent) {
        super.onActivityResult(request, result, intent);
        if ((request == 501 || request == 502) && result == RESULT_OK && intent != null && intent.getData() != null) {
            try (OutputStream out = getContentResolver().openOutputStream(intent.getData(), "wt")) {
                if (out == null) throw new java.io.IOException();
                if (request == 501) ResumePdf.write(exportText, pdfColor, out); else out.write(exportText.getBytes(StandardCharsets.UTF_8)); toast("Файл сақталды");
            } catch (Exception e) { toast("Файл сақталмады"); }
        }
    }
    private LinearLayout form() { LinearLayout form = ui.column(); form.setPadding(ui.dp(20), ui.dp(8), ui.dp(20), ui.dp(12)); return form; }
    private String value(JSONObject object, String key) { return object == null ? "" : object.optString(key); }
    private String text(TextInputEditText edit) { return edit.getText() == null ? "" : edit.getText().toString().trim(); }
    private Spinner spinner(LinearLayout parent, String label, String[] values, int selected) {
        ui.space(parent, 8); ui.label(parent, label, 12, false); Spinner spinner = new Spinner(this);
        ArrayAdapter<String> adapter = new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, values); spinner.setAdapter(adapter);
        spinner.setSelection(selected); spinner.setMinimumHeight(ui.dp(48)); parent.addView(spinner, new LinearLayout.LayoutParams(-1, -2)); return spinner;
    }
    interface SaveAction { boolean run() throws Exception; }
    private androidx.appcompat.app.AlertDialog activeDialog;
    private void dialog(String title, LinearLayout form, SaveAction save) {
        ScrollView scroll = new ScrollView(this); scroll.addView(form); TextView error = ui.text("", 13, CampusUi.CORAL, false); form.addView(error);
        androidx.appcompat.app.AlertDialog dialog = new MaterialAlertDialogBuilder(this).setTitle(title).setView(scroll).setNegativeButton("Бас тарту", null).setPositiveButton("Сақтау", null).create(); activeDialog = dialog;
        dialog.setOnShowListener(d -> dialog.getButton(-1).setOnClickListener(v -> { try { if (save.run()) dialog.dismiss(); } catch (Exception e) { error.setText(e instanceof IllegalArgumentException ? e.getMessage() : "Сақтау мүмкін болмады"); error.requestRectangleOnScreen(new android.graphics.Rect(0, 0, error.getWidth(), error.getHeight())); } })); dialog.show();
    }
    private void confirm(String title, Runnable action) { new MaterialAlertDialogBuilder(this).setTitle(title).setNegativeButton("Бас тарту", null).setPositiveButton("Растау", (d, w) -> action.run()).show(); }
    private void remove(JSONArray array, String id) { for (int i = array.length() - 1; i >= 0; i--) if (array.optJSONObject(i).optString("id").equals(id)) array.remove(i); }
    interface DateSelected { void selected(String date); }
    private void pickDate(String initial, DateSelected action) {
        Calendar calendar = Calendar.getInstance(); try { calendar.setTime(CampusData.parseDate(initial)); } catch (Exception ignored) { }
        new DatePickerDialog(this, (picker, year, month, day) -> action.selected(String.format(Locale.ROOT, "%04d-%02d-%02d", year, month + 1, day)), calendar.get(Calendar.YEAR), calendar.get(Calendar.MONTH), calendar.get(Calendar.DAY_OF_MONTH)).show();
    }
    private void dateButton(LinearLayout parent, String[] date) {
        com.google.android.material.button.MaterialButton button = ui.button(parent, date[0], R.drawable.ic_calendar, false, () -> {});
        button.setOnClickListener(v -> pickDate(date[0], selected -> { date[0] = selected; button.setText(selected); }));
    }
}
