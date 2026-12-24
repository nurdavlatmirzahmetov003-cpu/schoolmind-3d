export function kazakhDate(){const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Qyzylorda',year:'numeric',month:'numeric',day:'numeric'}).formatToParts(new Date());const get=k=>parts.find(p=>p.type===k)?.value;const months=['қаңтар','ақпан','наурыз','сәуір','мамыр','маусым','шілде','тамыз','қыркүйек','қазан','қараша','желтоқсан'];return get('day')+' '+months[Number(get('month'))-1]+' '+get('year')+' жыл';}
// Rasterizing the certificate preserves Kazakh glyphs in a portable PDF without remote fonts.
export function imagePdf(jpeg,width,height){
 const encode=s=>new TextEncoder().encode(s);const parts=[],offsets=[0];let size=0;const add=p=>{parts.push(p);size+=p.length;};add(encode('%PDF-1.4\n'));
 const object=(id,body)=>{offsets[id]=size;add(encode(id+' 0 obj\n'+body+'\nendobj\n'));};
 object(1,'<< /Type /Catalog /Pages 2 0 R >>');object(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');object(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 841.89 595.28] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');
 offsets[4]=size;add(encode('4 0 obj\n<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n'));add(jpeg);add(encode('\nendstream\nendobj\n'));
 const content='q\n841.89 0 0 595.28 0 0 cm\n/Im0 Do\nQ';object(5,'<< /Length '+encode(content).length+' >>\nstream\n'+content+'\nendstream');const xref=size;add(encode('xref\n0 6\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF'));const all=new Uint8Array(size);let at=0;parts.forEach(p=>{all.set(p,at);at+=p.length;});return all;
}
export async function certificatePdf(state){
 await document.fonts.ready;const c=document.createElement('canvas');c.width=2200;c.height=1556;const x=c.getContext('2d');const W=c.width,H=c.height;
 x.fillStyle='#f4faff';x.fillRect(0,0,W,H);x.strokeStyle='#1d6bea';x.lineWidth=6;x.strokeRect(55,55,W-110,H-110);x.strokeStyle='#c9ddfb';x.lineWidth=2;x.strokeRect(78,78,W-156,H-156);
 const gradient=x.createLinearGradient(0,0,W,H);gradient.addColorStop(0,'#d9efff');gradient.addColorStop(1,'#eef7ff');x.fillStyle=gradient;for(let i=0;i<3;i++){x.save();x.translate(i===1?2030:130,i===2?1360:150+i*30);x.rotate(.55);x.fillRect(-100,-100,200,200);x.restore();}
 x.textAlign='center';const text=(s,y,size,color='#163d73',weight='400')=>{x.fillStyle=color;x.font=weight+' '+size+'px Noto Sans Quest, Arial, sans-serif';x.fillText(s,W/2,y);};
 text('3D MODEL QUEST',205,43,'#1d6bea','700');text('ҮШӨЛШЕМДІ ӘЛЕМ ЗЕРТХАНАСЫ',265,23,'#6382ac','600');text(state.guest?'МАҚТАУ ҚАҒАЗЫ · ҮЛГІ':'МАҚТАУ ҚАҒАЗЫ',490,state.guest?70:96,'#164c9e','700');text('ОСЫ МАҚТАУ ҚАҒАЗЫ',620,27,'#6f8baa','600');
 const name=state.profile?.name||'3D зерттеуші';text(name,755,Math.min(88,1600/Math.max(name.length,1)*1.65),'#102e56','700');x.fillStyle='#81baff';x.fillRect(780,810,640,3);
 text(state.guest?'Қонақ режимінде көрсетілген таныстыру үлгісі.':'«3D Model Quest» интерактивті оқу бағдарламасын сәтті аяқтап,',920,33);text(state.guest?'Бұл үлгі оқу жетістігін растамайды.':'3D модельдеу бойынша жоғары нәтиже көрсеткені үшін беріледі.',975,33);text('3D MODEL MASTER',1120,54,'#1d6bea','700');
 const date=kazakhDate();text(`${state.profile?.grade||'9'} сынып  ·  ${Math.floor(state.xp/100)+1} деңгей  ·  ${state.xp} XP  ·  ${state.badges.length} жетістік`,1230,28);text(date,1345,28,'#6382ac');text('Цифрлық оқу жетістігі · 3D MODEL QUEST',1430,22,'#8b9fba');
 const base64=c.toDataURL('image/jpeg',.94).split(',')[1];const jpeg=Uint8Array.from(atob(base64),v=>v.charCodeAt(0));return imagePdf(jpeg,W,H);
}
