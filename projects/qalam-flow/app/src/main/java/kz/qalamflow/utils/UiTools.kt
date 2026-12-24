package kz.qalamflow.utils

import android.view.LayoutInflater
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.content.ContextWrapper
import androidx.fragment.app.Fragment
import androidx.navigation.NavOptions
import androidx.navigation.fragment.findNavController
import androidx.viewbinding.ViewBinding
import com.google.android.material.snackbar.Snackbar
import kz.qalamflow.MainActivity
import kz.qalamflow.R
import java.text.DateFormat
import java.util.Date
import java.util.Locale

abstract class BoundFragment<B : ViewBinding>(private val inflate: (LayoutInflater, ViewGroup?, Boolean) -> B) : Fragment() {
    private var holder: B? = null
    protected val binding: B get() = requireNotNull(holder)
    override fun onCreateView(inflater: LayoutInflater, container: ViewGroup?, savedInstanceState: android.os.Bundle?): View =
        inflate(inflater, container, false).also { holder = it }.root
    override fun onDestroyView() { holder = null; super.onDestroyView() }
}

fun Fragment.navigate(destination: Int, noteId: Long? = null) {
    val options = NavOptions.Builder()
    if ((activity as? MainActivity)?.animationsEnabled != false) options
        .setEnterAnim(R.anim.slide_in).setExitAnim(R.anim.fade_out)
        .setPopEnterAnim(R.anim.slide_in).setPopExitAnim(R.anim.fade_out)
    findNavController().navigate(destination, noteId?.let { android.os.Bundle().apply { putLong("noteId", it) } }, options.build())
}
fun View.snack(message: Int) {
    var owner = context
    while (owner is ContextWrapper && owner !is MainActivity) owner = owner.baseContext
    if (owner is MainActivity) owner.showMessage(message)
    else Snackbar.make(this, message, Snackbar.LENGTH_LONG).show()
}
fun View.appear(enabled: Boolean, delay: Long = 0) {
    if (!enabled || !android.animation.ValueAnimator.areAnimatorsEnabled()) return
    alpha = 0f; translationY = 14f * resources.displayMetrics.density
    animate().alpha(1f).translationY(0f).setStartDelay(delay).setDuration(320).start()
}
fun View.pop(enabled: Boolean) {
    if (!enabled || !android.animation.ValueAnimator.areAnimatorsEnabled()) return
    animate().scaleX(.8f).scaleY(.8f).setDuration(100).withEndAction {
        animate().scaleX(1f).scaleY(1f).setDuration(180).start()
    }.start()
}
fun View.pressEffect(enabled: () -> Boolean) {
    setOnTouchListener { v, event ->
        if (enabled() && android.animation.ValueAnimator.areAnimatorsEnabled()) when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> v.animate().scaleX(.98f).scaleY(.98f).setDuration(110).start()
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> v.animate().scaleX(1f).scaleY(1f).setDuration(160).start()
        }
        false
    }
}
fun dateLabel(time: Long): String = DateFormat.getDateInstance(DateFormat.MEDIUM, Locale.forLanguageTag("kk-KZ")).format(Date(time))
fun dateTimeLabel(time: Long): String = DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.SHORT, Locale.forLanguageTag("kk-KZ")).format(Date(time))
