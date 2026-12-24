import {onCall,HttpsError} from 'firebase-functions/v2/https'
import {initializeApp} from 'firebase-admin/app'
import {getFirestore,FieldValue} from 'firebase-admin/firestore'
import {answers,scoreLesson,serverDay,serverWeek} from './logic.mjs'
initializeApp()
const db=getFirestore()
export const verifyLesson=onCall({region:'europe-west1',cors:true,maxInstances:3},async request=>{
 if(!request.auth)throw new HttpsError('unauthenticated','Аккаунтқа кіріңіз.')
 const {taskId,answers:submitted}=request.data??{}
 const score=scoreLesson(taskId,submitted)
 if(score===null)throw new HttpsError('invalid-argument','Жауаптар форматы сәйкес емес.')
 if(score<3)return{xp:0,correct:score,total:answers[taskId].length}
 const now=new Date(),day=serverDay(now),week=serverWeek(day),uid=request.auth.uid
 const claim=db.doc(`verifiedLessons/${uid}_${day}_${taskId}`),row=db.doc(`leaderboards/${week}/scores/${uid}`)
 return db.runTransaction(async tx=>{const existing=await tx.get(claim);if(existing.exists)return{xp:0,correct:score,alreadyAwarded:true};const record=await tx.get(row);const xp=20;tx.create(claim,{uid,taskId,day,correct:score,createdAt:FieldValue.serverTimestamp()});tx.set(row,{name:String(request.auth.token.name??'Оқушы').slice(0,60),xp:(record.data()?.xp??0)+xp,updatedAt:FieldValue.serverTimestamp()});return{xp,correct:score,alreadyAwarded:false}})
})
