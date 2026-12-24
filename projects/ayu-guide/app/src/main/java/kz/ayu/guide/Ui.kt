package kz.ayu.guide

import android.app.Activity
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.content.ContextCompat
import com.google.android.material.button.MaterialButton
import com.google.android.material.card.MaterialCardView

fun Activity.dp(n: Int) = (n * resources.displayMetrics.density).toInt()
fun Activity.color(id: Int) = ContextCompat.getColor(this, id)
fun Activity.column(): LinearLayout = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
fun Activity.label(value: String, size: Float = 16f, bold: Boolean = false, muted: Boolean = false): TextView = TextView(this).apply {
    text = value; textSize = size; setTextColor(color(if (muted) R.color.muted else R.color.ink))
    if (bold) setTypeface(null, Typeface.BOLD)
    setLineSpacing(dp(3).toFloat(), 1f)
}
fun Activity.card(content: LinearLayout.() -> Unit): MaterialCardView = MaterialCardView(this).apply {
    radius = dp(25).toFloat(); cardElevation = dp(5).toFloat(); strokeWidth = dp(1); strokeColor = color(R.color.border)
    setCardBackgroundColor(color(R.color.surface))
    val inside = column().apply { setPadding(dp(18), dp(18), dp(18), dp(18)); content() }
    addView(inside)
}
fun LinearLayout.addGap(height: Int) { addView(View(context), LinearLayout.LayoutParams(1, (height * resources.displayMetrics.density).toInt())) }
fun LinearLayout.addText(value: String, size: Float = 16f, bold: Boolean = false, muted: Boolean = false) { addView((context as Activity).label(value, size, bold, muted)) }
fun LinearLayout.addCard(block: LinearLayout.() -> Unit) {
    val a = context as Activity; val c = a.card(block)
    addView(c, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = a.dp(14) })
    c.alpha = 0f; c.translationY = a.dp(12).toFloat(); c.animate().alpha(1f).translationY(0f).setDuration(380).start()
}
fun LinearLayout.addButton(value: String, action: () -> Unit) {
    val a = context as Activity
    val b = MaterialButton(a).apply {
        text = value; textSize = 15f; cornerRadius = a.dp(18); insetTop = 0; insetBottom = 0
        setPadding(a.dp(16), a.dp(8), a.dp(16), a.dp(8))
        setOnClickListener { animate().scaleX(.96f).scaleY(.96f).setDuration(80).withEndAction { animate().scaleX(1f).scaleY(1f).setDuration(90).start(); action() }.start() }
    }
    addView(b, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, a.dp(54)).apply { bottomMargin = a.dp(9) })
}
fun Activity.open(target: Class<out Activity>) { startActivity(Intent(this, target)); overridePendingTransition(android.R.anim.fade_in, android.R.anim.fade_out) }
fun LinearLayout.addImage(res: Int, height: Int = 210) {
    val a = context as Activity
    val image = ImageView(a).apply { setImageResource(res); scaleType = ImageView.ScaleType.CENTER_CROP; contentDescription = a.getString(R.string.university_name) }
    addView(image, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, a.dp(height)))
}

