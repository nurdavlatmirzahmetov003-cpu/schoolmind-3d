package kz.ayu.guide

import android.os.Bundle

class CampusActivity : BaseActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState); page(R.layout.activity_campus, "Кампус")
        body.addText("AYU студенттік өмірі", 25f, true); body.addGap(12)
        body.addCard { addImage(R.drawable.ayu_gallery_2); addGap(12); addText("Студенттік орта", 20f, true); addText("AYU академиялық департаментінің фотогалереясы.", 14f, false, true) }
        body.addCard { addImage(R.drawable.ayu_gallery_1); addGap(12); addText("Зертхана және технология", 20f, true); addText("AYU ресми галереясындағы оқу көрінісі.", 14f, false, true) }
        body.addCard { addImage(R.drawable.ayu_gallery_6); addGap(12); addText("Кітапхана", 20f, true); addText("AYU ресми галереясындағы кітапхана көрінісі.", 14f, false, true) }
        listOf("Кітапхана", "Студенттер үйі", "Спорт инфрақұрылымы", "Мәдениет орталығы", "Зертханалар").forEach { item -> body.addCard { addText(item, 18f, true); addText("Толық мәлімет AYU ресми сайтында", 14f, false, true); setOnClickListener { Links.open(this@CampusActivity, "https://ayu.edu.kz/kz/") } } }
    }
}
