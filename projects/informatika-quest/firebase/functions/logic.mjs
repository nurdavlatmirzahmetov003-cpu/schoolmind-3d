export const answers={algorithm:[0,2,1,1,1],code:[1,1,2,0,2],cyber:[2,3,0,1,2],data:[0,2,1,2,1]}
const ids={algorithm:['a1','a2','a3','a4','a5'],code:['p1','p2','p3','p4','p5'],cyber:['c1','c2','c3','c4','c5'],data:['d1','d2','d3','d4','d5']}
export function scoreLesson(taskId,submitted){if(!answers[taskId]||!submitted||typeof submitted!=='object'||Array.isArray(submitted))return null;const keys=ids[taskId];if(Object.keys(submitted).length!==keys.length||keys.some(k=>!Number.isInteger(submitted[k])||submitted[k]<0||submitted[k]>3))return null;return keys.reduce((n,k,i)=>n+(submitted[k]===answers[taskId][i]?1:0),0)}
export const serverDay=(now)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Qyzylorda',year:'numeric',month:'2-digit',day:'2-digit'}).format(now)
export function serverWeek(day){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);return d.toISOString().slice(0,10)}
