package kz.cyberlogic.quest

import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.test.core.app.ActivityScenario
import androidx.test.platform.app.InstrumentationRegistry
import kz.cyberlogic.quest.data.QuestData
import kz.cyberlogic.quest.model.Format
import org.junit.*
import java.io.File
import android.graphics.Bitmap
import android.content.ContentValues
import android.os.Build
import android.provider.MediaStore

class QuestJourneyTest {
    @get:Rule val compose=createEmptyComposeRule()
    private lateinit var scenario: ActivityScenario<MainActivity>
    @Before fun launch() {
        val context=InstrumentationRegistry.getInstrumentation().targetContext
        context.getSharedPreferences("cyber_logic_v1",0).edit().clear().commit()
        scenario=ActivityScenario.launch(MainActivity::class.java)
        compose.waitUntil(15_000) {compose.onAllNodesWithText("Қонақ ретінде бастау").fetchSemanticsNodes().isNotEmpty()}
    }
    @After fun close() {scenario.close()}
    private fun click(text: String) {compose.onNodeWithText(text).performScrollTo().performClick();compose.waitForIdle()}
    private fun enter() {click("Қонақ ретінде бастау");click("Миссияны бастау")}
    private fun screenshot(name: String) {
        compose.waitForIdle()
        val instrumentation=InstrumentationRegistry.getInstrumentation()
        val file=File(instrumentation.targetContext.getExternalFilesDir(null),"$name.png")
        val bitmap=instrumentation.uiAutomation.takeScreenshot()
        file.outputStream().use {bitmap.compress(Bitmap.CompressFormat.PNG,100,it)}
        if(Build.VERSION.SDK_INT>=29) {
            val resolver=instrumentation.targetContext.contentResolver
            val values=ContentValues().apply {
                put(MediaStore.Images.Media.DISPLAY_NAME,"$name.png")
                put(MediaStore.Images.Media.MIME_TYPE,"image/png")
                put(MediaStore.Images.Media.RELATIVE_PATH,"Pictures/CyberLogicQuest")
            }
            val uri=resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI,values)!!
            resolver.openOutputStream(uri)!!.use {bitmap.compress(Bitmap.CompressFormat.PNG,100,it)}
        }
    }
    private fun answerLevel(level: Int,branch: String="") {
        QuestData.forLevel(level,branch).forEachIndexed {index,q ->
            compose.waitUntil(10_000) {compose.onAllNodesWithTag("answer-0-${q.correctAnswer.first()}").fetchSemanticsNodes().isNotEmpty()}
            if(q.format==Format.TABLE) screenshot("truth-table-$level")
            if(level==2 && index==0) screenshot("circuit")
            q.correctAnswer.forEachIndexed {cell,value ->compose.onNodeWithTag("answer-$cell-$value").performScrollTo().performClick()}
            click("Жауапты тексеру")
            compose.onNodeWithText("Дұрыс! Жүйе іске қосылды.").assertExists()
            click(if(index==QuestData.forLevel(level,branch).lastIndex) "Нәтижені көру" else "Келесі сигнал")
        }
    }
    @Test fun fullCampaignWithTablesMatchingAndMasterEnding() {
        enter();screenshot("dashboard")
        compose.onNodeWithContentDescription("Карта").performClick();screenshot("map")
        compose.onNodeWithText("Басты").performClick();click("Logic Gate • бастау");click("Миссияны бастау");screenshot("question")
        for(level in 1..5) {
            answerLevel(level)
            compose.onNodeWithText("100%").assertExists()
            click("Келесі деңгей")
            if(level<5) click("Миссияны бастау")
        }
        screenshot("branches");click("AI Control Center");answerLevel(6,"ai")
        compose.onNodeWithText("MASTER PROGRAMMER").assertExists()
        screenshot("ending")
        click("Нәтиже және рефлексия")
        compose.onNodeWithText("✓ Оқу мақсаты орындалды").assertExists()
        screenshot("results")
        compose.onNodeWithText("Марапат").performClick()
        compose.onNodeWithText("6 / 6 марапат ашылды. Әр қадамыңның мәні бар.").assertExists()
        screenshot("achievements")
    }
    @Test fun wrongAnswerHintRetryAndSavedProgress() {
        enter();click("Logic Gate • бастау");click("Миссияны бастау")
        compose.onNodeWithTag("answer-0-0").performScrollTo().performClick();click("Жауапты тексеру")
        compose.onNodeWithText("Қайта ойланып көр.").assertExists();click("Қайта көру")
        compose.onNodeWithTag("answer-0-1").performScrollTo().performClick();click("Қайта тексеру")
        compose.onNodeWithText("+10 XP").assertExists()
        scenario.recreate();compose.waitForIdle()
        compose.onNodeWithText("+10 XP").assertExists()
        scenario.close();scenario=ActivityScenario.launch(MainActivity::class.java)
        compose.waitUntil(15_000) {compose.onAllNodesWithText("Миссияны жалғастыру").fetchSemanticsNodes().isNotEmpty()}
        click("Миссияны жалғастыру")
        compose.onNodeWithText("+10 XP").assertExists()
        click("Келесі сигнал")
        compose.onNodeWithTag("answer-0-Ақиқат").performScrollTo().performClick();click("Жауапты тексеру");click("Келесі сигнал")
        compose.onNodeWithTag("answer-0-1").performScrollTo().performClick();compose.onNodeWithTag("answer-1-0").performScrollTo().performClick();click("Жауапты тексеру");click("Нәтижені көру")
        compose.onNodeWithText("66%").assertExists()
    }
}
