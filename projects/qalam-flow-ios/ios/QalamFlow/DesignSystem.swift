import SwiftUI

enum QF {
    static let ink = Color(hex:0x303247), muted = Color(hex:0x666B83)
    static let primary = Color(hex:0x7A73D8), teal = Color(hex:0x279F9A)
    static let background = Color(hex:0xF9F8FD)
    static let gradient = LinearGradient(colors:[Color(hex:0x9188E6),Color(hex:0x6E68C8)],startPoint:.topLeading,endPoint:.bottomTrailing)
    static func tint(_ key: String) -> Color {
        Color(hex:["lavender":0xEEE9FC,"blue":0xE7F1FD,"mint":0xE5F5ED,"yellow":0xFFF4D8,"pink":0xFBE7EF,"peach":0xFFF0E4][key] ?? 0xEEE9FC)
    }
}
extension Color {
    init(hex: UInt32) { self.init(.sRGB,red:Double((hex>>16)&255)/255,green:Double((hex>>8)&255)/255,blue:Double(hex&255)/255,opacity:1) }
}
struct PrimaryButton: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.font(.system(.subheadline,design:.rounded,weight:.bold))
            .foregroundStyle(.white).frame(maxWidth:.infinity).padding(.vertical,16)
            .background(QF.gradient,in:RoundedRectangle(cornerRadius:19))
            .shadow(color:QF.primary.opacity(0.18),radius:12,y:6)
            .opacity(configuration.isPressed ? 0.8:1)
    }
}
struct SoftButton: ButtonStyle {
    var danger = false
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.font(.system(.subheadline,design:.rounded,weight:.bold))
            .foregroundStyle(danger ? Color(hex:0xB85470):QF.primary).padding(14)
            .background(danger ? QF.tint("pink"):QF.tint("lavender"),in:RoundedRectangle(cornerRadius:16))
            .opacity(configuration.isPressed ? 0.7:1)
    }
}
struct AmbientBackground: View {
    var body: some View {
        ZStack {
            QF.background
            VStack { HStack { Circle().fill(QF.tint("blue")).frame(width:270,height:270).blur(radius:65); Spacer() }; Spacer() }
            VStack { Spacer().frame(height:120); HStack { Spacer(); Circle().fill(QF.tint("lavender")).frame(width:230,height:230).blur(radius:65) }; Spacer() }
        }.ignoresSafeArea()
    }
}
struct BrandView: View {
    var body: some View {
        HStack(spacing:10) {
            Image(systemName:"pencil.tip.crop.circle").font(.system(size:27)).foregroundStyle(.white)
                .frame(width:45,height:45).background(QF.gradient,in:RoundedRectangle(cornerRadius:15))
            VStack(alignment:.leading,spacing:2) {
                Text("QalamFlow").font(.system(size:23,weight:.heavy,design:.rounded))
                Text("SMART PERSONAL JOURNAL").font(.system(size:8,weight:.bold)).tracking(1.5).foregroundStyle(QF.muted)
            }
        }.foregroundStyle(QF.ink)
    }
}
struct JournalArt: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    var animated = true
    @State private var floating = false
    var body: some View {
        ZStack {
            Circle().fill(.white.opacity(0.5)).frame(width:185,height:185)
            Ellipse().fill(QF.primary.opacity(0.08)).frame(width:180,height:18).offset(y:88)
            Image(systemName:"cloud.fill").font(.system(size:46)).foregroundStyle(.white.opacity(0.9)).offset(x:-88,y:-48)
            Image(systemName:"cloud.fill").font(.system(size:32)).foregroundStyle(.white).offset(x:83,y:-77)
            ZStack(alignment:.leading) {
                RoundedRectangle(cornerRadius:18).fill(Color(hex:0xA99BDB)).frame(width:133,height:156).offset(x:-10,y:6)
                RoundedRectangle(cornerRadius:16).fill(Color(hex:0xFFFAF0)).frame(width:133,height:156)
                RoundedRectangle(cornerRadius:8).fill(Color(hex:0xD8CDF4)).frame(width:19,height:156)
                VStack(alignment:.leading,spacing:13) {
                    ForEach(0..<4) { i in Capsule().fill(Color(hex:0xC4BDD9)).frame(width:i%2==0 ? 75:55,height:4) }
                    Image(systemName:"checkmark").font(.system(size:25,weight:.bold)).foregroundStyle(Color(hex:0xA5CFC1)).padding(.top,4)
                }.padding(.leading,34)
            }.rotationEffect(.degrees(-10)).offset(y:3)
            Image(systemName:"pencil").font(.system(size:88,weight:.regular)).foregroundStyle(Color(hex:0x7970C4)).rotationEffect(.degrees(-24)).offset(x:72,y:18)
            Image(systemName:"leaf.fill").font(.system(size:35)).foregroundStyle(Color(hex:0xA7D5C0)).rotationEffect(.degrees(-35)).offset(x:-89,y:55)
            RoundedRectangle(cornerRadius:5).fill(Color(hex:0xE5BBAC)).frame(width:29,height:26).offset(x:-86,y:84)
            ForEach(0..<3) { index in
                Image(systemName:"sparkle").font(.system(size:index==0 ? 23:15)).foregroundStyle(Color(hex:0xDFC374))
                    .offset(x:[90.0,-104.0,98.0][index],y:[-18.0,0.0,77.0][index])
            }
        }.frame(width:240,height:205).offset(y:floating ? -5:3)
            .task(id: animated && !reduceMotion) {
                floating = false
                guard animated && !reduceMotion else { return }
                while !Task.isCancelled {
                    withAnimation(.easeInOut(duration:3.5)) { floating.toggle() }
                    do { try await Task.sleep(for:.seconds(3.5)) } catch { break }
                }
            }.accessibilityHidden(true)
    }
}
struct Eyebrow: View {
    var text: String
    var body: some View { Text(text).font(.system(size:10,weight:.heavy)).tracking(1.7).foregroundStyle(QF.primary) }
}
struct SectionCard<Content: View>: View {
    var title: String?
    @ViewBuilder var content: Content
    var body: some View {
        VStack(alignment:.leading,spacing:17) {
            if let title { Text(title).font(.system(.headline,design:.rounded,weight:.bold)) }
            content
        }.frame(maxWidth:.infinity,alignment:.leading).padding(22)
            .background(.white.opacity(0.85),in:RoundedRectangle(cornerRadius:25))
            .overlay(RoundedRectangle(cornerRadius:25).stroke(.white,lineWidth:1))
    }
}
struct Badge: View {
    var text: String
    var body: some View {
        Text(text).font(.system(.caption2,design:.rounded,weight:.bold)).foregroundStyle(QF.primary)
            .padding(.horizontal,11).padding(.vertical,6).background(.white.opacity(0.65),in:RoundedRectangle(cornerRadius:10))
    }
}
struct MetricView: View {
    var icon: String; var count: Int; var label: String; var tint = "lavender"
    var body: some View {
        VStack(alignment:.leading,spacing:11) {
            Image(systemName:icon).font(.system(size:17)).foregroundStyle(QF.primary)
                .frame(width:35,height:35).background(QF.tint(tint),in:RoundedRectangle(cornerRadius:12))
            Text(count,format:.number).font(.system(size:25,weight:.heavy,design:.rounded)).contentTransition(.numericText())
            Text(label).font(.system(size:10,weight:.medium)).foregroundStyle(QF.muted).lineLimit(2)
        }.frame(maxWidth:.infinity,alignment:.leading).padding(14)
            .background(.white.opacity(0.85),in:RoundedRectangle(cornerRadius:22))
    }
}
