from pathlib import Path
r=Path(__file__).resolve().parents[1];p=r/'src/classroom/repository.ts';s=p.read_text(encoding='utf-8')
s=s.replace("const d=await read(),c=d.credentials.find(c=>c.login===login.trim().toLowerCase());if(!c)return null;", "let d=await read(),c=d.credentials.find(c=>c.login===login.trim().toLowerCase());if(!c&&sampleTen.some(s=>s.login===login.trim().toLowerCase())){await ensureSampleDevice();d=await read();c=d.credentials.find(c=>c.login===login.trim().toLowerCase())}if(!c)return null;")
s=s.replace("if(a.role==='teacher')return owned(d,a);", "if(a.role==='teacher'){const c=owned(d,a);if(!c.samplesInstalled){await mutate(data=>installSampleRecords(data,owned(data,a)));return owned(await read(),a)}return c}")
s=s.replace("if(q.classroom!==c.id||!s)", "if((q.classroom!==c.id&&!(q.classroom===sampleClassId&&sampleFor(q.id)))||!s)")
s=s.replace("return seal(publicStudent(c,s),s.secret,'update',s.id)", "const view=publicStudent(c,s);if(sampleFor(s.id))view.id=sampleClassId;return seal(view,s.secret,'update',s.id)")
s=s.replace("if(data.classroomId!==c.id||!Array.isArray(data.submissions)", "if((data.classroomId!==c.id&&!(sampleFor(s.id)&&data.classroomId===sampleClassId))||!Array.isArray(data.submissions)")
s=s.replace("const next=validClass(await open(file,s.secret),a.uid);if(next.id!==c.id", "const next=validClass(await open(file,s.secret),a.uid);if(sampleFor(a.uid)&&next.id===sampleClassId)next.id=c.id;if(next.id!==c.id")
start=s.index("c.students=['Айбар Нұрланұлы'");end=s.index(';c.lessons=',start)
s=s[:start]+"c.students=sampleTen.map(({id,number,name,group,login,secret,createdAt})=>({id,number,name,group,login,secret,createdAt}))"+s[end:]
s+='''
function sampleLessons():Lesson[]{const today=localDay();return [
 {id:'sample-qr',title:'QR арқылы сабаққа қатысу',at:today+'T10:00',room:'302 · Зертхана',description:'QR карточкаңды ашып, мұғалімге көрсет. Бұл — үлгі сабақ.',homework:'QR код қалай жұмыс істейтінін 3 сөйлеммен түсіндір.',due:today},
 {id:'sample-code',title:'Алгоритм және Python негіздері',at:today+'T11:00',room:'305 · Компьютер сыныбы',description:'Шарт, цикл және алгоритм реті.',homework:'Екі санның үлкенін табатын алгоритм жаз.',due:today},
 {id:'sample-unity',title:'3D зертхана · Unity әлемдері',at:today+'T12:00',room:'Ойын зертханасы',description:'Роботпен аралдарды, лабиринтті және аренаны зертте.',homework:'Бір 3D ойынды ойнап, не үйренгеніңді жаз.',due:today}]
}
function installSampleRecords(d:Data,c:Classroom){
 if(c.samplesInstalled)return;
 for(const item of sampleTen){
  const {id,number,name,group,login,secret,createdAt,salt,hash}=item;
  if(!c.students.some(s=>s.id===id))c.students.push({id,number,name,group,login,secret,createdAt});
  const old=d.credentials.find(x=>x.uid===id);if(old&&old.role!=='student')throw Error('Үлгі нөмірі бос емес.');
  d.credentials=d.credentials.filter(x=>x.uid!==id);d.credentials.push({uid:id,login,salt,hash,name,role:'student',classroomId:c.id});
 }
 if(!c.lessons.length)c.lessons=sampleLessons();
 c.samplesInstalled=true;c.revision++;
}
async function ensureSampleDevice(){return mutate(d=>{if(sampleTen.every(s=>d.credentials.some(x=>x.uid===s.id)))return;let c=d.classes.find(c=>c.id===sampleClassId);if(!c){c=blank('sample-device','ЖИА-311 · 10 үлгі студент');c.id=sampleClassId;d.classes.push(c)}installSampleRecords(d,c)})}
export async function loginSampleQR(token:string){const sample=sampleTen.find(s=>s.token===token);if(!sample)throw Error('QR коды жарамсыз.');await ensureSampleDevice();const credential=(await read()).credentials.find(x=>x.uid===sample.id&&x.role==='student');if(!credential)throw Error('Студент аккаунты дайындалмады.');return credential}
'''
p.write_text(s,encoding='utf-8')
p=r/'src/auth/session.ts';s=p.read_text(encoding='utf-8').replace("import {classroomLogin}","import {classroomLogin,loginSampleQR}")
s=s.replace('syncStatus:string;boot:', 'syncStatus:string;loginQR:(token:string)=>Promise<void>;boot:')
s=s.replace(" boot:()=>", " loginQR:async token=>{if(get().busy)return;set({busy:true,error:''});try{const c=await loginSampleQR(token);await activate({uid:c.uid,name:c.name,email:c.login,kind:'local',role:'student',classroomId:c.classroomId})}catch(e){set({busy:false,error:e instanceof Error?e.message:'QR арқылы кіру орындалмады.'})}},\n boot:()=>",1)
p.write_text(s,encoding='utf-8')
p=r/'tests/auth.test.mjs';s=p.read_text(encoding='utf-8').replace('export const classroomLogin=async()=>null','export const classroomLogin=async()=>null;export const loginSampleQR=async()=>{throw Error(\'QR missing\')}');p.write_text(s,encoding='utf-8')
p=r/'tests/classroom.test.mjs';s=p.read_text(encoding='utf-8');s=s.replace("const cryptoUrl=url(compile('src/classroom/crypto.ts'))", "const cryptoUrl=url(compile('src/classroom/crypto.ts'))\nconst sampleUrl=url(compile('src/classroom/samples.ts').replace(\"'./sampleTen.json'\",JSON.stringify(url('export default '+fs.readFileSync('src/classroom/sampleTen.json','utf8')))))")
s=s.replace("let source=compile('src/classroom/repository.ts').replace(\"'./crypto'\",JSON.stringify(cryptoUrl))", "let source=compile('src/classroom/repository.ts').replace(\"'./samples'\",JSON.stringify(sampleUrl)).replace(\"'./crypto'\",JSON.stringify(cryptoUrl))")
p.write_text(s,encoding='utf-8')
