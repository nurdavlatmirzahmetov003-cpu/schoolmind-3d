import SwiftUI

struct MainView: View {
    @ObservedObject var store: JournalStore
    @State private var tab = 0
    @State private var newNote: NoteDraft?
    private let items = [("house","Басты бет"),("heart","Таңдаулы"),("chart.bar","Статистика"),("person","Профиль")]
    var body: some View {
        NavigationStack {
            ZStack(alignment:.bottomTrailing) {
                Group {
                    switch tab {
                    case 0: NotesView(store:store,favorites:false,onNew:{ newNote = NoteDraft() })
                    case 1: NotesView(store:store,favorites:true,onNew:{ newNote = NoteDraft() })
                    case 2: StatisticsView(store:store)
                    default: ProfileView(store:store)
                    }
                }
                if tab < 2 {
                    Button { newNote = NoteDraft() } label: { Label("Жаңа жазба",systemImage:"plus").font(.system(.subheadline,design:.rounded,weight:.bold)).padding(17) }
                        .foregroundStyle(.white).background(QF.gradient,in:RoundedRectangle(cornerRadius:21))
                        .shadow(color:QF.primary.opacity(0.22),radius:15,y:7).padding(.trailing,23).padding(.bottom,12)
                }
            }.toolbar(.hidden,for:.navigationBar)
                .navigationDestination(for:UUID.self) { id in
                    if let note = store.notes.first(where: { $0.id == id }) { DetailView(store:store,note:note) }
                    else { Text("Жазба табылмады").foregroundStyle(QF.muted) }
                }
        }.safeAreaInset(edge:.bottom) {
            HStack(spacing:0) {
                ForEach(0..<4) { index in
                    Button { tab = index } label: {
                        VStack(spacing:7) { Image(systemName:items[index].0).font(.system(size:19)); Text(items[index].1).font(.system(size:9,weight:.bold)) }
                            .frame(maxWidth:.infinity).padding(.vertical,10)
                            .foregroundStyle(tab==index ? QF.primary:QF.muted)
                            .background(tab==index ? QF.tint("lavender"):Color.clear,in:RoundedRectangle(cornerRadius:18))
                    }.accessibilityAddTraits(tab==index ? [.isSelected]:[])
                }
            }.padding(8).background(.ultraThinMaterial,in:RoundedRectangle(cornerRadius:27))
                .overlay(RoundedRectangle(cornerRadius:27).stroke(.white,lineWidth:1))
                .shadow(color:QF.primary.opacity(0.10),radius:20,y:8).padding(.horizontal,20).padding(.bottom,8)
        }.sheet(item:$newNote) { draft in EditorView(store:store,initial:draft,editing:false) }
    }
}

