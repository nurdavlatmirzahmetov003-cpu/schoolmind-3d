from pathlib import Path
root=Path(__file__).resolve().parents[1]
p=root/'src/App.tsx';s=p.read_text(encoding='utf-8');s=s.replace('<Route path="/focus" element={<FocusPage/>}/>','<Route path="/focus" element={<FocusPage/>}/><Route path="/classroom" element={<ClassroomPage/>}/><Route path="/admin" element={<ClassroomPage admin/>}/>');p.write_text(s,encoding='utf-8')
p=root/'src/pages/AuthPage.tsx';s=p.read_text(encoding='utf-8');s=s.replace("const QuestMascot=", "const AccessSetup=lazy(()=>import('../classroom/AccessSetup'))\nconst QuestMascot=")
s=s.replace("[cloud,setCloud]=useState(!!cloudConfig())", "[cloud,setCloud]=useState(!!cloudConfig()),[access,setAccess]=useState(false)")
s=s.replace('QUEST 4.1.0','QUEST 5.0.0')
s=s.replace('<label>Email<div className="input-icon"><Mail size={18}/><input type="email" autoComplete="email" placeholder="hello@example.com"', '<label>{mode===\'login\'?\'Логин немесе email\':\'Email\'}<div className="input-icon"><Mail size={18}/><input type={mode===\'login\'?\'text\':\'email\'} autoComplete="username" placeholder={mode===\'login\'?\'iq-… немесе email\':\'hello@example.com\'}')
needle=' <div className="auth-storage">'
s=s.replace(needle,' <button className="secondary auth-demo campus-access-button" onClick={()=>setAccess(!access)}>Сыныпқа қосылу / Мұғалім кеңістігі</button>{access&&<Suspense fallback={<p>Бір сәт…</p>}><AccessSetup onReady={login=>{setEmail(login);setPassword(\'\');setMode(\'login\');setAccess(false);setMessage(\'Сақталды. Енді \'+login+\' логині және өз құпиясөзіңізбен кіріңіз.\')}}/></Suspense>}\n'+needle)
p.write_text(s,encoding='utf-8')
p=root/'src/components/Layout.tsx';s=p.read_text(encoding='utf-8');s=s.replace('MessageCircle }','MessageCircle, GraduationCap, ShieldCheck }');s=s.replace("const questTools=[", "const questTools=[['/classroom','Менің сыныбым',GraduationCap],")
s=s.replace('<div className="nav-caption">QUEST ӘЛЕМІ</div>', '<div className="nav-caption">QUEST ӘЛЕМІ</div>{(session.user?.role===\'teacher\'||session.user?.kind===\'demo\')&&<nav aria-label="Мұғалім"><NavLink to="/admin"><ShieldCheck/><span>Мұғалім панелі</span></NavLink></nav>}')
s=s.replace('Жоспар, ұпайлар мен жетістіктер — танысуға арналған үлгі.', 'Сынып, мұғалім панелі, жоспар мен жетістіктер — танысуға арналған үлгі.')
p.write_text(s,encoding='utf-8')
p=root/'src/main.tsx';s=p.read_text(encoding='utf-8').replace("import './unity.css'", "import './unity.css'\nimport './classroom.css'");p.write_text(s,encoding='utf-8')
