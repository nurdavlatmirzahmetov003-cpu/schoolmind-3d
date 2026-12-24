package kz.qalamflow.utils

import java.security.MessageDigest
import java.security.SecureRandom
import java.util.Base64
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

object PasswordHasher {
    private const val ITERATIONS = 210_000
    fun salt(): String = Base64.getEncoder().encodeToString(ByteArray(16).also { SecureRandom().nextBytes(it) })
    fun hash(password: String, salt: String, iterations: Int = ITERATIONS): String {
        val spec = PBEKeySpec(password.toCharArray(), Base64.getDecoder().decode(salt), iterations, 256)
        return try {
            val bytes = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded
            "$iterations:" + Base64.getEncoder().encodeToString(bytes)
        } finally { spec.clearPassword() }
    }
    fun verify(password: String, salt: String, storedHash: String): Boolean = runCatching {
        val count = storedHash.substringBefore(':').toInt().coerceIn(100_000, 1_000_000)
        MessageDigest.isEqual(hash(password, salt, count).toByteArray(), storedHash.toByteArray())
    }.getOrDefault(false)
}
