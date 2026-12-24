import XCTest
import SwiftData
@testable import QalamFlow

final class QalamFlowTests: XCTestCase {
    func testHashAndSalt() throws {
        let salt = try PasswordSecurity.salt(), second = try PasswordSecurity.salt()
        XCTAssertEqual(salt.count,16); XCTAssertNotEqual(salt,second)
        let first = try PasswordSecurity.hash("Құпиясөз-123",salt:salt)
        XCTAssertTrue(PasswordSecurity.equal(first,try PasswordSecurity.hash("Құпиясөз-123",salt:salt)))
        XCTAssertFalse(PasswordSecurity.equal(first,try PasswordSecurity.hash("wrong-pass",salt:salt)))
    }
    func testDraftValidation() throws {
        XCTAssertThrowsError(try NoteDraft().validated())
        var draft = NoteDraft(); draft.title = "  Әдемі ой  "
        XCTAssertEqual(try draft.validated().title,"Әдемі ой")
        draft.reminderTime = .now.addingTimeInterval(-60); XCTAssertThrowsError(try draft.validated())
    }
    @MainActor func testPersistenceAndAccountIsolation() throws {
        let temporary = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at:temporary,withIntermediateDirectories:true)
        defer { try? FileManager.default.removeItem(at:temporary) }
        let schema = Schema([JournalUser.self,JournalNote.self])
        let configuration = ModelConfiguration(schema:schema,url:temporary.appendingPathComponent("journal.store"),cloudKitDatabase:.none)
        let owner = UUID(), other = UUID()
        var draft = NoteDraft(); draft.title = "Ә Ғ Қ Ң Ө Ұ Ү Һ І"; draft.content = "Тұрақты жазба"
        do {
            let container = try ModelContainer(for:schema,configurations:[configuration])
            let context = ModelContext(container); context.autosaveEnabled = false
            context.insert(JournalNote(userID:owner,draft:draft))
            var second = NoteDraft(); second.title = "Басқа аккаунт"
            context.insert(JournalNote(userID:other,draft:second)); try context.save()
        }
        let reopened = try ModelContainer(for:schema,configurations:[configuration])
        let context = ModelContext(reopened)
        let notes = try context.fetch(FetchDescriptor<JournalNote>(predicate:#Predicate { $0.userID == owner }))
        XCTAssertEqual(notes.count,1); XCTAssertEqual(notes.first?.content,"Тұрақты жазба")
        let note = try XCTUnwrap(notes.first); note.title = "Жаңартылды"; try context.save()
        XCTAssertEqual(try context.fetchCount(FetchDescriptor<JournalNote>()),2)
        context.delete(note); try context.save()
        XCTAssertEqual(try context.fetchCount(FetchDescriptor<JournalNote>()),1)
    }
    func testPortableDatesFromSafari() throws {
        let json = """
        {"format":"qalamflow-notes","version":1,"exportedAt":"2026-10-10T12:00:00.000Z","notes":[]}
        """
        let result = try PortableJournal.decoder().decode(PortableJournal.self,from:Data(json.utf8))
        XCTAssertEqual(result.version,1); XCTAssertTrue(result.notes.isEmpty)
    }
}
