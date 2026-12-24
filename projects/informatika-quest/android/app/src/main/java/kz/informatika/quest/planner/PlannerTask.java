package kz.informatika.quest.planner;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.room.Entity;
import androidx.room.PrimaryKey;

@Entity(tableName = "planner_tasks")
public class PlannerTask {
    @PrimaryKey @NonNull public String id = "";
    @NonNull public String title = "";
    @NonNull public String subject = "Информатика";
    @NonNull public String dueDate = "";
    @NonNull public String priority = "medium";
    public boolean completed;
    @NonNull public String notes = "";
    @NonNull public String createdAt = "";
    @Nullable public String completedAt;
}
