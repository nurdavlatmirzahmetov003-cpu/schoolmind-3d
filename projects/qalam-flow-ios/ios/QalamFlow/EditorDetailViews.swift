import SwiftUI

struct EditorView: View {
    @ObservedObject var store: JournalStore
    let initial: NoteDraft
    let editing: Bool
    @Environment(\.dismiss) private var dismiss
    @State private var draft: NoteDraft
    @State private var reminder = false
    @State private var reminderDate = Date.now.addingTimeInterval(3600)
    @State private var saving = false
    @State private var error: String?
    @State private var discard = false
    init(store: JournalStore, initial: NoteDraft, editing: Bool) {
        self.store = store; self.initial = initial; self.editing = editing
        _draft = State(initialValue:initial)
        _reminder = State(initialValue:initial.reminderTime != nil)
        _reminderDate = State(initialValue:initial.reminderTime ?? .now.addingTimeInterval(3600))
    }
    private var current: NoteDraft { var value = draft; value.reminderTime = reminder ? reminderDate:nil; return value }
    private var dirty: Bool { current != initial }
    var body: some View {
        NavigationStack {
            ZStack {
                AmbientBackground()
                ScrollView {
                    VStack(spacing:18) {
                        HStack { Eyebrow(text:editing ? "ОЙЫҢДЫ ТОЛЫҚТЫР":"ЖАҢА ОЙ, ЖАҢА ПАРАҚ"); Spacer(); Image(systemName:"sparkles").foregroundStyle(QF.primary) }.padding(.top,16)
                        VStack(alignment:.leading,spacing:16) {
                            TextField("Ойыңа ат қой...",text:$draft.title,axis:.vertical)
                                .font(.system(size:27,weight:.heavy,design:.rounded)).accessibilityLabel("Жазба тақырыбы")
                            Divider().overlay(QF.tint("lavender"))
                            ZStack(alignment:.topLeading) {
                                if draft.content.isEmpty { Text("Бүгін ойыңда не бар? Өзіңдей бол, еркін жаз...").foregroundStyle(QF.muted.opacity(0.6)).padding(.top,8).padding(.leading,4) }
                                TextEditor(text:$draft.content).font(.body).lineSpacing(8).frame(minHeight:240)
                                    .scrollContentBackground(.hidden).accessibilityLabel("Жазба мәтіні")
                            }
                            HStack { Spacer(); Text("\(JournalOptions.words(draft.content)) сөз · \(draft.content.count) таңба").font(.caption2).foregroundStyle(QF.muted) }
                        }.padding(23).background(Color(hex:0xFFFEFB),in:RoundedRectangle(cornerRadius:28))
                        SectionCard(title:"Бұл ой қайда жатады?") {
                            LazyVGrid(columns:[GridItem(.adaptive(minimum:85))],spacing:10) {
                                ForEach(JournalOptions.categories,id:\.0) { id,label in
                                    Button { draft.category = id } label: {
                                        Text(label).font(.system(.caption,design:.rounded,weight:.bold)).frame(maxWidth:.infinity).padding(12)
                                            .background(draft.category==id ? QF.tint("lavender"):QF.background,in:RoundedRectangle(cornerRadius:14))
                                    }.tint(draft.category==id ? QF.primary:QF.muted).accessibilityAddTraits(draft.category==id ? [.isSelected]:[])
                                }
                            }
                        }
                        SectionCard(title:"Парағыңның түсі") {
                            LazyVGrid(columns:[GridItem(.adaptive(minimum:44))],spacing:13) {
                                ForEach(JournalOptions.colors,id:\.self) { key in
                                    Button { draft.color = key } label: {
                                        Circle().fill(QF.tint(key)).frame(width:44,height:44)
                                            .overlay { if draft.color==key { Image(systemName:"checkmark").font(.system(size:17,weight:.bold)).foregroundStyle(QF.primary) } }
                                            .overlay(Circle().stroke(draft.color==key ? QF.primary:.white,lineWidth:2))
                                    }.accessibilityLabel(colorName(key)).accessibilityAddTraits(draft.color==key ? [.isSelected]:[])
                                }
                            }
                        }
                        SectionCard(title:"Қазір өзіңді қалай сезінесің?") {
                            LazyVGrid(columns:[GridItem(.adaptive(minimum:83))],spacing:10) {
                                ForEach(JournalOptions.moods,id:\.0) { id,emoji,label in
                                    Button { draft.mood = draft.mood==id ? nil:id } label: {
                                        VStack(spacing:7) { Text(emoji).font(.system(size:26)); Text(label).font(.system(size:10,weight:.semibold)) }
                                            .frame(maxWidth:.infinity).padding(.vertical,12)
                                            .background(draft.mood==id ? QF.tint("lavender"):QF.background,in:RoundedRectangle(cornerRadius:15))
                                    }.tint(QF.ink).accessibilityAddTraits(draft.mood==id ? [.isSelected]:[])
                                }
                            }
                        }
                        SectionCard {
                            Toggle(isOn:$reminder) { VStack(alignment:.leading,spacing:7) { Text("Еске салу").font(.headline); Text("Осы ойға кейін қайта орал.").font(.caption).foregroundStyle(QF.muted) } }.tint(QF.primary)
                            if reminder {
                                DatePicker("Күн мен уақыт",selection:$reminderDate,in:Date.now...,displayedComponents:[.date,.hourAndMinute])
                                Text("iPhone хабарламасына рұқсат сақтау кезінде сұралады. Жүйе Focus және Notifications баптауларын ескереді.").font(.caption2).foregroundStyle(QF.muted)
                            }
                        }
                        if let error { Text(error).font(.caption).foregroundStyle(Color(hex:0xB85470)).frame(maxWidth:.infinity,alignment:.leading) }
                        Button {
                            saving = true
                            Task { do { try await store.save(current,editing:editing); dismiss() }
                                catch { self.error = error.localizedDescription; saving = false } }
                        } label: { HStack { if saving { ProgressView().tint(.white) }; Label(saving ? "Сақталып жатыр...":"Ойымды сақтау",systemImage:"checkmark") } }
                            .buttonStyle(PrimaryButton()).disabled(saving)
                    }.padding(.horizontal,22).padding(.bottom,35).frame(maxWidth:650).frame(maxWidth:.infinity)
                }.scrollDismissesKeyboard(.interactively)
            }.navigationTitle(editing ? "Өзгерту":"Жаңа жазба").navigationBarTitleDisplayMode(.inline)
                .toolbar { ToolbarItem(placement:.cancellationAction) { Button("Артқа") { if dirty { discard = true } else { dismiss() } }.disabled(saving) } }
                .confirmationDialog("Сақталмаған ой бар",isPresented:$discard,titleVisibility:.visible) {
                    Button("Сақтамай шығу",role:.destructive) { dismiss() }; Button("Жазуды жалғастыру",role:.cancel) {}
                } message: { Text("Өзгерістерді сақтамай шығасыз ба?") }
                .interactiveDismissDisabled(dirty || saving)
        }.preferredColorScheme(.light)
    }
    private func colorName(_ key: String) -> String { ["lavender":"Лаванда","blue":"Көк","mint":"Жалбыз","yellow":"Сары","pink":"Қызғылт","peach":"Шабдалы"][key] ?? key }
}

