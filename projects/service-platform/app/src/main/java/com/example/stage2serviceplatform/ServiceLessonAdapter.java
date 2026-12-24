package com.example.stage2serviceplatform;

import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.recyclerview.widget.RecyclerView;

import java.util.List;

public class ServiceLessonAdapter extends RecyclerView.Adapter<ServiceLessonAdapter.ServiceLessonViewHolder> {
    private final List<ServiceLesson> lessons;

    public ServiceLessonAdapter(List<ServiceLesson> lessons) {
        this.lessons = lessons;
    }

    @NonNull
    @Override
    public ServiceLessonViewHolder onCreateViewHolder(@NonNull ViewGroup parent, int viewType) {
        View view = LayoutInflater.from(parent.getContext())
                .inflate(R.layout.item_service_lesson_card, parent, false);
        return new ServiceLessonViewHolder(view);
    }

    @Override
    public void onBindViewHolder(@NonNull ServiceLessonViewHolder holder, int position) {
        ServiceLesson lesson = lessons.get(position);
        int accent = Color.parseColor(lesson.getAccentColor());

        holder.accent.setBackgroundColor(accent);
        holder.topic.setText(lesson.getTopic());
        holder.topic.setTextColor(accent);
        holder.topic.setBackground(createBadgeBackground(accent));
        holder.question.setText(lesson.getQuestion());
        holder.answer.setText(lesson.getAnswer());
        holder.keywords.setText("Кілт сөздер: " + String.join(" | ", lesson.getKeywords()));
        holder.keywords.setTextColor(accent);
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

    static class ServiceLessonViewHolder extends RecyclerView.ViewHolder {
        final View accent;
        final TextView topic;
        final TextView question;
        final TextView answer;
        final TextView keywords;
        final TextView codeLocation;

        ServiceLessonViewHolder(@NonNull View itemView) {
            super(itemView);
            accent = itemView.findViewById(R.id.lesson_accent);
            topic = itemView.findViewById(R.id.lesson_topic);
            question = itemView.findViewById(R.id.lesson_question);
            answer = itemView.findViewById(R.id.lesson_answer);
            keywords = itemView.findViewById(R.id.lesson_methods);
            codeLocation = itemView.findViewById(R.id.lesson_code);
        }
    }
}
