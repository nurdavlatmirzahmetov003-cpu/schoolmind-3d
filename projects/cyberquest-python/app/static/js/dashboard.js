import {initSidebar} from './sidebar.js?v=1';
import {sessionReady,signOut,requireSession} from './auth-session.js?v=2';
import {revealPage} from './motion.js?v=1';

const paths = {
  palette:'<path d="M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1-4c-1-1 0-3 2-3h2a4 4 0 0 0 3-4c0-4-4-7-9-7Z"/><circle cx="7" cy="9" r=".7"/><circle cx="11" cy="6" r=".7"/><circle cx="16" cy="7" r=".7"/>',
  headphones:'<path d="M3 14v-2a9 9 0 0 1 18 0v2M3 12H2v8h5v-8H3m18 0h1v8h-5v-8h4M17 20c0 2-3 2-5 2"/>',
  music:'<path d="M9 18V5l12-2v13M9 8l12-2"/><ellipse cx="5" cy="18" rx="4" ry="3"/><ellipse cx="17" cy="16" rx="4" ry="3"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M20 4l-2 2M6 18l-2 2"/>',
  cursor:'<path d="M4 2v18l5-6 4 8 4-2-4-8h8Z"/>',
  brain:'<path d="M12 4c-5-5-9 1-7 4-5 0-4 7-1 8-2 5 5 8 8 4m0-16c5-5 9 1 7 4 5 0 4 7 1 8 2 5-5 8-8 4V4M6 8l2 3m-4 5h4m10-8-2 3m4 5h-4"/>',
  zap:'<path d="m13 2-9 12h7l-1 8 10-12h-7l1-8z"/>',
  cloud:'<path d="M7 19H5a4 4 0 0 1-1-8 6 6 0 0 1 12-3 5 5 0 0 1 3 11h-2M12 10v12m-4-8 4-4 4 4"/>',
  'flask-conical':'<path d="M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2"/><path d="M6.453 15h11.094M8.5 2h7"/>',
  gear:'<path d="m9 2-1 3-3 1-3-1-1 4 3 2v3l-3 2 2 4 3-1 3 2 1 3h4l1-3 3-2 3 1 2-4-3-2v-3l3-2-1-4-3 1-3-1-1-3z"/><circle cx="12" cy="12" r="4"/>',
  sliders:'<path d="M2 5h7m4 0h9M2 12h12m4 0h4M2 19h3m4 0h13"/><circle cx="11" cy="5" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="7" cy="19" r="2"/>',
  access:'<circle cx="12" cy="3" r="2"/><path d="M3 7h18m-9-2v9m-5 8 5-8 5 8M7 7l5 4 5-4"/>',
  volume:'<path d="m11 3-6 5H2v8h3l6 5zM16 8q5 4 0 8m3-11q8 7 0 14"/>',
  text:'<path d="M2 5h13M8 5v16M4 21h8M15 10h7m-4-1v12m-3 0h6"/>',
  globe:'<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4" ry="10"/><path d="M2 12h20M4 6h16M4 18h16"/>',
  user:'<circle cx="12" cy="6" r="4"/><path d="M3 22v-3a9 9 0 0 1 18 0v3z"/>',
  zoom:'<circle cx="10" cy="10" r="7"/><path d="m15 15 7 7M6 10h8M10 6v8"/>',
  eye:'<path d="M1 12q11-16 22 0-11 16-22 0z"/><circle cx="12" cy="12" r="4"/>',
  captions:'<rect x="1" y="4" width="22" height="16" rx="2"/><path d="M10 9q-6-3-6 3t6 3m10-6q-6-3-6 3t6 3"/>',
  keyboard:'<rect x="1" y="4" width="22" height="16" rx="2"/><path d="M4 8h1m3 0h1m3 0h1m3 0h1m3 0h1M4 12h1m3 0h1m3 0h1m3 0h1m3 0h1M6 16h12"/>',
  info:'<circle cx="12" cy="12" r="10"/><path d="M12 10v8m0-13v1"/>',
  folder:'<path d="M2 6h8l2 3h10v12H2z"/>',
  network:'<path d="M2 7q10-9 20 0M5 11q7-6 14 0M8 15q4-3 8 0"/><circle cx="12" cy="20" r="1"/>',
  download:'<path d="M12 2v13m-5-5 5 5 5-5M3 16v6h18v-6"/>',
  home:'<path d="m3 10 9-7 9 7v10h-6v-7H9v7H3z"/>',
  shield:'<path d="m12 2 9 4-2 10q-2 4-7 6-5-2-7-6L3 6z"/>',
  route:'<path d="M5 5h14l-3-3m3 3-3 3M19 19H5l3-3m-3 3 3 3M5 9v5m14-4v5"/><circle cx="5" cy="5" r="2"/><circle cx="19" cy="19" r="2"/>',
  code:'<path d="m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18"/>',
  monitor:'<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8m-4-4v4m-2-11 2-3 2 3-2 3z"/>',
  target:'<circle cx="11" cy="13" r="8"/><circle cx="11" cy="13" r="4"/><path d="m11 13 9-10m-4 1 4-1v4"/>',
  trophy:'<path d="M7 3h10v7a5 5 0 0 1-10 0zM7 5H3v4q0 4 5 4m9-8h4v4q0 4-5 4M12 15v6m-4 0h8"/>',
  ranking:'<path d="M3 13h4v8H3zm7-5h4v13h-4zm7 7h4v6h-4z"/><circle cx="12" cy="3" r="2"/>',
  chart:'<path d="M3 21v-6m5 6V10m5 11v-6m5 6V10m-15 1 6-6 5 4 7-7m-5 0h5v5"/>',
  robot:'<rect x="3" y="6" width="18" height="15" rx="4"/><path d="M12 6V2m-2 0h4M0 11v5m24-5v5m-9 2H9"/><circle cx="8" cy="12" r="1"/><circle cx="16" cy="12" r="1"/>',
  search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
  bell:'<path d="M5 17h14l-2-4V8a5 5 0 0 0-10 0v5zm5 4h4M12 1v2"/>',
  fire:'<path d="M12 2c2 6-3 7-1 11 1-2 3-2 4-5 6 7 4 14-3 14S2 16 7 10c0 4 2 4 2 4-1-4 3-6 3-12z"/>',
  arrow:'<path d="M3 12h18m-7-7 7 7-7 7"/>',
  chevron:'<path d="m6 9 6 6 6-6"/>',
  book:'<path d="M12 5q-5-4-10-1v16q5-3 10 1 5-4 10-1V4q-5-3-10 1zm0 0v16"/>',
  flask:'<path d="M8 2h8m-6 0v7L3 20q-1 2 2 2h14q3 0 2-2L14 9V2M7 15h10"/>',
  layers:'<path d="m12 2 11 6-11 6L1 8zm-11 11 11 6 11-6M1 18l11 6 11-6"/>',
  play:'<path d="m8 4 12 8-12 8z"/>',
  'play-circle':'<circle cx="12" cy="12" r="10"/><path d="m10 7 7 5-7 5z"/>',
  map:'<path d="m2 5 6-3 8 3 6-3v17l-6 3-8-3-6 3zm6-3v17m8-14v17"/>',
  lock:'<rect x="5" y="10" width="14" height="12" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4m-4 5v3"/>',
  timer:'<circle cx="12" cy="14" r="8"/><path d="M12 6V2m-3 0h6m3 4 2-2m-8 6v5l3 2"/>',
  check:'<path d="m5 12 4 4L20 5"/>',
  star:'<path d="m12 2 3 6 7 1-5 5 1 8-6-4-6 4 1-8-5-5 7-1z"/>',
  flag:'<path d="M5 22V3q4-3 8 0t7 0v11q-4 3-7 0t-8 0"/>',
  crown:'<path d="m2 6 5 5 5-8 5 8 5-5-3 15H5zm3 11h14"/><circle cx="2" cy="5" r="1"/><circle cx="12" cy="2" r="1"/><circle cx="22" cy="5" r="1"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2m-8 3h2"/>',
  mail:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2 5 10 8L22 5"/>',
  menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>'
};
const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const escapeHTML = text => String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon = name => `<i data-icon="${name}"><svg viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.shield}</svg></i>`;
function hydrateIcons(root=document){$$('i[data-icon]:empty',root).forEach(el=>el.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true">${paths[el.dataset.icon] || paths.shield}</svg>`);}
hydrateIcons();
const isHome=Boolean($('.home-stage'));
if(!isHome&&!$('#learning-page'))revealPage();
const isStatistics=location.pathname==='/statistics';
const isLabs=location.pathname==='/labs'||location.pathname.startsWith('/labs/');
const isLearning=location.pathname==='/learning-path'||location.pathname.startsWith('/learning-path/');
const isSettings=location.pathname==='/settings';
const isLeaderboard=location.pathname==='/leaderboard';
const isAchievements=location.pathname==='/achievements';
const isMissions=location.pathname==='/missions'||location.pathname.startsWith('/missions/');
const isNexo=location.pathname==='/nexo';
const loadNexo=()=>import('./nexo.js?v=12');

function initNexoLauncher(){
  const launcher=$('.nexo-floating');
  const label=$('#nexo-floating-label');
  const toggle=$('.nexo-floating-toggle');
  const storageKey='cyberquest:nexo-launcher-collapsed';

  function render(collapsed){
    const action=collapsed?'NEXO батырмасын кеңейту':'NEXO батырмасын жинау';
    launcher.toggleAttribute('data-collapsed',collapsed);
    label.hidden=collapsed;
    toggle.setAttribute('aria-expanded',String(!collapsed));
    toggle.setAttribute('aria-label',action);
    toggle.title=action;
  }

  try{render(sessionStorage.getItem(storageKey)==='true');}catch{}
  toggle.addEventListener('click',()=>{
    const collapsed=!launcher.hasAttribute('data-collapsed');
    render(collapsed);
    try{sessionStorage.setItem(storageKey,String(collapsed));}catch{}
  });
}

initNexoLauncher();
if(isNexo){
  loadNexo().then(nexo=>nexo.mountNexoPage(()=>run('mission').catch(error=>toast(error.message)))).catch(error=>toast(error.message));
}
initSidebar();
let currentTraining=null,trainingTimer,trainingMode='modal';
function announceProgress(){progressChannel?.postMessage('changed');}
const progressChannel='BroadcastChannel' in window?new BroadcastChannel('cyberquest-progress'):null;
progressChannel?.addEventListener('message',()=>refresh().catch(()=>{}));
window.addEventListener('focus',()=>{pulseTraining();refresh().catch(()=>{});});
window.addEventListener('blur',()=>pulseTraining(false));
document.addEventListener('visibilitychange',()=>pulseTraining(document.visibilityState==='visible'&&document.hasFocus()));
window.addEventListener('pagehide',()=>{if(currentTraining)navigator.sendBeacon('/api/training/stop',new Blob([JSON.stringify(currentTraining)],{type:'application/json'}));});
function pulseTraining(active=document.visibilityState==='visible'&&document.hasFocus()){if(trainingMode==='page'&&modal.open)active=false;if(currentTraining)api('/training/tick',{...currentTraining,active}).catch(()=>{});}
async function beginTraining(content_key,isActive=()=>modal.open){
  await stopTraining();
  trainingMode=content_key.startsWith('lab:')||content_key.startsWith('path:')?'page':'modal';
  currentTraining=await api('/training/start',{content_key});
  trainingTimer=setInterval(()=>{if(isActive())pulseTraining();else pulseTraining(false);},10000);
  return currentTraining.session_id;
}
async function stopTraining(){clearInterval(trainingTimer);const training=currentTraining;currentTraining=null;if(training){try{await api('/training/stop',training);}catch{}await refresh();progressChannel?.postMessage('changed');}}
let state, expires, toastTimeout, introStep=0;
const modal=$('#modal');
const content=$('#modal-content');
async function api(path,body){
  const response=await fetch(`/api${path}`,body===undefined ? {} : {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  requireSession(response);
  if(!response.ok){const error=await response.json().catch(()=>({}));throw new Error(typeof error.detail==='string'?error.detail:'Деректерді жүктеу мүмкін болмады. Қайта көріңіз.');}
  return response.json();
}
function toast(message){const el=$('#toast');el.textContent=message;el.hidden=false;clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>el.hidden=true,4500);}
function badge(a,button=true){const label=escapeHTML(a.title);return `<${button?'button':'span'} class="badge-button" ${button?`data-action="badge:${a.id}" aria-label="${label}" title="${label}"`:''}><span class="badge ${a.color}">${icon(a.icon)}</span></${button?'button':'span'}>`;}
async function refresh(){
  state=await api('/dashboard');expires=new Date(state.mission_expires);
  $('.profile').setAttribute('aria-label',`${state.name} профилі`);
  $('#xp').textContent=`${state.xp.toLocaleString('kk-KZ')} XP`;
  $('#streak-count').textContent=isHome?`${state.level}-деңгей`:isNexo?`Lv ${state.level}`:state.streak;
  $('.streak-pill').setAttribute('aria-label',isHome||isNexo?`Кибер-агент: ${state.level}-деңгей · ${state.streak} күндік оқу сериясы`:`${state.streak} күндік оқу сериясы`);
  $('#notification-dot').hidden=state.notification_read;
  if($('#overall')){
    $('#overall').textContent=`${state.overall}%`;
    $('#overall-ring').setAttribute('aria-valuenow',state.overall);
    $('.ring-value').style.strokeDashoffset=414.69*(1-state.overall/100);
    $('#module-count').textContent=state.modules;$('#module-total').textContent=state.module_total;
    $('#lab-count').textContent=state.labs;$('#lab-total').textContent=state.lab_total;
    $('#achievement-count').textContent=state.achievement_count;
    const missionButton=$('#mission-button');
    if(missionButton.classList.contains('home-play')){
      missionButton.innerHTML=icon(state.mission_complete?'check':'play');
      missionButton.setAttribute('aria-label',state.mission_complete?'Орындалған миссияны ашу':'Миссияны бастау');
    }else{
      missionButton.innerHTML=state.mission_complete?`Аяқталды ${icon('check')}`:`Миссияны бастау ${icon('arrow')}`;
    }
    tick();
  }
  window.dispatchEvent(new CustomEvent('cyberquest:progress-updated',{detail:{xp:state.xp,level:state.level}}));
}
function tick(){if(!expires||!$('#countdown'))return;const seconds=Math.max(0,Math.floor((expires-Date.now())/1000));$('#countdown').textContent=[Math.floor(seconds/3600),Math.floor(seconds%3600/60),seconds%60].map(x=>String(x).padStart(2,'0')).join(':');if(seconds===0){expires=null;refresh().catch(()=>{});}}
setInterval(tick,1000);
function show(html){
  if(trainingMode==='page')pulseTraining(false);
  closeSidebar();
  content.innerHTML=html;
  hydrateIcons(content);
  $('.nexo-task-launcher').hidden=!content.querySelector('#mission-form,#lesson-form');
  if(!modal.open)modal.showModal();
  content.scrollTop=0;
  modal.scrollTop=0;
  window.dispatchEvent(new Event('cyberquest:nexo-context'));
}
function close(){modal.close();}
modal.addEventListener('close',()=>{if(trainingMode==='modal')stopTraining().catch(error=>toast(error.message));else pulseTraining();window.dispatchEvent(new Event('cyberquest:nexo-context'));});
$('#close-modal').addEventListener('click',close);
modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}});
const mobileLayout=matchMedia('(max-width:760px)');
const isMobileLayout=()=>mobileLayout.matches||document.documentElement.dataset.cqLayout==='mobile';
function closeSidebar(){$('#sidebar').classList.remove('open');$('#sidebar-scrim').classList.remove('open');$('#menu-button').setAttribute('aria-expanded','false');$('#sidebar').inert=isMobileLayout();document.body.classList.remove('drawer-open');}
$('#sidebar').inert=isMobileLayout();
mobileLayout.addEventListener('change',closeSidebar);
let lastPreferenceLayout=isMobileLayout();document.addEventListener('cyberquest:preferences-preview',()=>{const next=isMobileLayout();if(next!==lastPreferenceLayout){lastPreferenceLayout=next;closeSidebar();}});
$('#menu-button').addEventListener('click',()=>{const opened=$('#sidebar').classList.toggle('open');$('#sidebar').inert=!opened;$('#sidebar-scrim').classList.toggle('open',opened);$('#menu-button').setAttribute('aria-expanded',opened);document.body.classList.toggle('drawer-open',opened);});
$('#sidebar-scrim').addEventListener('click',closeSidebar);
$$('.nav-item').forEach(link=>link.addEventListener('click',closeSidebar));
document.addEventListener('keydown',event=>{
  if(event.key==='Escape')closeSidebar();
});
document.addEventListener('click',event=>{
  const target=event.target.closest('[data-action]');
  if(target)run(target.dataset.action,target).catch(error=>toast(error.message));
});
async function run(action,trigger){
  const [kind,id]=action.split(':');
  if(kind==='nexo-page'){await stopTraining();location.assign('/nexo');return;}
  if(kind==='assistant'){
    if(isNexo&&!modal.open){closeSidebar();$('#nexo-page-compose input')?.focus();return;}
    closeSidebar();
    const nexo=await loadNexo();
    nexo.openNexoDrawer(trigger,()=>run('mission').catch(error=>toast(error.message)));
    return;
  }
  if(!state){await refresh();}
  if(kind==='leaderboard'){await stopTraining();location.assign('/leaderboard');return;}
  if(kind==='settings'){await stopTraining();location.assign('/settings');return;}
  if(kind==='learning'){await stopTraining();location.assign('/learning-path'+(id?'/'+encodeURIComponent(id):''));return;}
  if(kind==='labs'){await stopTraining();location.assign('/labs');return;}
  if(kind==='lab'){await stopTraining();location.assign('/labs/'+encodeURIComponent(id)+'?view=challenges');return;}
  if(kind==='lesson')return openLesson();
  if(kind==='mission'){await stopTraining();location.assign('/missions');return;}
  if(kind==='achievements'){await stopTraining();location.assign('/achievements');return;}
  if(kind==='achievements-modal')return openAchievements();
  if(kind==='badge')return openBadge(id);
  if(kind==='home-search'&&isHome)return openHomeSearch();
  if(kind==='intro'){introStep=0;return openIntro();}
  if(kind==='intro-next'){introStep++;return openIntro();}
  if(kind==='intro-prev'){introStep--;return openIntro();}
  if(kind==='close')return close();
  if(kind==='journey'){await stopTraining();location.assign('/learning-path');return;}
  if(kind==='stage'){if(['fundamentals','network','web','forensics','crypto','social','response','defense'].includes(id)){await stopTraining();location.assign('/learning-path/'+encodeURIComponent(id));return;}return openStage(id);}
  if(kind==='planned')return show(`<div class="modal-subtitle">КЕЛЕСІ БӨЛІМДЕРДЕ</div><h2 id="modal-title">${escapeHTML(id)}</h2><p>Бұл бөлім академияның келесі кезеңдерінде қосылады. Қазір басты беттегі оқу жолын қарап, қысқа сабақты және күнделікті миссияны орындай аласыз.</p><div class="modal-actions"><button class="button primary" data-action="journey">Оқу жолын қарау ${icon('arrow')}</button></div>`);
  if(kind==='stats'){await stopTraining();if(isStatistics){close();window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}else location.assign('/statistics');return;}
  if(kind==='streak')return show(`<h2 id="modal-title">${state.streak} күндік оқу сериясы ${icon('fire')}</h2><p>Оқу сериясы дерекқордағы нақты жауап берілген күндер бойынша есептеледі.</p><p>Бүгінгі мақсатыңыз: Firewall сабағын аяқтап, фишинг хатын анықтау.</p><div class="modal-actions"><button class="button primary" data-action="mission">Миссияны ашу ${icon('arrow')}</button></div>`);
  if(kind==='logout')return signOut();
  if(kind==='profile'){
    const identity=await sessionReady;
    return show(`<h2 id="modal-title">Сәлем, ${escapeHTML(state.name)}!</h2><p class="modal-lead">Киберқорғаушы · ${state.level}-деңгей</p><div class="stat-summary"><div class="summary-box"><strong>${state.xp.toLocaleString('kk-KZ')}</strong><small>XP ұпайы</small></div><div class="summary-box"><strong>${state.achievement_count}</strong><small>Жетістік</small></div><div class="summary-box"><strong>${state.streak}</strong><small>Оқу күні</small></div></div><p class="demo-note">${identity?.is_demo?'Демо профиль. Нәтижелер осы демо сеансқа тиесілі.':escapeHTML(identity?.email||'')+' · Жеке оқу профилі.'}</p><div class="modal-actions"><button type="button" class="button outline" data-action="logout">Шығу</button></div>`);
  }
  if(kind==='notifications'){show(`<h2 id="modal-title">Хабарландырулар</h2><h3>${icon('target')} Жаңа күн — жаңа миссия</h3><p>Фишинг хатын анықтап, +150 XP жинаңыз.</p><h3>${icon('book')} Оқуды жалғастырыңыз</h3><p>Желі қауіпсіздігі модуліндегі Firewall сабағы сізді күтіп тұр.</p><div class="modal-actions"><button class="button primary" data-action="mission">Миссияға өту ${icon('arrow')}</button></div>`);await api('/notifications/read',{});return refresh();}
}
async function openLesson(){
  const lesson=await api('/lesson/current');
  const session_id=await beginTraining('firewall');
  show(`<div class="modal-subtitle">${lesson.module} · ҚЫСҚА САБАҚ</div><h2 id="modal-title">${lesson.title}</h2>${lesson.paragraphs.map(p=>`<p>${p}</p>`).join('')}<h3>Біліміңізді тексеріңіз</h3><form id="lesson-form"><p>${lesson.question}</p>${lesson.options.map((o,i)=>`<label class="option"><input type="radio" name="answer" value="${i}" required> ${o}</label>`).join('')}<div class="modal-actions"><button class="button primary" type="submit">${lesson.complete?'Қайта тексеру':'Сабақты аяқтау · +80 XP'} ${icon('check')}</button></div><p id="lesson-feedback" role="status" hidden></p></form>${lesson.complete?'<p class="demo-note">Бұл сабақ аяқталды. Қайта тексеру үшін қосымша XP берілмейді.</p>':''}`);
  $('#lesson-form').addEventListener('submit',async e=>{e.preventDefault();const button=$('button[type=submit]',e.target);button.disabled=true;try{const data=await api('/lesson/complete',{answer:Number(new FormData(e.target).get('answer')),session_id});feedback('#lesson-feedback',data);await refresh();progressChannel?.postMessage('changed');if(data.correct){button.textContent='Қайта тексеру';if(data.xp)toast(`Сабақ аяқталды! +${data.xp} XP`);}}catch(err){toast(err.message);}finally{button.disabled=false;}});
}
function feedback(selector,data){const el=$(selector);el.hidden=false;el.className=`feedback${data.correct?'':' error'}`;el.textContent=data.message;}
async function openMission(){
  const m=await api('/mission');
  const session_id=await beginTraining('phishing');
  show(`<div class="modal-subtitle">КҮНДЕЛІКТІ МИССИЯ · +150 XP</div><h2 id="modal-title">${m.title}</h2><p>Бұл — оқу үшін жасалған күмәнді хат үлгісі. Сілтеме әдейі белсенді емес.</p><div class="mail-demo"><small>Кімнен: ${escapeHTML(m.sender)}</small><h3>${m.subject}</h3><p>${m.body}</p><span class="email-link">${m.link}</span></div><form id="mission-form"><h3>${m.question}</h3>${m.options.map((o,i)=>`<label class="option"><input type="checkbox" name="answers" value="${i}"> ${o}</label>`).join('')}<div class="modal-actions"><button type="submit" class="button primary">${m.complete?'Қайта тексеру':'Жауапты тексеру'} ${icon('arrow')}</button></div><p id="mission-feedback" role="status" hidden></p></form>${m.complete?'<p class="demo-note">Бүгінгі миссия орындалды. 150 XP есептелген. Келесі миссия түн ортасында ашылады.</p>':''}`);
  $('#mission-form').addEventListener('submit',async e=>{e.preventDefault();const answers=new FormData(e.target).getAll('answers').map(Number);if(!answers.length){feedback('#mission-feedback',{correct:false,message:'Күмәнді белгілерді таңдаңыз.'});return;}const button=$('button[type=submit]',e.target);button.disabled=true;try{const data=await api('/mission/submit',{answers,session_id});feedback('#mission-feedback',data);await refresh();progressChannel?.postMessage('changed');if(data.correct){button.textContent='Қайта тексеру';if(data.xp)toast(`Миссия орындалды! +${data.xp} XP`);}}catch(err){toast(err.message);}finally{button.disabled=false;}});
}
function openAchievements(){show(`<h2 id="modal-title">Сіздің жетістіктеріңіз</h2><p>${state.achievement_count} / 12 марапат ашылды. Әр белгі — жаңа дағдыңыздың айғағы.</p><div class="achievement-list">${state.achievements.map(a=>`<div class="achievement-item ${a.unlocked?'':'is-locked'}">${badge(a,false)}<div><strong>${a.title}</strong><small>${a.description}</small><small>${a.unlocked?'✓ Ашылды':'Құлыптаулы'}</small></div></div>`).join('')}</div>`);}
function openBadge(id){const a=state.achievements.find(a=>a.id===id);if(!a)return;show(`<div style="display:flex;justify-content:center;margin:7px 0 22px">${badge(a,false)}</div><h2 id="modal-title">${a.title}</h2><p>${a.description}</p><p class="lesson-complete-tag">${a.unlocked?'Марапат ашылды!':'Бұл марапат әзірге құлыптаулы.'}</p><div class="modal-actions"><button class="button outline" data-action="achievements">Барлық жетістікті қарау</button></div>`);}
async function openStage(id){const data=await api('/statistics');const m=data.modules.find(m=>m.id===id);if(!m)return;show(`<div class="modal-subtitle">${m.code} · ${m.available?m.progress+'% ОРЫНДАЛДЫ':'ӘЗІРЛЕНУДЕ'}</div><h2 id="modal-title">${m.title}</h2><p>${m.description}</p>${m.available?'':'<p>Бұл модульдің толық оқу мазмұны әзірге қолжетімсіз.</p>'}<div class="modal-actions"><button class="button primary" data-action="${m.action||'stats'}">${m.available?'Оқу мазмұнын ашу':'Статистиканы қарау'} ${icon('arrow')}</button></div>`);}

