package kz.ayu.guide

import android.os.Bundle
import android.view.View
import android.widget.ArrayAdapter
import android.widget.EditText
import android.widget.Spinner
import androidx.appcompat.app.AlertDialog
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView

class MajorsActivity : BaseActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        page(R.layout.activity_majors, "Мамандықтар")
        val programs = Data.programs(this)
        val prefs = getSharedPreferences("program_favorites", MODE_PRIVATE)
        body.addText("AYU бакалавриат бағдарламалары", 25f, true)
        body.addText("Ресми каталогта көрсетілген ${programs.size} нақты 6B бағдарлама · 24.09.2026", 14f, false, true)
        body.addGap(12)
        body.addCard {
            addText("Бағдарлама және түсу балы", 17f, true)
            addText("6B коды — нақты білім беру бағдарламасы. B коды — бағдарламалар тобы; шекті балл топ пен оқу нысаны бойынша беріледі. Бағдарламаға B кодын тек ресми сәйкестік анықталса ғана байланыстыруға болады.", 14f)
        }
        val search = EditText(this).apply { hint = "Мамандықты іздеу..."; setSingleLine(true) }
        body.addView(search)
        val categories = listOf("Барлығы", "Таңдаулылар") + programs.map { it.faculty }.distinct().sorted()
        var category = "Барлығы"
        val filter = Spinner(this).apply { adapter = ArrayAdapter(this@MajorsActivity, android.R.layout.simple_spinner_dropdown_item, categories) }
        body.addView(filter)
        fun visible() = programs.filter { program ->
            val q = search.text.toString().trim()
            val matchesSearch = q.isEmpty() || program.code.contains(q, true) || program.name.contains(q, true) || program.faculty.contains(q, true)
            val matchesCategory = when (category) {
                "Барлығы" -> true
                "Таңдаулылар" -> prefs.getBoolean(program.code, false)
                else -> program.faculty == category
            }
            matchesSearch && matchesCategory
        }
        fun rows() = visible().map { program ->
            "${program.code}  •  ${program.name}" to "${program.faculty}  ·  ${if (prefs.getBoolean(program.code, false)) "♥" else "♡"} Толығырақ"
        }
        lateinit var rowAdapter: RowAdapter
        rowAdapter = RowAdapter(this, rows()) { index ->
            val program = visible().getOrNull(index) ?: return@RowAdapter
            val detail = buildString {
                append("Факультет: ${program.faculty}\n\n")
                append("Бағдарлама сипаттамасы\n")
                append(program.description.ifBlank { "Ресми бетте сипаттама берілмеген." })
                append("\n\nОқу нәтижелері\n")
                append(program.outcomes.ifBlank { "Ресми бетте бұл бөлім берілмеген." })
                append("\n\nКәсіби қызмет саласы\n")
                append(program.careers.ifBlank { "Ресми бетте бұл бөлім берілмеген." })
                append("\n\nДерек: AYU ресми бағдарламалық беті. Қабылдау шарттары мен шекті балдарды ағымдағы ресми құжаттан тексеріңіз.")
            }
            AlertDialog.Builder(this)
                .setTitle("${program.code} — ${program.name}")
                .setMessage(detail)
                .setPositiveButton("Ресми бет") { _, _ -> Links.open(this, program.sourceUrl) }
                .setNeutralButton(if (prefs.getBoolean(program.code, false)) "♥ Алу" else "♡ Сақтау") { _, _ ->
                    prefs.edit().putBoolean(program.code, !prefs.getBoolean(program.code, false)).apply()
                    rowAdapter.update(rows())
                }
                .setNegativeButton("Жабу", null)
                .show()
        }
        body.addView(RecyclerView(this).apply {
            layoutManager = LinearLayoutManager(this@MajorsActivity)
            adapter = rowAdapter
            isNestedScrollingEnabled = false
        })
        search.addTextChangedListener(SimpleWatcher { rowAdapter.update(rows()) })
        filter.onItemSelectedListener = object : android.widget.AdapterView.OnItemSelectedListener {
            override fun onItemSelected(parent: android.widget.AdapterView<*>?, view: View?, position: Int, id: Long) {
                category = categories[position]
                rowAdapter.update(rows())
            }
            override fun onNothingSelected(parent: android.widget.AdapterView<*>?) {}
        }
        body.addButton("2026–2027 шекті балдарын көру") { open(AdmissionScoresActivity::class.java) }
        body.addText("Дерек: ayu.edu.kz/kz/programlar/ · 24.09.2026", 13f, false, true)
    }
}
