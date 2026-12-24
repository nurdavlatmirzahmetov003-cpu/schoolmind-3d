package com.example.stage3testingplatform;

import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.recyclerview.widget.RecyclerView;

import java.util.List;

public class LessonAdapter extends RecyclerView.Adapter<LessonAdapter.LessonViewHolder> {
    private final List<Lesson> lessons;

    public LessonAdapter(List<Lesson> lessons) {
        this.lessons = lessons;
    }

    @NonNull
    @Override
    public LessonViewHolder onCreateViewHolder(@NonNull ViewGroup parent, int viewType) {
        View view = LayoutInflater.from(parent.getContext())
                .inflate(R.layout.item_lesson_card, parent, false);
        return new LessonViewHolder(view);
    }

    @Override
    public void onBindViewHolder(@NonNull LessonViewHolder holder, int position) {
        Lesson lesson = lessons.get(position);
        int accent = Color.parseColor(lesson.getAccentColor());

        holder.accent.setBackgroundColor(accent);
        holder.number.setText(lesson.getNumber());
        holder.number.setTextColor(accent);
        holder.number.setBackground(createBadgeBackground(accent));
        holder.title.setText(lesson.getTitle());
        holder.answer.setText(lesson.getAnswer());
        holder.methods.setText("Әдістер: " + String.join(" | ", lesson.getMethods()));
        holder.methods.setTextColor(accent);
        holder.codeLocation.setText(lesson.getCodeLocation());
    }

    @Override
    public int getItemCount() {
        return lessons.size();
    }

    private GradientDrawable createBadgeBackground(int accent) {
        GradientDrawable drawable = new GradientDrawable();
        drawable.setShape(GradientDrawable.RECTANGLE);
        drawable.setCornerRadius(8f);
        drawable.setColor(Color.argb(22, Color.red(accent), Color.green(accent), Color.blue(accent)));
        drawable.setStroke(1, Color.argb(90, Color.red(accent), Color.green(accent), Color.blue(accent)));
        return drawable;
    }

    static class LessonViewHolder extends RecyclerView.ViewHolder {
        final View accent;
        final TextView number;
        final TextView title;
        final TextView answer;
        final TextView methods;
        final TextView codeLocation;

        LessonViewHolder(@NonNull View itemView) {
            super(itemView);
            accent = itemView.findViewById(R.id.lesson_accent);
            number = itemView.findViewById(R.id.lesson_number);
            title = itemView.findViewById(R.id.lesson_title);
            answer = itemView.findViewById(R.id.lesson_answer);
            methods = itemView.findViewById(R.id.lesson_methods);
            codeLocation = itemView.findViewById(R.id.lesson_code);
        }
    }
}
