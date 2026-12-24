import React,{useState} from 'react';
import {Modal,Button,Icon} from './UI.jsx';
export const tourSteps=[
 {icon:'Globe2',title:'Қош келдің, зерттеуші!',text:'Мұнда 3D әлемін өз қолыңмен танып үйренесің. «3D сабақтан» білім ал, «Зертханада» пішін қосып, орнын, өлшемін және түсін өзгерт.',tip:'Телефонда төменгі мәзірді, басқа бөлімдер үшін ☰ батырмасын қолдан.',page:'lessons',label:'Сабақтарды ашу'},
 {icon:'Gamepad2',title:'Ойнап үйрен, байқап көр!',text:'«Ойындарда» 15 сынақ бар. «Киберзертханада» тағы 8 ойын мен викторина күтеді. Әр ойынның алдында қысқа нұсқаулық беріледі.',tip:'Деңгейді таңда → нұсқаулықты оқы → «Бастау» батырмасын бас. Қате жауаптан кейін қайта көруге болады.',page:'games',label:'Ойындарға өту'},
 {icon:'Bot',title:'Өз кеңістігің мен үш серігің',text:'Киберзертханада бөлмеңді безендіріп, робот серігіңді таңда. Үш чат оқу сұрақтарын түсіндіреді, көңіліңе демеу болады және салауатты әдеттерді ұсынады.',tip:'Қонақ режимінде барлық зат, түс, аксессуар және ойын деңгейі ашық. Жеке оқу прогресі бөлек сақталады.',page:'cyber',label:'Зерттеп бастау'}
];
export default function WelcomeTour({onClose,onGo,guest}){
 const [step,setStep]=useState(0),s=tourSteps[step];
 return <Modal title="Платформамен қысқаша танысу" onClose={onClose}><div className="welcome-tour"><div className="tour-visual"><Icon name={s.icon} size={46}/><span>✦</span></div><div className="tour-step-label" aria-live="polite">{step+1} / {tourSteps.length} · {guest?'Қонақ саяхаты':'Алғашқы қадам'}</div><h3>{s.title}</h3><p>{s.text}</p><div className="tour-tip"><Icon name="Lightbulb" size={20}/><span>{s.tip}</span></div><div className="tour-dots" aria-label="Таныстыру қадамдары">{tourSteps.map((_,i)=><button key={i} onClick={()=>setStep(i)} aria-label={(i+1)+'-қадам'} aria-current={step===i?'step':undefined}/>)}</div><div className="tour-actions"><Button variant="ghost" onClick={step?()=>setStep(step-1):onClose}>{step?'Артқа':'Өткізіп жіберу'}</Button><Button icon="ArrowRight" onClick={()=>{if(step<tourSteps.length-1)setStep(step+1);else{onClose();onGo(s.page);}}}>{step===tourSteps.length-1?s.label:'Келесі'}</Button></div></div></Modal>;
}
