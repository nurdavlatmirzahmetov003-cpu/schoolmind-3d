import SwiftUI
import UniformTypeIdentifiers
import UserNotifications

struct StatisticsView: View {
    @ObservedObject var store: JournalStore
    var body: some View {
        ScrollView {
            VStack(spacing:20) {
                PageHeader(eyebrow:"ЖЕКЕ СТАТИСТИКА",title:"Ойларыңның ізі ✨",subtitle:"Әр жазба — өзіңе қарай жасалған қадам.")
                VStack(spacing:8) {
                    JournalArt(animated:store.animations).scaleEffect(0.75).frame(height:160)
                    Text(store.notes.isEmpty ? "Бәрі алғашқы жазбадан басталады":"Сенің әңгімең жалғасып жатыр").font(.system(.title3,design:.rounded,weight:.bold)).multilineTextAlignment(.center)
                    Text("\(store.notes.count) жазба · \(store.notes.reduce(0) { $0 + JournalOptions.words($1.content) }) сөз").font(.subheadline).foregroundStyle(QF.muted)
                }.frame(maxWidth:.infinity).padding(24).background(LinearGradient(colors:[QF.tint("lavender"),QF.tint("mint")],startPoint:.topLeading,endPoint:.bottomTrailing),in:RoundedRectangle(cornerRadius:29))
                HStack(spacing:10) {
                    MetricView(icon:"book",count:store.notes.count,label:"Жазбалар")
                    MetricView(icon:"heart",count:store.notes.filter(\.isFavorite).count,label:"Таңдаулы",tint:"pink")
                    MetricView(icon:"clock",count:store.notes.filter { $0.createdAt >= JournalOptions.weekStart() && $0.createdAt <= .now }.count,label:"Осы аптада",tint:"mint")
                }
                SectionCard(title:"Ойларың қайда жетелейді?") {
                    ForEach(JournalOptions.categories,id:\.0) { id,label in
                        let count = store.notes.filter { $0.category == id }.count
                        VStack(spacing:8) {
                            HStack { Text(label); Spacer(); Text("\(count)").bold() }.font(.subheadline)
                            ProgressView(value:Double(count),total:Double(max(1,store.notes.count))).tint(QF.primary).accessibilityLabel(label)
                        }
                    }
                }
                SectionCard(title:"Көңіл күй палитрасы") {
                    LazyVGrid(columns:[GridItem(.adaptive(minimum:80))],spacing:12) {
                        ForEach(JournalOptions.moods,id:\.0) { id,emoji,label in
                            VStack(spacing:8) {
                                Text(emoji).font(.system(size:28))
                                Text("\(store.notes.filter { $0.mood == id }.count)").font(.system(size:22,weight:.heavy,design:.rounded))
                                Text(label).font(.system(size:10)).foregroundStyle(QF.muted)
                            }.frame(maxWidth:.infinity).padding(.vertical,15).background(QF.background,in:RoundedRectangle(cornerRadius:18))
                        }
                    }
                    Text("Тек көңіл күйі белгіленген жазбалар есептеледі.").font(.caption2).foregroundStyle(QF.muted)
                }
            }.padding(.horizontal,23).padding(.bottom,30).frame(maxWidth:680).frame(maxWidth:.infinity)
        }
    }
}

struct JournalDocument: FileDocument {
    static var readableContentTypes: [UTType] { [.json] }
    var data: Data
    init(data: Data) { self.data = data }
    init(configuration: ReadConfiguration) throws { data = configuration.file.regularFileContents ?? Data() }
    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper { FileWrapper(regularFileWithContents:data) }
}

