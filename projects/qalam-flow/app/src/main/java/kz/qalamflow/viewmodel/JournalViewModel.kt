package kz.qalamflow.viewmodel

import android.app.Application
import android.database.sqlite.SQLiteConstraintException
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*
import kz.qalamflow.QalamApp
import kz.qalamflow.R
import kz.qalamflow.data.local.entity.NoteEntity
import kz.qalamflow.data.local.entity.UserEntity
import kz.qalamflow.utils.AppPreferences
import kz.qalamflow.utils.PasswordHasher
import java.util.Locale

data class SessionState(val loaded: Boolean = false, val user: UserEntity? = null, val preferences: AppPreferences = AppPreferences())
data class NoteFilter(val query: String = "", val category: String = "", val favorites: Boolean = false, val sort: Int = 0)

@OptIn(ExperimentalCoroutinesApi::class)
class JournalViewModel(application: Application) : AndroidViewModel(application) {
    private val app = application as QalamApp
    private val repository = app.repository
    private val _session = MutableStateFlow(SessionState())
    val session = _session.asStateFlow()
    val filter = MutableStateFlow(NoteFilter())
    private val _error = MutableSharedFlow<Int>(extraBufferCapacity = 8)
    val errors = _error.asSharedFlow()
    val allNotes = session.map { it.user?.id }.distinctUntilChanged().flatMapLatest { id ->
        if (id == null) flowOf(emptyList()) else repository.notesByUser(id)
    }.catch { error ->
        if (error is CancellationException) throw error
        _error.emit(R.string.operation_error); emit(emptyList())
    }.stateIn(viewModelScope, SharingStarted.Eagerly, emptyList())
    val visibleNotes = combine(session.map { it.user?.id }.distinctUntilChanged(), filter) { id, f -> id to f }
        .flatMapLatest { (id, f) ->
            if (id == null) flowOf(emptyList()) else repository.search(id, f.query, f.category, f.favorites).map { notes ->
                val comparator = when (f.sort) {
                    1 -> compareBy<NoteEntity> { it.createdAt }
                    2 -> compareBy { it.title.lowercase(Locale.ROOT) }
                    3 -> compareByDescending { it.title.lowercase(Locale.ROOT) }
                    else -> compareByDescending { it.createdAt }
                }
                notes.sortedWith(compareByDescending<NoteEntity> { it.isPinned }.then(comparator))
            }
        }.catch { error ->
            if (error is CancellationException) throw error
            _error.emit(R.string.operation_error); emit(emptyList())
        }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    init {
        viewModelScope.launch {
            app.session.preferences.collect { prefs ->
                val user = try { withContext(Dispatchers.IO) { prefs.userId?.let { repository.users.findById(it) } } }
                    catch (e: CancellationException) { throw e }
                    catch (_: Exception) { _error.emit(R.string.operation_error); null }
                _session.value = SessionState(true, user, prefs)
                withContext(Dispatchers.IO) { runCatching { app.reminders.reconcile(app, user?.id, prefs.notifications) } }
            }
        }
    }
    suspend fun authenticate(register: Boolean, name: String, username: String, password: String): Int? = withContext(Dispatchers.IO) {
        try {
            val normalized = username.trim().lowercase(Locale.ROOT)
            val user = if (register) {
                if (repository.users.findByUsername(normalized) != null) return@withContext R.string.username_exists
                val salt = PasswordHasher.salt()
                val entity = UserEntity(name = name.trim(), username = normalized, passwordHash = PasswordHasher.hash(password, salt), passwordSalt = salt)
                entity.copy(id = repository.register(entity))
            } else {
                val entity = repository.users.findByUsername(normalized) ?: return@withContext R.string.invalid_credentials
                if (!PasswordHasher.verify(password, entity.passwordSalt, entity.passwordHash)) return@withContext R.string.invalid_credentials
                entity
            }
            app.session.setUser(user.id)
            null
        } catch (e: CancellationException) { throw e }
        catch (e: SQLiteConstraintException) { R.string.username_exists }
        catch (e: Exception) { R.string.operation_error }
    }
    suspend fun note(id: Long): NoteEntity? = withContext(Dispatchers.IO) {
        session.value.user?.id?.let { repository.notes.getNote(id, it) }
    }
    suspend fun save(note: NoteEntity): NoteEntity = withContext(Dispatchers.IO) {
        val userId = requireNotNull(session.value.user?.id)
        val saved = repository.saveNote(note, userId)
        app.reminders.cancel(saved.id)
        if (session.value.preferences.notifications) app.reminders.schedule(saved)
        saved
    }
    suspend fun delete(id: Long) = withContext(Dispatchers.IO) {
        repository.deleteNote(id, requireNotNull(session.value.user?.id))
        app.reminders.cancel(id)
    }
    fun favorite(id: Long) = mutate { repository.notes.toggleFavorite(id, requireNotNull(session.value.user?.id), System.currentTimeMillis()) }
    fun pin(id: Long) = mutate { repository.notes.togglePin(id, requireNotNull(session.value.user?.id), System.currentTimeMillis()) }
    fun logout() = mutate {
        app.session.setUser(null)
        app.getSystemService(android.app.NotificationManager::class.java).cancelAll()
    }
    fun notifications(enabled: Boolean) = mutate {
        app.session.setNotifications(enabled)
        if (!enabled) app.getSystemService(android.app.NotificationManager::class.java).cancelAll()
    }
    fun animations(enabled: Boolean) = mutate { app.session.setAnimations(enabled) }
    private fun mutate(action: suspend () -> Unit) { viewModelScope.launch {
        try { withContext(Dispatchers.IO) { action() } }
        catch (e: CancellationException) { throw e }
        catch (e: Exception) { _error.emit(R.string.operation_error) }
    } }
}
