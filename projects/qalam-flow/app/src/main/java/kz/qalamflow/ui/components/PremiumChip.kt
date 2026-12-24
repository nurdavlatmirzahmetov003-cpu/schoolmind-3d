package kz.qalamflow.ui.components

import android.content.Context
import android.content.res.ColorStateList
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Shader
import androidx.core.content.ContextCompat
import com.google.android.material.chip.Chip
import kz.qalamflow.R

/** Native Chip behavior, text, icons and ripple over a soft selected gradient. */
class PremiumChip(context: Context) : Chip(context) {
    private val fill = Paint(Paint.ANTI_ALIAS_FLAG)
    private val bounds = RectF()
    private var selectedGradient: LinearGradient? = null
    init { chipBackgroundColor = ColorStateList.valueOf(Color.TRANSPARENT) }
    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        super.onSizeChanged(w, h, oldw, oldh)
        selectedGradient = LinearGradient(0f, 0f, w.toFloat(), h.toFloat(),
            ContextCompat.getColor(context, R.color.pastel_blue), ContextCompat.getColor(context, R.color.pastel_lavender), Shader.TileMode.CLAMP)
    }
    override fun draw(canvas: Canvas) {
        val inset = ((height - chipMinHeight) / 2f).coerceAtLeast(0f)
        bounds.set(0f, inset, width.toFloat(), height - inset)
        fill.shader = if (isChecked) selectedGradient else null
        fill.color = ContextCompat.getColor(context, R.color.surface)
        val radius = chipCornerRadius.takeIf { it > 0 } ?: 19f * resources.displayMetrics.density
        canvas.drawRoundRect(bounds, radius, radius, fill)
        super.draw(canvas)
    }
}
