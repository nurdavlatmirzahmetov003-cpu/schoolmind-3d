import Foundation
import SwiftData
import Combine

@MainActor final class JournalStore: ObservableObject {
    @Published private(set) var user: JournalUser?
    @Published private(set) var notes: [JournalNote] = []
    @Published var firstWelcome = false
    @Published var message: String?
    @Published var animations = true
    @Published var notifications = true
    @Published private(set) var authenticating = false
    private let context: ModelContext
    let reminders = ReminderService()
    init(container: ModelContainer) {
        context = ModelContext(container); context.autosaveEnabled = false
        do {
            if let id = SessionKeychain.read() {
                let users = try context.fetch(FetchDescriptor<JournalUser>())
                if let found = users.first(where: { $0.id == id }) { user = found; try refresh(); loadSettings() }
                else { SessionKeychain.clear() }
            }
        } catch { message = error.localizedDescription }
    }
    private func preference(_ suffix: String) -> String { "qalamflow.\(user?.id.uuidString ?? "none").\(suffix)" }
    private func loadSettings() {
        animations = UserDefaults.standard.object(forKey:preference("animations")) as? Bool ?? true
        notifications = UserDefaults.standard.object(forKey:preference("notifications")) as? Bool ?? true
    }
    func saveSettings() async {
        UserDefaults.standard.set(animations,forKey:preference("animations"))
        UserDefaults.standard.set(notifications,forKey:preference("notifications"))
        await reconcile()
    }
    private func refresh() throws {
        guard let owner = user?.id else { notes = []; return }
        let request = FetchDescriptor<JournalNote>(predicate:#Predicate { $0.userID == owner })
        notes = try context.fetch(request).sorted { $0.createdAt > $1.createdAt }
    }
    func authenticate(name: String, username: String, password: String, repeatPassword: String, register: Bool) async throws {
        guard !authenticating else { return }; authenticating = true; defer { authenticating = false }
        let username = JournalOptions.normalize(username)
        guard (3...40).contains(username.count), !username.contains(where: \.isWhitespace), password.count >= 8, password.utf8.count <= 1024 else {
            throw JournalError.message("Username 3–40 таңба, бос орынсыз; құпиясөз кемінде 8 таңба болсын.")
        }
        let all = try context.fetch(FetchDescriptor<JournalUser>())
        let existing = all.first { $0.username == username }
        if register {
            let name = name.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !name.isEmpty, name.count <= 60 else { throw JournalError.message("Атыңызды енгізіңіз (60 таңбаға дейін).") }
            guard password == repeatPassword else { throw JournalError.message("Құпиясөздер сәйкес келмейді.") }
            guard existing == nil else { throw JournalError.message("Бұл username бұрын тіркелген.") }
            let pair = try await Task.detached(priority:.userInitiated) { () throws -> (Data,Data) in
                let salt = try PasswordSecurity.salt(); return (salt,try PasswordSecurity.hash(password,salt:salt))
            }.value
            let account = JournalUser(name:name,username:username,hash:pair.1,salt:pair.0)
            context.insert(account)
            do { try context.save(); try SessionKeychain.write(account.id) }
            catch { context.rollback(); throw error }
            user = account; firstWelcome = true
        } else {
            guard let existing else { throw JournalError.message("Username немесе құпиясөз қате.") }
            let salt = existing.passwordSalt
            let hash = try await Task.detached(priority:.userInitiated) { try PasswordSecurity.hash(password,salt:salt) }.value
            guard PasswordSecurity.equal(hash,existing.passwordHash) else { throw JournalError.message("Username немесе құпиясөз қате.") }
            try SessionKeychain.write(existing.id); user = existing; firstWelcome = false
        }
        loadSettings(); try refresh(); await reconcile()
    }
    func save(_ raw: NoteDraft, editing: Bool) async throws {
        guard let owner = user?.id else { throw JournalError.message("Аккаунтқа қайта кіріңіз.") }
        let draft = try raw.validated()
        if editing {
            guard let note = notes.first(where: { $0.id == draft.id && $0.userID == owner }) else { throw JournalError.message("Жазба табылмады.") }
            note.title = draft.title; note.content = draft.content; note.category = draft.category
            note.color = draft.color; note.mood = draft.mood; note.reminderTime = draft.reminderTime; note.updatedAt = .now
        } else { context.insert(JournalNote(userID:owner,draft:draft)) }
        do { try context.save(); try refresh() } catch { context.rollback(); try? refresh(); throw error }
        if draft.reminderTime != nil, notifications {
            do { if try await reminders.requestPermission() == false { message = "Жазба сақталды. Еске салу үшін Settings-та Notifications рұқсатын қосыңыз." } }
            catch { message = "Жазба сақталды. Хабарлама рұқсатын Settings-та тексеріңіз." }
        }
        await reconcile()
    }
    func toggle(_ note: JournalNote, favorite: Bool) async {
        guard note.userID == user?.id else { return }
        if favorite { note.isFavorite.toggle() } else { note.isPinned.toggle() }
        note.updatedAt = .now
        do { try context.save(); try refresh() } catch { context.rollback(); try? refresh(); message = error.localizedDescription }
    }
    func delete(_ note: JournalNote) async {
        guard note.userID == user?.id else { return }; context.delete(note)
        do { try context.save(); try refresh(); await reconcile() } catch { context.rollback(); try? refresh(); message = error.localizedDescription }
    }
    func logout() async {
        SessionKeychain.clear(); user = nil; notes = []; firstWelcome = false
        await reminders.reconcile(notes:[],enabled:false)
    }
    func deleteAccount() async throws {
        guard let user else { return }
        for note in notes { context.delete(note) }; context.delete(user)
        do { try context.save() } catch { context.rollback(); throw error }
        UserDefaults.standard.removeObject(forKey:preference("animations"))
        UserDefaults.standard.removeObject(forKey:preference("notifications"))
        await logout()
    }
    func reconcile() async { await reminders.reconcile(notes:notes,enabled:user != nil && notifications) }
    func exportData() throws -> Data { try PortableJournal.encoder().encode(PortableJournal(notes:notes.map(PortableNote.init))) }
    func importData(_ data: Data) async throws -> Int {
        guard data.count <= 10*1024*1024, let owner = user?.id else { throw JournalError.message("10 MB-тан кіші JSON файлын таңдаңыз.") }
        let document = try PortableJournal.decoder().decode(PortableJournal.self,from:data)
        guard document.format == "qalamflow-notes", document.version == 1, document.notes.count <= 5000 else { throw JournalError.message("QalamFlow v1 экспорт файлын таңдаңыз.") }
        var drafts: [NoteDraft] = []
        for item in document.notes {
            var draft = NoteDraft(); draft.title = item.title; draft.content = item.content
            guard !draft.title.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty, draft.title.utf16.count <= 120, draft.content.utf16.count <= 100_000 else { throw JournalError.message("Файлдағы тақырып немесе мәтін жарамсыз.") }
            draft.category = JournalOptions.categories.contains { $0.0 == item.category } ? item.category : "personal"
            draft.color = JournalOptions.colors.contains(item.color) ? item.color : "lavender"
            draft.mood = JournalOptions.moods.contains { $0.0 == item.mood } ? item.mood : nil
            draft.isFavorite = item.isFavorite; draft.isPinned = item.isPinned; draft.createdAt = item.createdAt
            draft.reminderTime = item.reminderTime; drafts.append(draft)
        }
        for (draft,item) in zip(drafts,document.notes) {
            let note = JournalNote(userID:owner,draft:draft); note.updatedAt = item.updatedAt
            context.insert(note)
        }
        do { try context.save(); try refresh() } catch { context.rollback(); try? refresh(); throw error }
        await reconcile(); return drafts.count
    }
}
