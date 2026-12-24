import {Link} from 'react-router-dom'
import {ArrowUpRight,Box,CheckCircle2} from 'lucide-react'
import UnityGame from '../components/UnityGame'

export default function UnityPage(){return <>
 <div className="page-head"><div><span className="eyebrow">UNITY · 3D ОҚУ ӘЛЕМІ</span><h1>Ойна. Зертте. Үйрен.</h1><p>Жіберілген алты 3D модельмен дерек тасымалда, роботты бағдарламала және базаны қорға.</p></div><span className="status-pill"><Box size={17}/>Unity WebGL</span></div>
 <UnityGame/>
 <section className="unity-guide card"><h2>Ойынды қалай бастаймын?</h2><p>Ойынды таңда → «3D ойынды бастау» → «Толық экран». WASD — жүру не газ/руль. E — техникаға міну, тоқтап түсу және терминалға кіру. Жаяу Space — секіру, машинада — тежегіш, кемеде — көтерілу; R — қону. F — ату, Q — қалқан. BLACKOUT терминалында командаларды дұрыс реттеп, «Орындау» бас. Әлемді тінтуірмен немесе саусақпен сырғытып, камераны 360° айналдыр. Телефонда джойстик пен үлкен әрекет батырмалары бар.</p><p><CheckCircle2 size={17}/>Кемінде 3 сәтті деңгейге күніне +20 XP. Әр ойынның нәтижесі жеке сақталады.</p><p>Алғашқы веб жүктеу интернетті қажет етеді. APK ішінде Unity жинағы бірге орнатылған. Unity Editor-де үш сахнаның кез келгенін ашып Play басуға болады.</p><Link className="text-link" to="/games">Тағы 6 оқу ойынын ашу <ArrowUpRight size={17}/></Link></section>
 </>}
