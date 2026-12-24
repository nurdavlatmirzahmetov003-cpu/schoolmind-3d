package kz.cyberlogic.quest.ui

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.*
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.*
import androidx.compose.ui.text.font.*
import androidx.compose.ui.unit.*
import kz.cyberlogic.quest.data.QuestData
import kz.cyberlogic.quest.model.PlayerState

@Composable fun WelcomeScreen(onStart: (String)->Unit) {
    var name by rememberSaveable { mutableStateOf("") }
    Page {
        Spacer(Modifier.height(12.dp))
        Label("LEARN. PLAY. RESTORE.",Blue)
        Box(Modifier.fillMaxWidth().height(265.dp).clip(RoundedCornerShape(30.dp)).background(Brush.verticalGradient(listOf(Ink,Color(0xFF163958))))) {
            CyberCity(Modifier.fillMaxSize())
            Row(Modifier.align(Alignment.TopStart).padding(20.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(10.dp)) { Glyph("ϟ",Cyan,40.dp); Label("CYBER CITY / OFFLINE",Cyan) }
            ChipOverlay("01  /  ЖАҢА МИССИЯ",Modifier.align(Alignment.BottomStart).padding(20.dp))
        }
        Column(verticalArrangement=Arrangement.spacedBy(6.dp)) {
            Text("CYBER\nLOGIC QUEST",fontSize=36.sp,lineHeight=39.sp,fontWeight=FontWeight.Black,letterSpacing=(-1.2).sp,color=Ink)
            Text("Логика әлеміне саяхат",fontSize=17.sp,color=Blue,fontWeight=FontWeight.Medium)
        }
        Text("Қаланы құтқаратын код — сенің ойыңда. Логикалық модульдерді жөндеп, Cyber City жүйесін қайта іске қос.",color=Muted)
        OutlinedTextField(value=name,onValueChange={name=it.take(32)},label={Text("Сенің атың")},placeholder={Text("Атыңды енгіз")},singleLine=true,shape=RoundedCornerShape(16.dp),modifier=Modifier.fillMaxWidth(),leadingIcon={Icon(Icons.Outlined.PersonOutline,null)})
        Primary("Саяхатты бастау",enabled=name.isNotBlank()) { onStart(name) }
        TextButton(onClick={onStart("Қонақ")},modifier=Modifier.align(Alignment.CenterHorizontally)) { Text("Қонақ ретінде бастау") }
        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween) { Chip("10-сынып"); Chip("Интернетсіз"); Chip("6 деңгей") }
    }
}
@Composable private fun ChipOverlay(text: String,modifier: Modifier) { Text(text,color=Cyan,fontSize=10.sp,letterSpacing=1.sp,fontWeight=FontWeight.Bold,modifier=modifier.clip(RoundedCornerShape(8.dp)).background(Color.White.copy(alpha=.08f)).padding(10.dp)) }
@Composable fun StoryScreen(onStart: ()->Unit) {
    Page {
        Spacer(Modifier.height(8.dp)); Label("INCOMING TRANSMISSION",Blue)
        Title("Cyber City сені күтеді", "Операция: логикалық жүйені қалпына келтіру")
        Box(Modifier.fillMaxWidth().height(275.dp).clip(RoundedCornerShape(28.dp)).background(Ink)) { CyberCity(Modifier.fillMaxSize()); ChipOverlay("SYSTEM STATUS • АҚАУ АНЫҚТАЛДЫ",Modifier.align(Alignment.TopStart).padding(18.dp)) }
        Panel {
            Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(12.dp)) { Glyph("AI",Purple); Column { Text("NOVA • сенің көмекшің",fontWeight=FontWeight.Bold); Text("Жүйелік хабарлама",color=Muted,fontSize=12.sp) } }
            Text("Cyber City жүйесінде ақау пайда болды! AND, OR және NOT модульдері бұзылды.")
            Text("Сен — жас бағдарламашысың. Миссияларды орында, жаңа аймақтарды аш және қаланы құтқар.",color=Muted)
        }
        Primary("Миссияны бастау",icon=Icons.Outlined.PlayArrow,onClick=onStart)
    }
}
@Composable fun Dashboard(state: PlayerState,onLevel: (Int)->Unit,onMap: ()->Unit,onChallenge: ()->Unit,onResume: ()->Unit) {
    val next=state.unlockedLevels
    val level=QuestData.levels[next-1]
    val restored=state.stars.keys.count { (state.stars[it]?:0)>0 }
    Page {
        Column(verticalArrangement=Arrangement.spacedBy(5.dp)) { Label("СЕНІҢ ЦИФРЛЫҚ САЯХАТЫҢ"); Text("Қош келдің, ${state.playerName}!",style=MaterialTheme.typography.headlineMedium); Text("Бүгін бір қадам жақынырақ бол.",color=Muted,fontSize=13.sp) }
        Box(Modifier.fillMaxWidth().clip(RoundedCornerShape(28.dp)).background(Brush.linearGradient(listOf(Color(0xFF101F3C),Color(0xFF19476A))))) {
            Column(Modifier.padding(22.dp)) {
                Row(verticalAlignment=Alignment.CenterVertically) { ChipOverlay("●  МИССИЯ БЕЛСЕНДІ",Modifier); Spacer(Modifier.weight(1f)); Text("0${next} / 06",color=Cyan,fontFamily=FontFamily.Monospace,fontSize=12.sp) }
                Spacer(Modifier.height(15.dp))
                Text(if(state.gameCompleted) "Сен қаланы\nқұтқардың." else "Қаланың болашағы\nсенің қолыңда.",fontSize=27.sp,lineHeight=33.sp,fontWeight=FontWeight.Bold,color=Color.White,letterSpacing=(-.7).sp)
                Text("CYBER CITY • SYSTEM RECOVERY",color=Color(0xFF9DBBD0),fontSize=9.sp,letterSpacing=1.4.sp,modifier=Modifier.padding(top=10.dp))
                CyberCity(Modifier.fillMaxWidth().height(170.dp),state.gameCompleted)
                Button(onClick={if(state.session!=null) onResume() else onLevel(next)},modifier=Modifier.fillMaxWidth().height(52.dp),colors=ButtonDefaults.buttonColors(containerColor=Cyan,contentColor=Ink),shape=RoundedCornerShape(14.dp)) {
                    Icon(Icons.Outlined.PlayArrow,null,Modifier.size(20.dp)); Spacer(Modifier.width(8.dp)); Text(if(state.session!=null) "Миссияны жалғастыру" else "${level.name} • бастау",fontWeight=FontWeight.Bold); Spacer(Modifier.weight(1f)); Icon(Icons.Outlined.ArrowForward,null,Modifier.size(18.dp))
                }
            }
        }
        Row(horizontalArrangement=Arrangement.spacedBy(12.dp)) { Stat("${state.xp}","XP ұпай",Icons.Outlined.Bolt,Blue,Modifier.weight(1f)); Stat("${state.coins}","Монета",Icons.Outlined.Toll,Color(0xFFDDA437),Modifier.weight(1f)) }
        Row(horizontalArrangement=Arrangement.spacedBy(12.dp)) { Stat("${state.totalStars} / 18","Жұлдыз",Icons.Outlined.StarOutline,Purple,Modifier.weight(1f)); Stat("${next} / 6","Деңгей",Icons.Outlined.Layers,Green,Modifier.weight(1f)) }
        Panel {
            Row(verticalAlignment=Alignment.CenterVertically) { Text("Қаланы қалпына келтіру",fontWeight=FontWeight.SemiBold,fontSize=14.sp); Spacer(Modifier.weight(1f)); Text("${restored*100/6}%",color=Blue,fontWeight=FontWeight.Bold) }
            Meter(restored/6f)
            Row(verticalAlignment=Alignment.CenterVertically) { Text("$restored / 6 модуль іске қосылды",color=Muted,fontSize=12.sp); Spacer(Modifier.weight(1f)); TextButton(onClick=onMap,contentPadding=PaddingValues(0.dp)) { Text("Карта",fontSize=12.sp); Icon(Icons.Outlined.ArrowForward,null,Modifier.size(15.dp)) } }
        }
        Row(verticalAlignment=Alignment.CenterVertically) { Text("Келесі аялдама",style=MaterialTheme.typography.titleLarge); Spacer(Modifier.weight(1f)); Text("EXPLORE",color=Muted,fontSize=9.sp,letterSpacing=1.sp) }
        LevelCard(level.id,state) { onLevel(level.id) }
        ChallengeCard(onChallenge)
        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.Center) { Icon(Icons.Outlined.CloudDone,null,Modifier.size(14.dp),tint=Muted); Spacer(Modifier.width(6.dp)); Text("Прогресс құрылғыда автоматты сақталады",color=Muted,fontSize=10.sp) }
    }
}
@Composable fun ChallengeCard(onClick: ()->Unit) {
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(Color(0xFFE8F3F2)).clickable(onClick=onClick).padding(20.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(13.dp)) {
        Glyph("ϟ",Green); Column(Modifier.weight(1f)) { Text("30 секундтық Challenge",fontWeight=FontWeight.Bold,fontSize=14.sp); Text("5 сұрақ • өз жылдамдығыңды сына",color=Muted,fontSize=11.sp) }; Icon(Icons.Outlined.ArrowForward,null,tint=Green)
    }
}
@Composable fun LevelCard(id: Int,state: PlayerState,onClick: ()->Unit) {
    val level=QuestData.levels[id-1];val locked=id>state.unlockedLevels;val count=state.stars[id]?:0
    val color=when(id) { 2->Blue;3->Green;4->Purple;5->Color(0xFFE6A133);6->Purple;else->Blue }
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(Color.White).border(1.dp,if(!locked && id==state.unlockedLevels) Blue.copy(alpha=.35f) else Line,RoundedCornerShape(22.dp)).clickable(enabled=!locked,onClick=onClick).padding(17.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(14.dp)) {
        Glyph(if(locked) "·" else level.symbol,if(locked) Muted else color)
        Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(4.dp)) { Label(if(id==6) "FINAL LEVEL" else "LEVEL 0$id",if(locked) Muted else color); Text(level.name,fontSize=15.sp,fontWeight=FontWeight.Bold,color=if(locked) Muted else Ink); Text(if(locked) "Алдыңғы деңгейді аяқта" else level.description,fontSize=11.sp,color=Muted); if(count>0) Stars(count) }
        Icon(if(locked) Icons.Outlined.Lock else if(count>0) Icons.Outlined.CheckCircle else Icons.Outlined.ChevronRight,null,Modifier.size(21.dp),tint=if(locked) Muted else if(count>0) Green else Blue)
    }
}
@Composable fun MapScreen(state: PlayerState,onLevel: (Int)->Unit) {
    Page {
        Label("WORLD MAP",Blue); Title("Cyber City картасы","Әр модуль — жаңа білім. Барлық 6 аймақты аш.")
        Box(Modifier.fillMaxWidth().height(210.dp).clip(RoundedCornerShape(26.dp)).background(Ink)) { CyberCity(Modifier.fillMaxSize(),state.gameCompleted); ChipOverlay("${state.stars.values.count { it>0 }} / 6 АЙМАҚ ҚАЛПЫНА КЕЛДІ",Modifier.align(Alignment.TopStart).padding(16.dp)) }
        QuestData.levels.forEach { level -> LevelCard(level.id,state) { onLevel(level.id) } }
        Text("Келесі деңгей алғашқы жауаптардың кемінде 50%-ы дұрыс болғанда ашылады. 80% — финалдық оқу мақсаты.",fontSize=12.sp,color=Muted)
    }
}
@Composable fun MissionsScreen(state: PlayerState,onLevel: (Int)->Unit,onChallenge: ()->Unit) {
    Page { Label("MISSION CONTROL",Blue); Title("Миссиялар","Үйрен. Тәжірибе жаса. Жүйені іске қос."); ChallengeCard(onChallenge)
        Panel(color=Color(0xFFEAF0FF)) { Text("NOVA-дан кеңес",fontWeight=FontWeight.Bold,color=Blue); Text("Алғашқы дұрыс жауап: +15 XP. Әр 3 дұрыс жауаптан кейін +10 combo бонусы. Кеңес бір рет 1 монета алады; монета болмаса тегін.",color=Ink,fontSize=13.sp) }
        QuestData.levels.filter { it.id<=state.unlockedLevels }.forEach { level -> LevelCard(level.id,state) { onLevel(level.id) } }
    }
}
@Composable fun BranchScreen(onSelect: (String)->Unit) {
    Page { Label("CHOOSE YOUR PATH",Purple); Title("Үш жол. Бір мақсат.","Cyber Core жүйесіне кіру үшін қай жолды таңдайсың?")
        Box(Modifier.fillMaxWidth().height(180.dp).clip(RoundedCornerShape(24.dp)).background(Ink)) { CyberCity(Modifier.fillMaxSize()) }
        QuestData.branches.forEachIndexed { index, branch ->
            val color=listOf(Blue,Purple,Green)[index]
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp)).background(Color.White).border(1.dp,color.copy(alpha=.25f),RoundedCornerShape(24.dp)).clickable { onSelect(branch.id) }.padding(20.dp),verticalArrangement=Arrangement.spacedBy(12.dp)) {
                Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(14.dp)) { Glyph(branch.symbol,color); Column(Modifier.weight(1f)) { Label("PATH 0${index+1}",color); Text(branch.name,fontWeight=FontWeight.Bold,fontSize=16.sp) }; Icon(Icons.Outlined.ArrowForward,null,tint=color) }
                Text(branch.description,color=Muted,fontSize=13.sp); Chip("10 тапсырма • мақсат 80%",color)
            }
        }
    }
}
