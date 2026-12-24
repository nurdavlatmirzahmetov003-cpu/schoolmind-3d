package com.example.voicecalculator.ui.history

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.outlined.StarOutline
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.voicecalculator.R
import com.example.voicecalculator.data.HistoryItem
import com.example.voicecalculator.ui.common.GlassCard
import com.example.voicecalculator.ui.common.maxChipColors
import com.example.voicecalculator.ui.theme.TextDim
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun HistoryScreen(
    items: List<HistoryItem>,
    query: String,
    onQueryChange: (String) -> Unit,
    filterMode: String?,
    onFilterModeChange: (String?) -> Unit,
    onToggleFavorite: (HistoryItem) -> Unit,
    onDelete: (HistoryItem) -> Unit,
    onClearAll: () -> Unit,
    onReuse: (HistoryItem) -> Unit
) {
    var confirmClear by remember { mutableStateOf(false) }
    val clipboard = LocalClipboardManager.current
    val timeFmt = remember { SimpleDateFormat("dd.MM HH:mm", Locale.getDefault()) }

    Column(Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
        Spacer(Modifier.height(10.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(stringResource(R.string.history_title), style = MaterialTheme.typography.headlineSmall, modifier = Modifier.weight(1f))
            TextButton(onClick = { confirmClear = true }) {
                Text(stringResource(R.string.clear), color = MaterialTheme.colorScheme.error)
            }
        }
        OutlinedTextField(
            value = query, onValueChange = onQueryChange,
            label = { Text(stringResource(R.string.search_history)) },
            modifier = Modifier.fillMaxWidth(), singleLine = true
        )
        Spacer(Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            FilterChip(colors = maxChipColors(), selected = filterMode == null, onClick = { onFilterModeChange(null) },
                label = { Text(stringResource(R.string.filter_all)) })
            listOf("std" to R.string.nav_calculator, "voice" to R.string.nav_voice,
                "base" to R.string.nav_systems, "solve" to R.string.nav_solve).forEach { (m, res) ->
                FilterChip(colors = maxChipColors(), selected = filterMode == m, onClick = { onFilterModeChange(m) },
                    label = { Text(stringResource(res), fontSize = 11.sp) })
            }
        }
        Spacer(Modifier.height(8.dp))

        if (items.isEmpty()) {
            Box(Modifier.weight(1f).fillMaxWidth(), contentAlignment = Alignment.Center) {
                Text(stringResource(R.string.empty_history), color = TextDim)
            }
        } else {
            LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.weight(1f)) {
                items(items, key = { it.id }) { item ->
                    GlassCard(corner = 18.dp, modifier = Modifier.clickable { onReuse(item) }) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Text(
                                    "${item.expression} = ${item.result}",
                                    style = MaterialTheme.typography.bodyLarge,
                                    maxLines = 1, overflow = TextOverflow.Ellipsis
                                )
                                Row {
                                    Text(item.mode, style = MaterialTheme.typography.labelSmall, color = TextDim)
                                    Spacer(Modifier.width(8.dp))
                                    Text(timeFmt.format(Date(item.timestamp)), style = MaterialTheme.typography.labelSmall, color = TextDim)
                                }
                            }
                            IconButton(onClick = { clipboard.setText(AnnotatedString(item.result)) }, modifier = Modifier.size(32.dp)) {
                                Text("⧉", fontSize = 14.sp, color = TextDim)
                            }
                            IconButton(onClick = { onToggleFavorite(item) }, modifier = Modifier.size(32.dp)) {
                                Icon(
                                    if (item.favorite) Icons.Filled.Star else Icons.Outlined.StarOutline,
                                    contentDescription = null,
                                    tint = if (item.favorite) MaterialTheme.colorScheme.primary else TextDim,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                            IconButton(onClick = { onDelete(item) }, modifier = Modifier.size(32.dp)) {
                                Icon(Icons.Default.Delete, contentDescription = null, tint = TextDim, modifier = Modifier.size(18.dp))
                            }
                        }
                    }
                }
            }
        }
        Spacer(Modifier.height(10.dp))
    }

    if (confirmClear) {
        AlertDialog(
            onDismissRequest = { confirmClear = false },
            title = { Text(stringResource(R.string.clear_history_confirm)) },
            confirmButton = {
                TextButton(onClick = { confirmClear = false; onClearAll() }) {
                    Text(stringResource(R.string.delete), color = MaterialTheme.colorScheme.error)
                }
            },
            dismissButton = {
                TextButton(onClick = { confirmClear = false }) { Text(stringResource(R.string.clear)) }
            }
        )
    }
}
