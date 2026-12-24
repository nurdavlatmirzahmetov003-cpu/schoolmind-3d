package kz.cyberlogic.quest.ui

import android.media.AudioManager
import android.media.ToneGenerator
import androidx.compose.animation.*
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
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.graphics.*
import androidx.compose.ui.text.font.*
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.*
import kotlinx.coroutines.delay
import kz.cyberlogic.quest.data.QuestData
import kz.cyberlogic.quest.model.*
import kz.cyberlogic.quest.viewmodel.GameViewModel

@Composable fun LevelIntro(id: Int,vm: GameViewModel,onStart: ()->Unit) {
    val level=QuestData.levels[id-1]
    var a by rememberSaveable(id) { mutableStateOf(false) };var b by rememberSaveable(id) { mutableStateOf(false) }
    val output=when(id) { 2->a&&b;3->a||b;4->!a;else->a }
    Page {
        Label("LEVEL 0$id / BRIEFING",Blue);Title(level.name,level.title)
        Panel(color=Color(0xFFE9F0FF)) { Row(horizontalArrangement=Arrangement.spacedBy(12.dp),verticalAlignment=Alignment.CenterVertically) { Glyph(level.symbol,Blue); Text(level.description,fontWeight=FontWeight.Bold,modifier=Modifier.weight(1f)) };Text(level.theory) }
        if(id in 2..4) {
            Panel {
                Label("СИГНАЛ ЗЕРТХАНАСЫ",Blue);Text("Тетіктерді басып, нәтижені бақыла.",color=Muted,fontSize=13.sp)
                Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.SpaceEvenly) {
                    Column(horizontalAlignment=Alignment.CenterHorizontally) { Text("A",fontFamily=FontFamily.Monospace); Switch(a,{a=it});Text(if(a) "1" else "0",color=Blue,fontWeight=FontWeight.Bold) }
                    if(id!=4) Column(horizontalAlignment=Alignment.CenterHorizontally) { Text("B",fontFamily=FontFamily.Monospace);Switch(b,{b=it});Text(if(b) "1" else "0",color=Blue,fontWeight=FontWeight.Bold) }
                    Icon(Icons.Outlined.ArrowForward,null,tint=Muted);Glyph(when(id){2->"&";3->"∨";else->"¬"},Purple)
                    Column(horizontalAlignment=Alignment.CenterHorizontally) { Text("OUT",fontSize=10.sp,color=Muted);Glyph(if(output) "1" else "0",if(output) Green else Muted) }
                }
                if(id!=4) { HorizontalDivider(color=Line);Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween) { Label("A    B");Label(if(id==2) "A AND B" else "A OR B") }
                    listOf(false to false,false to true,true to false,true to true).forEach { (x,y) -> Row(Modifier.fillMaxWidth().background(if(a==x && b==y) Blue.copy(alpha=.07f) else Color.Transparent).padding(8.dp),horizontalArrangement=Arrangement.SpaceBetween) { Text("${if(x) 1 else 0}    ${if(y) 1 else 0}",fontFamily=FontFamily.Monospace);Text("${if(if(id==2) x&&y else x||y) 1 else 0}",color=Blue,fontWeight=FontWeight.Bold) } }
                }
            }
        }
        Panel { Text("Миссия ережелері",fontWeight=FontWeight.Bold); Text("${QuestData.forLevel(id).size} тапсырма • дұрыс жауап +10 XP\nАлғашқы әрекет +5 XP • 3 жауап қатарынан +10 XP\nКелесі аймақ: кемінде 50%\n3 жұлдыз: 90%+",color=Muted,fontSize=13.sp) }
        StartButton(vm,"Миссияны бастау",onStart)
    }
}
@Composable fun StartButton(vm: GameViewModel,text: String,onStart: ()->Unit) {
    var confirm by remember { mutableStateOf(false) }
    Primary(text,icon=Icons.Outlined.PlayArrow) { if(vm.state.session!=null) confirm=true else onStart() }
    if(confirm) AlertDialog(onDismissRequest={confirm=false},title={Text("Жаңа миссияны бастау")},text={Text("Ағымдағы миссияның аяқталмаған жауаптары ауыстырылады. Жиналған XP мен ашылған деңгейлер сақталады.")},confirmButton={TextButton(onClick={confirm=false;onStart()}){Text("Бастау")}},dismissButton={TextButton(onClick={confirm=false}){Text("Бас тарту")}})
}
@Composable fun ChallengeIntro(vm: GameViewModel,onStart: ()->Unit) {
    Page { Label("SPEED CHALLENGE",Green);Title("Уақытқа қарсы ойна","30 секунд. 5 сигнал. Бір мүмкіндік.");Panel(color=Color(0xFFE7F5F1)) { Glyph("ϟ",Green,70.dp);Text("Жылдамдық пен дәлдік",style=MaterialTheme.typography.titleLarge);Text("AND, OR және NOT амалдары бойынша 5 сұрақ. Уақыт аяқталғанда жауап берілмеген сұрақтар қате болып есептеледі. Таймер қолданбадан шыққанда да жалғасады.",color=Muted);Text("Деңгейлер ашылмайды. XP бірегей дұрыс жауаптарға ғана беріледі.",fontSize=12.sp,color=Green) };StartButton(vm,"Challenge бастау",onStart) }
}
@Composable fun QuizScreen(vm: GameViewModel,onDone: ()->Unit) {
    val s=vm.state.session
    LaunchedEffect(s==null) { if(s==null) onDone() }
    if(s==null) return
    val q=QuestData.question(s.questionIds[s.index])
    var values by rememberSaveable(q.id,s.retrying) { mutableStateOf(List(q.correctAnswer.size) { "" }) }
    var seconds by remember { mutableIntStateOf(30) }
    LaunchedEffect(s.deadline) { if(s.challenge) while(true) { seconds=maxOf(0,((s.deadline-System.currentTimeMillis()+999)/1000).toInt()); vm.tick(); delay(200) } }
    val sound=remember { runCatching { ToneGenerator(AudioManager.STREAM_MUSIC,35) }.getOrNull() }
    DisposableEffect(Unit) { onDispose { sound?.release() } }
    LaunchedEffect(s.index,s.submitted) { if(s.submitted && vm.state.sound) sound?.startTone(if(s.correctNow) ToneGenerator.TONE_PROP_ACK else ToneGenerator.TONE_PROP_NACK,160) }
    val accent=if(s.branch=="security") Purple else if(s.branch=="ai") Green else Blue
    Page(scrollKey=q.id) {
        Row(verticalAlignment=Alignment.CenterVertically) { Label(if(s.challenge) "CHALLENGE" else "${QuestData.levels[s.level-1].name.uppercase()}",accent);Spacer(Modifier.weight(1f));if(s.challenge) Chip("00:${seconds.toString().padStart(2,'0')}",if(seconds<=10) Color(0xFFD75560) else Green) else Chip("${s.index+1} / ${s.questionIds.size}",accent) }
        Meter((s.index+1f)/s.questionIds.size,accent)
        Row(horizontalArrangement=Arrangement.spacedBy(8.dp)) { Chip(when(q.format) { Format.TABLE->"Ақиқат кестесі";Format.MATCH->"Сәйкестендіру";Format.CIRCUIT->"Логикалық сызба";Format.CHOICE->"Жауапты таңда";else->"Сигналды есепте" },accent);if(vm.state.combo>=2) Chip("COMBO ×${vm.state.combo}",Color(0xFFE3A13C)) }
        Text(q.question,style=MaterialTheme.typography.titleLarge)
        if(q.expression.isNotBlank()) {
            Box(Modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp)).background(Ink).padding(22.dp),contentAlignment=Alignment.Center) {
                Column(horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.spacedBy(18.dp)) {
                    Label("LOGIC PROCESSOR",Cyan)
                    if(q.format==Format.CIRCUIT) Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.Center,verticalAlignment=Alignment.CenterVertically) {
                        Glyph("IN",Cyan,44.dp);Text(" ━━ ",color=Cyan);Glyph(when {q.expression.startsWith("NOT")->"¬";q.expression.contains("AND")->"&";else->"∨"},Cyan,56.dp);Text(" ━━ ",color=Cyan);Glyph(if(s.submitted) q.correctAnswer.first() else "?",Cyan,44.dp)
                    }
                    Text(q.expression,color=Color.White,fontFamily=FontFamily.Monospace,fontSize=20.sp,fontWeight=FontWeight.Bold,textAlign=TextAlign.Center)
                    if(s.submitted) Text("OUT = ${q.correctAnswer.joinToString()}",color=Cyan,fontFamily=FontFamily.Monospace)
                }
            }
        }
        if(q.format==Format.TABLE || q.format==Format.MATCH) {
            Panel {
                if(q.format==Format.TABLE) { Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween) { Label("A    B");Label("НӘТИЖЕ") };HorizontalDivider(color=Line) }
                q.labels.forEachIndexed { index,label ->
                    Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically) {
                        Text(label,modifier=Modifier.weight(1f),fontFamily=FontFamily.Monospace,fontWeight=FontWeight.Medium)
                        q.answers.forEach { value -> val selected=(if(s.submitted) s.answer else values).getOrNull(index)==value
                            OutlinedButton(onClick={values=values.toMutableList().also {it[index]=value}},enabled=!s.submitted,modifier=Modifier.padding(start=8.dp).size(52.dp).testTag("answer-$index-$value"),shape=RoundedCornerShape(12.dp),contentPadding=PaddingValues(0.dp),colors=ButtonDefaults.outlinedButtonColors(containerColor=if(selected) accent else Color.Transparent,contentColor=if(selected) Color.White else accent,disabledContainerColor=if(selected) accent.copy(alpha=.6f) else Color.Transparent,disabledContentColor=if(selected) Color.White else Muted)) { Text(value,fontWeight=FontWeight.Bold,fontSize=18.sp) }
                        }
                    }
                }
            }
        } else {
            q.answers.forEachIndexed { index,value ->
                val selected=(if(s.submitted) s.answer else values).firstOrNull()==value
                val correct=s.submitted && q.correctAnswer.first()==value
                val color=if(correct) Green else if(selected && s.submitted) Color(0xFFD75560) else accent
                Row(Modifier.fillMaxWidth().testTag("answer-0-$value").clip(RoundedCornerShape(18.dp)).background(if(selected || correct) color.copy(alpha=.08f) else Color.White).border(if(selected || correct) 2.dp else 1.dp,if(selected || correct) color else Line,RoundedCornerShape(18.dp)).clickable(enabled=!s.submitted) {values=listOf(value)}.padding(17.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(15.dp)) {
                    Text(if(q.answers.size==2 && value in listOf("0","1")) value else ('A'+index).toString(),color=color,fontWeight=FontWeight.Bold,modifier=Modifier.size(34.dp).clip(RoundedCornerShape(10.dp)).background(color.copy(alpha=.1f)).wrapContentSize(Alignment.Center))
                    Text(if(value=="0") "0 • Жалған / FALSE" else if(value=="1") "1 • Ақиқат / TRUE" else value,modifier=Modifier.weight(1f),fontWeight=FontWeight.Medium,fontSize=14.sp)
                    if(selected || correct) Icon(if(correct) Icons.Outlined.CheckCircle else Icons.Outlined.RadioButtonChecked,null,Modifier.size(20.dp),tint=color)
                }
            }
        }
        if(!s.submitted) {
            if(s.hinted) Panel(color=Color(0xFFFFF7E8)) { Text("Кеңес",color=Color(0xFFC79230),fontWeight=FontWeight.Bold);Text(q.hint,fontSize=13.sp) }
            else TextButton(onClick=vm::hint,modifier=Modifier.align(Alignment.CenterHorizontally)) {Icon(Icons.Outlined.Lightbulb,null,Modifier.size(18.dp));Spacer(Modifier.width(7.dp));Text("Кеңес • ${if(vm.state.coins>0) "1 монета" else "тегін"}")}
            Primary(if(s.retrying) "Қайта тексеру" else "Жауапты тексеру",enabled=values.all {it.isNotBlank()},icon=Icons.Outlined.Check) { vm.answer(values) }
            Text("Бағалауда алғашқы әрекет есептеледі.",color=Muted,fontSize=11.sp,modifier=Modifier.align(Alignment.CenterHorizontally))
        } else {
            AnimatedVisibility(true,enter=if(LocalMotion.current) fadeIn()+expandVertically() else EnterTransition.None) {
                Panel(color=if(s.correctNow) Color(0xFFE4F6F0) else Color(0xFFFFEFEF)) {
                    Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(8.dp)) { Icon(if(s.correctNow) Icons.Outlined.CheckCircle else Icons.Outlined.Info,null,tint=if(s.correctNow) Green else Color(0xFFD75560));Text(if(s.correctNow) "Дұрыс! Жүйе іске қосылды." else "Қайта ойланып көр.",fontWeight=FontWeight.Bold,fontSize=15.sp) }
                    Text(q.explanation,fontSize=13.sp)
                    if(s.reward>0) Row(horizontalArrangement=Arrangement.spacedBy(10.dp)) { Chip("+${s.reward} XP",Green);Chip("+5 монета",Green) }
                    else if(s.correctNow) Text("Бұл тапсырманың марапаты бұрын берілген.",fontSize=11.sp,color=Muted)
                }
            }
            if(!s.correctNow && !s.challenge) OutlinedButton(onClick=vm::retry,modifier=Modifier.fillMaxWidth().height(50.dp),shape=RoundedCornerShape(16.dp)) {Icon(Icons.Outlined.Replay,null,Modifier.size(18.dp));Spacer(Modifier.width(8.dp));Text("Қайта көру")}
            Primary(if(s.index==s.questionIds.lastIndex) "Нәтижені көру" else "Келесі сигнал") {vm.next()}
        }
    }
}
