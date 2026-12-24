package kz.cyberlogic.quest

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.lifecycle.viewmodel.compose.viewModel
import kz.cyberlogic.quest.navigation.QuestApp
import kz.cyberlogic.quest.ui.QuestTheme
import kz.cyberlogic.quest.viewmodel.GameViewModel

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent { QuestTheme { val vm: GameViewModel=viewModel(); QuestApp(vm) } }
    }
}
