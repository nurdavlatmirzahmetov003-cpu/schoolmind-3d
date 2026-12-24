package com.example.voicecalculator.ui.numsys

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.voicecalculator.R
import com.example.voicecalculator.numbersystem.NumberSystems
import com.example.voicecalculator.ui.common.GlassCard
import com.example.voicecalculator.ui.common.maxChipColors
import com.example.voicecalculator.ui.theme.TextDim

@Composable
fun NumberSystemsScreen(
    prefill: Pair<Int, String>?,   // (base, digits) — from voice conversions
    onConsumed: () -> Unit
) {
    var inputBase by remember { mutableIntStateOf(10) }
    var input by remember { mutableStateOf(TextFieldValue("")) }
    var showSteps by remember { mutableStateOf(false) }

    var aBase by remember { mutableIntStateOf(2) }
    var a by remember { mutableStateOf(TextFieldValue("")) }
    var b by remember { mutableStateOf(TextFieldValue("")) }
    var op by remember { mutableStateOf<Char>('+') }
    var resultText by remember { mutableStateOf<String?>(null) }
    var errorText by remember { mutableStateOf<String?>(null) }

    // voice prefill
    LaunchedEffect(prefill) {
        prefill?.let { (base, digits) ->
            inputBase = base
            input = TextFieldValue(digits)
            onConsumed()
        }
    }

    Column(
        Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp)
    ) {
        Spacer(Modifier.height(10.dp))
        Text(stringResource(R.string.nav_systems), style = MaterialTheme.typography.headlineSmall, color = MaterialTheme.colorScheme.onBackground)
        Spacer(Modifier.height(10.dp))

        // ---- input base selector ----
        GlassCard {
            Text(stringResource(R.string.sys_input_base), style = MaterialTheme.typography.labelLarge, color = TextDim)
            Spacer(Modifier.height(8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NumberSystems.BASES.forEach { base ->
                    FilterChip(
                        colors = maxChipColors(),
                        selected = inputBase == base,
                        onClick = {
                            inputBase = base
                            input = TextFieldValue("")
                        },
                        label = { Text(NumberSystems.name(base)) }
                    )
                }
            }
            Spacer(Modifier.height(10.dp))
            OutlinedTextField(
                value = input,
                onValueChange = { v ->
                    if (NumberSystems.isValid(v.text, inputBase) || v.text.isEmpty()) input = v
                },
                label = { Text(stringResource(R.string.sys_enter_number) + " (${NumberSystems.name(inputBase)})") },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
                supportingText = if (input.text.isNotEmpty() && !NumberSystems.isValid(input.text, inputBase)) {
                    { Text(stringResource(R.string.sys_invalid_digits, NumberSystems.name(inputBase)), color = MaterialTheme.colorScheme.error) }
                } else null
            )
        }
        Spacer(Modifier.height(12.dp))

        // ---- conversions ----
        if (input.text.isNotEmpty() && NumberSystems.isValid(input.text, inputBase)) {
            GlassCard {
                Text(stringResource(R.string.sys_conversions), style = MaterialTheme.typography.labelLarge, color = TextDim)
                Spacer(Modifier.height(8.dp))
                NumberSystems.BASES.filter { it != inputBase }.forEach { base ->
                    Row(
                        Modifier.fillMaxWidth().padding(vertical = 4.dp),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(NumberSystems.name(base), color = TextDim)
                        Text(
                            NumberSystems.convert(input.text, inputBase, base),
                            fontSize = 18.sp,
                            color = MaterialTheme.colorScheme.primary
                        )
                    }
                }
                Spacer(Modifier.height(6.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Switch(checked = showSteps, onCheckedChange = { showSteps = it })
                    Spacer(Modifier.width(8.dp))
                    Text(stringResource(R.string.sys_steps), style = MaterialTheme.typography.bodyMedium)
                }
                if (showSteps) {
                    NumberSystems.conversionSteps(input.text, inputBase, if (inputBase == 10) 2 else 10).forEach { step ->
                        Text(step, style = MaterialTheme.typography.bodySmall, color = TextDim, modifier = Modifier.padding(top = 4.dp))
                    }
                }
            }
            Spacer(Modifier.height(12.dp))
        }

        // ---- arithmetic ----
        GlassCard {
            Text(stringResource(R.string.sys_arithmetic), style = MaterialTheme.typography.labelLarge, color = TextDim)
            Spacer(Modifier.height(8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NumberSystems.BASES.forEach { base ->
                    FilterChip(colors = maxChipColors(), selected = aBase == base, onClick = { aBase = base }, label = { Text(NumberSystems.name(base)) })
                }
            }
            Spacer(Modifier.height(8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = a, onValueChange = { v -> if (NumberSystems.isValid(v.text, aBase) || v.text.isEmpty()) a = v },
                    label = { Text("A") }, modifier = Modifier.weight(1f), singleLine = true
                )
                OutlinedTextField(
                    value = b, onValueChange = { v -> if (NumberSystems.isValid(v.text, aBase) || v.text.isEmpty()) b = v },
                    label = { Text("B") }, modifier = Modifier.weight(1f), singleLine = true
                )
            }
            Spacer(Modifier.height(8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf('+', '-', '×', '÷').forEach { o ->
                    FilterChip(colors = maxChipColors(), selected = op == o, onClick = { op = o }, label = { Text(o.toString()) })
                }
                Spacer(Modifier.weight(1f))
                Button(onClick = {
                    errorText = null
                    resultText = try {
                        NumberSystems.arithmetic(a.text, b.text, op, aBase)
                    } catch (e: ArithmeticException) {
                        errorText = "0 ÷ 0"
                        null
                    } catch (e: Exception) {
                        errorText = "?"
                        null
                    }
                }) { Text(stringResource(R.string.solve)) }
            }
            resultText?.let { r ->
                Spacer(Modifier.height(8.dp))
                Text(
                    "${a.text.uppercase()} ${op} ${b.text.uppercase()} = ${r}",
                    fontSize = 20.sp, color = MaterialTheme.colorScheme.primary
                )
                Text(
                    "= ${NumberSystems.convert(r, aBase, 10)} (DEC)",
                    style = MaterialTheme.typography.bodyMedium, color = TextDim
                )
            }
            errorText?.let { e ->
                Spacer(Modifier.height(8.dp))
                Text(stringResource(R.string.err_divide_by_zero), color = MaterialTheme.colorScheme.error)
            }
        }
        Spacer(Modifier.height(20.dp))
    }
}
