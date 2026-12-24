package kz.ayu.guide

import android.animation.AnimatorSet
import android.animation.ObjectAnimator
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.widget.ImageView
import androidx.appcompat.app.AppCompatActivity
import androidx.constraintlayout.widget.ConstraintLayout

class SplashActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState); setContentView(R.layout.activity_splash)
        val root = findViewById<android.view.ViewGroup>(android.R.id.content).getChildAt(0) as ConstraintLayout
        root.addView(ParticlesView(this), 0, ConstraintLayout.LayoutParams(0, 0).apply { topToTop = ConstraintLayout.LayoutParams.PARENT_ID; bottomToBottom = ConstraintLayout.LayoutParams.PARENT_ID; startToStart = ConstraintLayout.LayoutParams.PARENT_ID; endToEnd = ConstraintLayout.LayoutParams.PARENT_ID })
        val logo = findViewById<ImageView>(R.id.logo)
        logo.cameraDistance = 8000 * resources.displayMetrics.density
        AnimatorSet().apply {
            playTogether(ObjectAnimator.ofFloat(logo, "alpha", 0f, 1f), ObjectAnimator.ofFloat(logo, "scaleX", .6f, 1f), ObjectAnimator.ofFloat(logo, "scaleY", .6f, 1f), ObjectAnimator.ofFloat(logo, "rotationY", -50f, 0f), ObjectAnimator.ofFloat(logo, "translationZ", 0f, 25f))
            duration = 1100; start()
        }
        Handler(Looper.getMainLooper()).postDelayed({ open(MainActivity::class.java); finish() }, 2300)
    }
}