function openHomeSearch() {
  show(`<h2 id="modal-title">Академиядан іздеу</h2>
    <form class="home-search-form">
      <label class="cq-sr-only" for="home-search-query">Іздеу сөзі</label>
      <input id="home-search-query" type="search" maxlength="100" placeholder="Сабақ, миссия немесе зертхана" required>
      <button class="button primary" type="submit">${icon('search')} Іздеу</button>
    </form>
    <div class="home-search-results" aria-live="polite"></div>`);
  const form = $('.home-search-form');
  const input = $('#home-search-query');
  const results = $('.home-search-results');
  let revision = 0;
  input.focus();
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const query = input.value.trim();
    if (!query) return;
    const request = ++revision;
    results.textContent = 'Ізделуде…';
    try {
      const response = await api('/search?' + new URLSearchParams({q:query}));
      if (!form.isConnected || request !== revision) return;
      results.innerHTML = response.results.length
        ? response.results.map(item => `<button type="button" data-action="${escapeHTML(item.action)}">
          <strong>${escapeHTML(item.title)}</strong><small>${escapeHTML(item.type)}</small></button>`).join('')
        : '<p>Ештеңе табылмады.</p>';
    } catch (error) {
      if (form.isConnected && request === revision) results.textContent = error.message;
    }
  });
}

