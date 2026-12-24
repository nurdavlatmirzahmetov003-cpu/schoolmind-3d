package kz.cyberlogic.quest.model

import java.io.Serializable

enum class Format { CHOICE, BINARY, MATCH, TABLE, CIRCUIT }
data class Question(
    val id: String, val level: Int, val question: String, val answers: List<String>,
    val correctAnswer: List<String>, val explanation: String, val hint: String,
    val topic: String, val format: Format = Format.BINARY, val labels: List<String> = emptyList(),
    val expression: String = "", val difficulty: Int = 1, val points: Int = 10
) : Serializable
data class Level(val id: Int, val name: String, val title: String, val description: String, val theory: String, val symbol: String)
data class Branch(val id: String, val name: String, val title: String, val description: String, val symbol: String)
data class Attempt(val questionId: String, val topic: String, val correct: Boolean) : Serializable
data class Session(
    val level: Int, val questionIds: List<String>, val branch: String = "", val challenge: Boolean = false,
    val index: Int = 0, val attempts: List<Attempt> = emptyList(), val submitted: Boolean = false,
    val correctNow: Boolean = false, val answer: List<String> = emptyList(), val hinted: Boolean = false,
    val retrying: Boolean = false, val deadline: Long = 0, val xpStart: Int = 0, val reward: Int = 0
) : Serializable
data class Result(
    val level: Int, val branch: String, val challenge: Boolean, val attempts: List<Attempt>,
    val xp: Int, val stars: Int, val timestamp: Long, val ending: String = ""
) : Serializable {
    val correct get() = attempts.count { it.correct }
    val total get() = attempts.size
    val percent get() = if (total == 0) 0 else correct * 100 / total
}
data class PlayerState(
    val playerName: String = "", val introSeen: Boolean = false, val xp: Int = 0, val coins: Int = 0,
    val stars: Map<Int, Int> = emptyMap(), val unlockedLevels: Int = 1,
    val rewarded: Set<String> = emptySet(), val achievements: Set<String> = emptySet(),
    val combo: Int = 0, val bestCombo: Int = 0, val selectedBranch: String = "",
    val session: Session? = null, val results: List<Result> = emptyList(),
    val gameCompleted: Boolean = false, val finalEnding: String = "", val highScore: Int = 0,
    val reflection: List<String> = listOf("", "", ""), val sound: Boolean = true,
    val animations: Boolean = true
) : Serializable {
    val totalStars get() = stars.values.sum()
    val currentLevel get() = session?.level ?: unlockedLevels
    val correctAnswers get() = results.filterNot { it.challenge }.groupBy { it.level }.values.sumOf { it.last().correct }
    val wrongAnswers get() = results.filterNot { it.challenge }.groupBy { it.level }.values.sumOf { it.last().total - it.last().correct }
}
