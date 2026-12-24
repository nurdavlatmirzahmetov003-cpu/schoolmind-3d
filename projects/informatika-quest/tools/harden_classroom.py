from pathlib import Path
root=Path(__file__).resolve().parents[1]
p=root/'src/classroom/repository.ts';s=p.read_text(encoding='utf-8')
s=s.replace("if(r?.role!=='student'||r.uid!==file.id||typeof r.salt!=='string'||typeof r.login!=='string'||await hash(password,r.salt)!==r.hash)","if(r?.role!=='student'||r.uid!==file.id||!String(r.uid).startsWith('student-')||typeof r.name!=='string'||r.name.length>100||typeof r.salt!=='string'||!/^[a-f0-9]{48}$/.test(r.salt)||typeof r.login!=='string'||!/^iq-[a-f0-9]{10}$/.test(r.login)||await hash(password,r.salt)!==r.hash)")
s=s.replace("return mutate(d=>{if(d.credentials.some(x=>x.role==='teacher'&&x.classroomId===c.id))", "return mutate(d=>{if(d.credentials.some(x=>(x.uid===r.uid&&x.role!=='student')||(x.login===r.login&&x.uid!==r.uid)))throw Error('Бұл логин басқа аккаунтқа тиесілі.');if(d.credentials.some(x=>x.role==='teacher'&&x.classroomId===c.id))")
p.write_text(s,encoding='utf-8')
p=root/'src/pages/ClassroomPage.tsx';s=p.read_text(encoding='utf-8').replace("[...present].sort((a,b)=>b.at.localeCompare(a.at)).slice(0,5)","[...present].reverse().slice(0,5)");p.write_text(s,encoding='utf-8')
