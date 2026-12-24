import Foundation
import UserNotifications

@MainActor final class ReminderService: NSObject, UNUserNotificationCenterDelegate {
    private let center = UNUserNotificationCenter.current()
    private let prefix = "qalamflow."
    private struct Item { let id: UUID; let time: Date }
    private struct Work { let items: [Item]; let enabled: Bool }
    private var queued: Work?
    private var reconciling = false
    override init() { super.init(); center.delegate = self }
    func requestPermission() async throws -> Bool {
        try await center.requestAuthorization(options:[.alert,.sound,.badge])
    }
    func reconcile(notes: [JournalNote], enabled: Bool) async {
        // Snapshot values before suspension. Serialize reconciliation so a late save
        // cannot re-add another account's reminders after logout.
        queued = Work(items:notes.compactMap { note in
            guard let time = note.reminderTime, time > .now else { return nil }
            return Item(id:note.id,time:time)
        },enabled:enabled)
        guard !reconciling else { return }
        reconciling = true
        defer { reconciling = false }
        while let work = queued { queued = nil; await apply(work) }
    }
    private func apply(_ work: Work) async {
        let pending = await center.pendingNotificationRequests()
        center.removePendingNotificationRequests(withIdentifiers:pending.filter { $0.identifier.hasPrefix(prefix) }.map(\.identifier))
        let delivered = await center.deliveredNotifications()
        center.removeDeliveredNotifications(withIdentifiers:delivered.filter { $0.request.identifier.hasPrefix(prefix) }.map { $0.request.identifier })
        guard work.enabled else { return }
        let settings = await center.notificationSettings()
        guard settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional else { return }
        // iOS limits pending notifications. Keep the nearest 60; refill on every foreground/save.
        let upcoming = work.items.filter { $0.time > .now }.sorted { $0.time < $1.time }.prefix(60)
        for note in upcoming {
            let time = note.time
            let content = UNMutableNotificationContent()
            content.title = "QalamFlow · Ойыңа қайта орал"
            content.body = "Жеке жазбаңызға еске салу уақыты келді."
            content.sound = .default
            content.userInfo = ["noteID":note.id.uuidString]
            let parts = Calendar.current.dateComponents([.year,.month,.day,.hour,.minute,.second],from:time)
            let request = UNNotificationRequest(identifier:prefix+note.id.uuidString,content:content,
                trigger:UNCalendarNotificationTrigger(dateMatching:parts,repeats:false))
            do { try await center.add(request) } catch { /* Record remains saved; retry on foreground. */ }
        }
    }
    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter,
        willPresent notification: UNNotification, withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions)->Void) {
        completionHandler([.banner,.sound])
    }
}
