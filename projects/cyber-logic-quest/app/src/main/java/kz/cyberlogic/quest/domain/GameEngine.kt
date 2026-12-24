package kz.cyberlogic.quest.domain

import kz.cyberlogic.quest.data.QuestData
import kz.cyberlogic.quest.model.*

/** Pure game transitions; first-attempt assessment is independent from learning retries. */
object GameEngine {
    fun start(state: PlayerState, level: Int, branch: String = "", challenge: Boolean = false, now: Long = System.currentTimeMillis()): PlayerState {
        if (!challenge && (level !in 1..6 || level > state.unlockedLevels)) return state
        if (level == 6 && !challenge && QuestData.branches.none { it.id == branch }) return state
        val ids = if(challenge) listOf("l2a","l3b","l4a","l5b","l5d") else QuestData.forLevel(level,branch).map { it.id }
        return state.copy(session = Session(level,ids,branch,challenge,deadline=if(challenge) now+30_000 else 0,xpStart=state.xp),
            selectedBranch=if(branch.isNotEmpty()) branch else state.selectedBranch,combo=0)
    }
    fun answer(state: PlayerState, values: List<String>, now: Long = System.currentTimeMillis()): PlayerState {
        val s = state.session ?: return state
        if (s.submitted) return state
        if (s.challenge && now >= s.deadline) return expire(state,now)
        val q = QuestData.question(s.questionIds[s.index])
        if(values.size != q.correctAnswer.size || values.any { it !in q.answers }) return state
        val correct = values == q.correctAnswer
        val first = s.attempts.none { it.questionId == q.id }
        val attempts = if(first) s.attempts+Attempt(q.id,q.topic,correct) else s.attempts
        val combo = if(correct && first) state.combo+1 else if(!correct) 0 else state.combo
        val unique = correct && q.id !in state.rewarded
        val reward = if(unique) q.points + (if(first) 5 else 0) + (if(first && combo%3==0) 10 else 0) else 0
        val rewarded = if(unique) state.rewarded+q.id else state.rewarded
        var badges = state.achievements + "first"
        if(rewarded.size>=10) badges=badges+"logic"
        if(combo>=5) badges=badges+"combo"
        return state.copy(xp=state.xp+reward,coins=state.coins+(if(unique) 5 else 0),rewarded=rewarded,
            combo=combo,bestCombo=maxOf(combo,state.bestCombo),achievements=badges,
            session=s.copy(attempts=attempts,submitted=true,correctNow=correct,answer=values,reward=reward))
    }
    fun hint(state: PlayerState): PlayerState {
        val s=state.session ?: return state
        if(s.hinted || s.submitted) return state
        return state.copy(coins=maxOf(0,state.coins-1),session=s.copy(hinted=true))
    }
    fun retry(state: PlayerState): PlayerState {
        val s=state.session ?: return state
        if(!s.submitted || s.correctNow || s.challenge) return state
        return state.copy(session=s.copy(submitted=false,retrying=true,answer=emptyList(),reward=0))
    }
    fun next(state: PlayerState, now: Long = System.currentTimeMillis()): PlayerState {
        val s=state.session ?: return state
        if(!s.submitted) return state
        if(s.challenge && now>=s.deadline) return expire(state,now)
        if(s.index==s.questionIds.lastIndex) return finish(state,now)
        return state.copy(session=s.copy(index=s.index+1,submitted=false,correctNow=false,answer=emptyList(),hinted=false,retrying=false,reward=0))
    }
    fun expire(state: PlayerState, now: Long = System.currentTimeMillis()): PlayerState {
        val s=state.session ?: return state
        if(!s.challenge || now<s.deadline) return state
        val remaining=s.questionIds.filter { id -> s.attempts.none { it.questionId == id } }.map {
            val q=QuestData.question(it); Attempt(it,q.topic,false)
        }
        return finish(state.copy(session=s.copy(attempts=s.attempts+remaining)),now)
    }
    private fun finish(state: PlayerState, now: Long): PlayerState {
        val s=state.session ?: return state
        val percent=s.attempts.count { it.correct }*100/s.questionIds.size
        val stars=when { percent>=90->3;percent>=70->2;percent>=50->1;else->0 }
        val starMap=if(s.challenge) state.stars else state.stars+(s.level to maxOf(state.stars[s.level]?:0,stars))
        val ending=if(s.level!=6 || s.challenge) "" else when {
            percent>=95 && starMap.values.sum()==18 -> "master"
            percent>=80 -> "good"
            else -> "retry"
        }
        var badges=state.achievements
        if(!s.challenge && percent==100) badges=badges+"perfect"
        if(ending.isNotEmpty()) badges=badges+"hero"
        if(ending=="good" || ending=="master") badges=badges+"logic"
        if(ending=="master") badges=badges+"master"
        val r=Result(s.level,s.branch,s.challenge,s.attempts,state.xp-s.xpStart,if(s.challenge) 0 else stars,now,ending)
        return state.copy(session=null,stars=starMap,achievements=badges,
            unlockedLevels=if(!s.challenge && stars>0) maxOf(state.unlockedLevels,minOf(6,s.level+1)) else state.unlockedLevels,
            gameCompleted=state.gameCompleted || ending in listOf("good","master"),
            finalEnding=ending.ifEmpty { state.finalEnding },highScore=if(ending.isNotEmpty()) maxOf(state.highScore,percent) else state.highScore,
            results=(state.results+r).takeLast(60))
    }
}
