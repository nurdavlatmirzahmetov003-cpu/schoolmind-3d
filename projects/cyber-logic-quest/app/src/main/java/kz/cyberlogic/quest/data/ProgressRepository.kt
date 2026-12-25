package kz.cyberlogic.quest.data

import android.content.Context
import android.util.Base64
import kz.cyberlogic.quest.model.PlayerState
import java.io.*

class ProgressRepository(context: Context) {
    private val preferences=context.getSharedPreferences("cyber_logic_v1",Context.MODE_PRIVATE)
    fun load(): PlayerState = runCatching {
        val encoded=preferences.getString("player",null) ?: return PlayerState()
        ObjectInputStream(ByteArrayInputStream(Base64.decode(encoded,Base64.NO_WRAP))).use { it.readObject() as PlayerState }
    }.getOrDefault(PlayerState())
    fun save(state: PlayerState) {
        val bytes=ByteArrayOutputStream()
        ObjectOutputStream(bytes).use { it.writeObject(state) }
        preferences.edit().putString("player",Base64.encodeToString(bytes.toByteArray(),Base64.NO_WRAP)).apply()
    }
}
