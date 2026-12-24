package kz.qalamflow.utils

import kz.qalamflow.R
import kz.qalamflow.data.local.entity.NoteEntity
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.ZoneId
import java.time.temporal.TemporalAdjusters

data class JournalOption(val key: String, val label: Int, val emoji: String = "")
object JournalOptions {
    val categories = listOf(
        JournalOption("personal", R.string.category_personal), JournalOption("study", R.string.category_study),
        JournalOption("work", R.string.category_work), JournalOption("idea", R.string.category_idea),
        JournalOption("important", R.string.category_important), JournalOption("plan", R.string.category_plan)
    )
    val moods = listOf(
        JournalOption("good", R.string.mood_good, "😊"), JournalOption("calm", R.string.mood_calm, "😌"),
        JournalOption("motivated", R.string.mood_motivated, "🔥"), JournalOption("thinking", R.string.mood_thinking, "🤔"),
        JournalOption("tired", R.string.mood_tired, "😴"), JournalOption("happy", R.string.mood_happy, "❤️")
    )
    val colors = linkedMapOf("lavender" to R.color.pastel_lavender, "blue" to R.color.pastel_blue,
        "mint" to R.color.pastel_mint, "yellow" to R.color.pastel_yellow, "pink" to R.color.pastel_pink, "peach" to R.color.pastel_peach)
    val colorLabels = listOf(R.string.color_lavender, R.string.color_blue, R.string.color_mint, R.string.color_yellow, R.string.color_pink, R.string.color_peach)
    fun categoryIcon(key: String) = when(key) {
        "personal" -> R.drawable.ic_profile; "study" -> R.drawable.ic_book; "work" -> R.drawable.ic_briefcase
        "idea" -> R.drawable.ic_bulb; "important" -> R.drawable.ic_spark; "plan" -> R.drawable.ic_calendar; else -> R.drawable.ic_grid
    }
    fun category(key: String) = categories.firstOrNull { it.key == key }?.label ?: R.string.category_personal
    fun mood(key: String?) = moods.firstOrNull { it.key == key }
    fun weekStart(): Long = LocalDate.now().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))
        .atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli()
    fun weekly(notes: List<NoteEntity>) = notes.count { it.createdAt >= weekStart() }
}
