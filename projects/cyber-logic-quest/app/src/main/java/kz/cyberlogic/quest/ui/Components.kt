package kz.cyberlogic.quest.ui

import androidx.compose.animation.core.*
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.draw.*
import androidx.compose.ui.geometry.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.*
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.*
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.*
import kotlin.math.*

@Composable fun Page(scrollKey: Any=Unit,content: @Composable ColumnScope.()->Unit) {
    val scroll=key(scrollKey) {rememberScrollState()}
    Box(Modifier.fillMaxSize(),contentAlignment=Alignment.TopCenter) {
        Column(Modifier.widthIn(max=760.dp).fillMaxWidth().verticalScroll(scroll).padding(horizontal=22.dp).padding(bottom=28.dp),
            verticalArrangement=Arrangement.spacedBy(20.dp),content=content)
    }
}
@Composable fun Label(text: String,color: Color=Muted) { Text(text,fontSize=10.sp,fontWeight=FontWeight.Bold,letterSpacing=1.5.sp,color=color) }
@Composable fun Title(title: String,subtitle: String="") { Column(verticalArrangement=Arrangement.spacedBy(5.dp)) { Text(title,style=MaterialTheme.typography.headlineMedium); if(subtitle.isNotBlank()) Text(subtitle,color=Muted,style=MaterialTheme.typography.bodyMedium) } }
@Composable fun Panel(modifier: Modifier=Modifier,color: Color=Color.White,content: @Composable ColumnScope.()->Unit) {
    Column(modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp)).background(color).border(1.dp,Line.copy(alpha=.7f),RoundedCornerShape(24.dp)).padding(20.dp),
        verticalArrangement=Arrangement.spacedBy(14.dp),content=content)
}
@Composable fun Primary(text: String,modifier: Modifier=Modifier,enabled: Boolean=true,icon: ImageVector=Icons.Outlined.ArrowForward,onClick: ()->Unit) {
    Button(onClick=onClick,modifier=modifier.fillMaxWidth().heightIn(min=54.dp),enabled=enabled,shape=RoundedCornerShape(16.dp),contentPadding=PaddingValues(horizontal=18.dp,vertical=12.dp)) {
        Text(text,modifier=Modifier.weight(1f)); Icon(icon,null,Modifier.size(20.dp))
    }
}
@Composable fun Chip(text: String,color: Color=Blue) { Text(text,color=color,fontSize=11.sp,fontWeight=FontWeight.SemiBold,modifier=Modifier.clip(RoundedCornerShape(8.dp)).background(color.copy(alpha=.09f)).padding(horizontal=10.dp,vertical=6.dp)) }
@Composable fun Glyph(symbol: String,color: Color=Blue,size: Dp=50.dp) {
    Box(Modifier.size(size).clip(RoundedCornerShape(16.dp)).background(color.copy(alpha=.1f)).border(1.dp,color.copy(alpha=.1f),RoundedCornerShape(16.dp)),contentAlignment=Alignment.Center) {
        Text(symbol,color=color,fontSize=(size.value*.44).sp,fontWeight=FontWeight.Bold,fontFamily=FontFamily.Monospace)
    }
}
@Composable fun Meter(value: Float,color: Color=Blue) {
    val animated by animateFloatAsState(value,if(LocalMotion.current) tween(700) else snap(),label="progress")
    LinearProgressIndicator(progress={ animated.coerceIn(0f,1f) },modifier=Modifier.fillMaxWidth().height(6.dp).clip(CircleShape),color=color,trackColor=Line)
}
@Composable fun Stat(value: String,label: String,icon: ImageVector,color: Color,modifier: Modifier=Modifier) {
    Column(modifier.clip(RoundedCornerShape(20.dp)).background(Color.White).border(1.dp,Line,RoundedCornerShape(20.dp)).padding(16.dp),verticalArrangement=Arrangement.spacedBy(8.dp)) {
        Row(verticalAlignment=Alignment.CenterVertically) { Icon(icon,null,Modifier.size(18.dp),tint=color); Spacer(Modifier.weight(1f)); Text(label,fontSize=11.sp,color=Muted) }
        Text(value,fontSize=25.sp,fontWeight=FontWeight.Bold,color=Ink,letterSpacing=(-.6).sp)
    }
}
@Composable fun Stars(count: Int) { Row(horizontalArrangement=Arrangement.spacedBy(3.dp)) { repeat(3) { Icon(Icons.Outlined.Star,null,Modifier.size(19.dp),tint=if(it<count) Color(0xFFF5B744) else Line) } } }

