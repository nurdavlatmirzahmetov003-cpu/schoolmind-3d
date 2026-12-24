import {lab03Glyph,lab03System,syncLab03Profile} from './lab03-board.js?v=3';

import {workstationMarkup,updateWorkstation} from './lab03-wifi-workspace.js?v=2';

const endpoint='/labs/network-bastion/cases/wifi';
const steps=[
  ['Желілерді сканерлеу','Қолжетімді желілерді қарау'],
  ['Қасиеттерін зерттеу','Желінің параметрлерін талдау'],
  ['Желілерді салыстыру','Үш дәлел жинау'],
  ['Шешімді бекіту','Таңдауды негіздеу'],
];
const evidence=[
  ['ssid','network','SSID','(желінің атауы)'],
  ['encryption','lock','Шифрлау','түрі'],
  ['properties','gear','Желі','қасиеттері'],
];
const symbols={
  radar:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/>',
  scale:'<path d="M12 4v16m-6 0h12M4 7h16M5 7l-4 9h8L5 7Zm14 0-4 9h8l-4-9Z"/>',
  pulse:'<path d="M2 12h5l2-7 4 14 3-7h6"/>',
  address:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9v6m4-6h4v6h-4zm7 3h1"/>',
  win:'<path fill="currentColor" stroke="none" d="M3 5.5 11 4v7H3Zm9-1.7L21 2v9h-9ZM3 12h8v7L3 17.5Zm9 0h9v9l-9-1.8Z"/>',
  laptop:'<rect x="4" y="4" width="16" height="12" rx="1"/><path d="M4 16l-2 4h20l-2-4M9 18h6"/>',
  phone:'<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
  printer:'<path d="M7 9V3h10v6m-10 9H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-3m-10-4h10v7H7zM17 12h1"/>',
  visual:'<path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/><circle cx="12" cy="12" r="4"/>',
  external:'<path d="M13 3h8v8m0-8-9 9m7 1v7H4V5h7"/>',
};
const stageHints=[
  'Сканерлеуден баста. Радар кітапхана маңындағы оқу желілерін көрсетеді.',
  'Атауы ұқсас желілер бар. Таңдаған желінің шифрлауын, жиілігін және стандартын қара.',
  'Екі желінің шифрлауын, жиілігін және стандартын салыстыр. Сигналдың күші желі иесін растамайды.',
  'Таңдауыңды үш дәлелмен бекіт. Тергеу жазбасында кітапхана профилімен нені салыстырғаныңды түсіндір.',
];
const defaultHint='Желілерді мұқият талда! Атауы, шифрлауы, жиілік диапазоны және басқа қасиеттерін салыстырып, дәлелдер жина!';
const networkTone=network=>({cafe:'open',home5:'secure'})[network.id]??'other';
const choiceRating=network=>network.encryption.split('-')[0]==='WPA3'?'WPA3':network.encryption.split('-')[0]==='WPA2'?'WPA2':'Шифрланбаған';

