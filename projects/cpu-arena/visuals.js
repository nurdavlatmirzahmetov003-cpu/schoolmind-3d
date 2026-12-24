const ICON_PATHS={
 chip:'<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4M18 9h4m-4 6h4"/>',
 gauge:'<path d="M4 18a9 9 0 1 1 16 0M12 12l5-5M5 12H3m18 0h-2M8 5 7 3m9 2 1-2"/><circle cx="12" cy="12" r="2"/><path d="M8 19h8"/>',
 layers:'<path d="m12 3 10 5-10 5L2 8 12 3Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',
 window:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01M7 13h5m-5 3h9"/>',
 shield:'<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z"/><path d="m8 12 3 3 5-6"/>',
 route:'<rect x="8" y="2" width="8" height="6" rx="1.5"/><rect x="2" y="16" width="7" height="6" rx="1.5"/><rect x="15" y="16" width="7" height="6" rx="1.5"/><path d="M12 8v4M5.5 16v-4h13v4"/>',
 binary:'<path d="M4 4h4v6H4V4Zm12 10h4v6h-4v-6ZM17 4h2v6m-2 0h4M4 14h2v6m-2 0h4M11 4v16"/>',
 memory:'<rect x="3" y="6" width="18" height="11" rx="2"/><path d="M6 9v5m4-5v5m4-5v5m4-5v5M6 17v3m4-3v3m4-3v3m4-3v3"/>',
 boxes:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
 phone:'<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 5h4m-3 14h2"/>',
 arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',left:'<path d="M20 12H4m6-6-6 6 6 6"/>',
 chevron:'<path d="m9 5 7 7-7 7"/>',down:'<path d="m6 9 6 6 6-6"/>',
 play:'<path d="m8 4 12 8-12 8V4Z"/>',pause:'<path d="M8 4v16m8-16v16"/>',
 star:'<path d="m12 3 2.8 5.8 6.4.9-4.6 4.5 1.1 6.4-5.7-3-5.7 3 1.1-6.4L2.8 9.7l6.4-.9L12 3Z"/>',
 trophy:'<path d="M8 3h8v8a4 4 0 0 1-8 0V3Zm0 2H4v3a4 4 0 0 0 4 4m8-7h4v3a4 4 0 0 1-4 4M12 15v6m-4 0h8"/>',
 flag:'<path d="M5 22V3m0 1c5-5 9 5 14 0v10c-5 5-9-5-14 0"/>',
 flask:'<path d="M9 2h6M10 2v7L4 19a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3L14 9V2M7 15h10m-8 3h.01M13 17h.01"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4"/>',
 bolt:'<path d="m13 2-9 12h7l-1 8 10-13h-7l1-7Z"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 book:'<path d="M12 5C8 2 5 3 2 4v15c3-1 6-2 10 1 4-3 7-2 10-1V4c-3-1-6-2-10 1Zm0 0v15"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 check:'<path d="m5 12 4 4L20 5"/>',x:'<path d="m6 6 12 12M6 18 18 6"/>',
 chart:'<path d="M4 3v18h18M8 16v-5m5 5V6m5 10v-8"/>',
 image:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 6-6 4 4 3-3 5 5"/>',
 refresh:'<path d="M20 7v5h-5M4 17v-5h5m-5 0a8 8 0 0 1 14-5l2 5m-16 0 2 5a8 8 0 0 0 14-5"/>',
 search:'<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
 lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
 menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
 save:'<path d="M4 3h13l4 4v14H3V3h1Zm3 0v6h10V3M7 21v-8h10v8"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
 upload:'<path d="M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 10v7m0-10h.01"/>',
 user:'<circle cx="12" cy="7" r="4"/><path d="M4 22v-3a8 8 0 0 1 16 0v3"/>',
 zoom:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6m-3-3v6"/>',
 fire:'<path d="M12 2c2 6-4 7-2 11 1-3 4-3 5-6 6 6 7 15-3 15S1 13 7 7c0 4 3 4 2 0 0-2 1-4 3-5Z"/>',
 tree:'<circle cx="12" cy="4" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="19" r="2"/><circle cx="12" cy="12" r="2"/><path d="M12 6v4m-1 4-5 3m7-3 5 3"/>'
};
const icon=(name,extra='')=>`<svg class="icon ${extra}" viewBox="0 0 24 24" aria-hidden="true">${ICON_PATHS[name]||ICON_PATHS.chip}</svg>`;
const heroChip=()=>`<svg class="hero-chip" viewBox="0 0 450 350" role="img" aria-label="Көк және күлгін түстермен салынған процессордың көлемді көрнекі моделі"><defs><linearGradient id="board" x1="0" x2="1" y2="1"><stop stop-color="#9ba7ed"/><stop offset="1" stop-color="#7578cb"/></linearGradient><linearGradient id="lid" x1="0" x2="1" y2="1"><stop stop-color="#fff"/><stop offset=".48" stop-color="#edf1ff"/><stop offset="1" stop-color="#c3c8ef"/></linearGradient><linearGradient id="base" x1="0" x2="0" y2="1"><stop stop-color="#b8c4f5"/><stop offset="1" stop-color="#7985c6"/></linearGradient><linearGradient id="center" x1="0" x2="1" y2="1"><stop stop-color="#687ce2"/><stop offset="1" stop-color="#7963be"/></linearGradient></defs><ellipse cx="227" cy="292" rx="131" ry="28" fill="#8790c2" opacity=".13"/><path d="m70 176 153-87 160 91v28l-153 87-160-92Z" fill="url(#base)"/><path d="m70 176 153-87 160 91-153 88Z" fill="url(#board)" stroke="#b5c5fa" stroke-width="3"/><path d="m108 163 116-66 120 69v36l-116 66-120-69Z" fill="#9ba8db"/><path d="m108 163 116-66 120 69-116 67Z" fill="url(#lid)" stroke="#f8fbff" stroke-width="3"/><path d="m143 161 81-46 83 48-80 47Z" fill="url(#center)"/><path d="m151 161 73-41 75 43-72 42Z" fill="none" stroke="#b9c8ff" stroke-opacity=".55"/><g stroke="#dce4ff" stroke-width="5" stroke-linecap="round">${Array.from({length:7},(_,i)=>`<path d="m${92+i*17} ${194+i*10} 0 15"/><path d="m${252+i*17} ${255-i*10} 0 15"/>`).join('')}</g><g stroke="#ccd7ff" stroke-width="2" opacity=".7" fill="none"><path d="m87 175 26-15m-7 26 26-15m122 64 27-15m-8 26 26-15M243 103l22-13 45 26m-6 35 27-15 25 14"/></g><text x="225" y="164" text-anchor="middle" fill="white" font-family="Segoe UI,Arial,sans-serif" font-size="28" font-weight="800" transform="rotate(1 225 164)">CPU</text><text x="225" y="183" text-anchor="middle" fill="#dce3ff" font-family="Segoe UI,Arial,sans-serif" font-size="10" letter-spacing="3">ARENA</text><g fill="#62caba"><circle cx="111" cy="209" r="4"/><circle cx="339" cy="194" r="4"/></g><g stroke="#a7b5eb" fill="none" stroke-width="1.4" opacity=".5"><path d="M50 246h35l25 15h35M305 85h42l25 17h24M43 130h26l35-22"/></g><g fill="#a7b5eb"><circle cx="50" cy="246" r="3"/><circle cx="396" cy="102" r="3"/><circle cx="43" cy="130" r="3"/></g></svg>`;
function diagram(key){
 const text=(x,y,t,size=16,color='#4b6183')=>`<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" fill="${color}" font-family="Segoe UI,Arial,sans-serif">${t}</text>`;
 const box=(x,y,w,h,t,color='#e4ebff')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="13" fill="${color}" stroke="#b9c9e6" stroke-width="1.5"/>${text(x+w/2,y+h/2+6,t)}`;
 const arrow=(x,y,a,b,dash=false)=>`<path d="M${x} ${y} L${a} ${b}" stroke="#7c98c5" stroke-width="2.5" ${dash?'stroke-dasharray="6 5"':''} marker-end="url(#arr)"/>`;
 let body='';
 switch(key){
 case 'photo':case 'cpu':body=`<rect x="167" y="25" width="206" height="200" rx="12" fill="#8cb5a8" stroke="#5a9383" stroke-width="4"/><rect x="185" y="43" width="170" height="162" rx="10" fill="#e6e9ef" stroke="#b4bdcf" stroke-width="4"/>${text(270,128,'CPU',36)}${text(270,153,'Орталық процессор',12)}${Array.from({length:10},(_,i)=>`<path d="M${182+i*18} 228v10" stroke="#c8ae5e" stroke-width="6"/>`).join('')}`;break;
 case 'flow':body=box(15,80,130,75,'Енгізу')+box(205,80,130,75,'?','#dfe5ff')+box(395,80,130,75,'Шығару')+box(205,185,130,50,'Жад','#dff2ec')+arrow(145,117,200,117)+arrow(335,117,390,117)+arrow(270,185,270,160);break;
 case 'cores':body=`<rect x="90" y="20" width="360" height="220" rx="22" fill="#f0f3ff" stroke="#abbce2" stroke-width="2"/>${[1,2,3,4].map((n,i)=>box(110+i*82,45,72,100,String(n),'#dfe7ff')).join('')}${box(110,165,318,50,'Ортақ кэш','#dcefe9')}`;break;
 case 'cache':body=box(20,93,100,70,'CPU')+box(155,93,100,70,'Кэш','#c6d9ff')+box(295,93,100,70,'RAM')+box(435,93,85,70,'SSD')+arrow(120,128,150,128)+arrow(255,128,290,128)+arrow(395,128,430,128)+text(270,210,'Шағын әрі жылдам → Үлкенірек сақтау',14);break;
 case 'os':body=box(85,18,370,60,'Қолданбалар','#e4ebff')+box(85,100,370,60,'?','#d4e8fa')+box(85,182,370,60,'Аппараттық құралдар','#dff1e9')+arrow(270,78,270,97)+arrow(270,160,270,179);break;
 case 'driver':body=box(20,85,130,80,'ОЖ')+box(200,85,140,80,'Драйвер','#cbdafb')+box(395,85,125,80,'Принтер','#dff0e9')+arrow(150,125,195,125)+arrow(340,125,390,125);break;
 case 'sheet':body=`<rect x="45" y="18" width="450" height="222" rx="15" fill="#fff" stroke="#b9c9de"/><rect x="45" y="18" width="450" height="36" rx="15" fill="#dbeee6"/>${text(260,43,'=SUM(B2:B4)',16)}<g stroke="#d7dfeb">${Array.from({length:6},(_,i)=>`<path d="M45 ${75+i*30}h450"/>`).join('')}${Array.from({length:5},(_,i)=>`<path d="M${75+i*105} 54v186"/>`).join('')}</g>${['A','B','C','D'].map((s,i)=>text(127+i*105,73,s,14)).join('')}${[1,2,3,4,5].map((n,i)=>text(60,102+i*30,String(n),12)).join('')}${text(230,132,'12',16)}${text(230,162,'18',16)}${text(230,192,'10',16)}<rect x="180" y="205" width="105" height="30" fill="#dff1e6"/>${text(232,225,'40',16)}`;break;
 case 'timeline':body=`<rect x="35" y="12" width="470" height="235" rx="14" fill="#fff" stroke="#bac8e1"/><rect x="55" y="30" width="210" height="96" rx="8" fill="#dce5ff"/><path d="m139 57 28 19-28 19Z" fill="#8a9acf"/>${text(373,80,'00:00:12',22)}<path d="M55 150h430M55 195h430" stroke="#d8e0ef"/>${[0,1,2].map(i=>`<rect x="${55+i*145}" y="159" width="135" height="25" rx="5" fill="${i%2?'#c9dee7':'#d6cbed'}"/>`).join('')}<path d="${Array.from({length:61},(_,i)=>`${i?'L':'M'}${55+i*7} ${214+Math.sin(i*2)*9}`).join(' ')}" fill="none" stroke="#75bba2" stroke-width="2"/>`;break;
 case 'requirements':body=box(30,25,480,55,'Компьютер: 4 ГБ RAM','#e8edf7')+box(30,105,225,105,'А: кемінде 8 ГБ','#f5e4eb')+box(285,105,225,105,'Ә: кемінде 4 ГБ','#e1f3e9');break;
 case 'offline':body=box(30,20,480,50,'Міндетті шарт: офлайн жұмыс','#e8edf7')+box(30,100,225,115,'А: офлайн жоқ','#f5e4eb')+box(285,100,225,115,'Ә: офлайн бар','#dff1e8')+text(145,195,'Қазақша: бар',13)+text(400,195,'Қазақша: бар',13);break;
 case 'control':body=box(190,15,160,65,'?','#e2d8fa')+box(45,150,155,75,'Регистрлер','#e2edff')+box(330,150,155,75,'ALU','#dff1e9')+arrow(230,80,140,145,true)+arrow(310,80,395,145,true)+arrow(200,187,325,187)+text(270,245,'Тұтас: дерек · Үзік: басқару',12);break;
 case 'aluadd':body=box(175,65,190,125,'ALU','#e2e9fc')+box(25,45,80,60,'7')+box(25,150,80,60,'5')+arrow(105,75,170,100)+arrow(105,180,170,150)+arrow(365,125,445,125)+text(470,134,'?',32)+text(270,43,'Амал: +',18);break;
 case 'and':body=`<path d="M190 60h65a65 65 0 0 1 0 130h-65Z" fill="#dde8ff" stroke="#9db5dd" stroke-width="2"/>${text(250,133,'AND',24)}${text(75,92,'1',28)}${text(75,182,'0',28)}${arrow(100,85,185,85)}${arrow(100,175,185,175)}${arrow(320,125,430,125)}${text(465,134,'?',30)}`;break;
 case 'pc':body=box(35,85,160,80,'PC = 104','#e3dcfa')+arrow(195,125,325,125)+`<rect x="335" y="20" width="170" height="220" rx="12" fill="#fff" stroke="#b8c9e5"/>${[100,104,108,112].map((n,i)=>`<rect x="345" y="${32+i*51}" width="150" height="43" rx="7" fill="${n===104?'#d9e7ff':'#eff3fa'}"/>${text(420,60+i*51,String(n),20)}`).join('')}`;break;
 case 'bits':body=Array.from({length:8},(_,i)=>box(14+i*65,80,58,65,String(i%2))).join('')+Array.from({length:8},(_,i)=>text(43+i*65,169,'1 бит',11)).join('')+text(270,215,'Барлығы: ? байт',18);break;
 case 'vm':body=box(45,15,205,80,'Қонақ ОЖ 1','#e3eaff')+box(290,15,205,80,'Қонақ ОЖ 2','#e9e1f6')+box(45,125,450,55,'?','#d4e8f2')+box(45,205,450,45,'CPU · RAM · Диск','#e1f0e7')+arrow(147,95,147,120)+arrow(392,95,392,120)+arrow(270,180,270,200);break;
 case 'phone':body=`<rect x="178" y="8" width="184" height="246" rx="24" fill="#e2e8f6" stroke="#94a9cc" stroke-width="4"/><rect x="193" y="24" width="154" height="58" rx="9" fill="#9cbbaa"/><circle cx="211" cy="44" r="11" fill="#4b6081"/><circle cx="211" cy="44" r="5" fill="#96a9db"/><rect x="235" y="35" width="78" height="31" rx="5" fill="#5c7097"/><rect x="193" y="94" width="154" height="139" rx="10" fill="#f4daa1" stroke="#d8b35f" stroke-width="2"/><path d="m278 128-22 37h19l-10 30 27-43h-20l6-24Z" fill="#b7913c"/>${arrow(420,164,353,164)}${text(459,172,'?',26)}`;break;
 case 'soc':body=`<rect x="70" y="15" width="400" height="235" rx="20" fill="#f1f3fc" stroke="#aebedc" stroke-width="2"/>${text(270,46,'SoC',20)}${box(90,65,165,70,'CPU','#dde7fd')}${box(285,65,165,70,'GPU','#e5dbf6')}${box(90,155,165,70,'Модем','#def0e9')}${box(285,155,165,70,'Жад контроллері','#e9edf7')}`;break;
 default:return diagram('cpu');
 }
 return `<svg xmlns="http://www.w3.org/2000/svg" width="540" height="270" viewBox="0 0 540 270"><defs><marker id="arr" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto" markerUnits="strokeWidth"><path d="M0 0 6 3 0 6" fill="none" stroke="#7c98c5" stroke-width="1.4"/></marker></defs>${body}</svg>`;
}
function imageSource(key){return key==='photo'&&CPU_PHOTO?CPU_PHOTO:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(diagram(key));}