/** Original procedural isometric city artwork: no remote assets, renders offline at any density. */
@Composable fun CyberCity(modifier: Modifier=Modifier,restored: Boolean=false) {
    val transition=rememberInfiniteTransition(label="city")
    val movement by transition.animateFloat(0f,1f,infiniteRepeatable(tween(5000,easing=LinearEasing),RepeatMode.Reverse),label="orbit")
    val phase=if(LocalMotion.current) movement else .5f
    Canvas(modifier) {
        val w=size.width; val h=size.height; val accent=if(restored) Color(0xFF79F0C2) else Cyan
        drawCircle(Brush.radialGradient(listOf(accent.copy(alpha=.16f),Color.Transparent)),w*.53f,Offset(w*.52f,h*.48f))
        for(i in 0..30) { val x=((i*73)%101)/101f*w; val y=((i*37)%97)/97f*h; drawCircle(Color.White.copy(alpha=.15f+(i%3)*.12f),if(i%5==0) 1.8f else 1f,Offset(x,y)) }
        fun poly(points: List<Offset>,color: Color) { val path=Path();path.moveTo(points[0].x,points[0].y);points.drop(1).forEach { path.lineTo(it.x,it.y) };path.close();drawPath(path,color) }
        fun p(x: Float,y: Float,z: Float=0f)=Offset(w*.5f+(x-y)*w*.033f,h*.75f+(x+y)*h*.016f-z*h*.018f)
        poly(listOf(p(-8f,-8f),p(8f,-8f),p(8f,8f),p(-8f,8f)),Color(0xFF183455))
        for(i in -8..8 step 2) { drawLine(accent.copy(alpha=.13f),p(i.toFloat(),-8f),p(i.toFloat(),8f),1f);drawLine(accent.copy(alpha=.13f),p(-8f,i.toFloat()),p(8f,i.toFloat()),1f) }
        drawOval(accent.copy(alpha=.07f),Offset(w*.14f,h*.57f),Size(w*.72f,h*.3f))
        drawOval(accent.copy(alpha=.5f),Offset(w*.14f,h*.57f),Size(w*.72f,h*.3f),style=Stroke(1.5f))
        val buildings=listOf(Triple(-5f,-5f,7f),Triple(-2f,-5f,11f),Triple(2f,-5f,8f),Triple(5f,-4f,5f),Triple(-5f,-1f,9f),Triple(-1f,-1f,21f),Triple(3f,-1f,12f),Triple(5f,2f,7f),Triple(-5f,3f,5f),Triple(-1f,4f,8f),Triple(2f,4f,5f))
        buildings.sortedBy { it.first+it.second }.forEachIndexed { index,(x,y,z) ->
            val d=if(z>15) 2f else 1.5f
            poly(listOf(p(x,y),p(x+d,y),p(x+d,y,z),p(x,y,z)),Color(0xFF24577A))
            poly(listOf(p(x+d,y),p(x+d,y+d),p(x+d,y+d,z),p(x+d,y,z)),Color(0xFF122D50))
            poly(listOf(p(x,y,z),p(x+d,y,z),p(x+d,y+d,z),p(x,y+d,z)),if(z>15) accent else Color(0xFF4D8BA0))
            for(floor in 1..z.toInt() step 2) {
                drawLine(accent.copy(alpha=if((floor+index)%3==0) .8f else .28f),p(x+.25f,y,floor.toFloat()),p(x+d-.2f,y,floor.toFloat()),2f)
                drawLine(Color(0xFF8292FF).copy(alpha=.65f),p(x+d,y+.25f,floor.toFloat()),p(x+d,y+d-.25f,floor.toFloat()),1.5f)
            }
            if(z>15) { drawLine(accent,p(x+1,y+1,z),p(x+1,y+1,z+6),2f);drawCircle(accent,4f,p(x+1,y+1,z+6)); drawCircle(accent.copy(alpha=.15f),13f,p(x+1,y+1,z+6)) }
        }
        val orb=Offset(w*(.25f+phase*.5f),h*(.27f+sin(phase*PI).toFloat()*.05f))
        drawCircle(accent.copy(alpha=.08f),24f,orb);drawCircle(accent.copy(alpha=.3f),12f,orb,style=Stroke(1f));drawCircle(Color.White,4f,orb)
        drawLine(accent.copy(alpha=.4f),orb,Offset(orb.x+w*.09f,orb.y-h*.045f),1f)
    }
}
