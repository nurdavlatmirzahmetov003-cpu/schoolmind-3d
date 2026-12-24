from pathlib import Path
import json
r=Path(__file__).resolve().parents[1]
p=r/'src/classroom/AccessSetup.tsx';s=p.read_text(encoding='utf-8').replace("({onReady}:{onReady:(login:string)=>void})", "({onReady,initialTab='student',onLogin}:{onReady:(login:string,password:string)=>void;initialTab?:'student'|'teacher';onLogin?:()=>void})").replace("useState<'student'|'teacher'>('student')","useState<'student'|'teacher'>(initialTab)").replace('onReady(r.login)','onReady(r.login,pass)').replace('onReady(result)','onReady(result,pass)')
s=s.replace(' return <section'," if(tab==='teacher'&&exists)return <section className=\"access-setup\"><h2>Мұғалім аккаунты бар</h2><p>Осы құрылғыда бұрын мұғалім тіркелген. Өз мұғалім логиніңіз бен құпиясөзіңізбен кіріңіз.</p><button className=\"primary\" onClick={onLogin}>Мұғалім логинімен кіру</button></section>\n return <section")
p.write_text(s,encoding='utf-8')
p=r/'src/pages/AuthPage.tsx';s=p.read_text(encoding='utf-8').replace("const AccessSetup=", "import {readSampleQR} from '../classroom/samples'\nconst QRScanner=lazy(()=>import('../classroom/QRScanner'))\nconst AccessSetup=")
s=s.replace('[access,setAccess]=useState(false)',"[access,setAccess]=useState<'teacher'|'student'|'qr'|null>((()=>{const v=new URLSearchParams(window.location.hash.split('?')[1]).get('setup');return v==='teacher'||v==='student'?v:null})())")
s=s.replace('QUEST 5.0.0','QUEST 5.1.0 · QR')
s=s.replace('</a><motion.div className="auth-form-wrap"','</a><div className="auth-campus-choices" aria-label="Сыныпқа тіркелу"><button onClick={()=>setAccess(\'teacher\')}>Мұғалім ретінде тіркелу<small>Сынып, студенттер және QR қатысу</small></button><button onClick={()=>setAccess(\'student\')}>Студент: сабаққа қосылу<small>Мұғалім берген кіру файлын қосу</small></button><button onClick={()=>setAccess(\'qr\')}>QR арқылы аккаунтқа кіру<small>10 дайын үлгі студенттің QR кодын сканерле</small></button></div><motion.div className="auth-form-wrap"')
s=s.replace("{mode==='register'?'Жаңа сапарды бастайық.'", "{access==='teacher'?'Мұғалім кеңістігін ашайық.':access==='student'?'Сабаққа қосылайық.':access==='qr'?'QR-ды көрсет — кабинетіңді аш.':mode==='register'?'Жаңа сапарды бастайық.'")
start=s.index(' <button className="secondary auth-demo campus-access-button"')
end=s.index(' <div className="auth-storage">',start)
s=s[:start]+s[end:]
needle=" {mode!=='reset'&&<div className=\"auth-tabs\""
insert=" {access&&<><button className=\"secondary\" onClick={()=>setAccess(null)}>← Логинмен кіру</button><Suspense fallback={<p>Бір сәт…</p>}>{access==='qr'?<QRScanner onRead={text=>{try{const s=readSampleQR(text);void session.loginQR(s.token).then(()=>{if(useSession.getState().user?.uid===s.id)window.location.hash='/classroom?tab=lessons'})}catch(e){setMessage((e as Error).message)}}}/>:<AccessSetup key={access} initialTab={access} onLogin={()=>setAccess(null)} onReady={(login,secret)=>{setEmail(login);setPassword(secret);setMode('login');setAccess(null);setMessage('Сақталды. Енді «Оқуға кірісу» батырмасын басыңыз.');window.location.hash='/classroom?tab=guide'}}/>}</Suspense></>}<div className={access?'auth-login-area access-open':'auth-login-area'}>\n"
assert needle in s;s=s.replace(needle,insert+needle,1)
s=s.replace(' <div className="auth-storage">',' </div>{access&&(message||session.error)&&<p role="status" className="info-banner">{message||session.error}</p>}<div className="auth-storage">',1)
s=s.replace("mode==='register',importDemo)}", "mode==='register',importDemo);if(useSession.getState().user?.role)window.location.hash='/classroom?tab=guide'}")
p.write_text(s,encoding='utf-8')
p=r/'src/components/Layout.tsx';s=p.read_text(encoding='utf-8').replace("import Avatar from './Avatar'","import Avatar from './Avatar'\nimport CampusEntry from '../classroom/CampusEntry'")
s=s.replace('<div id="main-content" tabIndex={-1}>','<CampusEntry/><div id="main-content" tabIndex={-1}>').replace('{student.className} · Оқушы',"{session.user?.role==='teacher'?'Мұғалім':student.className+' · Оқушы'}")
p.write_text(s,encoding='utf-8')
p=r/'src/pages/ClassroomPage.tsx';s=p.read_text(encoding='utf-8').replace("import {Link} from 'react-router-dom'","import {Link,useSearchParams} from 'react-router-dom'\nimport ClassroomGuide from '../classroom/ClassroomGuide'\nimport {sampleFor} from '../classroom/samples'")
s=s.replace("[tab,setTab]=useState('overview'),",'')
s=s.replace(" const refresh=useCallback", " const [params,setParams]=useSearchParams(),tab=params.get('tab')??'overview';const setTab=(tab:string)=>setParams({tab})\n const refresh=useCallback",1)
s=s.replace("['overview','Шолу',GraduationCap]","['guide','Қадамдық көмек',GraduationCap],['overview','Шолу',GraduationCap]").replace("[['overview','Менің сыныбым',GraduationCap]","[['guide','Қадамдық көмек',GraduationCap],['qr','Менің QR кодым',QrCode],['overview','Менің сыныбым',GraduationCap]")
s=s.replace(" {tab==='overview'&&", " {tab==='guide'&&<ClassroomGuide teacher={teacher} onTab={setTab}/>}\n {tab==='qr'&&<section className=\"card class-panel\"><h2>Менің QR кодым</h2>{myself?<><QRImage text={repo.qrText(c,myself)}/><h3>{myself.name}</h3><p>№ {myself.number} · {myself.group}</p><p>Сабақта осы QR-ды мұғалімге көрсет.</p>{sampleFor(myself.id)&&<p>Үлгі QR: телефон камерасы ақпаратты ашады; қосымшадағы «QR арқылы кіру» кабинетке кіргізеді.</p>}</>:<p>Мұғалім: «Студенттер» бөлімінен студенттің QR-ын ашыңыз.</p>}</section>}\n {tab==='overview'&&",1)
s=s.replace('<button className="primary" onClick={()=>void useSession.getState().logout()}>Кіру бетіне өту</button>', '<div className="class-actions"><button className="primary" onClick={async()=>{await useSession.getState().logout();window.location.hash=\'/?setup=teacher\'}}>Мұғалім ретінде тіркелу</button><button className="secondary" onClick={async()=>{await useSession.getState().logout();window.location.hash=\'/?setup=student\'}}>Студент: сабаққа қосылу</button></div>')
s=s.replace('Тіркелген: {time(student.createdAt)}</p>', 'Тіркелген: {time(student.createdAt)}</p>{sampleFor(student.id)&&<div className="sample-login"><b>Ойдан жасалған үлгі аккаунт</b><p>Құпиясөз: {sampleFor(student.id)!.password}</p><p>QR сілтемесі осы үлгі кабинетке кіруге мүмкіндік береді.</p></div>}')
p.write_text(s,encoding='utf-8')
p=r/'src/App.tsx';s=p.read_text(encoding='utf-8').replace("const ClassroomPage=", "const JoinStudentPage=lazy(()=>import('./pages/JoinStudentPage'))\nconst ClassroomPage=")
s=s.replace(" const session=useSession()", " const session=useSession(),location=useLocation();const join=/^\\/join\\/([a-f0-9]{48})$/.exec(location.pathname)")
s=s.replace(" if(!session.user)return <AuthPage/>", " if(join)return <Suspense fallback={<p>Студент ақпараты ашылуда…</p>}><JoinStudentPage token={join[1]}/></Suspense>\n if(!session.user)return <AuthPage/>")
p.write_text(s,encoding='utf-8')
p=r/'package.json';d=json.loads(p.read_text(encoding='utf-8'));d['version']='5.1.0';p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
p=r/'android/app/build.gradle';s=p.read_text(encoding='utf-8').replace('versionCode 11','versionCode 13').replace('versionName "5.0.0"','versionName "5.1.0"');p.write_text(s,encoding='utf-8')
for f in ['src/classroom/CampusEntry.tsx','src/classroom/ClassroomGuide.tsx','android/app/src/main/java/kz/informatika/quest/MainActivity.java']:
 p=r/f;p.write_text(p.read_text(encoding='utf-8').replace('5.0.1','5.1.0'),encoding='utf-8')
