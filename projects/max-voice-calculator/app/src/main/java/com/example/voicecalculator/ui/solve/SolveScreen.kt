package com.example.voicecalculator.ui.solve

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.voicecalculator.R
import com.example.voicecalculator.solve.Solvers
import com.example.voicecalculator.ui.common.GlassCard
import com.example.voicecalculator.ui.common.maxChipColors
import com.example.voicecalculator.ui.theme.TextDim
import java.math.BigDecimal

@Composable
fun SolveScreen() {
    var mode by remember { mutableStateOf("linear") }
    Column(
        Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp)
    ) {
        Spacer(Modifier.height(10.dp))
        Text(stringResource(R.string.nav_solve), style = MaterialTheme.typography.headlineSmall, color = MaterialTheme.colorScheme.onBackground)
        Spacer(Modifier.height(10.dp))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            listOf(
                "linear" to R.string.solve_linear,
                "quad" to R.string.solve_quadratic,
                "prop" to R.string.solve_proportion
            ).forEach { (m, res) ->
                FilterChip(colors = maxChipColors(), selected = mode == m, onClick = { mode = m }, label = { Text(stringResource(res), fontSize = 11.sp) })
            }
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            listOf(
                "percent" to R.string.solve_percent,
                "stats" to R.string.solve_statistics
            ).forEach { (m, res) ->
                FilterChip(colors = maxChipColors(), selected = mode == m, onClick = { mode = m }, label = { Text(stringResource(res), fontSize = 11.sp) })
            }
        }
        Spacer(Modifier.height(12.dp))
        when (mode) {
            "linear" -> LinearCard()
            "quad" -> QuadraticCard()
            "prop" -> ProportionCard()
            "percent" -> PercentCard()
            "stats" -> StatsCard()
        }
        Spacer(Modifier.height(20.dp))
    }
}

@Composable
private fun numField(value: String, onChange: (String) -> Unit, label: String, modifier: Modifier = Modifier) =
    OutlinedTextField(
        value = value,
        onValueChange = onChange,
        label = { Text(label) },
        modifier = modifier,
        singleLine = true,
        keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(keyboardType = KeyboardType.Decimal)
    )

@Composable
private fun LinearCard() {
    var eq by remember { mutableStateOf(TextFieldValue("")) }
    var result by remember { mutableStateOf<Solvers.LinearResult?>(null) }
    var error by remember { mutableStateOf(false) }
    GlassCard {
        Text(stringResource(R.string.solve_linear), style = MaterialTheme.typography.labelLarge, color = TextDim)
        Spacer(Modifier.height(8.dp))
        OutlinedTextField(
            value = eq, onValueChange = { eq = it },
            label = { Text(stringResource(R.string.solve_equation_hint)) },
            modifier = Modifier.fillMaxWidth(), singleLine = true
        )
        Spacer(Modifier.height(8.dp))
        Button(onClick = {
            result = try { Solvers.parseLinear(eq.text) } catch (e: Exception) { null }
            error = result == null
        }) { Text(stringResource(R.string.solve)) }
        result?.let { r ->
            Spacer(Modifier.height(8.dp))
            Text("x = ${Solvers.fmt(r.x)}", fontSize = 24.sp, color = MaterialTheme.colorScheme.primary)
            r.steps.forEach { Text(it, style = MaterialTheme.typography.bodySmall, color = TextDim, modifier = Modifier.padding(top = 4.dp)) }
        }
        if (error) {
            Text(stringResource(R.string.err_invalid_expression), color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(top = 6.dp))
        }
    }
}

@Composable
private fun QuadraticCard() {
    var a by remember { mutableStateOf("") }
    var b by remember { mutableStateOf("") }
    var c by remember { mutableStateOf("") }
    var result by remember { mutableStateOf<Solvers.QuadResult?>(null) }
    GlassCard {
        Text("ax² + bx + c = 0", style = MaterialTheme.typography.labelLarge, color = TextDim)
        Spacer(Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            numField(a, { a = it }, stringResource(R.string.solve_coeff_a), Modifier.weight(1f))
            numField(b, { b = it }, stringResource(R.string.solve_coeff_b), Modifier.weight(1f))
            numField(c, { c = it }, stringResource(R.string.solve_coeff_c), Modifier.weight(1f))
        }
        Spacer(Modifier.height(8.dp))
        Button(onClick = {
            result = try {
                Solvers.quadratic(Solvers.bd(a), Solvers.bd(b), Solvers.bd(c))
            } catch (e: Exception) { null }
        }) { Text(stringResource(R.string.solve)) }
        result?.let { r ->
            Spacer(Modifier.height(8.dp))
            Text("${stringResource(R.string.solve_discriminant)}: D = ${Solvers.fmt(r.discriminant)}", fontSize = 18.sp)
            when {
                r.roots.size == 2 -> {
                    Text(stringResource(R.string.solve_two_roots) + ": x₁ = ${Solvers.fmt(r.roots[0])}, x₂ = ${Solvers.fmt(r.roots[1])}",
                        fontSize = 18.sp, color = MaterialTheme.colorScheme.primary)
                }
                r.roots.size == 1 -> {
                    Text(stringResource(R.string.solve_one_root) + ": x = ${Solvers.fmt(r.roots[0])}",
                        fontSize = 18.sp, color = MaterialTheme.colorScheme.primary)
                }
                else -> Text(stringResource(R.string.solve_no_real_roots), color = MaterialTheme.colorScheme.error, fontSize = 18.sp)
            }
            r.steps.forEach { Text(it, style = MaterialTheme.typography.bodySmall, color = TextDim, modifier = Modifier.padding(top = 4.dp)) }
        }
    }
}