struct PageHeader: View {
    var eyebrow: String; var title: String; var subtitle: String
    var body: some View {
        VStack(alignment:.leading,spacing:9) {
            Eyebrow(text:eyebrow)
            Text(title).font(.system(size:29,weight:.heavy,design:.rounded))
            Text(subtitle).font(.subheadline).foregroundStyle(QF.muted)
        }.frame(maxWidth:.infinity,alignment:.leading).padding(.top,12)
    }
}
struct NotesView: View {
    @ObservedObject var store: JournalStore
    var favorites: Bool
    var onNew: ()->Void
    @State private var query = "", category = "all", sort = "new"
    private var filtered: [JournalNote] {
        let needle = query.trimmingCharacters(in:.whitespacesAndNewlines)
        return store.notes.filter { note in
            (!favorites || note.isFavorite) && (category=="all" || note.category==category) &&
            (needle.isEmpty || (note.title+" "+note.content).range(of:needle,options:[.caseInsensitive],locale:Locale(identifier:"kk_KZ")) != nil)
        }.sorted { a,b in
            if a.isPinned != b.isPinned { return a.isPinned }
            if sort=="az" || sort=="za" {
                let order = a.title.compare(b.title,options:.caseInsensitive,locale:Locale(identifier:"kk_KZ"))
                if order != .orderedSame { return sort=="az" ? order == .orderedAscending:order == .orderedDescending }
            }
            return sort=="old" ? a.createdAt < b.createdAt:a.createdAt > b.createdAt
        }
    }
    private var greeting: String {
        let hour = Calendar.current.component(.hour,from:.now)
        return hour < 12 ? "Қайырлы таң ☀️":hour < 18 ? "Қайырлы күн 🌤":"Қайырлы кеш 🌙"
    }
    var body: some View {
        ScrollView {
            VStack(spacing:20) {
                PageHeader(eyebrow:favorites ? "ТАҢДАУЛЫ ЖАЗБАЛАР":"МЕНІҢ ЖЕКЕ КЕҢІСТІГІМ",
                    title:favorites ? "Жүрекке жақын ❤️":greeting,
                    subtitle:favorites ? "Қайта оралғың келетін ерекше ойларың.":"\(store.user?.name ?? ""), бүгін қандай ойың бар?")
                if !favorites {
                    ZStack(alignment:.leading) {
                        HStack {
                            VStack(alignment:.leading,spacing:12) {
                                Eyebrow(text:"ӘР ОЙЫҢ БАҒАЛЫ")
                                Text("Ойларыңды\nәдемі сақта.").font(.system(size:25,weight:.heavy,design:.rounded))
                                Text("Идея, естелік немесе\nбүгінгі көңіл күйің.").font(.caption).foregroundStyle(QF.muted)
                                Button(action:onNew) { Label("Бір ойымды жазайын",systemImage:"pencil").font(.system(size:11,weight:.bold)) }.tint(QF.primary)
                            }.padding(23)
                            Spacer(minLength:55)
                        }
                        HStack { Spacer(); JournalArt(animated:store.animations).scaleEffect(0.60).frame(width:120,height:170).offset(x:8,y:3) }
                    }.background(LinearGradient(colors:[QF.tint("lavender"),QF.tint("blue"),QF.tint("mint")],startPoint:.topLeading,endPoint:.bottomTrailing),in:RoundedRectangle(cornerRadius:29))
                    HStack(spacing:10) {
                        MetricView(icon:"book",count:store.notes.count,label:"Барлық жазба")
                        MetricView(icon:"heart",count:store.notes.filter(\.isFavorite).count,label:"Таңдаулы",tint:"pink")
                        MetricView(icon:"clock",count:store.notes.filter { $0.createdAt >= JournalOptions.weekStart() && $0.createdAt <= .now }.count,label:"Осы аптада",tint:"mint")
                    }
                }
                HStack { Text(favorites ? "Ерекше ойлар":"Менің жазбаларым").font(.system(.title3,design:.rounded,weight:.bold)); Spacer(); Text(Date.now,format:.dateTime.day().month()).font(.caption).foregroundStyle(QF.muted) }
                HStack {
                    HStack { Image(systemName:"magnifyingglass").foregroundStyle(QF.muted); TextField("Ойларыңнан ізде...",text:$query).font(.subheadline).autocorrectionDisabled() }
                        .padding(14).background(.white.opacity(0.8),in:RoundedRectangle(cornerRadius:17))
                    Menu {
                        Picker("Сұрыптау",selection:$sort) { Text("Ең жаңа").tag("new"); Text("Ең ескі").tag("old"); Text("А → Я").tag("az"); Text("Я → А").tag("za") }
                    } label: { Image(systemName:"arrow.up.arrow.down").frame(width:46,height:46).background(.white,in:RoundedRectangle(cornerRadius:16)) }.tint(QF.primary).accessibilityLabel("Сұрыптау")
                }
                ScrollView(.horizontal,showsIndicators:false) {
                    HStack(spacing:9) {
                        chip("all","Барлығы")
                        ForEach(JournalOptions.categories,id:\.0) { id,label in chip(id,label) }
                    }.padding(.vertical,2)
                }
                if filtered.isEmpty {
                    VStack(spacing:15) {
                        JournalArt(animated:store.animations).scaleEffect(0.7).frame(height:145)
                        Text(query.isEmpty && category=="all" ? (favorites ? "Ерекше ойларың осында жиналады":"Алғашқы ойыңды сақтайық"):"Жазба табылмады").font(.headline).multilineTextAlignment(.center)
                        Text(favorites ? "Жазбадағы жүрекшені басып, қымбат естеліктеріңді жина.":"Бүгінгі қуанышың немесе күтпеген бір идеяң.").font(.subheadline).foregroundStyle(QF.muted).multilineTextAlignment(.center)
                        if !favorites { Button("Алғашқы жазбам",action:onNew).buttonStyle(PrimaryButton()) }
                    }.padding(24).frame(maxWidth:.infinity).background(.white.opacity(0.6),in:RoundedRectangle(cornerRadius:27))
                } else {
                    LazyVStack(spacing:14) { ForEach(filtered) { note in NoteCard(store:store,note:note) } }
                }
                if !favorites {
                    HStack(alignment:.top,spacing:12) {
                        Text("❝").font(.system(size:34)).foregroundStyle(Color(hex:0xCFB38E))
                        VStack(alignment:.leading,spacing:8) {
                            Text("БҮГІНГІ ЖЫЛЫ ОЙ").font(.system(size:9,weight:.heavy)).tracking(1.4)
                            Text(dailyQuote).font(.subheadline).lineSpacing(5)
                        }.foregroundStyle(Color(hex:0x8C7867))
                    }.frame(maxWidth:.infinity,alignment:.leading).padding(21).background(QF.tint("yellow"),in:RoundedRectangle(cornerRadius:23))
                }
            }.padding(.horizontal,23).padding(.bottom,90).frame(maxWidth:680).frame(maxWidth:.infinity)
        }.scrollDismissesKeyboard(.interactively)
    }
    private var dailyQuote: String {
        let values = ["Өзіңе сен. Кішкентай қадам да алға жетелейді.","Бүгінгі бір жылы ой — ертеңгі әдемі естелік.","Ойыңды қағазға түсір. Жаның жеңілдеп қалады.","Әр күннің өз сұлулығы бар. Оны байқап көр.","Сенің идеяларың маңызды. Оларға орын бер.","Өзіңе уақыт бөл. Әр сәтің бағалы.","Ең әдемі әңгіме — сенің өз әңгімең."]
        return values[(Calendar.current.ordinality(of:.day,in:.era,for:.now) ?? 0)%values.count]
    }
    private func chip(_ id: String,_ label: String) -> some View {
        Button { category = id } label: {
            Text(label).font(.system(.caption,design:.rounded,weight:.bold)).padding(.horizontal,16).padding(.vertical,11)
                .background(category==id ? QF.tint("lavender"):.white.opacity(0.7),in:RoundedRectangle(cornerRadius:14))
        }.tint(category==id ? QF.primary:QF.muted).accessibilityAddTraits(category==id ? [.isSelected]:[])
    }
}

