package com.example.studentdigitalprofile;

import org.json.JSONArray;
import org.json.JSONObject;
import java.text.SimpleDateFormat;
import java.util.*;

/** Per-account academic workspace; examples are explicitly marked in the UI. */
final class CampusData {
    static final String[] DAYS = {"Дүйсенбі", "Сейсенбі", "Сәрсенбі", "Бейсенбі", "Жұма", "Сенбі", "Жексенбі"};
    static final String[] SUBJECTS = {"Мобильді қосымшалар", "Python бағдарламалау", "Педагогика", "Деректер базасы", "Жасанды интеллект", "Оқыту әдістемесі"};
    static String today() { return date(new Date()); }
    static String date(Date value) { return new SimpleDateFormat("yyyy-MM-dd", Locale.ROOT).format(value); }
    static int weekday(String date) {
        try { Calendar c = Calendar.getInstance(); c.setTime(parseDate(date)); return (c.get(Calendar.DAY_OF_WEEK) + 5) % 7; }
        catch (Exception e) { throw new IllegalArgumentException("Күнді дұрыс таңдаңыз"); }
    }
    static Date parseDate(String date) throws Exception {
        SimpleDateFormat format = new SimpleDateFormat("yyyy-MM-dd", Locale.ROOT); format.setLenient(false);
        return format.parse(date);
    }
    static int minutes(String value) {
        if (!value.matches("([01][0-9]|2[0-3]):[0-5][0-9]")) throw new IllegalArgumentException("Уақытты 09:00 түрінде енгізіңіз");
        return Integer.parseInt(value.substring(0, 2)) * 60 + Integer.parseInt(value.substring(3));
    }
    static boolean overdue(JSONObject task, String today) { String due = task.optString("due"); return !task.optBoolean("done") && !due.isEmpty() && due.compareTo(today) < 0; }
    static double average(JSONArray grades, String subject) {
        int count = 0; double total = 0;
        for (int i = 0; i < grades.length(); i++) {
            JSONObject grade = grades.optJSONObject(i);
            if (grade != null && (subject == null || subject.equals(grade.optString("subject")))) { count++; total += grade.optDouble("score"); }
        }
        return count == 0 ? 0 : total / count;
    }
    static List<JSONObject> lessons(JSONObject workspace, int day) {
        List<JSONObject> list = new ArrayList<>(); JSONArray all = workspace.optJSONArray("lessons");
        if (all != null) for (int i = 0; i < all.length(); i++) {
            JSONObject lesson = all.optJSONObject(i); if (lesson != null && lesson.optInt("day") == day) list.add(lesson);
        }
        list.sort(Comparator.comparing(o -> o.optString("start"))); return list;
    }
    static int attendancePercent(JSONObject records) {
        int present = 0, absent = 0;
        Iterator<String> keys = records.keys();
        while (keys.hasNext()) { String value = records.optString(keys.next()); if (value.equals("present")) present++; if (value.equals("absent")) absent++; }
        return present + absent == 0 ? -1 : (int) Math.round(100.0 * present / (present + absent));
    }
    static JSONObject create() throws Exception {
        JSONObject data = new JSONObject().put("version", 1).put("sample", true)
                .put("lessons", new JSONArray()).put("grades", new JSONArray())
                .put("attendance", new JSONObject()).put("notes", new JSONArray()).put("links", new JSONArray())
                .put("focus", new JSONObject().put("remaining", 25 * 60 * 1000L).put("end", 0).put("sessions", 0));
        String[] teachers = {"А. Сәрсенова", "Е. Әбілов", "Д. Омарова", "Б. Әлиев", "М. Қасымов", "Ж. Нұрланова"};
        for (int day = 0; day < 5; day++) for (int slot = 0; slot < 3; slot++) {
            int subject = (day * 2 + slot) % SUBJECTS.length;
            data.getJSONArray("lessons").put(new JSONObject().put("id", "lesson-" + day + "-" + slot)
                    .put("day", day).put("subject", SUBJECTS[subject]).put("teacher", teachers[subject])
                    .put("room", (301 + subject) + " аудитория")
                    .put("start", new String[]{"09:00", "10:50", "13:00"}[slot])
                    .put("end", new String[]{"10:30", "12:20", "14:30"}[slot])
                    .put("type", slot == 0 ? "Дәріс" : "Практика"));
        }
        for (int i = 0; i < SUBJECTS.length; i++) {
            data.getJSONArray("grades").put(new JSONObject().put("id", UUID.randomUUID().toString())
                    .put("subject", SUBJECTS[i]).put("title", "Практикалық жұмыс · үлгі")
                    .put("score", new int[]{95, 92, 88, 90, 97, 91}[i]).put("date", today()));
        }
        return data;
    }
    static JSONObject load(JsonDatabase database) throws Exception {
        JSONObject user = database.user(); JSONObject workspace = user.optJSONObject("campus");
        if (workspace == null) { workspace = create(); database.update("campus", workspace); }
        return workspace;
    }
}
