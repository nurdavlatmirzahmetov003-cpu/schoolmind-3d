package kz.ayu.guide

import android.os.Bundle
import android.text.Editable
import android.text.TextWatcher
import android.widget.EditText
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView

class FacultiesActivity : BaseActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState); page(R.layout.activity_faculties, "Факультеттер")
        body.addText("AYU факультеттері", 25f, true); body.addText("Атаулар университеттің ресми сайтынан алынған", 14f, false, true); body.addGap(14)
        val search = EditText(this).apply { hint = "Факультетті іздеу..."; setSingleLine(true) }
        body.addView(search)
        val all = Data.faculties.map { it to "Толығырақ көру үшін басыңыз" }
        val adapter = RowAdapter(this, all) { Links.open(this, "https://ayu.edu.kz/kz/") }
        val list = RecyclerView(this).apply { layoutManager = LinearLayoutManager(this@FacultiesActivity); this.adapter = adapter; isNestedScrollingEnabled = false }
        body.addView(list)
        search.addTextChangedListener(SimpleWatcher { q -> adapter.update(all.filter { it.first.contains(q, true) }) })
    }
}
