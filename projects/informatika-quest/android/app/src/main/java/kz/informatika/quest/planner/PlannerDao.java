package kz.informatika.quest.planner;
import androidx.room.Dao;
import androidx.room.Insert;
import androidx.room.OnConflictStrategy;
import androidx.room.Query;
import java.util.List;

@Dao
public interface PlannerDao {
    @Query("SELECT * FROM planner_tasks ORDER BY dueDate, createdAt") List<PlannerTask> list();
    @Query("SELECT * FROM planner_tasks WHERE id = :id LIMIT 1") PlannerTask find(String id);
    @Insert(onConflict = OnConflictStrategy.REPLACE) void save(PlannerTask task);
    @Query("DELETE FROM planner_tasks WHERE id = :id") void remove(String id);
}