struct NoteCard: View {
    @ObservedObject var store: JournalStore
    var note: JournalNote
    var body: some View {
        VStack(alignment:.leading,spacing:12) {
            HStack { Badge(text:JournalOptions.category(note.category)); Spacer(); Text(JournalOptions.mood(note.mood)); if note.reminderTime != nil { Image(systemName:"clock").font(.caption).foregroundStyle(QF.muted) } }
            NavigationLink(value:note.id) {
                VStack(alignment:.leading,spacing:9) {
                    Text(note.title).font(.system(.headline,design:.rounded,weight:.bold)).foregroundStyle(QF.ink).lineLimit(2)
                    Text(note.content.isEmpty ? "Ойыңды жалғастыра аласың...":note.content).font(.subheadline).foregroundStyle(QF.muted).lineLimit(2).lineSpacing(5)
                }.frame(maxWidth:.infinity,alignment:.leading).padding(.vertical,3)
            }.buttonStyle(.plain)
            HStack {
                Text(note.createdAt,format:.dateTime.day().month()).font(.caption2).foregroundStyle(QF.muted)
                Spacer()
                Button { Task { await store.toggle(note,favorite:false) } } label: { Image(systemName:note.isPinned ? "pin.fill":"pin").frame(width:40,height:40).foregroundStyle(QF.primary) }.accessibilityLabel("Бекіту")
                Button { Task { await store.toggle(note,favorite:true) } } label: { Image(systemName:note.isFavorite ? "heart.fill":"heart").frame(width:40,height:40).foregroundStyle(Color(hex:0xC57093)) }.accessibilityLabel("Таңдаулы")
            }
        }.padding(22).background(QF.tint(note.color),in:RoundedRectangle(cornerRadius:27))
            .overlay(alignment:.topTrailing) { UnevenRoundedRectangle(bottomLeadingRadius:10).fill(.white.opacity(0.35)).frame(width:24,height:24).accessibilityHidden(true) }
            .clipShape(RoundedRectangle(cornerRadius:27))
    }
}
