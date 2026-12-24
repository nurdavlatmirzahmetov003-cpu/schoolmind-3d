import { useState } from 'react'
import { tasks } from '../data/tasks'
import { useAppStore } from '../store/useAppStore'
import Dialog from './Dialog'
const questions=[tasks[0].questions[0],tasks[1].questions[0],tasks[2].questions[0]]
export default function DailyChallenge({onClose}:{onClose:()=>void}) {
 const [index,setIndex]=useState(0),[answer,setAnswer]=useState<number|null>(null),[correct,setCorrect]=useState(0),[finished,setFinished]=useState(false)
 const question=questions[index]
 function next(){const score=correct+(answer===question.answer?1:0);if(index===questions.length-1){setCorrect(score);setFinished(true);if(score===questions.length)useAppStore.getState().completeDaily()}else{setCorrect(score);setIndex(index+1);setAnswer(null)}}
 return <Dialog title={finished?'Бүгінгі нәтиже':'Логика серпіні'} onClose={onClose}>{finished?<div className="daily-result"><span className="result-score">{correct}/3</span><h3>{correct===3?'Керемет! +30 XP жиналды.':'Жаттығуды жалғастыр!'}</h3><p>{correct===3?'Ертең жаңа күндік сынақ күтіп тұр.':'Үш сұраққа дұрыс жауап бергенде сыйақы беріледі.'}</p><div className="dialog-actions">{correct<3&&<button className="secondary" onClick={()=>{setIndex(0);setCorrect(0);setAnswer(null);setFinished(false)}}>Қайта өту</button>}<button className="primary" onClick={onClose}>Дайын</button></div></div>:<><p className="muted">{index+1} / 3 сұрақ</p><h3>{question.prompt}</h3>{question.code&&<pre className="code-block">{question.code}</pre>}<div className="options">{question.options.map((text,i)=><button className={`option ${answer===i?'selected':''}`} aria-pressed={answer===i} onClick={()=>setAnswer(i)} key={text}><span className="option-letter">{String.fromCharCode(65+i)}</span>{text}</button>)}</div><div className="dialog-actions"><button className="primary" disabled={answer===null} onClick={next}>{index===2?'Аяқтау':'Келесі сұрақ'}</button></div></>}</Dialog>
}
