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
import kz.cyberlogic.quest.model.*
import kz.cyberlogic.quest.viewmodel.GameViewModel

@Composable fun AchievementsScreen(state: PlayerState) {
    Page { Label("YOUR COLLECTION",Purple);Title("Жетістіктер","${state.achievements.size} / 6 марапат ашылды. Әр қадамыңның мәні бар.")
        Panel(color=Ink) { Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(16.dp)) { Glyph("★",Cyan,64.dp);Column { Text("${state.totalStars} жұлдыз",color=Color.White,fontSize=25.sp,fontWeight=FontWeight.Bold);Text("Ең ұзақ combo: ${state.bestCombo}",color=Cyan,fontSize=12.sp) } };Meter(state.achievements.size/6f,Cyan) }
        QuestData.badges.forEachIndexed { index,(id,title,description) ->
            val unlocked=id in state.achievements;val color=if(unlocked) listOf(Blue,Green,Purple,Color(0xFFE0AA39),Blue,Purple)[index] else Muted
            Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(Color.White).border(1.dp,Line,RoundedCornerShape(22.dp)).padding(18.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(14.dp)) {
                Glyph(listOf("01","&","ϟ","★","⌘","♛")[index],color,56.dp)
                Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(4.dp)) { Text(title,fontSize=16.sp,fontWeight=FontWeight.Bold,color=if(unlocked) Ink else Muted);Text(description,color=Muted,fontSize=12.sp);Text(if(unlocked) "МАРАПАТ АШЫЛДЫ" else "ӘЛІ АШЫЛМАҒАН",fontSize=9.sp,letterSpacing=1.sp,color=color,fontWeight=FontWeight.Bold) }
                Icon(if(unlocked) Icons.Outlined.CheckCircle else Icons.Outlined.Lock,null,Modifier.size(18.dp),tint=color)
            }
        }
    }
}
@Composable fun CompletionScreen(state: PlayerState,onContinue: ()->Unit,onRetry: ()->Unit,onResults: ()->Unit) {
    val result=state.results.lastOrNull() ?: return
    val good=result.percent>=80
    val final=result.ending.isNotBlank()
    val branch=QuestData.branches.find {it.id==result.branch}
    val title=when { result.challenge->"Challenge аяқталды!"; result.ending=="master"->"MASTER PROGRAMMER";result.ending=="good"->"CYBER CITY ҚҰТҚАРЫЛДЫ!";result.ending=="retry"->"Қала сенің көмегіңді күтеді";result.stars==0->"Тағы жаттығып көр";else->"Модуль қалпына келді!" }
    Page {
        Label(if(final) "FINAL TRANSMISSION" else "MISSION REPORT",if(good) Green else Blue);Title(title)
        Box(Modifier.fillMaxWidth().height(230.dp).clip(RoundedCornerShape(26.dp)).background(Ink)) { CyberCity(Modifier.fillMaxSize(),good);Text(if(result.ending=="master") "♛" else if(good) "✓" else "↻",fontSize=28.sp,color=Cyan,modifier=Modifier.align(Alignment.TopEnd).padding(18.dp)) }
        if(final) Text(when(result.ending) { "master"->"Барлық жұлдыз сенде! Cyber City ең жоғары қуатқа шықты.";"good"->"Сен логикалық жүйені сәтті қалпына келтірдің! ${branch?.title} жолы арқылы ${when(result.branch) {"logic"->"қаланың қуат желісі қайта қосылды.";"security"->"қорғаныс жүйесі толық іске қосылды.";else->"NOVA жасанды интеллекті қайта оянды."}}";else->"Cyber City жүйесінің кейбір бөліктері әлі жұмыс істемейді. Тапсырмаларды қайталап, нәтижеңді жақсарт!" },color=Muted)
        Panel {
            Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically) { Text("${result.percent}%",fontSize=48.sp,fontWeight=FontWeight.Bold,color=if(good) Green else Blue);Spacer(Modifier.weight(1f));Column(horizontalAlignment=Alignment.End) {Text("${result.correct} / ${result.total}",fontWeight=FontWeight.Bold,fontSize=20.sp);Text("алғашқы жауап дұрыс",fontSize=11.sp,color=Muted)} }
            Meter(result.percent/100f,if(good) Green else Blue)
            Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween) { Chip("+${result.xp} XP",Green);if(!result.challenge) Stars(result.stars) }
            if(final) Text(if(good) "✓ Оқу мақсаты орындалды" else "Тақырыпты тағы бір рет қайталап көр",fontWeight=FontWeight.Bold,color=if(good) Green else Blue)
        }
        if(!result.challenge && result.stars>0 && !final) Primary("Келесі деңгей",onClick=onContinue)
        if(result.challenge || result.stars==0 || final) Primary(if(final && good) "Нәтиже және рефлексия" else "Қайта әрекет жасау",onClick=if(final&&good) onResults else onRetry)
        if(!final || !good) OutlinedButton(onClick=onResults,modifier=Modifier.fillMaxWidth().height(50.dp),shape=RoundedCornerShape(16.dp)) {Text("Толық нәтижелер")}
    }
}
@Composable fun ResultsScreen(vm: GameViewModel) {
    val state=vm.state
    val assessments=state.results.filterNot {it.challenge}.groupBy {it.level}.values.map {it.last()}
    val final=assessments.firstOrNull {it.level==6}
    val last=final ?: state.results.lastOrNull()
    var learned by rememberSaveable {mutableStateOf(state.reflection[0])};var difficult by rememberSaveable {mutableStateOf(state.reflection[1])};var rating by rememberSaveable {mutableStateOf(state.reflection[2])}
    var saved by remember {mutableStateOf(false)}
    Page {
        Label("LEARNING ANALYTICS",Blue);Title("Сенің нәтижелерің", "${state.playerName} • Логикалық амалдар және ақиқат кестесі")
        if(last==null) {
            Panel { Glyph("▦",Blue,64.dp);Text("Алғашқы нәтижені жина",style=MaterialTheme.typography.titleLarge);Text("Миссия аяқталғанда дәлдік, XP және мұғалімге арналған қорытынды осында көрсетіледі.",color=Muted) }
        } else {
            Panel { Row(verticalAlignment=Alignment.CenterVertically) {Column(Modifier.weight(1f)) {Label(if(final!=null) "ФИНАЛДЫҚ БАҒАЛАУ" else if(last.challenge) "CHALLENGE НӘТИЖЕСІ" else "СОҢҒЫ МИССИЯ");Text("${last.percent}%",fontSize=44.sp,fontWeight=FontWeight.Bold,color=Blue)};Glyph(if(last.percent>=80) "✓" else "↻",if(last.percent>=80) Green else Purple,70.dp)}
                Meter(last.percent/100f)
                Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween) {Chip("Дұрыс: ${last.correct}",Green);Chip("Қате: ${last.total-last.correct}",Purple);Chip("Барлығы: ${last.total}")}
                if(final!=null) Text(if(final.percent>=80) "✓ Оқу мақсаты орындалды" else "Оқу мақсаты: тағы қайталап көр",fontWeight=FontWeight.Bold,color=if(final.percent>=80) Green else Purple)
                else Text("Оқу мақсаты финалдағы 10 тапсырма арқылы бағаланады. Мақсат: кемінде 80%.",fontSize=12.sp,color=Muted)
                Row(horizontalArrangement=Arrangement.spacedBy(12.dp)) {Chip("+${last.xp} XP");if(!last.challenge) Stars(last.stars)}
            }
            val attempts=assessments.flatMap {it.attempts}
            val topicStats=listOf("AND","OR","NOT","TABLE").map { topic -> val part=attempts.filter {it.topic==topic};Triple(topic,part.size,if(part.isEmpty()) 0 else part.count {it.correct}*100/part.size) }
            Panel { Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(10.dp)) {Icon(Icons.Outlined.School,null,tint=Blue);Text("Мұғалімге арналған қорытынды",fontWeight=FontWeight.Bold,fontSize=14.sp)}
                Text("Оқушы: ${state.playerName}\nТақырып: логикалық амалдар\nҚателер: ${attempts.count {!it.correct}}\nФиналдық ең жақсы нәтиже: ${state.highScore}%",fontSize=13.sp,color=Muted)
                topicStats.forEach {(topic,count,percent)->Column(verticalArrangement=Arrangement.spacedBy(7.dp)) {Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween) {Text(if(topic=="TABLE") "Ақиқат кестесі" else topic,fontWeight=FontWeight.SemiBold,fontSize=12.sp);Text(if(count==0) "Әлі бағаланбады" else "$percent% • $count сұрақ",color=Muted,fontSize=12.sp)};if(count>0) Meter(percent/100f,if(percent>=80) Green else Purple)} }
                val weak=topicStats.filter {it.second>0 && it.third<80}.map {if(it.first=="TABLE") "ақиқат кестелері" else it.first}
                Text(if(weak.isEmpty()) "Ұсыныс: аралас логикалық өрнектермен жаттығуды жалғастыр." else "Қайталау ұсынысы: ${weak.joinToString(", ")}.",fontSize=12.sp,color=Blue)
                Text("Әр деңгейдің соңғы нәтижесі және алғашқы әрекеттер ғана есептеледі. Challenge бөлек сақталады.",fontSize=10.sp,color=Muted)
            }
            Panel {Text("Рефлексия",style=MaterialTheme.typography.titleLarge);Text("Бүгінгі саяхатың туралы ойлан.",color=Muted,fontSize=12.sp)
                OutlinedTextField(learned,{learned=it.take(500);saved=false},label={Text("Қандай жаңа нәрсе үйрендің?",fontSize=12.sp)},modifier=Modifier.fillMaxWidth(),shape=RoundedCornerShape(14.dp))
                OutlinedTextField(difficult,{difficult=it.take(500);saved=false},label={Text("Қай тапсырма қиын болды?",fontSize=12.sp)},modifier=Modifier.fillMaxWidth(),shape=RoundedCornerShape(14.dp))
                Text("Өз нәтижеңді қалай бағалайсың?",fontSize=13.sp,fontWeight=FontWeight.Medium)
                listOf("😊 Өте жақсы","🙂 Жақсы","😐 Орташа","😕 Қиын болды").forEach { value -> Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(if(rating==value) Blue.copy(alpha=.07f) else Paper).clickable {rating=value;saved=false}.padding(12.dp),verticalAlignment=Alignment.CenterVertically) {Text(value,modifier=Modifier.weight(1f),fontSize=13.sp);if(rating==value) Icon(Icons.Outlined.Check,null,tint=Blue,modifier=Modifier.size(18.dp))} }
                Primary(if(saved) "Сақталды" else "Рефлексияны сақтау",icon=Icons.Outlined.Check,enabled=!saved) {vm.reflect(listOf(learned,difficult,rating));saved=true}
            }
            Panel {Text("Миссиялар тарихы",fontWeight=FontWeight.Bold);state.results.takeLast(10).reversed().forEach { r ->Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween) {Column(Modifier.weight(1f)) {Text(if(r.challenge) "Challenge" else QuestData.levels[r.level-1].name,fontSize=13.sp);if(r.branch.isNotEmpty()) Text(QuestData.branches.first {it.id==r.branch}.title,color=Muted,fontSize=10.sp)};Text("${r.correct}/${r.total} • ${r.percent}%",color=if(r.percent>=80) Green else Blue,fontSize=12.sp,fontWeight=FontWeight.Bold)} } }
        }
    }
}
@Composable fun SettingsScreen(vm: GameViewModel,onReset: ()->Unit) {
    var name by rememberSaveable {mutableStateOf(vm.state.playerName)};var reset by remember {mutableStateOf(false)};var renamed by remember {mutableStateOf(false)}
    Page {Label("PREFERENCES",Blue);Title("Баптаулар","Саяхатты өзіңе ыңғайлы ет.")
        Panel {Text("Оқушы профилі",fontWeight=FontWeight.Bold);OutlinedTextField(name,{name=it.take(32);renamed=false},label={Text("Атың")},singleLine=true,modifier=Modifier.fillMaxWidth(),shape=RoundedCornerShape(14.dp));Primary(if(renamed) "Сақталды" else "Атын сақтау",enabled=name.isNotBlank()&&!renamed,icon=Icons.Outlined.Check) {vm.rename(name);renamed=true} }
        Panel {Row(verticalAlignment=Alignment.CenterVertically) {Column(Modifier.weight(1f)) {Text("Дыбыстық белгі",fontWeight=FontWeight.SemiBold);Text("Жауаптан кейін қысқа дыбыс",color=Muted,fontSize=11.sp)};Switch(vm.state.sound,{vm.settings(sound=it)})};Row(verticalAlignment=Alignment.CenterVertically) {Column(Modifier.weight(1f)) {Text("Анимациялар",fontWeight=FontWeight.SemiBold);Text("Қала мен прогресс қозғалысы",color=Muted,fontSize=11.sp)};Switch(vm.state.animations,{vm.settings(animations=it)})} }
        Panel {Text("Практикалық тапсырма талаптары",style=MaterialTheme.typography.titleMedium)
            listOf("Нысаналы аудитория: 10-сынып, 15–17 жас","Өлшенетін оқу нәтижесі: кемінде 80%","Бастау → Әрекет → Мақсат → Марапат","3 тармақ: Logic, Security, AI","3 финал: қайталау, жеңіс, Master","Қате жауапқа түсіндіретін кері байланыс","Жұмыс істейтін интерактивті прототип").forEach {item ->Row(horizontalArrangement=Arrangement.spacedBy(8.dp)) {Icon(Icons.Outlined.CheckCircle,null,Modifier.size(16.dp),tint=Green);Text(item,fontSize=12.sp,modifier=Modifier.weight(1f))} }
        }
        Panel {Text("Cyber Logic Quest",fontWeight=FontWeight.Bold);Text("Нұсқа 1.0.0 • Android 8.0+\nKotlin / Jetpack Compose / Material 3\nБарлық дерек осы құрылғыда сақталады. Интернет қажет емес.",color=Muted,fontSize=12.sp) }
        OutlinedButton(onClick={reset=true},modifier=Modifier.fillMaxWidth().height(52.dp),shape=RoundedCornerShape(16.dp),colors=ButtonDefaults.outlinedButtonColors(contentColor=Color(0xFFD75560))) {Icon(Icons.Outlined.RestartAlt,null,Modifier.size(20.dp));Spacer(Modifier.width(8.dp));Text("Прогресті тазалау")}
    }
    if(reset) AlertDialog(onDismissRequest={reset=false},title={Text("Прогресті тазалау?")},text={Text("Атың, XP, монеталар, нәтижелер және барлық марапаттар осы құрылғыдан өшіріледі.")},confirmButton={TextButton(onClick={reset=false;vm.reset();onReset()}){Text("Тазалау",color=Color(0xFFD75560))}},dismissButton={TextButton(onClick={reset=false}){Text("Бас тарту")}})
}
