package kz.qalamflow.utils

import android.animation.ObjectAnimator
import android.animation.ValueAnimator
import android.view.View
import android.view.animation.AccelerateDecelerateInterpolator
import android.widget.TextView
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleOwner
import kz.qalamflow.R

/** Slow visual motion pauses with the screen and releases all views on destruction. */
class MotionScene(private val owner: LifecycleOwner, private val enabled: () -> Boolean) : DefaultLifecycleObserver {
    private val animators = mutableListOf<ObjectAnimator>()
    init { owner.lifecycle.addObserver(this) }
    fun float(view: View, amplitudeDp: Float = 7f, periodMs: Long = 4400L, delayMs: Long = 0L) {
        val amplitude = amplitudeDp * view.resources.displayMetrics.density
        add(ObjectAnimator.ofFloat(view, View.TRANSLATION_Y, 0f, -amplitude, 0f), periodMs, delayMs)
    }
    fun breathe(view: View, amount: Float = .015f, periodMs: Long = 5200L, delayMs: Long = 0L) {
        add(ObjectAnimator.ofFloat(view, View.SCALE_X, 1f, 1f + amount, 1f), periodMs, delayMs)
        add(ObjectAnimator.ofFloat(view, View.SCALE_Y, 1f, 1f + amount, 1f), periodMs, delayMs)
    }
    private fun add(animator: ObjectAnimator, period: Long, delay: Long) {
        animator.duration = period; animator.startDelay = delay; animator.repeatCount = ValueAnimator.INFINITE
        animator.interpolator = AccelerateDecelerateInterpolator()
        animators += animator
        if (owner.lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED) && enabled() && ValueAnimator.areAnimatorsEnabled()) animator.start()
    }
    fun refresh() {
        if (!enabled() || !ValueAnimator.areAnimatorsEnabled()) animators.forEach { it.cancel(); reset(it) }
        else if (owner.lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED)) animators.filter { !it.isStarted }.forEach { it.start() }
    }
    private fun reset(animator: ObjectAnimator) {
        (animator.target as? View)?.let { view ->
            when (animator.propertyName) { "translationY" -> view.translationY = 0f; "scaleX" -> view.scaleX = 1f; "scaleY" -> view.scaleY = 1f }
        }
    }
    override fun onResume(owner: LifecycleOwner) = refresh()
    override fun onPause(owner: LifecycleOwner) { animators.forEach { it.cancel(); reset(it) } }
    override fun onDestroy(owner: LifecycleOwner) {
        animators.forEach { it.cancel(); it.setTarget(null) }; animators.clear(); owner.lifecycle.removeObserver(this)
    }
}

/** Animate only a changed total; repeated Room emissions never restart the counter. */
fun TextView.countTo(target: Int, enabled: Boolean) {
    if (getTag(R.id.motion_target) == target) {
        if (!enabled) { (getTag(R.id.motion_count) as? ValueAnimator)?.cancel(); text = target.toString() }
        return
    }
    (getTag(R.id.motion_count) as? ValueAnimator)?.cancel()
    setTag(R.id.motion_target, target)
    val from = text.toString().toIntOrNull() ?: 0
    if (!enabled || !ValueAnimator.areAnimatorsEnabled() || from == target) { text = target.toString(); return }
    val counter = ValueAnimator.ofInt(from, target).apply {
        duration = 500; interpolator = AccelerateDecelerateInterpolator()
        addUpdateListener { text = it.animatedValue.toString() }
    }
    setTag(R.id.motion_count, counter)
    if (!isAttachedToWindow) { text = target.toString(); return }
    val attachment = object : View.OnAttachStateChangeListener {
        override fun onViewAttachedToWindow(v: View) = Unit
        override fun onViewDetachedFromWindow(v: View) { counter.cancel(); removeOnAttachStateChangeListener(this) }
    }
    addOnAttachStateChangeListener(attachment)
    counter.addListener(object : android.animation.AnimatorListenerAdapter() {
        override fun onAnimationEnd(animation: android.animation.Animator) {
            removeOnAttachStateChangeListener(attachment)
            if (getTag(R.id.motion_count) === counter) setTag(R.id.motion_count, null)
        }
    })
    counter.start()
}
