import SwiftUI
import SwiftData

@main struct QalamFlowApp: App {
    private let startup: Result<ModelContainer, Error>
    init() {
        startup = Result {
            let schema = Schema([JournalUser.self,JournalNote.self])
            let configuration = ModelConfiguration(schema:schema,isStoredInMemoryOnly:false,cloudKitDatabase:.none)
            return try ModelContainer(for:schema,configurations:[configuration])
        }
    }
    var body: some Scene {
        WindowGroup {
            switch startup {
            case .success(let container): RootView(container:container)
            case .failure(let error):
                VStack(spacing:22) {
                    Image(systemName:"externaldrive.badge.exclamationmark").font(.system(size:45)).foregroundStyle(QF.primary)
                    Text("Сақтау орнын ашу мүмкін емес").font(.title2).multilineTextAlignment(.center)
                    Text("Қолданбаны қайта ашып, iPhone-да бос орын барын тексеріңіз. Қолда бар база автоматты өшірілмейді.").foregroundStyle(QF.muted)
                    Text(error.localizedDescription).font(.caption).textSelection(.enabled)
                }.padding(28).preferredColorScheme(.light)
            }
        }
    }
}

struct RootView: View {
    @StateObject private var store: JournalStore
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var splash = true
    init(container: ModelContainer) { _store = StateObject(wrappedValue:JournalStore(container:container)) }
    var body: some View {
        ZStack {
            AmbientBackground()
            if splash {
                VStack(spacing:20) { JournalArt(animated:!reduceMotion); BrandView(); Text("Сенің ойларың — сенің әлемің").font(.subheadline).foregroundStyle(QF.muted) }
                    .transition(.opacity)
            } else if store.user == nil { AuthView(store:store) }
            else if store.firstWelcome { WelcomeView(store:store) }
            else { MainView(store:store) }
        }.foregroundStyle(QF.ink).tint(QF.primary).preferredColorScheme(.light)
            .environment(\.locale,Locale(identifier:"kk_KZ"))
            .animation(reduceMotion || !store.animations ? nil:.easeInOut(duration:0.28),value:splash)
            .task { do { try await Task.sleep(for:.seconds(1.1)) } catch { return }; splash = false; await store.reconcile() }
            .onChange(of:scenePhase) { _,phase in if phase == .active { Task { await store.reconcile() } } }
            .alert("QalamFlow",isPresented:Binding(get:{store.message != nil},set:{if !$0 {store.message = nil}})) {
                Button("Түсінікті",role:.cancel) { store.message = nil }
            } message: { Text(store.message ?? "") }
    }
}