struct DetailView: View {
    @ObservedObject var store: JournalStore
    let note: JournalNote
    @Environment(\.dismiss) private var dismiss
    @State private var edit: NoteDraft?
    @State private var delete = false
    var body: some View {
        ZStack {
            AmbientBackground()
            ScrollView {
                VStack(alignment:.leading,spacing:21) {
                    VStack(alignment:.leading,spacing:22) {
                        HStack { Badge(text:JournalOptions.category(note.category)); Spacer(); Text(JournalOptions.mood(note.mood)) }
                        Text(note.title).font(.system(size:30,weight:.heavy,design:.rounded)).textSelection(.enabled)
                        Text(note.createdAt,format:.dateTime.day().month(.wide).year().hour().minute()).font(.caption).foregroundStyle(QF.muted)
                        Divider()
                        Text(note.content.isEmpty ? "Бұл парақ әлі жалғасады...":note.content).font(.system(size:18)).lineSpacing(10).textSelection(.enabled).frame(maxWidth:.infinity,alignment:.leading)
                    }.padding(27).frame(maxWidth:.infinity,alignment:.leading)
                        .background(LinearGradient(colors:[QF.tint(note.color),Color(hex:0xFFFEFB)],startPoint:.topLeading,endPoint:.bottomTrailing),in:RoundedRectangle(cornerRadius:28))
                    if let time = note.reminderTime {
                        SectionCard { Label("Осы ойға қайта оралу",systemImage:"clock").font(.headline); Text(time,format:.dateTime.day().month(.wide).hour().minute()).font(.subheadline).foregroundStyle(QF.muted) }
                    }
                    HStack(spacing:12) {
                        Button { edit = NoteDraft(note) } label: { Label("Өзгерту",systemImage:"pencil").frame(maxWidth:.infinity) }.buttonStyle(PrimaryButton())
                        Button { delete = true } label: { Label("Жою",systemImage:"trash") }.buttonStyle(SoftButton(danger:true))
                    }
                    Text("Соңғы өзгеріс: \(note.updatedAt.formatted(.dateTime.day().month().hour().minute()))").font(.caption2).foregroundStyle(QF.muted)
                }.padding(23).frame(maxWidth:680).frame(maxWidth:.infinity)
            }
        }.navigationTitle("Менің ойым").navigationBarTitleDisplayMode(.inline).toolbar(.visible,for:.navigationBar)
            .toolbar {
                ToolbarItemGroup(placement:.topBarTrailing) {
                    Button { Task { await store.toggle(note,favorite:false) } } label: { Image(systemName:note.isPinned ? "pin.fill":"pin") }.accessibilityLabel("Бекіту")
                    Button { Task { await store.toggle(note,favorite:true) } } label: { Image(systemName:note.isFavorite ? "heart.fill":"heart") }.accessibilityLabel("Таңдаулы")
                }
            }.sheet(item:$edit) { draft in EditorView(store:store,initial:draft,editing:true) }
            .alert("Бұл жазбаны жоямыз ба?",isPresented:$delete) {
                Button("Жою",role:.destructive) { Task { await store.delete(note); if !store.notes.contains(where: { $0.id == note.id }) { dismiss() } } }
                Button("Бас тарту",role:.cancel) {}
            } message: { Text("Жойылған ойды қайтару мүмкін емес.") }
    }
}
