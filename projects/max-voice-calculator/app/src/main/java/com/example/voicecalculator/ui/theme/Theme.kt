package com.example.voicecalculator.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Shapes
import androidx.compose.ui.unit.dp

// MAX Voice Calculator identity: deep navy night + electric cyan/violet.
val Navy0 = Color(0xFF070B14)
val Navy1 = Color(0xFF0B1020)
val Navy2 = Color(0xFF121A30)
val Navy3 = Color(0xFF1B2540)
val SurfaceGlass = Color(0x14FFFFFF)
val SurfaceGlassStrong = Color(0x24FFFFFF)
val Cyan = Color(0xFF22D3EE)
val Blue = Color(0xFF3B82F6)
val Violet = Color(0xFF8B5CF6)
val Pink = Color(0xFFEC4899)
val TextBright = Color(0xFFF2F6FF)
val TextDim = Color(0xFF93A0BD)
val DangerRed = Color(0xFFF87171)

val LightBg = Color(0xFFF3F5FB)
val LightSurface = Color(0xFFFFFFFF)
val LightSurfaceDim = Color(0xFFE6E9F4)
val LightText = Color(0xFF10162A)
val LightTextDim = Color(0xFF5B657F)

fun darkScheme() = darkColorScheme(
    primary = Cyan,
    onPrimary = Navy0,
    secondary = Violet,
    onSecondary = Color.White,
    tertiary = Blue,
    background = Navy0,
    onBackground = TextBright,
    surface = Navy1,
    onSurface = TextBright,
    surfaceVariant = Navy3,
    onSurfaceVariant = TextDim,
    outline = Color(0xFF2A3654),
    error = DangerRed,
    surfaceContainer = Navy2,
    surfaceContainerHigh = Navy3
)

fun lightScheme() = lightColorScheme(
    primary = Color(0xFF0891B2),
    onPrimary = Color.White,
    secondary = Color(0xFF7C3AED),
    onSecondary = Color.White,
    tertiary = Color(0xFF2563EB),
    background = LightBg,
    onBackground = LightText,
    surface = LightSurface,
    onSurface = LightText,
    surfaceVariant = LightSurfaceDim,
    onSurfaceVariant = LightTextDim,
    outline = Color(0xFFC9D0E4),
    error = Color(0xFFDC2626)
)

val MaxShapes = Shapes(
    extraSmall = RoundedCornerShape(10.dp),
    small = RoundedCornerShape(14.dp),
    medium = RoundedCornerShape(20.dp),
    large = RoundedCornerShape(28.dp),
    extraLarge = RoundedCornerShape(36.dp)
)

@Composable
fun MaxTheme(theme: String, content: @Composable () -> Unit) {
    val dark = when (theme) {
        "dark" -> true
        "light" -> false
        else -> isSystemInDarkTheme()
    }
    MaterialTheme(
        colorScheme = if (dark) darkScheme() else lightScheme(),
        shapes = MaxShapes,
        content = content
    )
}
