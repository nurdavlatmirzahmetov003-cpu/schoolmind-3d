package com.example.studentdigitalprofile;

import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

final class PasswordHash {
    static byte[] salt() { byte[] value = new byte[24]; new SecureRandom().nextBytes(value); return value; }
    static byte[] derive(String password, byte[] salt) throws GeneralSecurityException {
        PBEKeySpec spec = new PBEKeySpec(password.toCharArray(), salt, 210000, 256);
        try { return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA1").generateSecret(spec).getEncoded(); }
        finally { spec.clearPassword(); }
    }
    static boolean matches(String password, byte[] salt, byte[] hash) throws GeneralSecurityException {
        return MessageDigest.isEqual(derive(password, salt), hash);
    }
}
