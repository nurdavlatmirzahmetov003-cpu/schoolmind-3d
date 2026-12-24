import Foundation
import Security
import CommonCrypto

enum PasswordSecurity {
    static let iterations: UInt32 = 210_000
    static func salt() throws -> Data {
        var bytes = [UInt8](repeating: 0, count: 16)
        guard SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes) == errSecSuccess else {
            throw JournalError.message("Қауіпсіз кілт жасау мүмкін емес.")
        }
        return Data(bytes)
    }
    static func hash(_ password: String, salt: Data) throws -> Data {
        let passwordBytes = Array(password.utf8)
        var result = [UInt8](repeating: 0, count: 32)
        let status = passwordBytes.withUnsafeBytes { passwordBuffer in
            salt.withUnsafeBytes { saltBuffer in
                CCKeyDerivationPBKDF(CCPBKDFAlgorithm(kCCPBKDF2),
                    passwordBuffer.bindMemory(to: Int8.self).baseAddress, passwordBytes.count,
                    saltBuffer.bindMemory(to: UInt8.self).baseAddress, salt.count,
                    CCPseudoRandomAlgorithm(kCCPRFHmacAlgSHA256), iterations, &result, 32)
            }
        }
        guard status == kCCSuccess else { throw JournalError.message("Құпиясөзді өңдеу мүмкін емес.") }
        return Data(result)
    }
    static func equal(_ lhs: Data, _ rhs: Data) -> Bool {
        guard lhs.count == rhs.count else { return false }
        var difference: UInt8 = 0
        for (a,b) in zip(lhs,rhs) { difference |= a ^ b }
        return difference == 0
    }
}

enum SessionKeychain {
    private static let service = "kz.qalamflow.ios.session"
    private static var query: [String: Any] { [kSecClass as String:kSecClassGenericPassword,
        kSecAttrService as String:service, kSecAttrAccount as String:"active-user"] }
    static func read() -> UUID? {
        var request = query; request[kSecReturnData as String] = true; request[kSecMatchLimit as String] = kSecMatchLimitOne
        var result: CFTypeRef?
        guard SecItemCopyMatching(request as CFDictionary, &result) == errSecSuccess,
              let data = result as? Data, let text = String(data:data,encoding:.utf8) else { return nil }
        return UUID(uuidString:text)
    }
    static func write(_ id: UUID) throws {
        let data = Data(id.uuidString.utf8)
        let update = SecItemUpdate(query as CFDictionary, [kSecValueData as String:data] as CFDictionary)
        if update == errSecSuccess { return }
        guard update == errSecItemNotFound else { throw JournalError.message("Сессияны сақтау мүмкін емес.") }
        var item = query; item[kSecValueData as String] = data
        item[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
        guard SecItemAdd(item as CFDictionary,nil) == errSecSuccess else { throw JournalError.message("Keychain сессиясы сақталмады.") }
    }
    static func clear() { SecItemDelete(query as CFDictionary) }
}
