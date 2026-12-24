import {reveal} from './motion.js?v=1';

export async function initLabs(deps){
  const {api,icon,show,toast,escapeHTML:esc,beginTraining,stopTraining,refresh,announceProgress}=deps;
  const $=(s,r=document)=>r.querySelector(s);
  const $$=(s,r=document)=>[...r.querySelectorAll(s)];
  const levels={1:'Бастапқы',2:'Орта',3:'Жоғары'};
  const bars=level=>`<span class="difficulty-bars level-${level}" aria-hidden="true"><i></i><i></i><i></i></span>`;
  const art=lab=>lab.art==='network'?'/static/assets/training-lab.webp':`/static/assets/labs/${lab.art}.webp`;
  const cardArt=lab=>`/static/assets/labs/reference-v5/${lab.card_art||lab.art}.webp`;
  const workbenchID='phishing-trace';
  const previewRoomID='password-forge';
  const networkRoomID='network-bastion';
  const labURL=(id,view)=>`/labs/${id}?view=${view}`;
  const duration=value=>value===null||value===undefined?'—':`${Math.floor(value/60)} мин ${Math.floor(value%60)} с`;
  const post=(path,body={})=>api(path,body);
  if($('#labs-page')){
    let catalog=[],schoolGroup='all',layout='grid';
    const difficultySelect=$('#lab-difficulty');
    const schoolTabs=$$('[data-lab-school-group]');
    const avatar=$('.avatar');if(avatar){avatar.innerHTML='<img src="/static/assets/labs/reference-v6/academy-scene.webp" alt="" width="50" height="50">';}
    const badge=level=>level===1?'<svg class="lab-sprout" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22v-9M12 14C3 15 1 8 2 3c7 0 11 3 10 11Zm0 1c-1-8 3-12 10-12 1 8-2 12-10 12Z"/></svg>':level===3?'<svg class="lab-crown" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7 7 12 12 4 17 12 21 7 19 19H5ZM5 22h14"/></svg>':bars(level);
    async function load(animate=false){
      const [data,profile]=await Promise.all([api('/labs'),api('/dashboard')]);catalog=data.labs;$('#streak-count').textContent=`Lv ${profile.level}`;$('.streak-pill').dataset.action='profile';$('.streak-pill').setAttribute('aria-label',`Кибер-агент: ${profile.level}-деңгей`);
      $('#labs-completed').textContent=data.completed_labs;$('#labs-total-fill').style.width=`${data.completed_labs/9*100}%`;render(animate);
    }
    function render(animate=false){
      const difficulty=difficultySelect.value;
      const labs=catalog.filter(lab=>(schoolGroup==='all'||lab.school_group===schoolGroup)&&
        (difficulty==='all'||String(lab.difficulty)===difficulty||
          (difficulty==='available'&&lab.available)||(difficulty==='upcoming'&&!lab.available)));
      $('#lab-result-count').textContent=`${labs.length} зертхана · ${labs.filter(lab=>lab.available).length} қазір қолжетімді`;
      schoolTabs.forEach(button=>{
        const selected=button.dataset.labSchoolGroup===schoolGroup;
        button.classList.toggle('selected',selected);
        button.setAttribute('aria-pressed',selected);
      });
      $('#lab-card-grid').classList.toggle('lab-list-view',layout==='list');
      $('#lab-card-grid').innerHTML=labs.length?labs.map((l,i)=>{
        const title=(l.title_lines||[l.title]).map(esc).join('<br> ');
        const heading=[workbenchID,previewRoomID,networkRoomID].includes(l.id)?`<a href="/labs/${esc(l.id)}" data-lab-entry>${title}</a>`:title;
        return `<article class="lab-card ${l.available?'available':'upcoming'}" data-lab-id="${esc(l.id)}" aria-labelledby="title-${l.id}" aria-describedby="description-${l.id}">
        <svg class="lab-tech-frame" viewBox="0 0 500 185" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="metal-${l.id}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f1d5ff"/><stop offset=".14" stop-color="#754c9a"/><stop offset=".3" stop-color="#201b39"/><stop offset=".5" stop-color="#ce7aef"/><stop offset=".65" stop-color="#4e2b72"/><stop offset=".86" stop-color="#9b63b7"/><stop offset="1" stop-color="#efd4ff"/></linearGradient><linearGradient id="gold-${l.id}" x1="0" y1="0" x2=".8" y2="1"><stop stop-color="#fff6d5"/><stop offset=".22" stop-color="#b56c49"/><stop offset=".45" stop-color="#ffe0b3"/><stop offset=".64" stop-color="#8c4647"/><stop offset=".82" stop-color="#ffdcac"/><stop offset="1" stop-color="#b46b56"/></linearGradient></defs><path class="lab-frame-metal" fill="url(#metal-${l.id})" d="M25 2H474L498 25V160L475 183H25L2 160V26Z M28 10H470L490 29V156L470 175H29L10 156V30Z" fill-rule="evenodd"/><path class="lab-frame-halo" d="M25 2H474L498 25V160L475 183H25L2 160V26Z"/><path class="lab-frame-inset" d="M30 13H468L486 31V153L468 171H30L14 154V31Z M35 18H464L481 34V150L465 166H35L19 151V35Z"/><path class="lab-frame-rails" d="M23 9H177M324 9H470L490 28V70M490 131V157L470 177H323M177 177H29L8 157V124"/><path class="lab-frame-accents" d="M18 173H82L90 179H27ZM269 176H309L299 181H258ZM442 4H472L493 25V48L479 34V25L466 13H454Z"/><path class="lab-frame-gold" fill="url(#gold-${l.id})" d="M3 25 27 2H47L32 11H26L10 28V38L2 46ZM455 181H475L498 158V139L489 151V158L472 175H465Z"/><path class="lab-frame-gold-line" d="M7 39V26L29 6H39M462 178H474L494 157V148"/><path class="lab-frame-circuits" d="M6 48V72L10 76V39M492 112V136L487 141M84 180H132M341 4H407"/><g class="lab-frame-indicators"><path d="M453 9l2 5m5-5 2 5m5-5 2 5"/></g></svg>
        <img class="lab-reference-frame" src="/static/assets/labs/reference-v6/frame.webp" alt="" width="1000" height="364" aria-hidden="true">
        <div class="lab-card-art"><img src="${cardArt(l)}" alt="" width="750" height="500" ${i>2?'loading="lazy"':'decoding="async"'}><span class="lab-art-shade" aria-hidden="true"></span></div>
        <div class="lab-card-heading"><span class="lab-code"><span class="lab-code-gem" aria-hidden="true"></span>${esc(l.code)}</span><span class="lab-difficulty difficulty-${l.difficulty}">${badge(l.difficulty)}${levels[l.difficulty]}</span></div>
        <div class="lab-card-copy"><h2 id="title-${l.id}" aria-label="${esc(l.title)}">${heading}</h2><p id="description-${l.id}" class="cq-sr-only">${esc(l.description)} ${l.available?'Қолжетімді.':'Әзірленуде.'} Ілгерілеу: ${l.progress}%.</p></div>
        <div class="lab-card-actions"><a href="${labURL(l.id,'overview')}" aria-label="${esc(l.title)}: шолу">${icon('eye')}<span>Шолу</span></a><a href="${labURL(l.id,'challenges')}" aria-label="${esc(l.title)}: тапсырмалар">${icon('play')}<span>Тапсырмалар</span></a><a href="${labURL(l.id,'leaderboard')}" aria-label="${esc(l.title)}: нәтижелер">${icon('ranking')}<span>Нәтижелер</span></a></div>
        <div class="lab-card-real-progress" role="progressbar" aria-label="${esc(l.title)}: ілгерілеу" aria-valuenow="${l.progress}" aria-valuemin="0" aria-valuemax="100" style="--lab-progress:${l.progress}%"><span></span><small>${l.progress}% · ${l.available?(l.finished?'Аяқталды':'Қолжетімді'):'Әзірленуде'}</small></div>
      </article>`}).join(''):'<div class="labs-empty">Бұл сүзгіге сәйкес зертхана табылмады. Сынып тобын немесе қиындық сүзгісін өзгертіңіз.</div>';
      if(animate)reveal($('#lab-card-grid').children,22);
    }
    $('#lab-card-grid').addEventListener('click', event=>{
      if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.target.closest('a,button'))return;
      const entry=event.target.closest('.lab-card')?.querySelector('[data-lab-entry]');
      if(entry)location.assign(entry.href);
    });
    difficultySelect.addEventListener('change',()=>render(true));
    schoolTabs.forEach(button=>button.addEventListener('click',()=>{
      schoolGroup=button.dataset.labSchoolGroup;
      difficultySelect.value='all';
      render(true);
    }));
    $$('[data-lab-layout]').forEach(b=>b.addEventListener('click',()=>{layout=b.dataset.labLayout;$$('[data-lab-layout]').forEach(x=>x.setAttribute('aria-pressed',x===b));render(true);}));
    window.addEventListener('cyberquest:progress-updated',()=>load().catch(()=>{}));
    await load(true);return;
  }
  const root=$('#lab-detail-root'),labID=location.pathname.split('/')[2];
  const requestedView=new URLSearchParams(location.search).get('view');
  const {createLabWindow}=await import('./lab-window.js?v=2');
  const labWindow=await createLabWindow(root);
  const labDeps={...deps,labWindow};
  if(labID===networkRoomID&&(!requestedView||requestedView==='challenges')){
    const styles=['/static/css/lab03.css?v=1','/static/css/lab03-board.css?v=3','/static/css/lab03-wifi.css?v=16'].map(href=>new Promise((resolve,reject)=>{
      const style=document.createElement('link');
      style.rel='stylesheet';
      style.href=href;
      style.onload=resolve;
      style.onerror=()=>reject(new Error('LAB-03 көрінісі жүктелмеді.'));
      document.head.append(style);
    }));
    const [{mountLab03}]=await Promise.all([import('./lab03.js?v=13'),...styles]);
    mountLab03(root,labDeps);
    return;
  }
  if(labID===previewRoomID&&(!requestedView||requestedView==='challenges')){
    const {mountLab02}=await import('./lab02.js?v=20');
    await mountLab02(root,labDeps);
    return;
  }
  if(labID===workbenchID&&(!requestedView||requestedView==='challenges')){
    const {mountLab01}=await import('./lab01.js?v=33');
    await mountLab01(root,labDeps);
    return;
  }

  let lab,view=requestedView||'overview',selectedMail='M-1041',selectedFile='gateway.log',output='',outputLabel='',feedback='',hintText='',pending=false,sessionID=null;
  const scrollTo=selector=>$(selector)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
  const drafts={headers:{},trace:{},containment:{}};
  function snapshotDraft(){const form=$('#lab-findings-form');if(form)drafts[form.dataset.challenge]=Object.fromEntries(new FormData(form));}
  const activeChallenge=()=>lab.challenges.find(c=>!lab.run?.completed.includes(c.id))||lab.challenges[2];
  const completed=()=>lab.run?.completed.length||0;
  function render(){
    const links=[['overview','book','Шолу'],['challenges','target','Тапсырмалар'],['leaderboard','trophy','Нәтижелер кестесі']];
    root.innerHTML=`<a class="labs-back-link" href="/labs">${icon('arrow')} Зертханаларға оралу</a><div class="lab-detail-heading"><div><p class="labs-eyebrow">${lab.code} · ${lab.topic}</p><h1>${lab.title}</h1><p>${lab.description}</p></div><span class="lab-difficulty difficulty-${lab.difficulty}">${bars(lab.difficulty)} ${levels[lab.difficulty]}</span></div><nav class="lab-page-tabs" aria-label="Зертхана бөлімдері">${links.map(([v,i,t])=>`<a href="${labURL(labID,v)}" data-lab-view="${v}" ${view===v?'aria-current="page"':''}>${icon(i)} ${t}</a>`).join('')}</nav><div id="lab-view-content"></div>`;
    labWindow.show({surface:root,host:root.querySelector('.lab-detail-heading')});
    if(view==='overview')renderOverview();else if(view==='leaderboard')renderBoard();else renderChallenges();
  }
  function renderOverview(){
    $('#lab-view-content').innerHTML=`<div class="lab-overview-grid"><div class="lab-overview-art"><img src="${art(lab)}" alt="${esc(lab.topic)} оқу ортасы" width="600" height="450"><span>${lab.available?'ОҚУ ТЕРГЕУІ · CQ-1042':'АЛДАҒЫ ЗЕРТХАНА'}</span></div><div class="lab-brief-panel"><span class="lab-state ${lab.available?'live':''}">${lab.available?'Ойнауға дайын':'Әзірленуде'}</span><h2>Сіздің міндетіңіз</h2><p>${lab.description}</p><ol>${lab.objectives.map(o=>`<li>${o}</li>`).join('')}</ol><h3>Дайындық</h3><p>${lab.prerequisite}</p><div class="lab-overview-actions"><button class="button primary" data-lab-go="challenges">${labID===networkRoomID?'3D бөлмеге кіру':lab.available?(lab.run?'Тергеуді жалғастыру':'Тапсырмаларды ашу'):'Жоспарды қарау'} ${icon('arrow')}</button><span>${lab.available?'+'+lab.reward_xp+' XP · 3 кезең':'Марапат әзірге берілмейді'}</span></div></div></div><div class="lab-materials-panel"><h2>${icon('layers')} Іс материалдары</h2><div>${lab.files.map(f=>`<span>${icon('book')} ${f}</span>`).join('')}</div><p>${lab.available?'Барлық хат, файл және журнал — осы зертханаға арналған виртуалды оқу материалы. Нақты сайтқа кіру немесе файл іске қосу қажет емес.':'Бұл — жоспарланған оқу материалдары. Файлдар мен құралдар тапсырмалар іске қосылғанда қолжетімді болады.'}</p></div>`;
  }
  async function renderBoard(){
    $('#lab-view-content').innerHTML='<p class="lab-loading" role="status">Нәтижелер жүктелуде…</p>';
    try{const {entries}=await api(`/labs/${labID}/leaderboard`);if(view!=='leaderboard')return;
      $('#lab-view-content').innerHTML=`<div class="lab-board-panel"><div class="lab-board-heading"><h2>${icon('trophy')} Нәтижелер кестесі</h2><span>Жергілікті оқу профилі</span></div><p>Осы құрылғыда аяқталған істердің нақты нәтижелері көрсетіледі. Нәтиже қателер мен ашылған кеңестерге қарай есептеледі. Ойдан шығарылған қатысушылар жоқ.</p>${entries.length?`<div class="lab-board-scroll"><table><thead><tr><th>Орын</th><th>Қатысушы</th><th>Ұпай</th><th>Тіркелген уақыт</th><th>Аяқталған күні</th></tr></thead><tbody>${entries.map(e=>`<tr><td>${e.rank}</td><td>${esc(e.name)}</td><td class="board-score">${e.score} / 100</td><td>${duration(e.duration_seconds)}</td><td>${new Date(e.completed_at*1000).toLocaleDateString('kk-KZ',{timeZone:'Asia/Bishkek'})}</td></tr>`).join('')}</tbody></table></div>`:`<div class="lab-board-empty">${icon('trophy')}<h3>Әзірге аяқталған іс жоқ</h3><p>${lab.available?'Тергеуді аяқтаңыз — алғашқы нәтижеңіз осында сақталады.':'Бұл зертхана әлі ашылмаған. Нәтижелер оқу мазмұны іске қосылғаннан кейін пайда болады.'}</p><button class="button outline" data-lab-go="challenges">${lab.available?'Тапсырмаларды ашу':'Жоспарды қарау'}</button></div>`}</div>`;
    }catch(e){toast(e.message);}
  }
  function renderChallenges(){
    if(!lab.available){$('#lab-view-content').innerHTML=`<div class="lab-upcoming-panel">${icon('lock')}<p class="labs-eyebrow">ОҚУ МАЗМҰНЫ ӘЗІРЛЕНУДЕ</p><h2>Бұл зертхана жақында ашылады</h2><p>Қазір осы зертханадағы симуляцияны бастау, тапсырма аяқтау немесе XP алу мүмкін емес. Жоспарланған сценарий:</p><ol>${lab.objectives.map(o=>`<li>${o}</li>`).join('')}</ol><a class="button primary" href="/labs/phishing-trace?view=challenges">Қолжетімді тергеуге өту ${icon('arrow')}</a></div>`;return;}
    if(!lab.run){$('#lab-view-content').innerHTML=`<div class="lab-start-panel"><div><p class="labs-eyebrow">ТЕРГЕУ ІСІ · CQ-1042</p><h2>Күдікті хат академияға жетті</h2><p>Сен — кезекші кибертергеушісің. Үш хатты салыстыр, сілтеменің соңғы бағытын тап және қауіптің таралуын тоқтат. Жауапты нұсқадан таңдамайсың: файл, журнал және құрал нәтижелерінен өз қорытындыңды жасайсың.</p><ul><li>1. Хат ID-і мен жіберуші доменін анықта · +60 XP</li><li>2. Соңғы домен мен IP-ді журналдан тап · +80 XP</li><li>3. Карантин, екі бұғаттау және есеп · +110 XP</li></ul><button class="button primary" data-lab-start>Тергеуді бастау ${icon('arrow')}</button><p class="lab-score-note">Нәтиже: 100 ұпайдан әр қате үшін −5, әр жаңа NEXO кеңесі үшін −2. Ең төменгі ұпай — 40. XP өзгермейді.</p></div><img src="${art(lab)}" alt="Күмәнді хатты талдау иллюстрациясы" width="500" height="375"></div>`;return;}
    if(lab.run.finished){$('#lab-view-content').innerHTML=`<div class="lab-finished-panel"><span class="lab-finished-emblem">${icon('shield')}</span><p class="labs-eyebrow">ІС СӘТТІ ЖАБЫЛДЫ</p><h2>Жалған хаттың ізі ашылды!</h2><p>Күмәнді хат карантинде, екі веб-домен бұғатталған, қорытынды есеп сақталған.</p><div class="lab-finished-metrics"><div><strong>${lab.run.score}</strong><small>Нәтиже / 100</small></div><div><strong>3 / 3</strong><small>Кезең аяқталды</small></div><div><strong>250 XP</strong><small>Бір рет есептелді</small></div></div><code class="lab-case-flag">CQ{mail_trace_closed}</code><h3>Сақталған қорытынды</h3><blockquote>${esc(lab.run.state.report)}</blockquote><p>Жіберуші тақырыптары мен журналдар сақталды. Қалыпты хаттар өзгертілген жоқ.</p><div class="lab-finished-actions"><button class="button primary" data-lab-go="leaderboard">Нәтижелер кестесі ${icon('arrow')}</button><a class="button outline" href="/statistics?module=social">Статистика</a><a class="button outline" href="/labs">Барлық зертхана</a></div></div>`;return;}
    const challenge=activeChallenge(),state=lab.run.state,mail=lab.mailbox.find(m=>m.id===selectedMail)||lab.mailbox[0];
    $('#lab-view-content').innerHTML=`<div class="investigation-status"><div>${lab.challenges.map((c,i)=>`<span class="case-step ${lab.run.completed.includes(c.id)?'done':c.id===challenge.id?'current':''}"><b>${lab.run.completed.includes(c.id)?icon('check'):i+1}</b>${c.title}</span>`).join('')}</div><strong>${completed()} / 3</strong></div><div class="investigation-grid"><aside class="case-brief"><p class="labs-eyebrow">АҒЫМДАҒЫ КЕЗЕҢ · +${challenge.xp} XP</p><h2>${challenge.title}</h2><p>${challenge.instruction}</p><div class="case-evidence-count">${icon('layers')} ${completed()} расталған кезең</div><div class="case-nexo-guide"><img src="/static/assets/nexo.webp" alt="" width="64" height="72"><div><strong>NEXO нұсқаулығы</strong><p>Дәлелді қайдан іздеу керегін көрсетемін.</p></div></div><button class="button outline case-hint-button" data-lab-hint="${challenge.id}">${icon('robot')} Кеңес ашу <small>−2 ұпай</small></button>${hintText?`<p class="case-hint" role="status">${esc(hintText)}</p>`:''}<p class="case-score-note">Қате: ${lab.run.mistakes} · Кеңес: ${Object.values(state.hints).reduce((a,b)=>a+b,0)}. Марапат тек расталған кезең үшін беріледі.</p><a class="case-rules-link" href="${labURL(labID,'overview')}" data-lab-view="overview">Іс нұсқаулығын қарау</a></aside><div class="case-workspace"><section class="case-mail"><div class="case-panel-heading"><h3>${icon('mail')} Виртуалды пошта</h3><span>3 хат · оқу көшірмесі</span></div><div class="case-mail-layout"><div class="case-mail-list">${lab.mailbox.map(m=>`<button class="case-mail-item ${mail.id===m.id?'selected':''}" data-mail="${m.id}"><span>${m.id}<time>${m.time}</time></span><strong>${m.subject}</strong><small>${state.quarantined.includes(m.id)?'Карантинде':'Кіріс хаты'}</small></button>`).join('')}</div><article class="case-mail-view"><small>${esc(mail.sender)}</small><h3>${mail.subject}</h3><p>${mail.body}</p>${mail.url?`<code class="case-email-url">${esc(mail.url)}</code><button class="case-copy-link" data-copy-link>Сілтемені талдағышқа көшіру ${icon('arrow')}</button>`:''}<button class="button outline case-header-button" data-headers="${mail.id}">Тақырыптарды талдау</button></article></div></section><section class="case-files"><div class="case-panel-heading"><h3>${icon('book')} Виртуалды іс материалдары</h3><span>${esc(outputLabel)||'Файлды ашып зерттеңіз'}</span></div><div class="case-file-tabs">${lab.virtual_files.map(f=>`<button data-file="${f}" class="${selectedFile===f?'selected':''}">${f}</button>`).join('')}</div><div class="case-file-search"><label for="case-log-search">Ашылған нәтижеден іздеу</label><input id="case-log-search" type="search" placeholder="Домен, IP немесе оқиға…" autocomplete="off"></div><pre class="case-output" id="case-output" tabindex="0" aria-label="Құрал нәтижесі">${output?esc(output):'Файлды немесе хат тақырыптарын ашыңыз. Нәтиже осы жерде көрсетіледі.'}</pre></section><section class="case-tools"><div class="case-panel-heading"><h3>${icon('shield')} Тергеу құралдары</h3><span>Оқшауланған оқу моделі</span></div><form id="case-url-form"><label for="case-url">Сілтеменің бағытын талдау</label><div><input id="case-url" name="url" type="text" placeholder="Хаттағы толық сілтемені енгізіңіз" required autocomplete="off"><button class="button outline" type="submit">Талдау</button></div></form>${challenge.id==='containment'?`<div class="case-containment-tools"><form id="case-quarantine-form"><label for="case-mail-id">Хатты карантинге жіберу</label><div><input id="case-mail-id" name="message_id" placeholder="Хат ID-і" required autocomplete="off"><button class="button outline" type="submit">Оқшаулау</button></div></form><form id="case-block-form"><label for="case-block-domain">Веб-доменді бұғаттау</label><div><input id="case-block-domain" name="domain" placeholder="Домен атауы" required autocomplete="off"><button class="button outline" type="submit">Бұғаттау</button></div></form><div class="case-containment-state"><span>Карантин: ${state.quarantined.length?state.quarantined.map(esc).join(', '):'бос'}</span><span>Бұғатталған: ${state.blocked.length?state.blocked.map(esc).join(', '):'бос'}</span></div></div>`:''}</section><section class="case-findings"><div class="case-panel-heading"><h3>${icon('flag')} Дәлел есебі</h3><span>+${challenge.xp} XP</span></div><form id="lab-findings-form" data-challenge="${challenge.id}">${challenge.id==='headers'?'<label for="finding-mail">Күмәнді хат ID-і</label><input id="finding-mail" name="message_id" required placeholder="Талдаудан алынған ID" autocomplete="off"><label for="finding-sender">From өрісіндегі жіберуші домені</label><input id="finding-sender" name="sender_domain" required placeholder="@ таңбасынан кейінгі домен" autocomplete="off">':challenge.id==='trace'?'<label for="finding-domain">Соңғы қабылдаушы домен</label><input id="finding-domain" name="destination_domain" required placeholder="Бағыттау тізбегінің соңғы домені" autocomplete="off"><label for="finding-ip">Соңғы қабылдаушының IP мекенжайы</label><input id="finding-ip" name="destination_ip" required placeholder="DNS журналындағы address" autocomplete="off">':'<label for="finding-summary">Тергеу қорытындысы</label><textarea id="finding-summary" name="summary" minlength="60" maxlength="5000" required rows="5" placeholder="Жіберуші доменін, соңғы IP-ді және орындалған оқшаулау әрекеттерін дәлелмен сипаттаңыз…"></textarea>'}<button class="button primary" type="submit">Дәлелді тексеру ${icon('arrow')}</button></form>${feedback?`<p class="case-feedback ${feedback.correct?'success':'error'}" role="status">${esc(feedback.message)}</p>`:''}</section></div></div>`;
    const form=$('#lab-findings-form');Object.entries(drafts[challenge.id]||{}).forEach(([name,value])=>{if(form.elements.namedItem(name))form.elements.namedItem(name).value=value;});
    $('#case-log-search').addEventListener('input',e=>{const q=e.target.value.toLowerCase();$('#case-output').textContent=q?output.split('\n').filter(line=>line.toLowerCase().includes(q)).join('\n')||'Сәйкес жол табылмады.':output;});
  }
  async function reloadData(){lab=await api(`/labs/${labID}`);}
  async function ensureTimer(){if(view==='challenges'&&lab.available&&lab.run&&!lab.run.finished&&!sessionID)sessionID=await beginTraining('lab:'+labID,()=>view==='challenges'&&!$('#modal').open);}
  async function go(next){if(next==='challenges'&&[workbenchID,previewRoomID,networkRoomID].includes(labID)){location.assign(labURL(labID,next));return;}const changed=view!==next;snapshotDraft();if(next!=='challenges'&&sessionID){await stopTraining();sessionID=null;}view=next;const url=new URL(location.href);url.searchParams.set('view',view);history.replaceState(null,'',url);feedback='';render();if(changed)reveal([$('#lab-view-content')]);window.dispatchEvent(new Event('cyberquest:nexo-context'));await ensureTimer();}
  async function perform(operation,value){snapshotDraft();const result=await post(`/labs/${labID}/tool`,{operation,value});feedback=result;
    if(result.headers){output=result.headers;outputLabel='Хат тақырыптары · '+result.message_id;}
    if(result.content){selectedFile=result.filename;output=result.content;outputLabel=result.filename;}
    if(result.chain){output=result.chain.map((c,i)=>`${i+1}. ${c.host}\n   ${c.status}${c.destination?' → '+c.destination:''}`).join('\n');outputLabel='Сілтеменің бағыттау тізбегі';}
    await reloadData();render();toast(result.message);
    if(result.correct&&['headers','read_file','analyze_url'].includes(operation))scrollTo('.case-files');
    return result;
  }
  async function guard(operation){if(pending)return;pending=true;try{await operation();}catch(error){toast(error.message);}finally{pending=false;}}
  root.addEventListener('click',event=>{
    const tab=event.target.closest('[data-lab-view]');if(tab){event.preventDefault();guard(()=>go(tab.dataset.labView));return;}
    const next=event.target.closest('[data-lab-go]');if(next){guard(()=>go(next.dataset.labGo));return;}
    if(event.target.closest('[data-lab-start]')){guard(async()=>{lab=await post(`/labs/${labID}/start`);render();await ensureTimer();});return;}
    const mail=event.target.closest('[data-mail]');if(mail){snapshotDraft();selectedMail=mail.dataset.mail;render();return;}
    const headers=event.target.closest('[data-headers]');if(headers){guard(()=>perform('headers',headers.dataset.headers));return;}
    const file=event.target.closest('[data-file]');if(file){guard(()=>perform('read_file',file.dataset.file));return;}
    if(event.target.closest('[data-copy-link]')){const url=lab.mailbox.find(m=>m.id===selectedMail)?.url;if(url){$('#case-url').value=url;$('#case-url').focus();}return;}
    const hint=event.target.closest('[data-lab-hint]');if(hint){guard(async()=>{snapshotDraft();const result=await post(`/labs/${labID}/hint`,{challenge:hint.dataset.labHint});hintText=`${result.level}/3 · ${result.answer}`;await reloadData();render();});}
  });
  root.addEventListener('submit',event=>{
    event.preventDefault();const form=event.target;const values=Object.fromEntries(new FormData(form));
    guard(async()=>{
      if(form.id==='case-url-form')return perform('analyze_url',values.url);
      if(form.id==='case-quarantine-form')return perform('quarantine',values.message_id);
      if(form.id==='case-block-form')return perform('block_domain',values.domain);
      if(form.id==='lab-findings-form'){
        snapshotDraft();const result=await post(`/labs/${labID}/submit`,{challenge:form.dataset.challenge,findings:values,session_id:sessionID});feedback=result;
        if(result.correct){hintText='';output='';if(result.xp)toast(`Кезең аяқталды! +${result.xp} XP`);await refresh();announceProgress();}
        await reloadData();if(lab.run.finished&&sessionID){await stopTraining();sessionID=null;}render();if(result.correct)scrollTo(lab.run.finished?'.lab-finished-panel':'.case-brief');
      }
    });
  });
  await reloadData();if(!['overview','challenges','leaderboard'].includes(view))view='overview';render();await ensureTimer();
}
