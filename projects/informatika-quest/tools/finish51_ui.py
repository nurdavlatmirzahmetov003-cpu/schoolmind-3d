from pathlib import Path
r=Path(__file__).resolve().parents[1]
p=r/'src/pages/JoinStudentPage.tsx';s=p.read_text(encoding='utf-8');needle="[error,setError]=useState('');if(!student)"
replacement="[error,setError]=useState('');useEffect(()=>{if(!Capacitor.isNativePlatform()||!session.ready||!student)return;void useSession.getState().loginQR(student.token).then(()=>{const state=useSession.getState();if(state.user?.uid===student.id)window.location.hash='/classroom?tab=lessons';else setError(state.error||'Кіру орындалмады.')})},[student?.id,session.ready]);if(!student)"
assert needle in s;s=s.replace(needle,replacement);p.write_text(s,encoding='utf-8')
