package kz.ayu.guide

import android.os.Bundle
import android.view.MenuItem
import android.widget.LinearLayout
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.google.android.material.appbar.MaterialToolbar

abstract class BaseActivity : AppCompatActivity() {
    protected lateinit var body: LinearLayout
    protected fun page(layout: Int, title: String) {
        setContentView(layout)
        val root = findViewById<android.view.View>(android.R.id.content)
        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom); insets
        }
        body = findViewById(R.id.content)
        findViewById<MaterialToolbar>(R.id.toolbar).apply {
            this.title = title
            if (this@BaseActivity !is MainActivity) { setNavigationIcon(androidx.appcompat.R.drawable.abc_ic_ab_back_material); setNavigationOnClickListener { finish() } }
        }
    }
}
