package com.example.voicecalculator.ui.common

import androidx.compose.animation.core.*
import androidx.compose.foundation.background
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.example.voicecalculator.ui.theme.Cyan
import com.example.voicecalculator.ui.theme.SurfaceGlass
import com.example.voicecalculator.ui.theme.SurfaceGlassStrong
import com.example.voicecalculator.ui.theme.Violet

val AccentGradient = Brush.linearGradient(listOf(Cyan, Color(0xFF3B82F6), Violet))

/** Readable chip colors for every screen (no black-on-dark text). */
@Composable
fun maxChipColors() = androidx.compose.material3.FilterChipDefaults.filterChipColors(
    containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.35f),
    labelColor = MaterialTheme.colorScheme.onSurface,
    iconColor = MaterialTheme.colorScheme.onSurface,
    selectedContainerColor = MaterialTheme.colorScheme.primary.copy(alpha = 0.25f),
    selectedLabelColor = MaterialTheme.colorScheme.primary,
    selectedLeadingIconColor = MaterialTheme.colorScheme.primary,
    selectedTrailingIconColor = MaterialTheme.colorScheme.primary
)

@Composable
fun GlassCard(
    modifier: Modifier = Modifier,
    corner: Dp = 24.dp,
    content: @Composable ColumnScope.() -> Unit
) {
    Surface(
        modifier = modifier.clip(RoundedCornerShape(corner)),
        color = MaterialTheme.colorScheme.surface.copy(alpha = 0.94f),
        contentColor = MaterialTheme.colorScheme.onSurface,
        tonalElevation = 0.dp,
        shadowElevation = 0.dp,
        shape = RoundedCornerShape(corner)
    ) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(16.dp),
            content = content
        )
    }
}

/** Key pad button with press-scale effect and optional haptics. */
@Composable
fun KeyButton(
    label: String,
    modifier: Modifier = Modifier,
    accent: Boolean = false,
    danger: Boolean = false,
    haptics: Boolean = true,
    aspect: Float = 1.1f,
    onClick: () -> Unit
) {
    val haptic = LocalHapticFeedback.current
    val shape = RoundedCornerShape(20.dp)
    val interaction = remember { MutableInteractionSource() }
    val pressed by interaction.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed) 0.92f else 1f,
        animationSpec = spring(dampingRatio = Spring.DampingRatioMediumBouncy, stiffness = Spring.StiffnessMediumLow),
        label = "keyScale"
    )
    Surface(
        onClick = {
            if (haptics) haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
            onClick()
        },
        modifier = modifier.scale(scale).aspectRatio(aspect),
        shape = shape,
        interactionSource = interaction,
        color = when {
            danger -> Color(0x1AF87171)
            accent -> Color.Transparent
            else -> SurfaceGlassStrong
        },
        border = null
    ) {
        Box(
            modifier = if (accent) Modifier.background(AccentGradient, shape) else Modifier,
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = label,
                style = MaterialTheme.typography.titleLarge,
                color = when {
                    accent -> Color.White
                    danger -> Color(0xFFF87171)
                    else -> MaterialTheme.colorScheme.onSurface
                }
            )
        }
    }
}

/** Live waveform: N animated bars driven while speech is active. */
@Composable
fun Waveform(
    active: Boolean,
    modifier: Modifier = Modifier,
    barCount: Int = 24,
    barColor: Color = Cyan
) {
    val reducedMotion = isReduceMotionEnabled()
    val infinite = rememberInfiniteTransition(label = "wave")
    val phase by infinite.animateFloat(
        initialValue = 0f, targetValue = (2f * Math.PI).toFloat(),
        animationSpec = infiniteRepeatable(tween(1400, easing = LinearEasing)),
        label = "phase"
    )
    Row(modifier = modifier, horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
        repeat(barCount) { i ->
            val height: Dp
            if (!active || reducedMotion) {
                height = 6.dp
            } else {
                val t = phase + i * 0.55f
                val v = (kotlin.math.sin(t) + kotlin.math.sin(t * 2.3f + 1.7f)) / 2f
                height = 10.dp + 44.dp * (0.5f + 0.5f * kotlin.math.abs(v))
            }
            Box(
                Modifier
                    .width(5.dp)
                    .height(height)
                    .clip(RoundedCornerShape(3.dp))
                    .background(if (active) barColor else barColor.copy(alpha = 0.35f))
            )
        }
    }
}

@Composable
fun isReduceMotionEnabled(): Boolean {
    val context = androidx.compose.ui.platform.LocalContext.current
    return remember {
        try {
            android.provider.Settings.Global.getFloat(
                context.contentResolver,
                android.provider.Settings.Global.ANIMATOR_DURATION_SCALE, 1f
            ) == 0f
        } catch (e: Exception) { false }
    }
}

/** Soft glowing background orbs; disabled when reduce-motion is on. */
@Composable
fun AmbientBackground(content: @Composable () -> Unit) {
    val bg = MaterialTheme.colorScheme.background
    Box(Modifier.fillMaxSize().background(bg)) {
        val reduced = isReduceMotionEnabled()
        val infinite = rememberInfiniteTransition(label = "ambient")
        val t by infinite.animateFloat(
            initialValue = 0f, targetValue = 1f,
            animationSpec = infiniteRepeatable(tween(9000, easing = LinearEasing)),
            label = "ambientT"
        )
        androidx.compose.foundation.Canvas(Modifier.fillMaxSize()) {
            if (!reduced) {
                val w = size.width
                val h = size.height
                val cx1 = w * (0.2f + 0.1f * kotlin.math.sin(t * 2f))
                val cy1 = h * (0.15f + 0.06f * kotlin.math.cos(t * 2f))
                drawCircle(
                    brush = Brush.radialGradient(
                        listOf(Cyan.copy(alpha = 0.10f), Color.Transparent),
                        center = Offset(cx1, cy1), radius = w * 0.55f
                    ), radius = w * 0.55f, center = Offset(cx1, cy1)
                )
                val cx2 = w * (0.85f + 0.08f * kotlin.math.cos(t * 2f + 2f))
                val cy2 = h * (0.75f + 0.05f * kotlin.math.sin(t * 2f + 1f))
                drawCircle(
                    brush = Brush.radialGradient(
                        listOf(Violet.copy(alpha = 0.12f), Color.Transparent),
                        center = Offset(cx2, cy2), radius = w * 0.6f
                    ), radius = w * 0.6f, center = Offset(cx2, cy2)
                )
            }
        }
        content()
    }
}
