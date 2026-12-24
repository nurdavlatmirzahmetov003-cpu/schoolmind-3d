package kz.ayu.guide

import android.os.Bundle
import android.widget.ImageView
import android.animation.ObjectAnimator
import android.animation.ValueAnimator

class MainActivity : BaseActivity() {
    private var heroAnimator: ObjectAnimator? = null
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState); page(R.layout.activity_main, "AYU Guide")
        body.addView(ImageView(this).apply { setImageResource(R.drawable.ayu_logo); contentDescription = getString(R.string.university_name) }, android.widget.LinearLayout.LayoutParams(dp(82), dp(82)))
        body.addText("Менің университетім", 29f, true); body.addText("Түркістан • Қазақстан", 15f, false, true); body.addGap(16)
        val hero = card {
            addImage(R.drawable.ayu_gallery_3, 230)
            addGap(15); addText(getString(R.string.university_name), 23f, true); addGap(7)
            addText("Түркі әлемін біріктіретін білім мен ғылым ордасы", 15f, false, true)
        }
        body.addView(hero, android.widget.LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = dp(18) })
        heroAnimator = ObjectAnimator.ofFloat(hero, "translationY", -dp(3).toFloat(), dp(3).toFloat()).apply { duration = 3500; repeatCount = ValueAnimator.INFINITE; repeatMode = ValueAnimator.REVERSE; start() }
        body.addText("Университетті таны", 22f, true); body.addGap(12)
        body.addButton("Университет туралы") { open(UniversityInfoActivity::class.java) }
        body.addButton("Мамандықтарды көру") { open(MajorsActivity::class.java) }
        body.addButton("Байланыс") { open(ContactActivity::class.java) }
        body.addGap(14); body.addText("Жылдам өту", 22f, true); body.addGap(12)
        listOf(
            Triple("Факультеттер", "Қазіргі құрылым", FacultiesActivity::class.java),
            Triple("2026–2027 шекті балдар", "Қолда бар қабылдау деректері", AdmissionScoresActivity::class.java),
            Triple("Кампус", "AYU студенттік өмірі", CampusActivity::class.java),
            Triple("Мамандық таңдауға көмекші", "Қызығушылығыңды тексер", QuizActivity::class.java),
            Triple("Баптаулар", "Light / Dark", SettingsActivity::class.java)
        ).forEach { (title, sub, target) -> body.addCard { addText(title, 18f, true); addText(sub, 14f, false, true); setOnClickListener { open(target) } } }
        body.addText("AYU сандармен", 22f, true); body.addGap(12)
        listOf(
            "1991" to "Құрылған жыл",
            "12" to "Факультет · 2025",
            "10 986" to "Білім алушы · 2025 қазан",
            "1 090" to "Шетелдік білім алушы · 2025 қазан"
        ).forEach { (number, caption) -> body.addCard { addText(number, 27f, true); addText(caption, 14f, false, true) } }
        body.addText("Статистика дерегі: ayu.edu.kz/kz/4298/akademik-veriler", 13f, false, true)
    }
    override fun onDestroy() { heroAnimator?.cancel(); super.onDestroy() }
}
