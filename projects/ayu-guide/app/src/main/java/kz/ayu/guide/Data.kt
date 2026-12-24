package kz.ayu.guide

import android.content.Context
import org.json.JSONArray

data class Score(val code: String, val name: String, val full: Int, val short: Int?)
data class Program(
    val code: String,
    val name: String,
    val faculty: String,
    val sourceUrl: String,
    val description: String,
    val outcomes: String,
    val careers: String
)
object Data {
    fun programs(context: Context): List<Program> {
        val text = context.assets.open("programs.json").bufferedReader().use { it.readText() }
        val array = JSONArray(text)
        return (0 until array.length()).map { i ->
            val o = array.getJSONObject(i)
            Program(
                o.getString("code"), o.getString("name"), o.getString("faculty"), o.getString("sourceUrl"),
                o.optString("description"), o.optString("outcomes"), o.optString("careers")
            )
        }
    }
    fun scores(context: Context): List<Score> {
        val text = context.assets.open("admission_scores_2026.json").bufferedReader().use { it.readText() }
        val array = JSONArray(text)
        return (0 until array.length()).map { i ->
            val o = array.getJSONObject(i)
            Score(o.getString("code"), o.getString("name"), o.getInt("fullTimeMinScore"), if (o.isNull("shortenedMinScore")) null else o.getInt("shortenedMinScore"))
        }
    }
    val faculties = listOf("Стоматология", "Жаратылыстану ғылымдары", "Филология", "Экономика және басқару", "Теология", "Білім беру және гуманитарлық зерттеулер", "Жоғары оқу орнынан кейінгі медициналық білім беру", "Инженерия", "Спорт", "Медицина", "Заң", "Өнер, медиа және дизайн").map { "$it факультеті" }
    const val scoreSource = "https://talapker.ayu.edu.kz/storage/documents/1780038844_bSfno.pdf"
}
