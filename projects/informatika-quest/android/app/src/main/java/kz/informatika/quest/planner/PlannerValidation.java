package kz.informatika.quest.planner;
import java.text.SimpleDateFormat;
import java.util.Arrays;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;

public final class PlannerValidation {
    public static final String[] SUBJECTS = {"Информатика", "Математика", "Қазақ тілі", "Ағылшын тілі", "Физика", "Басқа"};
    public static String today() { return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date()); }
    public static String timestamp() { SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US); f.setTimeZone(TimeZone.getTimeZone("UTC")); return f.format(new Date()); }
    public static Date parseDate(String value) {
        if (value == null || !value.matches("\\d{4}-\\d{2}-\\d{2}")) throw new IllegalArgumentException("Жарамды күнді таңдаңыз.");
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.US); f.setLenient(false);
        try { return f.parse(value); } catch (Exception e) { throw new IllegalArgumentException("Жарамды күнді таңдаңыз."); }
    }
    public static void check(PlannerTask task, PlannerTask previous) {
        if (task.id.isEmpty() || task.id.length() > 100) throw new IllegalArgumentException("Тапсырма нөмірі жарамсыз.");
        task.title = task.title.trim();
        if (task.title.isEmpty() || task.title.length() > 120) throw new IllegalArgumentException("Тапсырма атауын 1–120 таңбамен жазыңыз.");
        if (!Arrays.asList(SUBJECTS).contains(task.subject)) throw new IllegalArgumentException("Пәнді таңдаңыз.");
        parseDate(task.dueDate);
        if (task.dueDate.compareTo(today()) < 0 && (previous == null || !previous.dueDate.equals(task.dueDate))) throw new IllegalArgumentException("Жаңа тапсырмаға өткен күнді таңдауға болмайды.");
        if (!Arrays.asList("high", "medium", "low").contains(task.priority)) throw new IllegalArgumentException("Басымдықты таңдаңыз.");
        if (task.notes.length() > 2000) throw new IllegalArgumentException("Ескертпе 2000 таңбадан аспауы керек.");
        if (task.createdAt.isEmpty()) throw new IllegalArgumentException("Жасалған уақыты қажет.");
    }
}
