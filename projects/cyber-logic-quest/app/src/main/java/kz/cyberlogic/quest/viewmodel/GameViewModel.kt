package kz.cyberlogic.quest.viewmodel

import android.app.Application
import androidx.compose.runtime.*
import androidx.lifecycle.AndroidViewModel
import kz.cyberlogic.quest.data.ProgressRepository
import kz.cyberlogic.quest.domain.GameEngine
import kz.cyberlogic.quest.model.PlayerState

class GameViewModel(application: Application): AndroidViewModel(application) {
    private val repository=ProgressRepository(application)
    var state by mutableStateOf(repository.load()); private set
    private fun update(next: PlayerState) { state=next; repository.save(next) }
    fun register(name: String) = update(state.copy(playerName=name.trim().take(32).ifBlank { "Қонақ" }))
    fun introDone() = update(state.copy(introSeen=true))
    fun start(level: Int, branch: String="", challenge: Boolean=false) = update(GameEngine.start(state,level,branch,challenge))
    fun answer(values: List<String>) = update(GameEngine.answer(state,values))
    fun hint() = update(GameEngine.hint(state))
    fun retry() = update(GameEngine.retry(state))
    fun next() = update(GameEngine.next(state))
    fun tick() { val next=GameEngine.expire(state); if(next!=state) update(next) }
    fun reflect(values: List<String>) = update(state.copy(reflection=values))
    fun settings(sound: Boolean=state.sound, animations: Boolean=state.animations) = update(state.copy(sound=sound,animations=animations))
    fun rename(name: String) = register(name)
    fun reset() = update(PlayerState())
}
