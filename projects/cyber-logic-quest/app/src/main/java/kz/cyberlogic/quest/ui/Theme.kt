package kz.cyberlogic.quest.ui

import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

val Ink=Color(0xFF152C4D)
val Muted=Color(0xFF75869F)
val Blue=Color(0xFF2563EB)
val Cyan=Color(0xFF64E5EB)
val Paper=Color(0xFFF3F7FC)
val Line=Color(0xFFE4ECF5)
val Green=Color(0xFF13A68B)
val Purple=Color(0xFF8C68E8)
val LocalMotion=staticCompositionLocalOf { true }
@Composable fun QuestTheme(content: @Composable ()->Unit) {
    MaterialTheme(colorScheme=lightColorScheme(primary=Blue,secondary=Green,background=Paper,surface=Color.White,
        onPrimary=Color.White,onBackground=Ink,onSurface=Ink,outline=Line),typography=Typography(
        headlineLarge=TextStyle(fontFamily=FontFamily.SansSerif,fontSize=32.sp,fontWeight=FontWeight.Bold,letterSpacing=(-1).sp),
        headlineMedium=TextStyle(fontSize=26.sp,fontWeight=FontWeight.Bold,letterSpacing=(-0.6).sp),
        titleLarge=TextStyle(fontSize=21.sp,fontWeight=FontWeight.Bold),
        titleMedium=TextStyle(fontSize=16.sp,fontWeight=FontWeight.SemiBold),
        bodyLarge=TextStyle(fontSize=15.sp,lineHeight=24.sp),bodyMedium=TextStyle(fontSize=13.sp,lineHeight=20.sp),
        labelLarge=TextStyle(fontSize=14.sp,fontWeight=FontWeight.SemiBold)
    ),content=content)
}