@Composable
private fun ProportionCard() {
    var a by remember { mutableStateOf("") }
    var b by remember { mutableStateOf("") }
    var c by remember { mutableStateOf("") }
    var result by remember { mutableStateOf<String?>(null) }
    GlassCard {
        Text(stringResource(R.string.solve_proportion), style = MaterialTheme.typography.labelLarge, color = TextDim)
        Text(stringResource(R.string.solve_proportion_hint), style = MaterialTheme.typography.bodySmall, color = TextDim)
        Spacer(Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            numField(a, { a = it }, "a", Modifier.weight(1f))
            numField(b, { b = it }, "b", Modifier.weight(1f))
            numField(c, { c = it }, "c", Modifier.weight(1f))
        }
        Spacer(Modifier.height(8.dp))
        Button(onClick = {
            result = try {
                "x = ${Solvers.fmt(Solvers.proportion(Solvers.bd(a), Solvers.bd(b), Solvers.bd(c)))}"
            } catch (e: Exception) { null }
        }) { Text(stringResource(R.string.solve)) }
        result?.let { Text(it, fontSize = 22.sp, color = MaterialTheme.colorScheme.primary, modifier = Modifier.padding(top = 6.dp)) }
    }
}

@Composable
private fun PercentCard() {
    var x by remember { mutableStateOf("") }
    var y by remember { mutableStateOf("") }
    var result by remember { mutableStateOf<Triple<String, String, String>?>(null) }
    GlassCard {
        Text(stringResource(R.string.solve_percent), style = MaterialTheme.typography.labelLarge, color = TextDim)
        Spacer(Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            numField(x, { x = it }, "X", Modifier.weight(1f))
            numField(y, { y = it }, "Y", Modifier.weight(1f))
        }
        Spacer(Modifier.height(8.dp))
        Button(onClick = {
            result = try {
                val bx = Solvers.bd(x); val by = Solvers.bd(y)
                Triple(
                    Solvers.fmt(Solvers.percentOf(bx, by)),
                    Solvers.fmt(Solvers.percentWhatIs(bx, by)),
                    Solvers.fmt(Solvers.percentWhole(bx, by))
                )
            } catch (e: Exception) { null }
        }) { Text(stringResource(R.string.solve)) }
        result?.let { r ->
            Spacer(Modifier.height(8.dp))
            Text(stringResource(R.string.solve_percent_of, x, y) + " = ${r.first}", color = MaterialTheme.colorScheme.primary)
            Text(stringResource(R.string.solve_percent_what, x, y) + " = ${r.second}%", color = MaterialTheme.colorScheme.primary)
            Text(stringResource(R.string.solve_percent_is, x, y) + " = ${r.third}", color = MaterialTheme.colorScheme.primary)
        }
    }
}

@Composable
private fun StatsCard() {
    var input by remember { mutableStateOf(TextFieldValue("")) }
    var result by remember { mutableStateOf<Solvers.Stats?>(null) }
    GlassCard {
        Text(stringResource(R.string.solve_statistics), style = MaterialTheme.typography.labelLarge, color = TextDim)
        Text(stringResource(R.string.solve_numbers_hint), style = MaterialTheme.typography.bodySmall, color = TextDim)
        Spacer(Modifier.height(8.dp))
        OutlinedTextField(
            value = input, onValueChange = { input = it },
            label = { Text("2, 4, 4, 5, 7, 9") },
            modifier = Modifier.fillMaxWidth(), singleLine = true
        )
        Spacer(Modifier.height(8.dp))
        Button(onClick = {
            result = try {
                val nums = input.text.split(Regex("[,;\\s]+")).filter { it.isNotBlank() }.map { Solvers.bd(it) }
                Solvers.statistics(nums)
            } catch (e: Exception) { null }
        }) { Text(stringResource(R.string.solve)) }
        result?.let { s ->
            Spacer(Modifier.height(8.dp))
            StatRow(stringResource(R.string.stat_mean), Solvers.fmt(s.mean))
            StatRow(stringResource(R.string.stat_median), Solvers.fmt(s.median))
            StatRow(stringResource(R.string.stat_min), Solvers.fmt(s.min))
            StatRow(stringResource(R.string.stat_max), Solvers.fmt(s.max))
            StatRow(stringResource(R.string.stat_stddev), Solvers.fmt(s.stddev))
            StatRow(stringResource(R.string.stat_count), s.count.toString())
        }
    }
}

@Composable
private fun StatRow(label: String, value: String) {
    Row(Modifier.fillMaxWidth().padding(vertical = 2.dp), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, color = TextDim)
        Text(value, color = MaterialTheme.colorScheme.primary)
    }
}
