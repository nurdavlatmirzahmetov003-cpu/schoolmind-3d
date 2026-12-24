package kz.qalamflow.ui.auth

import android.animation.ValueAnimator
import android.os.Bundle
import android.os.SystemClock
import android.view.View
import androidx.fragment.app.activityViewModels
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import androidx.navigation.NavOptions
import androidx.navigation.fragment.findNavController
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kz.qalamflow.R
import kz.qalamflow.databinding.FragmentSplashBinding
import kz.qalamflow.utils.BoundFragment
import kz.qalamflow.utils.MotionScene
import kz.qalamflow.utils.appear
import kz.qalamflow.viewmodel.JournalViewModel

class SplashFragment : BoundFragment<FragmentSplashBinding>(FragmentSplashBinding::inflate) {
    private val model: JournalViewModel by activityViewModels()
    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        val openedAt = SystemClock.uptimeMillis()
        val motion = MotionScene(viewLifecycleOwner) { model.session.value.preferences.animations }
        motion.float(binding.particleOne, 11f, 4200)
        motion.float(binding.particleTwo, 8f, 4800, 220)
        motion.float(binding.particleThree, 7f, 5200, 600)
        motion.breathe(binding.halo, .04f, 5600)
        viewLifecycleOwner.lifecycleScope.launch {
            viewLifecycleOwner.repeatOnLifecycle(Lifecycle.State.STARTED) {
                val state = model.session.first { it.loaded }
                val animated = state.preferences.animations && ValueAnimator.areAnimatorsEnabled()
                motion.refresh()
                if (animated) {
                    binding.root.alpha = 0f
                    binding.root.animate().alpha(1f).setDuration(460).start()
                    binding.logo.alpha = 0f
                    binding.logo.scaleX = .7f
                    binding.logo.scaleY = .7f
                    binding.logo.animate().alpha(1f).scaleX(1f).scaleY(1f).setDuration(620).start()
                    binding.brand.appear(true, 230)
                    binding.tagline.appear(true, 380)
                    binding.caption.appear(true, 650)
                }
                val minimumDuration = if (animated) 1750L else 100L
                delay((minimumDuration - (SystemClock.uptimeMillis() - openedAt)).coerceAtLeast(0L))
                if (findNavController().currentDestination?.id == R.id.splashFragment) {
                    val options = NavOptions.Builder().setPopUpTo(R.id.splashFragment, true)
                    if (animated) options.setEnterAnim(R.anim.slide_in).setExitAnim(R.anim.fade_out)
                    findNavController().navigate(if (state.user == null) R.id.authFragment else R.id.homeFragment, null, options.build())
                }
            }
        }
    }

    override fun onDestroyView() {
        listOf(binding.root, binding.logo, binding.brand, binding.tagline, binding.caption).forEach { it.animate().cancel() }
        super.onDestroyView()
    }
}