function openIntro(){const steps=[{title:'CyberQuest әлеміне қош келдіңіз!',text:'Киберқауіпсіздікті шағын сабақтар мен практикалық тапсырмалар арқылы меңгеріңіз. Әр дұрыс қадам сізді тәжірибелі қорғаушыға айналдырады.'},{title:'Өз жолыңызбен алға басыңыз',text:'Оқу жолындағы аралдар — академия кезеңдері. Пайыздар нақты орындалған тапсырмаларға қарай өзгереді. Қолжетімді сабақты ашыңыз; әзірленіп жатқан кезеңдер кейін қосылады.'},{title:'Жаттығыңыз және ұпай жинаңыз',text:'Ағымдағы қысқа сабақты аяқтасаңыз +80 XP, фишинг миссиясын орындасаңыз +150 XP аласыз. NEXO оқу туралы жиі қойылатын сұрақтарға жауап береді.'}];const s=steps[introStep];show(`<div class="modal-subtitle">АКАДЕМИЯМЕН ТАНЫСУ · ${introStep+1} / 3</div><h2 id="modal-title">${s.title}</h2><div class="intro-visual"><img src="/static/assets/hero.webp" alt="Киберакадемия әлемі"></div><p>${s.text}</p><div class="intro-steps">${steps.map((_,i)=>`<span class="${i<=introStep?'on':''}"></span>`).join('')}</div><div class="modal-actions">${introStep?'<button class="button outline" data-action="intro-prev">Артқа</button>':''}<button class="button primary" data-action="${introStep===2?'lesson':'intro-next'}">${introStep===2?'Оқуды бастау':'Келесі'} ${icon('arrow')}</button></div>`);}
refresh().then(async()=>{if(isHome){const {initHome}=await import('./home-reference.js?v=6');initHome(api,()=>state);}if(isMissions){const {initMissions}=await import('./missions.js?v=5');await initMissions({api,icon,toast,escapeHTML,refresh,announceProgress});}if(isStatistics){const {initStatistics}=await import('./statistics.js?v=3');await initStatistics({api,icon,run,show,toast,escapeHTML});}if(isLabs){const {initLabs}=await import('./labs.js?v=87');await initLabs({api,icon,run,show,toast,escapeHTML,beginTraining,stopTraining,refresh,announceProgress});}if(isLearning){const {initLearning}=await import('./learning.js?v=30');await initLearning({api,icon,run,show,toast,escapeHTML,beginTraining,stopTraining,refresh,announceProgress});}if(isLeaderboard){const {initLeaderboard}=await import('./leaderboard.js?v=3');await initLeaderboard({api,icon,run,show,toast,escapeHTML});}if(isAchievements){const {initAchievements}=await import('./achievements.js?v=3');await initAchievements({api,icon,run,show,toast,escapeHTML});}if(isSettings){const {initSettings}=await import('./settings.js?v=12');await initSettings({api,icon,run,show,toast,escapeHTML});}}).catch(error=>{toast(error.message);if($('#countdown'))$('#countdown').textContent='Байланыс жоқ';});
