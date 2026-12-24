import fs from 'node:fs'
import QRCode from 'qrcode'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url),sharp=require('C:/Users/USER/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/sharp')
const rows=JSON.parse(fs.readFileSync('src/classroom/sampleTen.json','utf8')),dir='delivery/Quest-10-Student-QR'
fs.mkdirSync(dir,{recursive:true})
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;')
const csv=[['Студент','Нөмір','Топ','Логин','Құпиясөз','QR сілтемесі']]
for(const [i,s] of rows.entries()){
 const url='https://informatika-quest-studio.example.com/#/join/'+s.token
 const qr=await QRCode.toString(url,{type:'svg',margin:4,errorCorrectionLevel:'M',width:440})
 const nested=qr.replace('<svg ','<svg x="30" y="140" ').replace(/width="440" height="440"/,'width="440" height="440"')
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="680"><defs><linearGradient id="bg"><stop stop-color="#effaff"/><stop offset="1" stop-color="#dff2ff"/></linearGradient></defs><rect x="2" y="2" width="996" height="676" rx="30" fill="url(#bg)" stroke="#bedff3" stroke-width="3"/><rect x="24" y="24" width="952" height="90" rx="22" fill="#fff"/><text x="50" y="64" font-family="Segoe UI" font-size="26" font-weight="700" fill="#27658c">informatika. QUEST</text><text x="50" y="93" font-family="Segoe UI" font-size="17" fill="#7597ad">5.1.0 · СТУДЕНТТІҢ QR КАРТОЧКАСЫ</text><rect x="720" y="43" width="230" height="44" rx="16" fill="#fff2bd"/><text x="746" y="72" font-family="Segoe UI" font-size="20" fill="#947b2e">ҮЛГІ ${i+1} / 10</text>${nested}<text x="510" y="190" font-family="Segoe UI" font-size="30" font-weight="700" fill="#234c6b">${escape(s.name)}</text><text x="510" y="245" font-family="Segoe UI" font-size="24" fill="#58829b">№ ${s.number}</text><text x="510" y="285" font-family="Segoe UI" font-size="22" fill="#58829b">${escape(s.group)}</text><text x="510" y="356" font-family="Segoe UI" font-size="18" fill="#7897aa">ЛОГИН</text><text x="510" y="394" font-family="Consolas" font-size="28" font-weight="700" fill="#216d9d">${s.login}</text><text x="510" y="460" font-family="Segoe UI" font-size="18" fill="#7897aa">ҚҰПИЯСӨЗ</text><text x="510" y="500" font-family="Consolas" font-size="28" fill="#216d9d">${s.password}</text><text x="50" y="621" font-family="Segoe UI" font-size="20" fill="#46809f">Телефон камерасы: ақпарат. APK ішіндегі QR сканері: жеке кабинет.</text><text x="50" y="654" font-family="Segoe UI" font-size="17" fill="#7e99aa">Ойдан жасалған оқу аккаунты. Осы QR үлгі аккаунтқа кіруге мүмкіндік береді.</text></svg>`
 const number=String(i+1).padStart(2,'0');fs.writeFileSync(`${dir}/${number}-student-card.svg`,svg)
 await sharp(Buffer.from(svg)).png().toFile(`${dir}/${number}-student-card.png`)
 await QRCode.toFile(`${dir}/${number}-qr-only.png`,url,{width:900,margin:4,errorCorrectionLevel:'M'})
 csv.push([s.name,s.number,s.group,s.login,s.password,url])
}
fs.writeFileSync(dir+'/LOGINS.csv','\uFEFF'+csv.map(r=>r.map(x=>'"'+x.replaceAll('"','""')+'"').join(',')).join('\r\n'))
fs.writeFileSync(dir+'/index.html','<!doctype html><meta charset="utf-8"><title>10 Student QR Cards</title><style>body{font:16px system-ui;background:#eaf7ff;padding:25px;color:#254c68}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(400px,1fr));gap:20px}img{width:100%;border-radius:20px}@media print{main{display:block}img{width:100%;page-break-inside:avoid;margin-bottom:20px}}</style><h1>10 үлгі студент · QR және кіру деректері</h1><p>Телефон камерасы QR сілтемесін ашады. APK: «QR арқылы аккаунтқа кіру».</p><main>'+rows.map((s,i)=>`<img src="${String(i+1).padStart(2,'0')}-student-card.png" alt="${escape(s.name)}">`).join('')+'</main>')
console.log('10 student cards, 10 standalone QR PNGs and credentials CSV exported.')
