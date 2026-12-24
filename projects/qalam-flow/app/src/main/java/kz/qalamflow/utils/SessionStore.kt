package kz.qalamflow.utils

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import androidx.datastore.preferences.core.*
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.*
import java.io.IOException
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

private val Context.preferences by preferencesDataStore("qalamflow_preferences")
data class AppPreferences(val userId: Long? = null, val notifications: Boolean = true, val animations: Boolean = true)

class SessionStore(private val context: Context) {
    private val sessionKey = stringPreferencesKey("encrypted_session")
    private val notificationKey = booleanPreferencesKey("notifications")
    private val animationKey = booleanPreferencesKey("animations")
    val preferences: Flow<AppPreferences> = context.preferences.data.catch {
        if (it is IOException) emit(emptyPreferences()) else throw it
    }.map { prefs -> AppPreferences(
        prefs[sessionKey]?.let { runCatching { decrypt(it).toLong() }.getOrNull() },
        prefs[notificationKey] ?: true, prefs[animationKey] ?: true
    ) }
    suspend fun setUser(id: Long?) { context.preferences.edit {
        if (id == null) it.remove(sessionKey) else it[sessionKey] = encrypt(id.toString())
    } }
    suspend fun setNotifications(enabled: Boolean) { context.preferences.edit { it[notificationKey] = enabled } }
    suspend fun setAnimations(enabled: Boolean) { context.preferences.edit { it[animationKey] = enabled } }
    private fun key(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey("qalamflow_session_v1", null) as? SecretKey)?.let { return it }
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").apply {
            init(KeyGenParameterSpec.Builder("qalamflow_session_v1", KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build())
        }.generateKey()
    }
    private fun encrypt(value: String): String {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.ENCRYPT_MODE, key()) }
        return Base64.encodeToString(cipher.iv + cipher.doFinal(value.toByteArray(Charsets.UTF_8)), Base64.NO_WRAP)
    }
    private fun decrypt(value: String): String {
        val bytes = Base64.decode(value, Base64.NO_WRAP)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, bytes.copyOfRange(0, 12))) }
        return String(cipher.doFinal(bytes.copyOfRange(12, bytes.size)), Charsets.UTF_8)
    }
}
