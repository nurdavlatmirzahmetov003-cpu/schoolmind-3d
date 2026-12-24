package kz.informatika.quest.planner;
import android.content.Context;
import androidx.room.Database;
import androidx.room.Room;
import androidx.room.RoomDatabase;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@Database(entities = {PlannerTask.class}, version = 1, exportSchema = false)
public abstract class PlannerDatabase extends RoomDatabase {
    private static volatile PlannerDatabase instance;
    public static final ExecutorService IO = Executors.newSingleThreadExecutor();
    public abstract PlannerDao tasks();
    public static PlannerDatabase get(Context context) {
        if (instance == null) synchronized (PlannerDatabase.class) {
            if (instance == null) instance = Room.databaseBuilder(context.getApplicationContext(), PlannerDatabase.class, "quest-planner.db").build();
        }
        return instance;
    }
}
