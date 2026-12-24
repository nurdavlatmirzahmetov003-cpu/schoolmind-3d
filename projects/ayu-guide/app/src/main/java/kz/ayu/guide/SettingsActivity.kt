package kz.ayu.guide

import android.os.Bundle
import androidx.appcompat.app.AppCompatDelegate
import com.google.android.material.switchmaterial.SwitchMaterial

class SettingsActivity : BaseActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState); page(R.layout.activity_settings, "Баптаулар")
        body.addText("Көрініс", 25f, true); body.addGap(12)
        val pref = getSharedPreferences("settings", MODE_PRIVATE)
        val toggle = SwitchMaterial(this).apply {
            text = "Қараңғы режим"; textSize = 18f; isChecked = pref.getBoolean("dark", false)
            setOnCheckedChangeListener { _, checked ->
                pref.edit().putBoolean("dark", checked).apply()
                AppCompatDelegate.setDefaultNightMode(if (checked) AppCompatDelegate.MODE_NIGHT_YES else AppCompatDelegate.MODE_NIGHT_NO)
            }
        }
        body.addCard { addView(toggle); addGap(9); addText("Таңдау келесі іске қосқанда сақталады.", 14f, false, true) }
        body.addCard { addText("AYU Guide", 20f, true); addText("ХҚТУ туралы офлайн анықтамалық және талапкерге арналған шағын құралдар.") }
    }
}
