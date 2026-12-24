package kz.qalamflow

import android.os.Bundle
import android.content.Intent
import androidx.activity.viewModels
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.isVisible
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import androidx.navigation.NavController
import androidx.navigation.NavOptions
import androidx.navigation.fragment.NavHostFragment
import kotlinx.coroutines.launch
import kz.qalamflow.databinding.ActivityMainBinding
import kz.qalamflow.utils.pop
import kz.qalamflow.utils.pressEffect
import kz.qalamflow.utils.snack
import kz.qalamflow.viewmodel.JournalViewModel
import com.google.android.material.snackbar.Snackbar

class MainActivity : AppCompatActivity() {
    private lateinit var binding: ActivityMainBinding
    private lateinit var nav: NavController
    val model: JournalViewModel by viewModels()
    val animationsEnabled get() = model.session.value.preferences.animations && android.animation.ValueAnimator.areAnimatorsEnabled()
    private val mainDestinations = setOf(R.id.homeFragment, R.id.favoritesFragment, R.id.statisticsFragment, R.id.profileFragment)
    private var pendingNote: Long? = null
    private var messageBar: Snackbar? = null
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        WindowCompat.getInsetsController(window, window.decorView).isAppearanceLightNavigationBars = true
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)
        ViewCompat.setOnApplyWindowInsetsListener(binding.root) { view, insets ->
            val system = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            val keyboard = insets.getInsets(WindowInsetsCompat.Type.ime())
            view.setPadding(system.left, system.top, system.right, maxOf(system.bottom, keyboard.bottom))
            WindowInsetsCompat.CONSUMED
        }
        nav = (supportFragmentManager.findFragmentById(R.id.navHost) as NavHostFragment).navController
        pendingNote = savedInstanceState?.getLong("pendingNote", -1)?.takeIf { it > 0 } ?: intent.getLongExtra("noteId", -1).takeIf { it > 0 }
        binding.bottomNav.setOnItemSelectedListener { item ->
            binding.bottomNav.findViewById<android.view.View>(item.itemId)?.pop(animationsEnabled)
            if (nav.currentDestination?.id != item.itemId) nav.navigate(item.itemId, null,
                options().setPopUpTo(R.id.homeFragment, false).setLaunchSingleTop(true).build())
            true
        }
        binding.addFab.pressEffect { animationsEnabled }
        binding.addFab.setOnClickListener {
            binding.addFab.pop(animationsEnabled)
            nav.navigate(R.id.editorFragment, null, options().build())
        }
        nav.addOnDestinationChangedListener { _, dest, _ ->
            messageBar?.dismiss(); messageBar = null
            binding.bottomNav.isVisible = dest.id in mainDestinations
            binding.addFab.isVisible = dest.id == R.id.homeFragment || dest.id == R.id.favoritesFragment
            if (binding.addFab.isVisible) binding.addFab.isExtended = true
            if (dest.id in mainDestinations && binding.bottomNav.selectedItemId != dest.id) binding.bottomNav.menu.findItem(dest.id).isChecked = true
            if (dest.id == R.id.homeFragment) binding.root.post { openPendingNote() }
        }
        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                launch { model.session.collect { session ->
                    if (!session.loaded || nav.currentDestination?.id == R.id.splashFragment) return@collect
                    if (session.user == null && nav.currentDestination?.id != R.id.authFragment) {
                        nav.navigate(R.id.authFragment, null, options().setPopUpTo(R.id.nav_graph, true).build())

                    }
                } }
                launch { model.errors.collect { binding.root.snack(it) } }
            }
        }
    }
    fun compactFab(compact: Boolean) {
        if (binding.addFab.isExtended == !compact) return
        if (animationsEnabled) { if (compact) binding.addFab.shrink() else binding.addFab.extend() }
        else binding.addFab.isExtended = !compact
    }
    fun showMessage(message: Int) {
        messageBar?.dismiss()
        messageBar = Snackbar.make(binding.root, message, Snackbar.LENGTH_LONG).apply {
            if (binding.addFab.isVisible) anchorView = binding.addFab
            else if (binding.bottomNav.isVisible) anchorView = binding.bottomNav
            show()
        }
    }
    private fun options() = NavOptions.Builder().apply {
        if (animationsEnabled) setEnterAnim(R.anim.slide_in).setExitAnim(R.anim.fade_out).setPopEnterAnim(R.anim.slide_in).setPopExitAnim(R.anim.fade_out)
    }
    private fun openPendingNote() {
        val id = pendingNote ?: return
        if (model.session.value.user == null || nav.currentDestination?.id !in mainDestinations) return
        pendingNote = null
        lifecycleScope.launch {
            if (runCatching { model.note(id) }.getOrNull() != null) nav.navigate(R.id.detailFragment, Bundle().apply { putLong("noteId", id) }, options().build())
        }
    }
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent); setIntent(intent)
        pendingNote = intent.getLongExtra("noteId", -1).takeIf { it > 0 }
        openPendingNote()
    }
    override fun onSaveInstanceState(outState: Bundle) { pendingNote?.let { outState.putLong("pendingNote", it) }; super.onSaveInstanceState(outState) }
}
