import SwiftUI

struct AuthView: View {
    @ObservedObject var store: JournalStore
    @State private var register = false
    @State private var name = "", username = "", password = "", repeated = ""
    @State private var showPassword = false
    @State private var error: String?
    var body: some View {
        ScrollView {
            VStack(spacing:20) {
                BrandView().padding(.top,20)
                JournalArt(animated:store.animations)
                VStack(spacing:10) {
                    Eyebrow(text:"ОЙЛАРЫҢА АРНАЛҒАН ЖЫЛЫ МЕКЕН")
                    Text("Өзіңе уақыт бөл.\nОйларыңа еркіндік бер.").font(.system(size:29,weight:.heavy,design:.rounded)).multilineTextAlignment(.center)
                    Text("Бір ойдан басталған кішкентай жазба — үлкен өзгерістің алғашқы қадамы.")
                        .font(.subheadline).foregroundStyle(QF.muted).multilineTextAlignment(.center)
                }
                SectionCard {
                    Text(register ? "Жаңа әңгімеңді баста ✨":"Қайта келгеніңе қуаныштымыз ✨").font(.system(.title3,design:.rounded,weight:.bold))
                    Picker("Аккаунт",selection:$register) { Text("Кіру").tag(false); Text("Тіркелу").tag(true) }.pickerStyle(.segmented)
                    if register { field("Атыңыз") { TextField("Сені қалай атаймыз?",text:$name).textContentType(.givenName) } }
                    field("Username") { TextField("Мысалы: nurik",text:$username).textContentType(.username).textInputAutocapitalization(.never).autocorrectionDisabled() }
                    field("Құпиясөз") {
                        HStack {
                            Group { if showPassword { TextField("Кемінде 8 таңба",text:$password) } else { SecureField("Кемінде 8 таңба",text:$password) } }
                                .textContentType(register ? .newPassword:.password).textInputAutocapitalization(.never).autocorrectionDisabled()
                            Button { showPassword.toggle() } label: { Image(systemName:showPassword ? "eye.slash":"eye").frame(width:35,height:35) }
                                .accessibilityLabel(showPassword ? "Құпиясөзді жасыру":"Құпиясөзді көрсету")
                        }
                    }
                    if register { field("Құпиясөзді қайталау") { SecureField("Тағы енгізіңіз",text:$repeated).textContentType(.newPassword) } }
                    if let error { Text(error).font(.caption).foregroundStyle(Color(hex:0xB85470)).accessibilityAddTraits(.isStaticText) }
                    Button {
                        Task { do { try await store.authenticate(name:name,username:username,password:password,repeatPassword:repeated,register:register); password = ""; repeated = "" }
                            catch { self.error = error.localizedDescription } }
                    } label: {
                        HStack { if store.authenticating { ProgressView().tint(.white) }; Text(register ? "Күнделігімді бастау":"Менің кеңістігіме кіру"); Image(systemName:"sparkles") }
                    }.buttonStyle(PrimaryButton()).disabled(store.authenticating)
                    Text("Аккаунт пен жазбалар осы iPhone-да сақталады. Бұлтпен автоматты синхрондау жоқ.")
                        .font(.caption2).foregroundStyle(QF.muted).multilineTextAlignment(.center).frame(maxWidth:.infinity)
                }
            }.padding(24).frame(maxWidth:500).frame(maxWidth:.infinity)
        }.scrollDismissesKeyboard(.interactively).onChange(of:register) { _,_ in error = nil }
    }
    private func field<Content: View>(_ title: String,@ViewBuilder content: ()->Content) -> some View {
        VStack(alignment:.leading,spacing:9) {
            Text(title).font(.system(.caption,design:.rounded,weight:.bold))
            content().padding(.horizontal,15).padding(.vertical,12).background(QF.background,in:RoundedRectangle(cornerRadius:15))
        }
    }
}

struct WelcomeView: View {
    @ObservedObject var store: JournalStore
    var body: some View {
        ScrollView {
            VStack(spacing:26) {
                BrandView().padding(.top,35)
                JournalArt(animated:store.animations).padding(.vertical,15)
                Eyebrow(text:"СЕНІҢ ЖАҢА БАСТАМАҢ")
                Text("Қош келдің,\n\(store.user?.name ?? "досым")! ✨").font(.system(size:34,weight:.heavy,design:.rounded)).multilineTextAlignment(.center)
                Text("Мұнда мінсіз сөйлемдер іздеудің қажеті жоқ. Өзіңдей бол, ойларыңды жаз, кішкентай сәттерді сақта.")
                    .foregroundStyle(QF.muted).multilineTextAlignment(.center).lineSpacing(7)
                Button { store.firstWelcome = false } label: { Label("Менің кеңістігімді ашу",systemImage:"sparkles") }.buttonStyle(PrimaryButton())
                Text("Бәрі бір кішкентай ойдан басталады.").font(.caption).foregroundStyle(QF.muted)
            }.padding(28).frame(maxWidth:480).frame(maxWidth:.infinity)
        }
    }
}
