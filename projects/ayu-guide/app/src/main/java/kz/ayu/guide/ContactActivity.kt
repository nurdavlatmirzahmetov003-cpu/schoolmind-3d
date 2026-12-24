package kz.ayu.guide

import android.content.Intent
import android.content.ActivityNotFoundException
import android.net.Uri
import android.os.Bundle
import android.widget.Toast

class ContactActivity : BaseActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState); page(R.layout.activity_contact, "Байланыс")
        body.addText("Бізбен байланысыңыз", 25f, true); body.addGap(12)
        body.addCard { addText("Мекенжай", 17f, true); addText("Түркістан қаласы, Бекзат Саттарханов даңғылы, 29") }
        body.addCard { addText("Телефон", 17f, true); addText("+7 (72533) 9-71-00") }
        body.addCard { addText("Электрондық пошта", 17f, true); addText("info@ayu.edu.kz") }
        body.addButton("Қоңырау шалу") { safe(Intent(Intent.ACTION_DIAL, Uri.parse("tel:+77253397100"))) }
        body.addButton("Email жазу") { safe(Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:info@ayu.edu.kz"))) }
        body.addButton("Картадан ашу") {
            safe(
                Intent(Intent.ACTION_VIEW, Uri.parse("geo:0,0?q=Бекзат+Саттарханов+29,+Түркістан")),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://www.google.com/maps/search/?api=1&query=Бекзат+Саттарханов+29+Түркістан"))
            )
        }
        body.addButton("Ресми сайт") { Links.open(this, "https://ayu.edu.kz/") }
        body.addButton("Талапкер порталы") { Links.open(this, "https://talapker.ayu.edu.kz/") }
        body.addText("Дерек: ayu.edu.kz/kz/93/iletisim • 24.09.2026", 13f, false, true)
    }
    private fun safe(intent: Intent, fallback: Intent? = null) {
        try { startActivity(intent) }
        catch (_: ActivityNotFoundException) {
            if (fallback == null) Toast.makeText(this, "Сәйкес қолданба табылмады", Toast.LENGTH_SHORT).show()
            else try { startActivity(fallback) } catch (_: ActivityNotFoundException) { Toast.makeText(this, "Карта қолданбасы табылмады", Toast.LENGTH_SHORT).show() }
        }
    }
}
