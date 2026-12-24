package kz.ayu.guide

import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.view.View
import kotlin.random.Random

class ParticlesView(context: Context) : View(context) {
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0x5538BDF8 }
    private val points = List(18) { Triple(Random.nextFloat(), Random.nextFloat(), Random.nextFloat() * 5f + 3f) }
    private var phase = 0f
    private val animator = ValueAnimator.ofFloat(0f, 1f).apply {
        duration = 6000; repeatCount = ValueAnimator.INFINITE
        addUpdateListener { phase = it.animatedValue as Float; invalidate() }
    }
    override fun onAttachedToWindow() { super.onAttachedToWindow(); animator.start() }
    override fun onDetachedFromWindow() { animator.cancel(); super.onDetachedFromWindow() }
    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        points.forEach { (x, y, r) -> canvas.drawCircle(x * width, ((y - phase * .08f + 1f) % 1f) * height, r * resources.displayMetrics.density, paint) }
    }
}
