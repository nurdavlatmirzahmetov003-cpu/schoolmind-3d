export const WORLD=210;
export const ROADS=[-96,0,96];
export const DISTRICTS=[
 {id:'crime',name:'Cyber Crime Scene',kk:'Киберқылмыс зертханасы',district:'FORENSIC QUARTER',format:'Дәлелдерді байланыстыру',x:-48,z:-48,w:32,d:34,h:34,color:0x35dfff,icon:'⌕'},
 {id:'deepfake',name:'Deepfake Hunter',kk:'Медиа зерттеу орталығы',district:'BROADCAST DISTRICT',format:'Түпнұсқа мен дереккөзді тексеру',x:48,z:-48,w:32,d:28,h:48,color:0xec58e9,icon:'◉'},
 {id:'university',name:'Digital Twin University',kk:'Цифрлық университет',district:'UNIVERSITY DISTRICT',format:'Желіні қауіпсіз сегменттеу',x:-48,z:48,w:46,d:32,h:23,color:0x7d91ff,icon:'⌂'},
 {id:'time',name:'Cyber Time Machine',kk:'Киберуақыт архиві',district:'CHRONOS DISTRICT',format:'Нақты күйді кері қайтару',x:48,z:48,w:28,d:28,h:56,color:0xb383ff,icon:'↶'},
 {id:'court',name:'Cyber Court',kk:'Киберсот ғимараты',district:'CIVIC QUARTER',format:'Дәлелге негізделген қорытынды',x:-144,z:-48,w:40,d:32,h:30,color:0xf3bf78,icon:'⚖'},
 {id:'arena',name:'Cyber Battle Arena',kk:'Киберқорғаныс аренасы',district:'SENTINEL DISTRICT',format:'Төрт шабуыл толқынын тоқтату',x:144,z:48,w:38,d:38,h:26,color:0xff688b,icon:'◇'},
 {id:'dna',name:'Cyber DNA',kk:'Кибердағдылар зертханасы',district:'HELIX DISTRICT',format:'Жеке дағды профилі мен оқу мақсаты',x:48,z:144,w:28,d:28,h:66,color:0x53efc4,icon:'⌬'},
].map((d,i)=>({...d,index:i,door:{x:d.x,z:d.z+d.d/2+1.2},approach:{x:d.x,z:d.z+d.d/2+6}}));
export function rng(seed=19){return()=>{seed|=0;seed=seed+0x6d2b79f5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const sleepFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
