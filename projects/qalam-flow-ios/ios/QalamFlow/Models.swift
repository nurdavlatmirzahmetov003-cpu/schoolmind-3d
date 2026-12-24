import Foundation
import SwiftData

@Model final class JournalUser {
    @Attribute(.unique) var id: UUID
    @Attribute(.unique) var username: String
    var name: String
    var passwordHash: Data
    var passwordSalt: Data
    var createdAt: Date
    init(name: String, username: String, hash: Data, salt: Data) {
        id = UUID(); self.name = name; self.username = username
        passwordHash = hash; passwordSalt = salt; createdAt = .now
    }
}

@Model final class JournalNote {
    @Attribute(.unique) var id: UUID
    var userID: UUID
    var title: String
    var content: String
    var category: String
    var color: String
    var mood: String?
    var isFavorite: Bool
    var isPinned: Bool
    var createdAt: Date
    var updatedAt: Date
    var reminderTime: Date?
    init(userID: UUID, draft: NoteDraft) {
        id = draft.id; self.userID = userID; title = draft.title; content = draft.content
        category = draft.category; color = draft.color; mood = draft.mood
        isFavorite = draft.isFavorite; isPinned = draft.isPinned
        createdAt = draft.createdAt; updatedAt = .now; reminderTime = draft.reminderTime
    }
}

struct NoteDraft: Equatable, Identifiable {
    var id = UUID()
    var title = ""
    var content = ""
    var category = "personal"
    var color = "lavender"
    var mood: String?
    var isFavorite = false
    var isPinned = false
    var createdAt = Date.now
    var reminderTime: Date?
    init() {}
    init(_ note: JournalNote) {
        id = note.id; title = note.title; content = note.content; category = note.category
        color = note.color; mood = note.mood; isFavorite = note.isFavorite
        isPinned = note.isPinned; createdAt = note.createdAt; reminderTime = note.reminderTime
    }
    func validated(now: Date = .now) throws -> NoteDraft {
        var result = self
        result.title = title.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !result.title.isEmpty else { throw JournalError.message("Жазбаның тақырыбын енгізіңіз.") }
        guard result.title.utf16.count <= 120, content.utf16.count <= 100_000 else {
            throw JournalError.message("Тақырып 120, мәтін 100 000 таңбадан аспауы керек.")
        }
        guard reminderTime == nil || reminderTime! > now else {
            throw JournalError.message("Еске салу үшін болашақ уақытты таңдаңыз.")
        }
        return result
    }
}

enum JournalError: LocalizedError {
    case message(String)
    var errorDescription: String? { if case .message(let text) = self { return text }; return nil }
}

enum JournalOptions {
    static let categories: [(String, String)] = [("personal","Жеке"),("study","Оқу"),("work","Жұмыс"),("idea","Идея"),("important","Маңызды"),("plan","Жоспар")]
    static let colors = ["lavender","blue","mint","yellow","pink","peach"]
    static let moods: [(String, String, String)] = [("good","😊","Жақсы"),("calm","😌","Тыныш"),("motivated","🔥","Мотивация"),("thinking","🤔","Ойланудамын"),("tired","😴","Шаршадым"),("happy","❤️","Қуанышты")]
    static func category(_ key: String) -> String { categories.first { $0.0 == key }?.1 ?? "Жеке" }
    static func mood(_ key: String?) -> String { moods.first { $0.0 == key }?.1 ?? "✧" }
    static func words(_ text: String) -> Int { text.split(whereSeparator: \.isWhitespace).count }
    static func weekStart(_ now: Date = .now) -> Date {
        var calendar = Calendar.current; calendar.firstWeekday = 2
        return calendar.dateInterval(of: .weekOfYear, for: now)?.start ?? calendar.startOfDay(for: now)
    }
    static func normalize(_ username: String) -> String {
        username.trimmingCharacters(in: .whitespacesAndNewlines).lowercased(with: Locale(identifier: "kk_KZ"))
    }
}

struct PortableNote: Codable {
    var id: UUID
    var title: String
    var content: String
    var category: String
    var color: String
    var mood: String?
    var isFavorite: Bool
    var isPinned: Bool
    var createdAt: Date
    var updatedAt: Date
    var reminderTime: Date?
    init(_ note: JournalNote) {
        id = note.id; title = note.title; content = note.content; category = note.category
        color = note.color; mood = note.mood; isFavorite = note.isFavorite; isPinned = note.isPinned
        createdAt = note.createdAt; updatedAt = note.updatedAt; reminderTime = note.reminderTime
    }
}
struct PortableJournal: Codable {
    var format = "qalamflow-notes"
    var version = 1
    var exportedAt = Date.now
    var notes: [PortableNote]
    static func encoder() -> JSONEncoder {
        let encoder = JSONEncoder(); encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
        encoder.dateEncodingStrategy = .custom { date, encoder in
            var container = encoder.singleValueContainer()
            let formatter = ISO8601DateFormatter(); formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
            try container.encode(formatter.string(from: date))
        }; return encoder
    }
    static func decoder() -> JSONDecoder {
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .custom { decoder in
            let container = try decoder.singleValueContainer()
            if let milliseconds = try? container.decode(Double.self) { return Date(timeIntervalSince1970: milliseconds / 1000) }
            let string = try container.decode(String.self)
            let formatter = ISO8601DateFormatter(); formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
            if let date = formatter.date(from: string) { return date }
            formatter.formatOptions = [.withInternetDateTime]
            guard let date = formatter.date(from: string) else { throw JournalError.message("Файлдағы күн пішімі қате.") }
            return date
        }; return decoder
    }
}
