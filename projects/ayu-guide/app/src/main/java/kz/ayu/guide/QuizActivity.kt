package kz.ayu.guide

import android.os.Bundle
import android.widget.CheckBox
import android.widget.LinearLayout

class QuizActivity : BaseActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState); page(R.layout.activity_quiz, "Бағыт таңдауға көмекші")
        body.addText("Саған қай бағыт жақын?", 25f, true)
        body.addText("Бұл кәсіби психологиялық диагностика емес, бағыт таңдауға арналған шағын көмекші.", 14f, false, true)
        body.addGap(14)
        val options = listOf("Математика ұнайды", "Программалау қызықты", "Адамдармен жұмыс ұнайды", "Медицина қызықты", "Шығармашылық ұнайды", "Тілдер қызықты", "Спорт қызықты")
        val checks = options.map { option -> CheckBox(this).apply { text = option; textSize = 17f; body.addView(this, LinearLayout.LayoutParams(-1, dp(52))) } }
        val result = label("", 17f, true); body.addView(result)
        body.addButton("Бағыттарды көрсету") {
            val selected = checks.mapIndexedNotNull { i, check -> if (check.isChecked) i else null }
            val recommendations = mutableListOf<String>()
            if (0 in selected || 1 in selected) recommendations.add("B011 — Информатика мұғалімдерін даярлау")
            if (2 in selected || 3 in selected) recommendations.add("B001 — Педагогика және психология")
            if (4 in selected) recommendations.add("B031 — Сән, дизайн")
            if (5 in selected) recommendations.add("B018 — Шет тілі мұғалімдерін даярлау")
            if (6 in selected) recommendations.add("B005 — Дене шынықтыру мұғалімдерін даярлау")
            result.text = if (selected.isEmpty()) "Кемінде бір қызығушылықты белгілеңіз." else "Ұсынылатын бағыттар:\n" + (recommendations + listOf("B036 — Аударма ісі", "B034 — Тарих", "B037 — Филология")).distinct().take(3).joinToString("\n")
        }
    }
}
