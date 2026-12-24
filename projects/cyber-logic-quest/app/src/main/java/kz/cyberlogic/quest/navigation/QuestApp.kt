package kz.cyberlogic.quest.navigation

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.*
import androidx.compose.ui.unit.*
import androidx.navigation.NavType
import androidx.navigation.compose.*
import androidx.navigation.navArgument
import kotlinx.coroutines.delay
import kz.cyberlogic.quest.ui.*
import kz.cyberlogic.quest.viewmodel.GameViewModel
import kz.cyberlogic.quest.data.QuestData

data class Tab(val route: String,val label: String,val icon: ImageVector)
private val tabs=listOf(Tab("home","Басты",Icons.Outlined.Home),Tab("map","Карта",Icons.Outlined.Map),Tab("missions","Миссия",Icons.Outlined.SportsEsports),Tab("badges","Марапат",Icons.Outlined.EmojiEvents),Tab("results","Нәтиже",Icons.Outlined.BarChart))

@Composable fun QuestApp(vm: GameViewModel) {
    val nav=rememberNavController()
    val entry by nav.currentBackStackEntryAsState();val route=entry?.destination?.route ?: "splash"
    val main=route in tabs.map {it.route}
    var pendingBranch by remember {mutableStateOf("")}
    val badges=remember {SnackbarHostState()}
    var knownBadges by remember {mutableStateOf(vm.state.achievements)}
    LaunchedEffect(vm.state.achievements) {
        val opened=vm.state.achievements-knownBadges
        knownBadges=vm.state.achievements
        if(opened.isNotEmpty()) badges.showSnackbar("Жаңа марапат: " + QuestData.badges.filter {it.first in opened}.joinToString {it.second})
    }
    fun top(destination: String) {nav.navigate(destination) {popUpTo("home") {inclusive=false};launchSingleTop=true}}
    fun level(id: Int) {nav.navigate(if(id==6) "branches" else "level/$id")}
    fun quiz() {nav.navigate("quiz") {popUpTo("home") {inclusive=false};launchSingleTop=true}}
    fun startBranch(id: String) {vm.start(6,id);quiz()}
    CompositionLocalProvider(LocalMotion provides vm.state.animations) {
        Scaffold(containerColor=Paper,contentWindowInsets=WindowInsets.safeDrawing,
            topBar={if(route !in listOf("splash","welcome","story")) {
                Row(Modifier.fillMaxWidth().statusBarsPadding().padding(horizontal=22.dp,vertical=16.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(10.dp)) {
                    if(main) {
                        Box(Modifier.size(38.dp).clip(RoundedCornerShape(12.dp)).background(Ink),contentAlignment=Alignment.Center) {Text("ϟ",fontSize=26.sp,color=Cyan,fontWeight=FontWeight.Bold)}
                        Column(Modifier.weight(1f)) {Text("CYBER LOGIC",fontSize=13.sp,fontWeight=FontWeight.Black,letterSpacing=1.sp);Text("QUEST / ЛОГИКА ӘЛЕМІ",fontSize=8.sp,letterSpacing=1.3.sp,color=Muted)}
                        IconButton(onClick={nav.navigate("settings")},modifier=Modifier.size(38.dp).clip(CircleShape).background(Color.White).border(1.dp,Line,CircleShape)) {Icon(Icons.Outlined.Settings,"Баптаулар",Modifier.size(20.dp),tint=Ink)}
                    } else {
                        IconButton(onClick={if(!nav.popBackStack()) top("home")},modifier=Modifier.size(38.dp).clip(CircleShape).background(Color.White)) {Icon(Icons.Outlined.ArrowBack,"Артқа",Modifier.size(20.dp))}
                        Text(if(route=="quiz") "Миссия орталығы" else "CYBER LOGIC QUEST",modifier=Modifier.weight(1f),fontWeight=FontWeight.Bold,fontSize=13.sp)
                        Chip("${vm.state.xp} XP")
                    }
                }
            }},
            bottomBar={if(main) {
                Row(Modifier.fillMaxWidth().background(Color.White).border(1.dp,Line).navigationBarsPadding().padding(horizontal=8.dp,vertical=8.dp),horizontalArrangement=Arrangement.SpaceEvenly) {
                    tabs.forEach {tab -> val selected=route==tab.route
                        Column(Modifier.weight(1f).clip(RoundedCornerShape(14.dp)).background(if(selected) Blue.copy(alpha=.08f) else Color.Transparent).clickable {top(tab.route)}.padding(vertical=9.dp),horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.spacedBy(4.dp)) {
                            Icon(tab.icon,tab.label,Modifier.size(22.dp),tint=if(selected) Blue else Muted);Text(tab.label,fontSize=9.sp,fontWeight=if(selected) FontWeight.Bold else FontWeight.Medium,color=if(selected) Blue else Muted)
                        }
                    }
                }
            }}
        ) {padding ->
            Box(Modifier.fillMaxSize().padding(padding)) {
                Column(Modifier.fillMaxSize()) {
                SnackbarHost(badges,Modifier.fillMaxWidth().padding(horizontal=10.dp)) { data ->
                    Snackbar(data,containerColor=Ink,contentColor=Cyan,shape=RoundedCornerShape(16.dp))
                }
                NavHost(navController=nav,startDestination="splash",modifier=Modifier.weight(1f),enterTransition={if(vm.state.animations) androidx.compose.animation.fadeIn() else androidx.compose.animation.EnterTransition.None},exitTransition={if(vm.state.animations) androidx.compose.animation.fadeOut() else androidx.compose.animation.ExitTransition.None}) {
                    composable("splash") {
                        LaunchedEffect(Unit) {delay(800);nav.navigate(if(vm.state.playerName.isBlank()) "welcome" else if(!vm.state.introSeen) "story" else "home") {popUpTo("splash") {inclusive=true}}}
                        Box(Modifier.fillMaxSize().background(Ink),contentAlignment=Alignment.Center) {Column(horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.spacedBy(16.dp)) {Glyph("ϟ",Cyan,84.dp);Text("CYBER LOGIC\nQUEST",color=Color.White,fontSize=30.sp,lineHeight=34.sp,fontWeight=FontWeight.Black);Label("ЛОГИКА ӘЛЕМІНЕ САЯХАТ",Cyan);CircularProgressIndicator(color=Cyan,modifier=Modifier.size(20.dp),strokeWidth=2.dp)} }
                    }
                    composable("welcome") {WelcomeScreen {vm.register(it);nav.navigate("story") {popUpTo("welcome") {inclusive=true}}}}
                    composable("story") {StoryScreen {vm.introDone();nav.navigate("home") {popUpTo("story") {inclusive=true}}}}
                    composable("home") {Dashboard(vm.state,::level,{top("map")},{nav.navigate("challenge")},::quiz)}
                    composable("map") {MapScreen(vm.state,::level)}
                    composable("missions") {MissionsScreen(vm.state,::level,{nav.navigate("challenge")})}
                    composable("badges") {AchievementsScreen(vm.state)}
                    composable("results") {ResultsScreen(vm)}
                    composable("settings") {SettingsScreen(vm) {nav.navigate("welcome") {popUpTo(nav.graph.id) {inclusive=true}}}}
                    composable("level/{id}",arguments=listOf(navArgument("id") {type=NavType.IntType})) {back -> val id=back.arguments?.getInt("id") ?: 1;LevelIntro(id,vm) {vm.start(id);quiz()}}
                    composable("branches") {BranchScreen {if(vm.state.session!=null) pendingBranch=it else startBranch(it)}}
                    composable("challenge") {ChallengeIntro(vm) {vm.start(1,challenge=true);quiz()}}
                    composable("quiz") {QuizScreen(vm) {nav.navigate("complete") {popUpTo("quiz") {inclusive=true}}}}
                    composable("complete") {CompletionScreen(vm.state,{level(vm.state.unlockedLevels)},{val r=vm.state.results.lastOrNull();if(r!=null) {vm.start(r.level,r.branch,r.challenge);quiz()}},{top("results")})}
                }
                }
            }
        }
    }
    if(pendingBranch.isNotBlank()) AlertDialog(onDismissRequest={pendingBranch=""},title={Text("Бағытты таңдау")},text={Text("Ағымдағы аяқталмаған миссия орнына осы финал басталады. Жиналған марапаттар сақталады.")},confirmButton={TextButton(onClick={val id=pendingBranch;pendingBranch="";startBranch(id)}){Text("Бастау")}},dismissButton={TextButton(onClick={pendingBranch=""}){Text("Бас тарту")}})
}
