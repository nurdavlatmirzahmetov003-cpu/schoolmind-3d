from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]
p=root/'src/quest/unityProtocol.ts'
s=p.read_text(encoding='utf-8');start=s.index('export function')
modes=[{'id':'binary-islands','title':'VECTOR · Дерек тасымалы','description':'Төрт доңғалақты көлік не ховермен бес RELAY-ге дерек жеткіз. Екілік кілттерді құрастырып, желіні іске қос.'},{'id':'algorithm-trail','title':'PROTOCOL · Робот алгоритмі','description':'Police роботына F, L, R, SCAN қадамдарынан бағдарлама құр. Алгоритм нақты роботты жүргізеді; кедергі болса орындау тоқтайды.'},{'id':'cyber-guard','title':'SENTINEL · Мех қорғанысы','description':'Walker мехін басқар. Artillery қарсыластарының көздеуін бақылап, оқтан жалтар және Uplink ядросын бес толқын бойы қорға.'}]
p.write_text('export const unityModes='+json.dumps(modes,ensure_ascii=False,separators=(',',':'))+' as const\n'+s[start:],encoding='utf-8')
p=root/'src/components/UnityGame.tsx';s=p.read_text(encoding='utf-8')
s=s.replace('Quest · Unity әлемдері','Quest Frontier · 6 модель').replace('Еркін қозғалыс. 360° камера. Үш бөлек 3D саяхат.','Басқарылатын техника, робот алгоритмдері, физикалық снарядтар және 360° камера.')
s=s.replace("'Аралдар · секіру · биттер','15×15 лабиринт · карта · зерттеу','Дрондар · импульс · қорғаныс'","'Машина / ховер · аспа · екілік кілт','Police · қаңқа анимациясы · қадамдар','Walker / Artillery · көздеу · қалқан'")
s=s.replace('«Бағыт көмекшісі» алғашқы сапарыңды жеңілдетеді.','Әр миссияның нұсқаулығын оқып, «Бастау» бас. Робот режимінде бағдарлама құрып, «Орындау» таңда.')
p.write_text(s,encoding='utf-8')
p=root/'src/pages/UnityPage.tsx';s=p.read_text(encoding='utf-8').replace('Роботпен аралдарды зертте, лабиринттен жол тап, кибер аренаны қорға.','Жіберілген алты 3D модельмен дерек тасымалда, роботты бағдарламала және базаны қорға.').replace('WASD — жүру, Space — секіру, E — әрекет, Q — қорғаныс.','Көлікте WASD — газ/руль, Space — тежегіш, V — көлік ауыстыру. Мехте WASD — жүру, F — ату, Q — қалқан. Роботта F/L/R/SCAN қадамдарын жинап, «Орындау» бас.')
p.write_text(s,encoding='utf-8')
