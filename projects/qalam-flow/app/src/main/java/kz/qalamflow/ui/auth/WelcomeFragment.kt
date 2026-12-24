package kz.qalamflow.ui.auth

import android.animation.ValueAnimator
import android.os.Bundle
import android.view.View
import androidx.activity.OnBackPressedCallback
import androidx.fragment.app.activityViewModels
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import androidx.navigation.NavOptions
import androidx.navigation.fragment.findNavController
import kotlinx.coroutines.launch
import kz.qalamflow.R
import kz.qalamflow.databinding.FragmentWelcomeBinding
import kz.qalamflow.utils.BoundFragment
import kz.qalamflow.utils.MotionScene
import kz.qalamflow.utils.appear
import kz.qalamflow.utils.pressEffect
import kz.qalamflow.viewmodel.JournalViewModel

/** This destination is entered only by a successful fresh registration. */
class WelcomeFragment : BoundFragment<FragmentWelcomeBinding>(FragmentWelcomeBinding::inflate) {
    private val model: JournalViewModel by activityViewModels()
    private val motionEnabled get() = model.session.value.preferences.animations && ValueAnimator.areAnimatorsEnabled()
    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        model.session.value.user?.let { binding.welcomeTitle.text = getString(R.string.welcome_title, it.name) }
        binding.welcomeScene.appear(motionEnabled)
        binding.welcomeEyebrow.appear(motionEnabled, 150)
        binding.welcomeTitle.appear(motionEnabled, 230)
        binding.welcomeDescription.appear(motionEnabled, 330)
        binding.welcomeKindWords.appear(motionEnabled, 420)
        binding.welcomeContinue.appear(motionEnabled, 520)
        binding.welcomeContinue.pressEffect { motionEnabled }
        binding.welcomeContinue.setOnClickListener { openSpace() }
        requireActivity().onBackPressedDispatcher.addCallback(viewLifecycleOwner, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() = openSpace()
        })
        val motion = MotionScene(viewLifecycleOwner) { motionEnabled }
        motion.float(binding.welcomeIllustration, 7f, 5200)
        motion.breathe(binding.welcomeGlow, .035f, 6400)
        motion.float(binding.welcomeSparkle, 10f, 5500, 200)
        motion.float(binding.welcomeBadge, 4f, 4600, 500)
        viewLifecycleOwner.lifecycleScope.launch {
            viewLifecycleOwner.repeatOnLifecycle(Lifecycle.State.STARTED) {
                model.session.collect { session ->
                    session.user?.let { binding.welcomeTitle.text = getString(R.string.welcome_title, it.name) }
                    motion.refresh()
                }
            }
        }
    }

    private fun openSpace() {
        if (model.session.value.user == null || findNavController().currentDestination?.id != R.id.welcomeFragment) return
        binding.welcomeContinue.isEnabled = false
        val options = NavOptions.Builder().setPopUpTo(R.id.welcomeFragment, true)
        if (motionEnabled) options.setEnterAnim(R.anim.slide_in).setExitAnim(R.anim.fade_out)
        findNavController().navigate(R.id.homeFragment, null, options.build())
    }

    override fun onDestroyView() {
        listOf(binding.welcomeScene, binding.welcomeEyebrow, binding.welcomeTitle, binding.welcomeDescription,
            binding.welcomeKindWords, binding.welcomeContinue).forEach { it.animate().cancel() }
        super.onDestroyView()
    }
}