export function createWifiCase({api,icon,announceProgress}){
  const base=lab03Glyph(icon);
  const glyph=name=>symbols[name]?`<i aria-hidden="true"><svg viewBox="0 0 24 24">${symbols[name]}</svg></i>`:base(name);
  const frame='<div class="cqn-frame" aria-hidden="true"></div>';
  const heading=(iconName,title,extra='')=>`<header class="cqw-panel-title">${glyph(iconName)}<h2>${title}</h2>${extra}</header>`;
  const element=document.createElement('section');
  element.hidden=true;
  element.className='cqn cqw';
  element.setAttribute('aria-labelledby','cqw-title');
  element.innerHTML=`
    ${lab03System(glyph)}
    <div class="cqw-body">
      <header class="cqw-hero">
        ${frame}
        <div class="cqw-hero-copy">
          <span class="cqw-tag"><b>LAB-03</b><span aria-hidden="true">·</span> Тапсырма 01</span>
          <h1 id="cqw-title" tabindex="-1">Күмәнді <em>Wi-Fi желісі</em></h1>
          <p>Сен университет кітапханасындасың. Бір Wi-Fi атауына ұқсас бірнеше желі пайда болды. Желілерді талдап, қауіпсіз қосылымды анықта және шешіміңді дәлелде.</p>
        </div>
        <div class="cqw-library" aria-hidden="true">
          <div class="cqw-library-depth"></div>
          <div class="cqw-library-view"><span>УНИВЕРСИТЕТ<br>КІТАПХАНАСЫ</span></div>
          <div class="cqw-library-halo"><i></i></div>
          <div class="cqw-library-grid"></div>
        </div>
        <aside class="cqw-nexo">
          <img src="/static/assets/nexo.webp" alt="" width="142" height="181">
          <div class="cqw-nexo-message">
            <button type="button" data-cqw-action="hint" title="Ағымдағы қадамға кеңес" aria-label="NEXO-дан кеңес сұрау"><strong>NEXO</strong><small>AI ассистенті</small><span aria-hidden="true">✦</span></button>
            <p data-cqw-hint-text>${defaultHint}</p>
          </div>
        </aside>
      </header>

      <nav class="cqw-steps" aria-label="Тергеу кезеңдері">
        ${steps.map(([title,detail],index)=>`<div><button type="button" data-cqw-step="${index}"><i>${index+1}</i><span><b>${title}</b><small>${detail}</small></span></button>${index<3?`<span class="cqw-step-arrow" aria-hidden="true">${glyph('arrow')}</span>`:''}</div>`).join('')}
      </nav>
      <section class="cqw-briefing" aria-label="Ағымдағы тапсырма">
        <div class="cqw-brief-objective">${glyph('radar')}<div><small>Қазіргі мақсат</small><strong data-cqw-objective role="status">Желілерді сканерле</strong></div></div>
        <div class="cqw-brief-next"><button type="button" data-cqw-next>${glyph('arrow')} <span><small>Келесі әрекет</small><b data-cqw-next-text>Сканерлеуді бастау</b></span></button>
          <div class="cqw-brief-status"><span>Желі <b data-cqw-context-network>Таңдалмаған</b></span><span>Дәлел <b data-cqw-context-evidence>0 / 3</b></span></div>
        </div>
      </section>

      <div class="cqw-panels" aria-busy="true">
        <section class="cqw-panel cqw-scan" aria-label="Қолжетімді Wi-Fi желілері">
          ${frame}${heading('network','Қолжетімді Wi-Fi желілері',`<button type="button" class="cqw-icon-button" title="Желілерді сканерлеу" aria-label="Желілерді сканерлеу" data-cqw-action="scan">${glyph('refresh')}</button>`)}
          <div class="cqw-network-list" data-cqw-list><p class="cqw-loading">Оқу желілері жүктелуде…</p></div>
          <div class="cqw-scan-progress" aria-hidden="true"><i></i></div>
          <button class="cqw-settings cqw-scan-control" type="button" data-cqw-action="scan">${glyph('network')} <span data-cqw-scan-label>Желілерді сканерлеу</span></button>
        </section>

        <section class="cqw-panel cqw-info" aria-label="Желі ақпараты">
          ${frame}${heading('book','Желі ақпараты','<small class="cqw-selected-badge">Таңдалған желі</small>')}
          <div class="cqw-network-info" data-cqw-info></div>
          <button class="cqw-settings" type="button" data-cqw-action="settings">${glyph('gear')} Windows параметрлері</button>
        </section>

        <section class="cqw-panel cqw-radar" aria-label="Network radar">
          ${frame}${heading('radar','NETWORK RADAR',`<i class="cqw-stripes" aria-hidden="true"></i><button class="cqw-graphics" type="button" data-cqw-graphics-toggle aria-label="Жеңіл графика режимі" aria-pressed="false" title="Жеңіл графика режимі">${glyph('visual')}</button>`)}
          <div class="cqw-radar-map">
            <div class="cqw-radar-projector" aria-hidden="true"></div>
            <div class="cqw-radar-orbits" aria-hidden="true"><div></div></div>
            <svg class="cqw-radar-links" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <path data-network="home5" d="M50 50 67 29 72 23"/><path data-network="cafe" d="M50 50 44 55 31 55"/>
              <path data-network="office" d="M50 50 62 67 72 81"/><path data-network="home24" d="M50 50 39 70 21 86"/>
              <path data-network="guest" d="M50 50 40 33 24 22"/>
            </svg>
            <span class="cqw-radar-core" aria-hidden="true">${glyph('network')}</span>
            <div class="cqw-blips" data-cqw-blips></div>
          </div>
          <div class="cqw-legend"><span>Қорғалған (WPA2/WPA3)</span><span>Ашық (шифрлау жоқ)</span><span>Басқа желі</span></div>
        </section>

        <section class="cqw-panel cqw-compare" aria-label="Желілерді салыстыру">
          ${frame}${heading('scale','Желілерді салыстыру')}
          <div class="cqw-comparison" data-cqw-compare></div>
          <aside class="cqw-caution">${glyph('info')}<ul><li>Ашық желі міндетті түрде зиянды емес. Мысалы, ол кафе немесе қонақүй желісі болуы мүмкін.</li><li>Шифрлау желінің сенімді екенін толық дәлелдемейді. Атауы мен басқа белгілерді де тексер.</li></ul></aside>
        </section>
      </div>

      <div class="cqw-lower">
        ${workstationMarkup(frame,heading,glyph)}
        <section class="cqw-panel cqw-evidence" aria-label="Дәлелдер жинағы">
          ${frame}${heading('layers','Дәлелдер жинағы','<b class="cqw-counter" data-cqw-count>0 / 3</b>')}
          <div class="cqw-evidence-items" data-cqw-evidence></div>
        </section>
        <form id="cqw-report" class="cqw-panel cqw-note">
          ${frame}${heading('pencil','Тергеу жазбасы')}
          <div><label class="cq-sr-only" for="cqw-note">Таңдаған желіңді неге қауіпсіз деп санайсың?</label>
            <textarea id="cqw-note" maxlength="250" placeholder="Таңдаған желіңді неге қауіпсіз деп санайсың? Қысқаша дәлелде:"></textarea>
            <span data-cqw-note-length>0 / 250</span>
          </div>
        </form>
        <div class="cqw-reward">${glyph('gem')} <b data-cqw-reward></b><span></span>${glyph('clock')} ≈ 7–10 минут</div>
        <div class="cqw-submit">
          <button form="cqw-report" type="submit" class="cqw-confirm">${glyph('shieldCheck')}<b>Қауіпсіз шешімді бекіту</b>${glyph('arrow')}</button>
        </div>
        <p class="cqw-feedback" data-cqw-feedback role="status" hidden></p>
      </div>
    </div>
    <dialog class="cqn-dialog cqw-dialog" aria-labelledby="cqw-dialog-title">
      <header><h2 id="cqw-dialog-title">Wi-Fi қосылымдарын басқару</h2><button type="button" data-cqw-action="dismiss" aria-label="Терезені жабу">${glyph('close')}</button></header>
      <div class="cqn-dialog-body">
        <p class="cqw-dialog-context">${glyph('win')} Параметрлер / Желі және интернет / Wi-Fi</p>
        <div class="cqw-windows-status">${glyph('network')} <div><strong>Wi-Fi</strong><small data-cqw-windows-state>Қосылмаған</small></div></div>
        <h3>Белгілі желі · кітапхана профилі</h3>
        <dl><div><dt>Профиль атауы</dt><dd>HomeNet_5G</dd></div><div><dt>Қауіпсіздік</dt><dd>WPA3-Personal</dd></div><div><dt>Диапазон</dt><dd>5 ГГц</dd></div></dl>
        <p>Желіге қосылар алдында осы профильді қолжетімді желілер тізіміндегі деректермен салыстыр.</p>
        <button type="button" class="cqw-settings" data-cqw-action="settings-networks">Қолжетімді желілерді ашу ${glyph('arrow')}</button>
      </div>
    </dialog>`;

  const $=selector=>element.querySelector(selector);
  const note=$('#cqw-note'),dialog=$('.cqw-dialog'),confirm=$('.cqw-confirm'),panels=$('.cqw-panels');
  const library=$('.cqw-library'),graphics=$('[data-cqw-graphics-toggle]'),routerHost=$('.cqw-router-art');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const graphicsKey='cyberquest:lab03-wifi-graphics';
  let artFrame=0,highlightTimer=0;
  let router,routerLoad,routerVisible=false,routerUnavailable=false,leaving=false,disposed=false;
  const motionAllowed=()=>!motion.matches&&element.dataset.cqwGraphics!=='low'&&
    document.documentElement.dataset.cqAnimations!=='off'&&document.documentElement.dataset.cqEffects!=='false'&&
    document.documentElement.dataset.cqMotion!=='reduce';

  function syncRouter(){
    const enabled=!disposed&&!leaving&&!element.hidden&&routerVisible&&!document.hidden&&
      element.dataset.cqwGraphics!=='low'&&document.documentElement.dataset.cqEffects!=='false';
    if(router){
      router.setState(enabled,enabled&&motionAllowed());
    }else if(enabled&&!routerLoad&&!routerUnavailable){
      routerLoad=import('./lab03-wifi-router.js?v=2').then(({mountWifiRouter})=>{
        if(!disposed)router=mountWifiRouter(routerHost);
      }).catch(()=>{routerUnavailable=true;}).finally(()=>{
        routerLoad=null;
        syncRouter();
      });
    }
  }

  function setGraphics(low){
    element.dataset.cqwGraphics=low?'low':'full';
    graphics.setAttribute('aria-pressed',String(low));
    graphics.title=low?'Жеңіл графика қосулы':'Жеңіл графика режимі';
    if(low)resetParallax();
    syncRouter();
  }
  function resetParallax(){
    cancelAnimationFrame(artFrame);
    artFrame=0;
    library.style.removeProperty('--cqw-parallax-x');
    library.style.removeProperty('--cqw-parallax-y');
  }
  try{setGraphics(localStorage.getItem(graphicsKey)==='low');}
  catch{setGraphics(false);}
  graphics.addEventListener('click',()=>{
    const low=element.dataset.cqwGraphics!=='low';
    setGraphics(low);
    try{localStorage.setItem(graphicsKey,low?'low':'full');}catch{}
  });
  library.addEventListener('pointermove',event=>{
    if(event.pointerType!=='mouse'||!motionAllowed()||artFrame)return;
    const {clientX,clientY}=event;
    artFrame=requestAnimationFrame(()=>{
      artFrame=0;
      const bounds=library.getBoundingClientRect();
      if(!bounds.width||!bounds.height)return;
      library.style.setProperty('--cqw-parallax-x',((clientX-bounds.left)/bounds.width-.5)*8+'px');
      library.style.setProperty('--cqw-parallax-y',((clientY-bounds.top)/bounds.height-.5)*4+'px');
    });
  });
  library.addEventListener('pointerleave',resetParallax);
  const inView=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      target.classList.toggle('cqw-art-paused',!isIntersecting);
      if(target===routerHost)routerVisible=isIntersecting;
    }
    syncRouter();
  },{threshold:.03});
  for(const actor of [library,routerHost,$('.cqw-radar-map')])inView.observe(actor);
  const preferences=new MutationObserver(()=>{
    if(!motionAllowed())resetParallax();
    syncRouter();
  });
  preferences.observe(document.documentElement,{attributeFilter:['data-cq-effects','data-cq-animations','data-cq-motion']});
  motion.addEventListener('change',syncRouter);
  document.addEventListener('visibilitychange',()=>{
    element.toggleAttribute('data-cqw-document-hidden',document.hidden);
    if(document.hidden)resetParallax();
    syncRouter();
  });
  window.addEventListener('pagehide',event=>{
    leaving=true;
    syncRouter();
    if(!event.persisted){
      disposed=true;
      inView.disconnect();
      preferences.disconnect();
      motion.removeEventListener('change',syncRouter);
      router?.dispose();
    }
  });
  window.addEventListener('pageshow',()=>{
    leaving=false;
    syncRouter();
  });
  let networks=[],state,pending=false,loading,feedback='',reviewSelection,reviewComparison,drawerTrigger;
  let activeDevice='laptop',settingsShortcut=false;
  const workstation=$('.cqw-workstation');
  const lookup=id=>networks.find(network=>network.id===id);
  const selected=()=>lookup(reviewSelection??state.selected);
  const other=()=>lookup(reviewComparison??state.compared[selected().id])??lookup(selected().id==='cafe'?'home5':'cafe');
  const pins=()=>state.evidence[selected().id]??[];
  const inspected=()=>Boolean(state?.scanned&&state.inspected.includes(state.selected));
  const currentStep=()=>!state?.scanned?0:!inspected()?1:!state.compared[state.selected]||pins().length<3?2:3;
  const objectives=['Кітапхана маңындағы Wi-Fi желілерін тап','Бір желіні таңдап, қасиеттерін зертте','Екі желіні салыстыр және үш дәлелді бекіт','Таңдауыңды түсіндіріп, шешіміңді тапсыр'];
  const signal=(value)=>`<span class="cqw-signal" role="img" aria-label="Сигнал күші ${value}%">${Array.from({length:5},(_,index)=>`<i class="${index<Math.round(value/20)?'is-lit':''}" style="--bar:${index+1}"></i>`).join('')}</span>`;
  const fields=[
    ['shieldCheck','Шифрлау',network=>network.encryption],
    ['pulse','Жиілік',network=>network.frequency],
    ['layers','Стандарт',network=>network.standard],
    ['address','IP мекенжайы',network=>state.completed&&state.selected===network.id?network.ip:'Қосылғанда беріледі'],
    ['ranking','Сигнал күші',network=>`${signal(network.signal)} ${network.signal}%`],
  ];
  function setFeedback(message='',type=''){
    feedback=message;
    const status=$('[data-cqw-feedback]');
    status.hidden=!message;
    status.textContent=message;
    status.dataset.kind=type;
  }
  function updateNote(){
    $('[data-cqw-note-length]').textContent=`${note.value.length} / 250`;
    if(state)updateBriefing();
  }

  function nextTarget(){
    if(!state)return null;
    if(state.completed)return $('.cqw-laptop-screen');
    if(!state.scanned)return $('.cqw-scan-control');
    if(!inspected())return $('[data-cqw-list] button');
    if(!state.compared[state.selected])return $('.cqw-select-net select');
    if(pins().length<3)return $('[data-cqw-evidence] button[aria-pressed="false"]');
    return note.value.trim().length<20?note:confirm;
  }

  function updateBriefing(){
    const current=currentStep(),active=selected();
    $('[data-cqw-objective]').textContent=state.completed?'Зерттеу аяқталды':objectives[current];
    $('[data-cqw-context-network]').textContent=inspected()?active.ssid:'Таңдалмаған';
    $('[data-cqw-context-evidence]').textContent=`${pins().length} / 3`;
    $('[data-cqw-next-text]').textContent=state.completed?'Ноутбук параметрлерін ашу':[
      'Сканерлеуді бастау','Радардан немесе тізімнен желі таңда',
      state.compared[state.selected]?'Келесі дәлелді бекіт':'Екінші желіні салыстыруға таңда',
      note.value.trim().length<20?'Тергеу жазбасын толтыр':'Қауіпсіз шешімді бекіт',
    ][current];
    $('[data-cqw-windows-state]').textContent=state.completed?`${lookup(state.selected).ssid} · Оқу қосылымы`:'Қосылмаған · Оқу симуляциясы';
  }

  function showDevice(device){
    activeDevice=device;
    updateWorkstation(workstation,device,{
      scanned:state?.scanned,connected:state?.completed,active:state?.completed?lookup(state.selected).ssid:inspected()?selected().ssid:'',count:networks.length,
    });
    syncRouter();
  }

  const empty=(symbol,title,copy)=>`<div class="cqw-work-empty">${glyph(symbol)}<b>${title}</b><p>${copy}</p></div>`;
  function render(){
    if(!state||!networks.length)return;
    const active=selected(),comparison=other(),attached=pins(),current=currentStep();
    element.dataset.cqwScanned=String(state.scanned);
    element.dataset.cqwSelected=inspected()?active.id:'';
    element.dataset.cqwCompleted=String(state.completed);
    panels.setAttribute('aria-busy',String(pending));
    element.querySelectorAll('[data-cqw-step]').forEach((step,index)=>{
      step.dataset.state=state.completed||index<current?'done':index===current?'active':'waiting';
      if(step.dataset.state==='active')step.setAttribute('aria-current','step');
      else step.removeAttribute('aria-current');
      step.querySelector('i').innerHTML=step.dataset.state==='done'?glyph('check'):String(index+1);
    });
    $('[data-cqw-scan-label]').textContent=state.completed?'Сканерлеу аяқталды':state.scanned?'Желілерді қайта сканерлеу':'Желілерді сканерлеу';
    element.querySelectorAll('[data-cqw-action="scan"]').forEach(button=>{button.disabled=state.completed;});
    $('[data-cqw-list]').innerHTML=state.scanned?networks.map(network=>{
      const statusSymbol=inspected()&&network.id===active.id?'check':network.id==='cafe'?'warning':'lock';
      const security=network.id==='cafe'?'Ашық желі (шифрлау жоқ)':network.id==='home5'?'Қорғалған (WPA3)':'Қорғалған (WPA2)';
      return `<button type="button" data-cqw-action="inspect" data-value="${network.id}" data-tone="${networkTone(network)}" aria-pressed="${inspected()&&network.id===active.id}">
        ${glyph('network')}<span><b>${network.ssid}</b><small>${security}</small></span>${glyph(statusSymbol)}${signal(network.signal)}</button>`;
    }).join(''):empty('network','Сканерлеуге дайын','Кітапхана маңындағы оқу желілерін табу үшін сканерлеуді баста.');
    $('[data-cqw-info]').innerHTML=inspected()?`<h3>${glyph('network')} ${active.ssid}</h3><dl>${fields.map(([symbol,label,value])=>`<div>${glyph(symbol)}<dt>${label}:</dt><dd>${value(active)}</dd></div>`).join('')}</dl>`:empty('book','Желі таңдалмаған','Тізімнен немесе радардан бір желіні таңда.');
    $('.cqw-selected-badge').hidden=!inspected();
    $('[data-cqw-blips]').innerHTML=state.scanned?networks.map(({id,ssid})=>{
      const network=lookup(id);
      return `<button type="button" data-cqw-action="inspect" data-value="${id}" data-tone="${networkTone(network)}" aria-pressed="${inspected()&&id===active.id}">${glyph('network')} ${ssid}</button>`;
    }).join(''):'';
    const shortStandard=network=>network.standard.split(' (')[0];
    $('[data-cqw-compare]').innerHTML=inspected()?`<table>
      <thead><tr><th scope="col"><span class="cq-sr-only">Қасиеттер</span></th>
        <th scope="col" data-tone="${networkTone(active)}">${glyph('shieldCheck')} <span>${active.ssid}</span></th>
        <th scope="col" data-tone="${networkTone(comparison)}"><label class="cqw-select-net">${glyph('network')}<span class="cq-sr-only">Салыстыратын желі</span>
          <select aria-label="Салыстыратын желі">${networks.filter(network=>network.id!==active.id).map(network=>`<option value="${network.id}" ${network.id===comparison.id?'selected':''}>${network.ssid}</option>`).join('')}</select></label></th>
      </tr></thead>
      <tbody>${[['Шифрлау',network=>network.encryption],['Жиілік',network=>network.frequency],['Стандарт',shortStandard],['Сигнал',network=>`${signal(network.signal)} ${network.signal}%`],['Қорғаныс',network=>`${glyph(network.id==='cafe'?'warning':'lock')} ${choiceRating(network)}`]].map(([label,value])=>`<tr><th scope="row">${label}</th><td data-tone="${networkTone(active)}">${value(active)}</td><td data-tone="${networkTone(comparison)}">${value(comparison)}</td></tr>`).join('')}</tbody></table>
      ${state.scanned&&!state.completed&&!state.compared[active.id]?`<button class="cqw-compare-save" type="button" data-cqw-action="compare" data-value="${comparison.id}">${glyph('scale')} Салыстыруды бекіту</button>`:''}`:empty('scale','Салыстыруға дайын','Алдымен бір желінің қасиеттерін аш.');
    $('[data-cqw-evidence]').innerHTML=evidence.map(([id,symbol,label,detail])=>{
      const pinned=attached.includes(id);
      const detailValue={ssid:active.ssid,encryption:active.encryption,properties:active.frequency+' · '+shortStandard(active)}[id];
      return `<button type="button" data-cqw-action="pin" data-value="${id}" aria-pressed="${pinned}"${pinned?` title="${detailValue}"`:''}${state.completed||!inspected()||!state.compared[active.id]?' disabled':''}><span class="cqw-evidence-face">${glyph(symbol)}<b>${label}</b><small>${pinned?detailValue:detail}</small>${pinned?`<span class="cqw-pin-check">${glyph('check')}</span>`:''}</span><span class="cqw-evidence-back" aria-hidden="true">${glyph('check')}</span></button>`;
    }).join('<i class="cqw-plus" aria-hidden="true">+</i>');
    $('[data-cqw-count]').textContent=`${attached.length} / 3`;
    updateBriefing();
    showDevice(activeDevice);
    note.readOnly=state.completed;
    confirm.disabled=state.completed||pending;
    confirm.querySelector('b').textContent=state.completed?'Аяқталды':'Қауіпсіз шешімді бекіту';
    if(state.completed)setFeedback(feedback||'Қауіпсіз шешім бекітілді. Үш дәлел мен тергеу жазбасы сақталды.', 'success');
  }

  async function act(action,value=''){
    if(pending||!state)return;
    if(state.completed){
      if(action==='inspect'){
        reviewSelection=value;
        reviewComparison=undefined;
        if(motionAllowed())setHighlight('cqwTrail',value);
        render();
      }
      if(action==='compare'){reviewComparison=value;render();}
      return;
    }
    pending=true;
    const firstPin=action==='pin'&&!pins().includes(value);
    element.dataset.cqwAction=action;
    panels.setAttribute('aria-busy','true');
    confirm.disabled=true;
    const last=document.activeElement;
    const restoreFocus=last?.matches('.cqw-select-net select')?'.cqw-select-net select':
      last?.dataset.cqwAction===action&&(action==='inspect'||action==='pin')?
        `${last.closest('.cqw-radar')?'.cqw-radar ':''}[data-cqw-action="${action}"][data-value="${last.dataset.value}"]`:null;
    if(action==='scan'){
      $('[data-cqw-scan-label]').textContent='Сканерленуде…';
      setFeedback('Оқу желілері ізделуде…');
    }
    try{
      const started=performance.now();
      const result=await api(endpoint,{action,value,note:action==='finish'?note.value:''});
      if(action==='scan'&&motionAllowed()){
        await new Promise(resolve=>setTimeout(resolve,Math.max(0,600-(performance.now()-started))));
      }
      state=result.state;
      if(!result.message&&motionAllowed()){
        if(action==='inspect')setHighlight('cqwTrail',value);
        if(firstPin&&pins().includes(value))setHighlight('cqwCollected',value);
      }
      const success={scan:`Сканерлеу аяқталды. ${networks.length} оқу желісі табылды.`,inspect:`${selected().ssid} қасиеттері ашылды.`,
        compare:'Желі параметрлерін салыстыру сақталды.',pin:`Дәлел сақталды. ${pins().length} / 3.`,
        finish:`Тергеу аяқталды. ${result.awarded?`+${result.awarded} XP. `:''}Дәлелдер мен жазба сақталды.`};
      setFeedback(result.message??success[action],result.message?'error':state.completed?'success':'');
      $('[data-cqw-hint-text]').textContent=defaultHint;
      if(state.completed){
        note.value=state.note;
        updateNote();
        announceProgress?.();
        syncLab03Profile(element,api).catch(()=>{});
      }
    }catch(error){setFeedback(error.message,'error');}
    finally{
      pending=false;
      delete element.dataset.cqwAction;
      render();
      if(!element.hidden&&restoreFocus)$(restoreFocus)?.focus({preventScroll:true});
    }
  }

  function setHighlight(key,value){
    delete element.dataset.cqwTrail;
    delete element.dataset.cqwCollected;
    element.dataset[key]=value;
    clearTimeout(highlightTimer);
    highlightTimer=setTimeout(()=>delete element.dataset[key],760);
  }

  function focusControl(target){
    target?.scrollIntoView({block:'nearest',behavior:'instant'});
    target?.focus({preventScroll:true});
  }

  function guide(index){
    const targets=['.cqw-scan-control','[data-cqw-list] button','.cqw-select-net select','#cqw-note'];
    const target=index<=currentStep()?$(targets[index]):nextTarget();
    focusControl(target);
  }
  element.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    if(button.hasAttribute('data-cqw-step'))guide(Number(button.dataset.cqwStep));
    if(button.hasAttribute('data-cqw-next')){
      if(state?.completed){
        showDevice('laptop');
        drawerTrigger=button;
        dialog.showModal();
      }else if(state&&!state.scanned)void act('scan');
      else focusControl(nextTarget());
    }
    const {cqwAction:action,value,cqwDevice,cqwDeviceAction}=button.dataset;
    if(cqwDevice)showDevice(cqwDevice);
    if(cqwDeviceAction==='router'){
      showDevice('router');
      focusControl($('[data-cqw-device="router"]'));
    }
    if(cqwDeviceAction==='networks')guide(1);
    if(cqwDeviceAction==='scan')void act('scan');
    if(action==='hint'){
      $('[data-cqw-hint-text]').textContent=state?.completed?'Салыстыруды қайта қарап, жиналған дәлелдер мен тергеу жазбасын тексере аласың.':stageHints[currentStep()];
    }
    if(action==='settings'||cqwDeviceAction==='settings'){drawerTrigger=button;dialog.showModal();}
    if(action==='settings-networks'){settingsShortcut=true;dialog.close();}
    if(action==='dismiss')dialog.close();
    if(['scan','inspect','compare','pin'].includes(action))void act(action,value);
  });
  element.addEventListener('change',event=>{
    if(event.target.matches('.cqw-select-net select'))void act('compare',event.target.value);
  });
  dialog.addEventListener('close',()=>{
    if(element.hidden)return;
    if(settingsShortcut){settingsShortcut=false;focusControl(state?.scanned?$('[data-cqw-list] button'):$('.cqw-scan-control'));}
    else drawerTrigger?.focus({preventScroll:true});
  });
  note.addEventListener('input',updateNote);
  $('#cqw-report').addEventListener('submit',event=>{event.preventDefault();void act('finish');});
  const notice=document.querySelector('#notification-dot');
  if(notice){
    const syncNotice=()=>{$('[data-cqn-unread]').hidden=notice.hidden;};
    new MutationObserver(syncNotice).observe(notice,{attributeFilter:['hidden']});
    syncNotice();
  }

  return {
    element,
    open(){
      element.hidden=false;
      syncRouter();
      $('#cqw-title').focus({preventScroll:true});
      reviewSelection=reviewComparison=undefined;
      setFeedback();
      syncLab03Profile(element,api).catch(()=>{});
      loading??=api(endpoint).then(data=>{
        networks=data.networks;
        state=data.state;
        $('[data-cqw-reward]').textContent='+'+data.reward_xp+' XP';
        if(state.completed||!note.value)note.value=state.note;
        updateNote();
        render();
      }).catch(error=>setFeedback(error.message,'error')).finally(()=>{loading=null;});
    },
    close(){
      resetParallax();
      clearTimeout(highlightTimer);
      delete element.dataset.cqwTrail;
      delete element.dataset.cqwCollected;
      if(dialog.open)dialog.close();
      element.hidden=true;
      syncRouter();
    },
  };
}

