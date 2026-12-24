package kz.qalamflow.ui.auth

import android.animation.ArgbEvaluator
import android.animation.ValueAnimator
import android.content.Context
import android.os.Bundle
import android.transition.AutoTransition
import android.transition.TransitionManager
import android.view.MotionEvent
import android.view.View
import android.view.ViewTreeObserver
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import androidx.core.content.ContextCompat
import androidx.core.view.isVisible
import androidx.fragment.app.activityViewModels
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import androidx.navigation.NavOptions
import androidx.navigation.fragment.findNavController
import com.google.android.material.textfield.TextInputLayout
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kz.qalamflow.R
import kz.qalamflow.databinding.FragmentAuthBinding
import kz.qalamflow.utils.BoundFragment
import kz.qalamflow.utils.MotionScene
import kz.qalamflow.utils.appear
import kz.qalamflow.utils.pop
import kz.qalamflow.utils.pressEffect
import kz.qalamflow.utils.snack
import kz.qalamflow.viewmodel.JournalViewModel

class AuthFragment : BoundFragment<FragmentAuthBinding>(FragmentAuthBinding::inflate) {
    private val model: JournalViewModel by activityViewModels()
    private var register = false
    private var pendingRoute = 0
    private var routing = false
    private var busy = false
    private var focusListener: ViewTreeObserver.OnGlobalFocusChangeListener? = null
    private val strokeAnimations = mutableListOf<ValueAnimator>()
    private val motionEnabled get() = model.session.value.preferences.animations && ValueAnimator.areAnimatorsEnabled()

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        register = savedInstanceState?.getBoolean("register") ?: false
        pendingRoute = savedInstanceState?.getInt("pendingRoute") ?: 0
        routing = false
        busy = false
        binding.authTabs.check(if (register) R.id.registerTab else R.id.loginTab)
        updateForm()
        binding.password.isSaveEnabled = false
        binding.confirmation.isSaveEnabled = false
        binding.authTabs.addOnButtonCheckedListener { _, id, checked ->
            if (checked && register != (id == R.id.registerTab)) {
                register = id == R.id.registerTab
                if (motionEnabled) TransitionManager.beginDelayedTransition(binding.authCard, AutoTransition().setDuration(220))
                updateForm()
                binding.authHeading.appear(motionEnabled)
                binding.authSubtitle.appear(motionEnabled, 50)
            }
        }
        binding.submit.setOnClickListener { submit() }
        binding.password.setOnEditorActionListener { _, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_DONE && !register) { submit(); true } else false
        }
        binding.confirmation.setOnEditorActionListener { _, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_DONE) { submit(); true } else false
        }
        binding.authScene.appear(motionEnabled)
        binding.authHeading.appear(motionEnabled, 80)
        binding.authSubtitle.appear(motionEnabled, 130)
        binding.authCard.appear(motionEnabled, 180)
        binding.submit.pressEffect { motionEnabled }
        val motion = MotionScene(viewLifecycleOwner) { motionEnabled }
        motion.float(binding.illustration, 5f, 4800)
        motion.breathe(binding.authGlow, .025f, 5800)
        motion.float(binding.sparkleOne, 8f, 5600, 400)
        motion.float(binding.cloudHint, 4f, 5200, 700)
        installInputMotion()
        viewLifecycleOwner.lifecycleScope.launch {
            viewLifecycleOwner.repeatOnLifecycle(Lifecycle.State.STARTED) {
                model.session.collect { session ->
                    motion.refresh()
                    if (session.loaded && session.user != null && !routing &&
                        findNavController().currentDestination?.id == R.id.authFragment) {
                        routing = true
                        try { completeAuthentication(pendingRoute == 2) } finally { routing = false }
                    }
                }
            }
        }
    }

    private fun updateForm() {
        binding.nameLayout.isVisible = register
        binding.confirmationLayout.isVisible = register
        binding.passwordHint.isVisible = register
        binding.authHeading.setText(if (register) R.string.auth_register_heading else R.string.auth_login_heading)
        binding.authSubtitle.setText(if (register) R.string.auth_register_subtitle else R.string.auth_login_subtitle)
        binding.formTitle.setText(if (register) R.string.auth_register_form else R.string.auth_login_form)
        binding.submit.setText(if (register) R.string.register else R.string.login)
        binding.password.imeOptions = if (register) EditorInfo.IME_ACTION_NEXT else EditorInfo.IME_ACTION_DONE
        listOf(binding.nameLayout, binding.usernameLayout, binding.passwordLayout, binding.confirmationLayout).forEach { it.error = null }
    }

    private fun submit() {
        if (busy || routing) return
        val name = binding.name.text.toString().trim()
        val username = binding.username.text.toString().trim()
        val password = binding.password.text.toString()
        updateForm()
        var valid = true
        fun error(layout: TextInputLayout, message: Int) { layout.error = getString(message); valid = false }
        if (register && name.isBlank()) error(binding.nameLayout, R.string.name_required)
        if (username.isBlank()) error(binding.usernameLayout, R.string.username_required)
        else if (register && !username.matches(Regex("[\\p{L}\\p{N}_.]{3,30}"))) error(binding.usernameLayout, R.string.username_invalid)
        if (password.isEmpty()) error(binding.passwordLayout, R.string.password_required)
        else if (register && password.length < 8) error(binding.passwordLayout, R.string.password_short)
        if (register && password != binding.confirmation.text.toString()) error(binding.confirmationLayout, R.string.password_mismatch)
        if (!valid) return
        val registering = register
        pendingRoute = if (registering) 2 else 1
        busy = true
        binding.submit.isEnabled = false
        binding.progress.isVisible = true
        binding.loginTab.isEnabled = false
        binding.registerTab.isEnabled = false
        hideKeyboard()
        viewLifecycleOwner.lifecycleScope.launch {
            val error = model.authenticate(registering, name, username, password)
            busy = false
            binding.progress.isVisible = false
            if (error != null) {
                pendingRoute = 0
                binding.submit.isEnabled = true
                binding.loginTab.isEnabled = true
                binding.registerTab.isEnabled = true
                when (error) {
                    R.string.username_exists -> binding.usernameLayout.error = getString(error)
                    R.string.invalid_credentials -> binding.passwordLayout.error = getString(error)
                    else -> binding.root.snack(error)
                }
            }
        }
    }

    private suspend fun completeAuthentication(firstWelcome: Boolean) {
        hideKeyboard()
        binding.submit.isEnabled = false
        binding.loginTab.isEnabled = false
        binding.registerTab.isEnabled = false
        binding.progress.isVisible = false
        binding.successTitle.setText(if (firstWelcome) R.string.auth_register_success else R.string.auth_login_success)
        binding.successCard.isVisible = true
        binding.successCard.announceForAccessibility(binding.successTitle.text)
        if (motionEnabled) {
            binding.authScroll.animate().alpha(.22f).setDuration(220).start()
            binding.successCard.scaleX = .94f
            binding.successCard.scaleY = .94f
            binding.successCard.alpha = 0f
            binding.successCard.animate().alpha(1f).scaleX(1f).scaleY(1f).setDuration(330).start()
            binding.successCheck.pop(true)
        } else binding.authScroll.alpha = .22f
        delay(if (motionEnabled) 720 else 200)
        if (findNavController().currentDestination?.id != R.id.authFragment) return
        val options = NavOptions.Builder().setPopUpTo(R.id.authFragment, true)
        if (motionEnabled) options.setEnterAnim(R.anim.slide_in).setExitAnim(R.anim.fade_out)
        findNavController().navigate(if (firstWelcome) R.id.welcomeFragment else R.id.homeFragment, null, options.build())
        pendingRoute = 0
    }

    private fun hideKeyboard() {
        (requireContext().getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager)
            .hideSoftInputFromWindow(binding.root.windowToken, 0)
        binding.root.clearFocus()
    }

    private fun installInputMotion() {
        val inputs = listOf(binding.nameLayout, binding.usernameLayout, binding.passwordLayout, binding.confirmationLayout)
        val primary = ContextCompat.getColor(requireContext(), R.color.primary)
        val line = ContextCompat.getColor(requireContext(), R.color.line)
        focusListener = ViewTreeObserver.OnGlobalFocusChangeListener { _, focused ->
            if (motionEnabled) inputs.firstOrNull { it.editText === focused }?.let { input ->
                val animator = ValueAnimator.ofObject(ArgbEvaluator(), line, primary).apply {
                    duration = 190
                    addUpdateListener { input.boxStrokeColor = it.animatedValue as Int }
                }
                strokeAnimations.removeAll { !it.isRunning }
                strokeAnimations += animator
                animator.start()
            }
        }.also { binding.root.viewTreeObserver.addOnGlobalFocusChangeListener(it) }
        listOf(binding.passwordLayout, binding.confirmationLayout).forEach { input ->
            input.findViewById<View>(com.google.android.material.R.id.text_input_end_icon)?.setOnTouchListener { icon, event ->
                if (event.actionMasked == MotionEvent.ACTION_UP && motionEnabled) {
                    icon.pop(true)
                    input.editText?.animate()?.alpha(.68f)?.setDuration(90)?.withEndAction {
                        input.editText?.animate()?.alpha(1f)?.setDuration(130)?.start()
                    }?.start()
                }
                false
            }
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        outState.putBoolean("register", register)
        outState.putInt("pendingRoute", pendingRoute)
        super.onSaveInstanceState(outState)
    }

    override fun onDestroyView() {
        focusListener?.let { if (binding.root.viewTreeObserver.isAlive) binding.root.viewTreeObserver.removeOnGlobalFocusChangeListener(it) }
        focusListener = null
        strokeAnimations.forEach { it.cancel() }
        strokeAnimations.clear()
        binding.authScroll.animate().cancel()
        binding.successCard.animate().cancel()
        binding.successCheck.animate().cancel()
        super.onDestroyView()
    }
}