struct ProfileView: View {
    @ObservedObject var store: JournalStore
    @Environment(\.openURL) private var openURL
    @State private var logout = false, deletion = false, privacy = false
    @State private var exportWarning = false, exporting = false, importing = false, confirmImport = false
    @State private var document = JournalDocument(data:Data())
    @State private var pendingImport: Data?
    var body: some View {
        ScrollView {
            VStack(spacing:20) {
                PageHeader(eyebrow:"ПРОФИЛЬ ЖӘНЕ БАПТАУЛАР",title:"Менің әлемім",subtitle:"Өзіңе ыңғайлы кеңістік жаса.")
                HStack(spacing:18) {
                    Text(String(store.user?.name.prefix(1) ?? "Q").uppercased()).font(.system(size:34,weight:.heavy,design:.rounded)).foregroundStyle(QF.primary)
                        .frame(width:70,height:70).background(.white.opacity(0.65),in:RoundedRectangle(cornerRadius:25))
                    VStack(alignment:.leading,spacing:8) {
                        Text(store.user?.name ?? "").font(.system(size:25,weight:.heavy,design:.rounded))
                        Text("@\(store.user?.username ?? "")").font(.subheadline).foregroundStyle(QF.muted)
                        Badge(text:"Өзіңе арналған кеңістік ✧")
                    }; Spacer(minLength:0)
                }.padding(25).frame(maxWidth:.infinity).background(LinearGradient(colors:[QF.tint("lavender"),QF.tint("blue")],startPoint:.topLeading,endPoint:.bottomTrailing),in:RoundedRectangle(cornerRadius:29))
                HStack(spacing:10) {
                    MetricView(icon:"book",count:store.notes.count,label:"Жазбалар")
                    MetricView(icon:"heart",count:store.notes.filter(\.isFavorite).count,label:"Таңдаулы",tint:"pink")
                    MetricView(icon:"pencil",count:store.notes.reduce(0) { $0 + JournalOptions.words($1.content) },label:"Жазылған сөз",tint:"mint")
                }
                SectionCard(title:"Өзіңе ыңғайла") {
                    Toggle("Жұмсақ анимациялар",isOn:$store.animations).tint(QF.primary)
                    Text("Жүйедегі қозғалысты азайту баптауы ескеріледі.").font(.caption2).foregroundStyle(QF.muted)
                    Divider()
                    Toggle("Еске салу хабарламалары",isOn:$store.notifications).tint(QF.primary)
                    Text("Ең жақын 60 еске салу жоспарланады. Қалғандары қолданбаны ашқанда қайта есептеледі.").font(.caption2).foregroundStyle(QF.muted)
                    Button("iPhone Notifications баптауы") { if let url = URL(string:UIApplication.openSettingsURLString) { openURL(url) } }.font(.caption).tint(QF.primary)
                }
                SectionCard {
                    setting("Жазбаларды экспорттау","JSON көшірмесін Files-қа сақтаңыз.","square.and.arrow.up") { exportWarning = true }
                    Divider()
                    setting("Жазбаларды импорттау","QalamFlow v1 JSON файлын қосу.","square.and.arrow.down") { importing = true }
                    Divider()
                    setting("Деректерім қайда сақталады?","Құпиялылық және сақтық көшірме.","lock.shield") { privacy = true }
                    Divider()
                    setting("Аккаунттан шығу","Жазбалар осы iPhone-да қалады.","rectangle.portrait.and.arrow.right") { logout = true }
                    Divider()
                    Button(role:.destructive) { deletion = true } label: { Label("Аккаунт пен жазбаларды жою",systemImage:"trash").font(.subheadline) }.tint(Color(hex:0xB85470))
                }
                Text("QalamFlow for iPhone · Native 1.0\nМахаббатпен жасалған жеке кеңістік ♡").font(.caption).foregroundStyle(QF.muted).multilineTextAlignment(.center).lineSpacing(6)
            }.padding(.horizontal,23).padding(.bottom,35).frame(maxWidth:680).frame(maxWidth:.infinity)
        }.onChange(of:store.animations) { _,_ in Task { await store.saveSettings() } }
            .onChange(of:store.notifications) { _,enabled in Task {
                if enabled { do { if try await store.reminders.requestPermission() == false { store.message = "iPhone Settings-та Notifications рұқсатын қосыңыз." } } catch { store.message = error.localizedDescription } }
                await store.saveSettings()
            } }
            .confirmationDialog("Аккаунттан шығамыз ба?",isPresented:$logout,titleVisibility:.visible) {
                Button("Шығу",role:.destructive) { Task { await store.logout() } }; Button("Бас тарту",role:.cancel) {}
            } message: { Text("Жазбаларыңыз осы iPhone-да сақталады.") }
            .alert("Аккаунтты толық жою",isPresented:$deletion) {
                Button("Толық жою",role:.destructive) { Task { do { try await store.deleteAccount() } catch { store.message = error.localizedDescription } } }
                Button("Бас тарту",role:.cancel) {}
            } message: { Text("Осы iPhone-дағы аккаунт пен барлық жазбалар өшіріледі. Қайтару мүмкін емес.") }
            .alert("Жеке кеңістігің туралы",isPresented:$privacy) { Button("Түсінікті",role:.cancel) {} } message: {
                Text("SwiftData базасы iPhone-ның қолданба сақтау орнында. Құпиясөз PBKDF2 хэш ретінде, сессия Keychain-де сақталады. Жазба мәтіні база ішінде бөлек шифрланбайды; құрылғының Data Protection қорғанысы қолданылады. Интернетке жазба жіберілмейді. Қосымшаны жою деректерді жояды; экспорт жасаңыз. Android-пен автоматты синхрондау жоқ.")
            }
            .alert("Жазбалардың көшірмесі",isPresented:$exportWarning) {
                Button("Экспорттау") { do { document = JournalDocument(data:try store.exportData()); exporting = true } catch { store.message = error.localizedDescription } }
                Button("Бас тарту",role:.cancel) {}
            } message: { Text("JSON файлында жазбалар ашық мәтін болады. Өз қауіпсіз Files қалтаңызға сақтаңыз.") }
            .fileExporter(isPresented:$exporting,document:document,contentType:.json,defaultFilename:"QalamFlow-notes") { result in
                if case .failure(let error) = result { store.message = error.localizedDescription }
            }
            .fileImporter(isPresented:$importing,allowedContentTypes:[.json]) { result in
                do {
                    let url = try result.get(); let access = url.startAccessingSecurityScopedResource(); defer { if access { url.stopAccessingSecurityScopedResource() } }
                    let size = try url.resourceValues(forKeys:[.fileSizeKey]).fileSize ?? 0
                    guard size <= 10*1024*1024 else { throw JournalError.message("Файл 10 MB-тан аспауы керек.") }
                    pendingImport = try Data(contentsOf:url); confirmImport = true
                } catch { store.message = error.localizedDescription }
            }
            .alert("Жазбаларды қосу",isPresented:$confirmImport) {
                Button("Импорттау") { guard let data = pendingImport else { return }; pendingImport = nil
                    Task { do { let count = try await store.importData(data); store.message = "\(count) жазба қосылды." } catch { store.message = error.localizedDescription } }
                }; Button("Бас тарту",role:.cancel) { pendingImport = nil }
            } message: { Text("Файлдағы жазбалар осы аккаунтқа жаңа көшірмелер ретінде қосылады. Бар жазбалар сақталады.") }
    }
    private func setting(_ title: String,_ subtitle: String,_ icon: String,action: @escaping ()->Void) -> some View {
        Button(action:action) {
            HStack(spacing:14) {
                Image(systemName:icon).font(.system(size:20)).foregroundStyle(QF.primary).frame(width:45,height:45).background(QF.tint("lavender"),in:RoundedRectangle(cornerRadius:15))
                VStack(alignment:.leading,spacing:6) { Text(title).font(.system(.subheadline,design:.rounded,weight:.bold)); Text(subtitle).font(.caption2).foregroundStyle(QF.muted) }
                Spacer(minLength:0)
            }.foregroundStyle(QF.ink)
        }.buttonStyle(.plain)
    }
}
