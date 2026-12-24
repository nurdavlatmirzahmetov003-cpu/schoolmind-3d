package kz.ayu.guide

import android.os.Bundle
import android.view.View
import android.widget.ArrayAdapter
import android.widget.EditText
import android.widget.Spinner
import android.widget.TextView
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView

class AdmissionScoresActivity : BaseActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState); page(R.layout.activity_admission_scores, "Түсу балдары")
        val scores = Data.scores(this)
        body.addText("2026–2027 шекті балдар", 25f, true)
        body.addCard { addText("Дерек толық емес", 17f, true); addText("Ресми PDF-тің тікелей сілтемесі уақытша ашылмайды. Мұнда ресми доменнің іздеу индексінде көрінген ${scores.size} жол берілген; PDF түпнұсқасымен толық тексерілмеген.", 14f) }
        body.addCard { addText("Қазақстан бойынша жалпы минимум", 18f, true); addGap(6); addText("Педагогика және құқық — 75; денсаулық сақтау — 70; ұлттық ЖОО — 65; басқа ЖОО — 50. Қазақстан тарихы мен екі бейіндік пәннен кемінде 5, оқу және математика сауаттылығынан кемінде 3 балл.", 14f) }
        body.addCard { addText("AYU университетінің өз шекті балы", 18f, true); addGap(6); addText("Бағдарлама тобына қарай жеке белгіленеді. Төмендегі мәндер AYU қабылдау материалының іздеу индексінен алынды; толық PDF арқылы тексеру қажет.", 14f) }
        val search = EditText(this).apply { hint = "Код немесе мамандық бойынша іздеу"; setSingleLine(true) }; body.addView(search)
        var band = "Барлығы"
        val filters = listOf("Барлығы", "50–59", "60–69", "70–79", "80–89", "90+")
        val filterSpinner = Spinner(this).apply { adapter = ArrayAdapter(this@AdmissionScoresActivity, android.R.layout.simple_spinner_dropdown_item, filters) }; body.addView(filterSpinner)
        fun filtered() = scores.filter { s ->
            val q = search.text.toString()
            val match = s.code.contains(q, true) || s.name.contains(q, true)
            match && when (band) { "50–59" -> s.full in 50..59; "60–69" -> s.full in 60..69; "70–79" -> s.full in 70..79; "80–89" -> s.full in 80..89; "90+" -> s.full >= 90; else -> true }
        }
        fun rows() = filtered().map { "${it.code}  •  ${it.name}" to "${it.full} балл · толық оқу  |  қысқартылған: ${it.short?.toString() ?: "—"}" }
        val adapter = RowAdapter(this, rows())
        body.addView(RecyclerView(this).apply { layoutManager = LinearLayoutManager(this@AdmissionScoresActivity); this.adapter = adapter; isNestedScrollingEnabled = false })
        search.addTextChangedListener(SimpleWatcher { adapter.update(rows()) })
        filterSpinner.onItemSelectedListener = object : android.widget.AdapterView.OnItemSelectedListener {
            override fun onItemSelected(parent: android.widget.AdapterView<*>?, view: View?, position: Int, id: Long) { band = filters[position]; adapter.update(rows()) }
            override fun onNothingSelected(parent: android.widget.AdapterView<*>?) {}
        }
        body.addGap(18); body.addText("Мен түсе аламын ба?", 23f, true); body.addGap(9)
        val scoreSpinner = Spinner(this).apply { this.adapter = ArrayAdapter(this@AdmissionScoresActivity, android.R.layout.simple_spinner_dropdown_item, scores.map { "${it.code} — ${it.name}" }) }; body.addView(scoreSpinner)
        val forms = listOf("Толық оқу", "Қысқартылған оқу")
        val formSpinner = Spinner(this).apply { this.adapter = ArrayAdapter(this@AdmissionScoresActivity, android.R.layout.simple_spinner_dropdown_item, forms) }; body.addView(formSpinner)
        val own = EditText(this).apply { hint = "ҰБТ балыңыз (0–140)"; inputType = android.text.InputType.TYPE_CLASS_NUMBER }; body.addView(own)
        val result = label("", 17f, true); body.addView(result)
        body.addButton("Тексеру") {
            val n = own.text.toString().toIntOrNull()
            if (n == null || n !in 0..140) result.text = "0–140 аралығындағы балды енгізіңіз."
            else {
                val program = scores[scoreSpinner.selectedItemPosition]
                val need = if (formSpinner.selectedItemPosition == 0) program.full else program.short
                result.text = if (need == null) "Бұл топ үшін қысқартылған оқу балы ресми деректе көрсетілмеген."
                else if (n >= need) "Балыңыз AYU шегінен ${n - need} балға жоғары немесе тең. Пәндік және мемлекеттік талаптарды да тексеріңіз."
                else "Бұл бағдарлама үшін тағы ${need - n} балл қажет."
            }
        }
        body.addCard { addText(getString(R.string.admission_note), 14f) }
        body.addButton("Ресми құжат сілтемесі") { Links.open(this, Data.scoreSource) }
        body.addButton("2026 жылғы мемлекеттік талап") { Links.open(this, "https://www.gov.kz/memleket/entities/sci/press/news/details/1209963") }
        body.addText("Дерек: AYU ресми қабылдау материалы. Тексерілген: 24.09.2026", 13f, false, true)
    }
}
