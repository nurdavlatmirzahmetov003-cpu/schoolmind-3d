package kz.cyberlogic.quest

import org.junit.Assert.*
import org.junit.Test
import kz.cyberlogic.quest.data.QuestData
import kz.cyberlogic.quest.domain.GameEngine
import kz.cyberlogic.quest.model.*
import java.io.*

class GameEngineTest {
    private fun play(state: PlayerState,correctCount: Int): PlayerState {
        var s=state
        val ids=s.session!!.questionIds
        ids.forEachIndexed {index,id ->
            val q=QuestData.question(id)
            val answer=if(index<correctCount) q.correctAnswer else q.correctAnswer.map {if(it==q.answers.first()) q.answers.last() else q.answers.first()}
            s=GameEngine.next(GameEngine.answer(s,answer,1000),1000)
        }
        return s
    }
    @Test fun firstAttemptGetsFifteenXpAndFiveCoins() {
        val s=GameEngine.answer(GameEngine.start(PlayerState(),1),listOf("1"))
        assertEquals(15,s.xp);assertEquals(5,s.coins);assertTrue("first" in s.achievements)
    }
    @Test fun doubleSubmitHasNoEffect() {
        val s=GameEngine.answer(GameEngine.start(PlayerState(),1),listOf("1"))
        assertEquals(s,GameEngine.answer(s,listOf("1")))
    }
    @Test fun retryTeachesWithoutChangingFirstAttemptAccuracy() {
        var s=GameEngine.answer(GameEngine.start(PlayerState(),1),listOf("0"))
        assertEquals(0,s.xp)
        s=GameEngine.answer(GameEngine.retry(s),listOf("1"))
        assertEquals(10,s.xp);assertFalse(s.session!!.attempts.first().correct)
        assertEquals(1,s.session!!.attempts.size)
    }
    @Test fun repeatedLevelCannotFarmRewards() {
        val done=play(GameEngine.start(PlayerState(),1),3)
        val repeated=play(GameEngine.start(done,1),3)
        assertEquals(done.xp,repeated.xp);assertEquals(done.coins,repeated.coins)
    }
    @Test fun comboBonusAndPerfectBadge() {
        val done=play(GameEngine.start(PlayerState(),1),3)
        assertEquals(55,done.xp);assertEquals(3,done.stars[1]);assertTrue("perfect" in done.achievements);assertEquals(2,done.unlockedLevels)
    }
    @Test fun wrongAnswerResetsComboAndDoesNotSubtractXp() {
        var s=GameEngine.answer(GameEngine.start(PlayerState(),1),listOf("1"))
        s=GameEngine.next(s)
        s=GameEngine.answer(s,listOf("Жалған"))
        assertEquals(0,s.combo);assertEquals(15,s.xp)
    }
    @Test fun lockedLevelCannotStart() {
        val s=PlayerState();assertEquals(s,GameEngine.start(s,4))
        assertEquals(s,GameEngine.start(s,0))
    }
    @Test fun lowScoreDoesNotUnlock() {
        val done=play(GameEngine.start(PlayerState(),1),1)
        assertEquals(1,done.unlockedLevels);assertEquals(0,done.stars[1]);assertEquals(33,done.results.last().percent)
    }
    @Test fun hintChargedOnlyOnceAndNeverNegative() {
        var s=GameEngine.start(PlayerState(coins=2),1)
        s=GameEngine.hint(s);assertEquals(1,s.coins);assertEquals(s,GameEngine.hint(s))
        assertEquals(0,GameEngine.hint(GameEngine.start(PlayerState(),1)).coins)
    }
    @Test fun tableRequiresEveryCell() {
        val s=GameEngine.start(PlayerState(unlockedLevels=2),2).copy(session=Session(2,listOf("l2c")))
        assertEquals(s,GameEngine.answer(s,listOf("0")))
        assertTrue(GameEngine.answer(s,listOf("0","0","0","1")).session!!.correctNow)
        assertFalse(GameEngine.answer(s,listOf("0","0","1","1")).session!!.correctNow)
    }
    @Test fun threeBranchesHaveDistinctTenQuestions() {
        val ids=QuestData.branches.map {branch -> val s=GameEngine.start(PlayerState(unlockedLevels=6),6,branch.id);assertEquals(10,s.session!!.questionIds.size);s.session!!.questionIds.toSet()}
        assertTrue(ids[0].intersect(ids[1]).isEmpty());assertTrue(ids[1].intersect(ids[2]).isEmpty())
        assertEquals(PlayerState(unlockedLevels=6),GameEngine.start(PlayerState(unlockedLevels=6),6,"invalid"))
    }
    @Test fun eightyPercentWinsAndSeventyRequiresRetry() {
        val initial=PlayerState(unlockedLevels=6)
        val won=play(GameEngine.start(initial,6,"logic"),8)
        assertEquals("good",won.finalEnding);assertTrue(won.gameCompleted);assertEquals(80,won.highScore)
        val lost=play(GameEngine.start(initial,6,"security"),7)
        assertEquals("retry",lost.finalEnding);assertFalse(lost.gameCompleted)
    }
    @Test fun masterRequiresAllStars() {
        val incomplete=play(GameEngine.start(PlayerState(unlockedLevels=6),6,"ai"),10)
        assertEquals("good",incomplete.finalEnding)
        val complete=play(GameEngine.start(PlayerState(unlockedLevels=6,stars=(1..5).associateWith {3}),6,"ai"),10)
        assertEquals("master",complete.finalEnding);assertEquals(18,complete.totalStars);assertTrue("master" in complete.achievements)
    }
    @Test fun challengeExpiresWithFiveAssessedQuestions() {
        var s=GameEngine.start(PlayerState(),1,challenge=true,now=0)
        s=GameEngine.answer(s,QuestData.question(s.session!!.questionIds[0]).correctAnswer,1000)
        s=GameEngine.expire(s,30_000)
        assertNull(s.session);assertEquals(5,s.results.last().total);assertEquals(1,s.results.last().correct);assertEquals(20,s.results.last().percent)
        assertEquals(1,s.unlockedLevels);assertTrue(s.stars.isEmpty())
    }
    @Test fun answersAfterDeadlineAreNotAccepted() {
        val s=GameEngine.start(PlayerState(),1,challenge=true,now=0)
        val end=GameEngine.answer(s,listOf("1"),30_000)
        assertEquals(0,end.results.last().correct);assertEquals(0,end.xp)
    }
    @Test fun persistenceRoundTripKeepsSessionAndReflection() {
        val s=GameEngine.answer(GameEngine.start(PlayerState(playerName="Әлі",reflection=listOf("AND","NOT","Жақсы")),1),listOf("1"))
        val bytes=ByteArrayOutputStream();ObjectOutputStream(bytes).use {it.writeObject(s)}
        val read=ObjectInputStream(ByteArrayInputStream(bytes.toByteArray())).use {it.readObject() as PlayerState}
        assertEquals(s,read)
    }
    @Test fun questionsHaveValidUniqueIdsAndAnswers() {
        assertEquals(QuestData.questions.size,QuestData.questions.map {it.id}.toSet().size)
        QuestData.questions.forEach {q ->assertTrue(q.explanation.isNotBlank());assertTrue(q.hint.isNotBlank());assertTrue(q.correctAnswer.all {it in q.answers});if(q.format==Format.TABLE || q.format==Format.MATCH) assertEquals(q.labels.size,q.correctAnswer.size)}
    }
    @Test fun fullCampaignOpensFinalAndAwardsComboMaster() {
        var s=PlayerState()
        for(level in 1..5) s=play(GameEngine.start(s,level),QuestData.forLevel(level).size)
        assertEquals(6,s.unlockedLevels);assertEquals(15,s.totalStars);assertTrue("combo" in s.achievements);assertTrue("logic" in s.achievements)
        s=play(GameEngine.start(s,6,"ai"),10)
        assertEquals("master",s.finalEnding);assertEquals(18,s.totalStars)
    }
    @Test fun finalExpressionsMatchIndependentEvaluator() {
        QuestData.questions.filter {it.level==6}.forEach {q ->
            val tokens=Regex("NOT|AND|OR|[01()]").findAll(q.expression).map {it.value}.toList();var i=0
            lateinit var parseOr: ()->Boolean
            fun atom(): Boolean {if(tokens[i]=="NOT") {i++;return !atom()};if(tokens[i]=="(") {i++;val value=parseOr();check(tokens[i++]==")");return value};return tokens[i++]=="1"}
            fun and(): Boolean {var v=atom();while(i<tokens.size&&tokens[i]=="AND") {i++;val r=atom();v=v&&r};return v}
            parseOr={var v=and();while(i<tokens.size&&tokens[i]=="OR") {i++;val r=and();v=v||r};v}
            assertEquals(q.expression,if(parseOr()) "1" else "0",q.correctAnswer.first());assertEquals(tokens.size,i)
        }
    }
}
