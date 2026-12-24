package com.example.voicecalculator.ui.chat

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.voicecalculator.R
import com.example.voicecalculator.data.ChatMessage
import com.example.voicecalculator.ui.theme.TextDim
import com.example.voicecalculator.ui.theme.SurfaceGlass
import com.example.voicecalculator.ui.theme.SurfaceGlassStrong

@Composable
fun ChatScreen(
    messages: List<ChatMessage>,
    onSend: (String) -> Unit,
    onClear: () -> Unit
) {
    var draft by remember { mutableStateOf(TextFieldValue("")) }
    val listState = rememberLazyListState()

    LaunchedEffect(messages.size) {
        if (messages.isNotEmpty()) listState.animateScrollToItem(messages.size - 1)
    }

    Column(Modifier.fillMaxSize().padding(horizontal = 12.dp)) {
        Spacer(Modifier.height(10.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(stringResource(R.string.chat_title), style = MaterialTheme.typography.headlineSmall, modifier = Modifier.weight(1f))
            IconButton(onClick = onClear) {
                Icon(Icons.Default.Refresh, contentDescription = stringResource(R.string.chat_new))
            }
        }
        LazyColumn(state = listState, verticalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.weight(1f)) {
            if (messages.isEmpty()) {
                item {
                    Bubble(text = stringResource(R.string.chat_greeting), isUser = false)
                }
            }
            items(messages, key = { it.id }) { m ->
                Bubble(text = m.text, isUser = m.role == "user")
            }
        }
        Spacer(Modifier.height(8.dp))
        Row(verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedTextField(
                value = draft,
                onValueChange = { draft = it },
                label = { Text(stringResource(R.string.chat_hint)) },
                modifier = Modifier.weight(1f),
                maxLines = 3
            )
            FilledIconButton(
                onClick = {
                    if (draft.text.isNotBlank()) {
                        onSend(draft.text.trim())
                        draft = TextFieldValue("")
                    }
                },
                modifier = Modifier.size(56.dp)
            ) {
                Icon(Icons.AutoMirrored.Filled.Send, contentDescription = null)
            }
        }
        Spacer(Modifier.height(10.dp))
    }
}

@Composable
private fun Bubble(text: String, isUser: Boolean) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = if (isUser) Arrangement.End else Arrangement.Start) {
        Box(
            Modifier
                .fillMaxWidth(0.85f)
                .clip(RoundedCornerShape(18.dp))
                .background(if (isUser) MaterialTheme.colorScheme.primary.copy(alpha = 0.18f) else SurfaceGlass)
                .padding(12.dp)
        ) {
            Text(text, fontSize = 15.sp, color = if (isUser) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurface)
        }
    }
}
