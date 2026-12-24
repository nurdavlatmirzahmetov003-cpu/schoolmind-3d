export const categories=[['monitor','Монитор','Дәлдік әр пиксельде'],['mouse','Тінтуір','Әр қозғалыс маңызды'],['keyboard','Пернетақта','Өзіңнің ритмің'],['case','Корпус','Сетаптың жүрегі'],['cpu','Процессор','Есептеу қуаты'],['gpu','Видеокарта','Жаңа әлемдерге жол'],['board','Аналық тақша','Барлығын байланыстырады'],['ram','Жедел жад','Кідіріссіз жұмыс'],['ssd','SSD','Жылдам бастау'],['psu','Қуат блогы','Тұрақты энергия'],['cooler','Салқындату','Тыныш әрі салқын']];
const p=(id,name,price,spec,extra={})=>({id,name,price,spec,...extra});
export const catalog={
 monitor:[p('ips180','27″ QHD IPS',115000,'2560 × 1440 · 180 Гц',{size:27,hz:180}),p('asus300','ASUS ROG Strix XG27AQMR',265000,'27″ · QHD · Fast IPS · 300 Гц',{size:27,hz:300,url:'https://rog.asus.com/us/monitors/27-to-31-5-inches/rog-strix-xg27aqmr/'}),p('asus320','ASUS ROG Strix XG27ACMS',230000,'27″ · QHD · 320 Гц OC',{size:27,hz:320,url:'https://rog.asus.com/us/monitors/27-to-31-5-inches/rog-strix-xg27acms/'}),p('oled32','32″ 4K OLED',590000,'3840 × 2160 · 240 Гц',{size:32,hz:240})],
 mouse:[p('wireless','Wireless Optical',18000,'Сымсыз · 65 г'),p('dex','Logitech PRO X SUPERLIGHT 2 DEX',85000,'HERO 2 · LIGHTSPEED · 60 г',{url:'https://www.logitechg.com/en-us/shop/p/pro-x-superlight-2-dex.910-007358'})],
 keyboard:[p('tkl','Mechanical TKL',35000,'87 перне · механикалық · RGB',{scale:1}),p('g515','Logitech G515 LIGHTSPEED TKL',85000,'Low-profile · сымсыз · LIGHTSYNC',{scale:.94,url:'https://www.logitechg.com/en-au/shop/p/g515-tkl-wireless-keyboard.920-012580'})],
 case:[p('air','Airflow ATX',42000,'Торлы панель · ATX · GPU ≤ 400 мм'),p('glass','Panorama ATX',80000,'Панорамалық әйнек · ATX · GPU ≤ 400 мм')],
 cpu:[p('r7600','AMD Ryzen 5 7600',105000,'6 ядро · AM5 · 65 Вт',{watts:65,socket:'AM5'}),p('r9800','AMD Ryzen 7 9800X3D',265000,'8 ядро · AM5 · 120 Вт',{watts:120,socket:'AM5',url:'https://www.amd.com/en/products/processors/desktops/ryzen/9000-series/amd-ryzen-7-9800x3d.html'}),p('r9850','AMD Ryzen 7 9850X3D',310000,'8 ядро · AM5 · 120 Вт',{watts:120,socket:'AM5',url:'https://ir.amd.com/news-events/press-releases/detail/1270/amd-expands-ai-leadership-across-client-graphics-and-software-with-new-ryzen-ryzen-ai-and-amd-rocm-announcements-at-ces-2026'})],
 gpu:[p('g5060','GeForce RTX 5060',195000,'8 ГБ GDDR7',{watts:145,psu:550,length:250,scale:.85}),p('g5070','GeForce RTX 5070',370000,'12 ГБ GDDR7',{watts:250,psu:650,length:300,scale:1}),p('g5080','GeForce RTX 5080',760000,'16 ГБ GDDR7',{watts:360,psu:850,length:340,scale:1.12,url:'https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5080/'}),p('g5090','GeForce RTX 5090',1550000,'32 ГБ GDDR7',{watts:575,psu:1000,length:360,scale:1.18,url:'https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5090/'})],
 board:[p('b650','B650 ATX Wi-Fi',85000,'AM5 · DDR5 · PCIe 4.0',{socket:'AM5'}),p('x870','X870 ATX Wi-Fi',165000,'AM5 · DDR5 · PCIe 5.0',{socket:'AM5'})],
 ram:[p('32','DDR5 32 ГБ',65000,'2 × 16 ГБ · 6000 MT/s'),p('64','DDR5 64 ГБ',125000,'2 × 32 ГБ · 6000 MT/s')],
 ssd:[p('1tb','NVMe 1 ТБ',45000,'M.2 2280 · PCIe 4.0'),p('2tb','NVMe 2 ТБ',85000,'M.2 2280 · PCIe 4.0'),p('4tb','NVMe 4 ТБ',155000,'M.2 2280 · PCIe 4.0')],
 psu:[p('650','650 Вт Gold',45000,'80 PLUS Gold · ATX 3.1',{watts:650}),p('850','850 Вт Gold',75000,'80 PLUS Gold · ATX 3.1',{watts:850}),p('1000','1000 Вт Platinum',110000,'80 PLUS Platinum · ATX 3.1',{watts:1000}),p('1200','1200 Вт Platinum',150000,'80 PLUS Platinum · ATX 3.1',{watts:1200})],
 cooler:[p('tower','Tower Air',25000,'Қос желдеткіш · AM5 · 180 Вт',{capacity:180}),p('dual','Dual Tower Pro',48000,'6 жылу түтігі · AM5 · 250 Вт',{capacity:250})]
};
export const money=n=>new Intl.NumberFormat('kk-KZ').format(n)+' ₸';
export const initialBuild=()=>Object.fromEntries(categories.map(([k])=>[k,catalog[k][0].id]));
export function resolveBuild(build){return Object.fromEntries(categories.map(([k])=>[k,catalog[k].find(p=>p.id===build[k])||catalog[k][0]]));}
export const totalPrice=build=>Object.values(resolveBuild(build)).reduce((sum,p)=>sum+p.price,0);
export function validateBuild(build){const p=resolveBuild(build),issues=[];if(p.psu.watts<p.gpu.psu||p.psu.watts<(p.cpu.watts+p.gpu.watts+90)*1.2)issues.push('Видеокарта үшін қуат блогын күшейтіңіз. Кемі '+Math.max(p.gpu.psu,Math.ceil((p.cpu.watts+p.gpu.watts+90)*1.2/50)*50)+' Вт қажет.');if(p.cpu.socket!==p.board.socket)issues.push('Процессор мен аналық тақша сокеті сәйкес емес.');if(p.cooler.capacity<p.cpu.watts)issues.push('Салқындату қуаты жеткіліксіз.');return issues;}
export function parseBudget(text){
 const normalized=text.toLowerCase().replace(/(\d)[\s\u00a0](?=\d{3}(?:\D|$))/g,'$1').replace(/(\d)[\s\u00a0](?=\d{3}(?:\D|$))/g,'$1');
 if(/-\s*\d/.test(normalized))return null;
 const match=normalized.match(/(\d+(?:[.,]\d+)?)\s*(млн|миллион|мың|тыс|k|к)(?=\s|$|[.,!])/i)||normalized.match(/(\d{4,})(?:\s*(?:₸|тг|теңге))?/);
 if(!match)return null;let n=Number(match[1].replace(',','.'));if(/млн|миллион/.test(match[2]||''))n*=1e6;else if(match[2])n*=1000;return Number.isFinite(n)&&n>0?Math.round(n):null;
}
export function recommend(budget,preference='balanced'){
 const build=initialBuild(),minimum=totalPrice(build);if(budget<minimum)return {build:null,minimum,total:minimum};
 const order=preference==='esports'?['monitor','cpu','mouse','gpu','ram','ssd','keyboard','case','board','cooler']:preference==='creator'?['gpu','ram','ssd','cpu','monitor','keyboard','mouse','case','board','cooler']:['gpu','cpu','monitor','ram','ssd','mouse','keyboard','case','board','cooler'];
 for(let round=0;round<4;round++)for(const key of order){const options=key==='monitor'&&preference==='esports'?catalog[key].filter(p=>p.id!=='oled32'):catalog[key];const at=options.findIndex(p=>p.id===build[key]);for(const item of options.slice(at+1)){const next={...build,[key]:item.id};const parts=resolveBuild(next);const suitable=catalog.psu.find(p=>p.watts>=parts.gpu.psu&&p.watts>=(parts.cpu.watts+parts.gpu.watts+90)*1.2);if(!suitable)continue;next.psu=suitable.id;if(totalPrice(next)<=budget&&!validateBuild(next).length){Object.assign(build,next);break;}}}
 return {build,minimum,total:totalPrice(build)};
}
