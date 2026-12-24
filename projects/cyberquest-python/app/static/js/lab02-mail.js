const endpoint='/labs/password-forge/cases/mail';
const folders=[
  ['inbox','mail','Кіріс хаттар'],['starred','star','Маңызды'],
  ['sent','send','Жіберілген'],['draft','folder','Жоба'],
  ['quarantine','alert','Спам'],['trash','trash','Қоқыс'],['archive','archive','Мұрағат']
];
const sources=[
  ['from','mail','From','From адресін тексеру'],
  ['reply_to','reply','Reply-To','Reply-To адресін салыстыру'],
  ['link','link','Сілтеме','Сілтеме доменін талдау']
];
const shapes={
  archive:'<path d="M2 3h20v5H2zm2 5v13h16V8m-11 4h6"/>',
  reply:'<path d="m10 4-8 7 8 7v-5c5 0 8 1 12 6-1-8-5-11-12-11z"/>',
  link:'<path d="m10 7 4-4a4 4 0 0 1 6 6l-4 4m-2 4-4 4a4 4 0 0 1-6-6l4-4m0 6 8-8"/>',
  scan:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M2 12h20"/><circle cx="12" cy="12" r="4"/>',
  chevronLeft:'<path d="m15 5-7 7 7 7"/>',
  expand:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
  server:'<path d="m12 2 10 5-10 5L2 7Zm-10 5v5l10 5 10-5V7M2 12v5l10 5 10-5v-5M12 12v10"/>',
  pencil:'<path d="m4 16-1 5 5-1L20 8l-4-4ZM14 6l4 4"/>',
  send:'<path d="m22 2-7 20-4-9-9-4Zm0 0L11 13"/>',
  alert:'<path d="m12 2 10 18H2Zm0 6v5m0 3h.01"/>',
  trash:'<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 9v8m4-8v8"/>',
  balance:'<path d="M12 2v20m-5 0h10M2 7h20M6 7l-4 9h8L6 7zm12 0-4 9h8l-4-9z"/>',
  open:'<path d="M13 3h8v8m0-8-9 9m8 1v8H3V4h8"/>',
  dots:'<circle cx="5" cy="12" r=".9"/><circle cx="12" cy="12" r=".9"/><circle cx="19" cy="12" r=".9"/>',
  graduation:'<path d="m12 3 11 5-11 5L1 8zm-7 7v7q7 5 14 0v-7m4-2v7"/>',
  gem:'<path d="m12 2 9 10-9 10-9-10zm0 0 4 10-4 10M3 12h18"/>'
};

export const getMailCase=api=>api(endpoint);

export function createMailCase({api,icon,escapeHTML:esc,onBoard,onProgress}){
  const glyph=name=>shapes[name]?`<i aria-hidden="true"><svg viewBox="0 0 24 24">${shapes[name]}</svg></i>`:icon(name);
  const element=document.createElement('section');
  element.className='cqm';
  element.hidden=true;
  element.setAttribute('aria-labelledby','cqm-title');
  element.innerHTML=`
    <header class="cqm-system">
      <button type="button" data-local="back">${glyph('arrow')} Тапсырмаларға қайту</button>
      <span>${glyph('shield')} <b>CyberQuest OS</b><strong>LAB–02</strong></span>
      <div><button type="button" class="cqm-system-bell" data-action="notifications" aria-label="Хабарландырулар">${glyph('bell')}</button>
      <span class="cqm-local">${glyph('monitor')} Жергілікті симуляция</span></div>
    </header>
    <div class="cqm-page">
      <header class="cqm-title">
        <div class="cqm-hero-art" aria-hidden="true"></div>
        <div class="cqm-hero-copy">
          <p class="cqm-lab-label"><b>LAB–02</b><span>Құпиясөздер және аутентификация</span></p>
          <div class="cqm-title-heading"><h1 id="cqm-title" tabindex="-1">Пошта қауіпсіздігі</h1><span>Орта деңгей ${glyph('chart')}</span></div>
          <p>Аккаунтты қалпына келтіру туралы хатты зертте.</p>
          <ol class="cqm-steps" aria-label="Зерттеу кезеңдері"></ol>
        </div>
        <aside class="cqm-hero-nexo">
          <img src="/static/assets/nexo.webp" alt="" width="146" height="176">
          <div><h2>NEXO</h2><p>Кибер-ассистент</p><button type="button" class="cqm-glow-button" data-local="hint" aria-controls="cqm-tip" aria-expanded="false">Кеңес сұрау ${glyph('open')}</button></div>
        </aside>
      </header>
      <p class="cqm-alert" role="status" hidden></p>
      <p id="cqm-tip" class="cqm-alert" hidden></p>
      <div class="cqm-workspace">
        <section class="cqm-mail" aria-label="Пошта қолданбасы" data-layout="split">
          <nav class="cqm-folders" aria-label="Пошта папкалары">
            <h2><span>${glyph('mail')}</span> CyberQuest Mail</h2>
            <button type="button" class="cqm-glow-button" data-local="compose">${glyph('pencil')} Хат жазу</button>
            <div class="cqm-folder-items"></div>
            <div class="cqm-mail-art" aria-hidden="true"></div>
          </nav>
          <section class="cqm-inbox" aria-label="Хаттар тізімі">
            <div class="cqm-search"><label>${glyph('search')}<input type="search" placeholder="Поштаны іздеу..." aria-label="Хаттарды іздеу"></label>
              <button type="button" data-local="filters" title="Іздеу сүзгісі" aria-label="Іздеу сүзгісі" aria-pressed="false">${glyph('sliders')}</button>
            </div>
            <div class="cqm-inbox-content"></div>
          </section>
          <article class="cqm-reader" aria-label="Ашылған хат"></article>
        </section>
        <aside class="cqm-forensics" aria-labelledby="cqm-forensics-title">
          <div class="cqm-analysis"></div>
        </aside>
      </div>
      <footer class="cqm-footer"></footer>
    </div>
    <dialog class="cqm-compose" aria-labelledby="cqm-compose-title"></dialog>`;
  const $=selector=>element.querySelector(selector);
  let payload, selected, request;
  let folder='inbox', filter='all', query='', record='';
  let scanning=false, headersOpen=false, showTools=false, showNode=false, showDecision=false, expanded=false;
  let focusedNode='from', note='', sequence=0;
  const entry=id=>payload.state.messages?.[id]??{};
  const active=()=>messages().find(mail=>mail.id===selected);
  const directory=id=>payload.directory.find(item=>item.id===id);
  const domainLabel=value=>esc(value).replaceAll('.','.<wbr>');

  function messages(){
    const state=payload.state;
    const outgoing=(item,kind,id)=>({id,kind,name:payload.recipients[item.recipient]??'Алушы таңдалмаған',
      subject:item.subject||'Тақырыпсыз хат', body:[item.body], preview:item.body, time:'', date:'', color:'violet'});
    return [...payload.mailbox,
      ...((state.sent??[]).map(item=>outgoing(item,'sent',item.id))),
      ...(state.draft?[outgoing(state.draft,'draft','DRAFT')]:[])];
  }

  function inFolder(mail,location){
    if(mail.kind)return location===mail.kind;
    const state=entry(mail.id);
    if(location==='quarantine')return state.reported;
    if(location==='trash')return state.trashed&&!state.reported;
    if(state.reported||state.trashed)return false;
    if(location==='archive')return state.archived;
    if(location==='starred')return state.starred;
    return location==='inbox'&&!state.archived;
  }

  function visible(){
    const term=query.trim().toLocaleLowerCase('kk-KZ');
    return messages().filter(mail=>inFolder(mail,folder)&&
      (filter==='all'||(filter==='unread'?!mail.kind&&!entry(mail.id).read:entry(mail.id).starred))&&
      [mail.name,mail.from,mail.subject,mail.preview].some(value=>value?.toLocaleLowerCase('kk-KZ').includes(term)));
  }

  function alert(text,error=false){
    const bar=$('.cqm-alert[role="status"]');
    bar.textContent=text;
    bar.hidden=!text;
    bar.classList.toggle('is-error',error);
  }

  function renderHeader(){
    const stage=payload.progress<50?1:payload.progress<90?2:3;
    $('.cqm-steps').innerHTML=['Хатты аш','Дәлел жина','Шешім қабылда'].map((name,i)=>{
      const done=payload.completed||i+1<stage;
      return `<li class="${done?'is-done':''}" ${!done&&i+1===stage?'aria-current="step"':''}><span>${done?glyph('check'):'0'+(i+1)}</span><b>${name}</b></li>`;
    }).join('');
    const total=payload.lab_completed??Number(payload.completed);
    $('.cqm-footer').innerHTML=`<section class="cqm-progress"><strong>LAB-02 прогресі</strong>
      <progress max="3" value="${total}" aria-label="LAB-02 прогресі"></progress><b>${total} / 3</b></section>
      <section class="cqm-rewards" aria-label="Күтілетін сыйақы"><strong>Күтілетін сыйақы</strong>
        <span><i class="cqm-reward-xp">XP</i> +150</span><span>${glyph('star')} +1 жетістік</span>
        <span title="Жоспарланған CQ сыйақысы">${glyph('gem')} +50 CQ</span></section>
      <div class="cqm-wave" aria-hidden="true"><span></span></div>`;
  }

  function avatar(mail){
    const decoration={'CQ-2196':'graduation','CQ-2178':'book','CQ-2191':'robot'}[mail.id];
    return `<span class="cqm-avatar cqm-avatar--${mail.color}">${decoration?glyph(decoration):esc(mail.name[0])}</span>`;
  }

  function renderList(){
    const scroll=$('.cqm-messages')?.scrollTop??0;
    const mailbox=messages();
    const unread=mailbox.filter(mail=>!mail.kind&&inFolder(mail,folder)&&!entry(mail.id).read).length;
    $('.cqm-folder-items').innerHTML=folders.map(([id,symbol,label])=>{
      const count=mailbox.filter(mail=>inFolder(mail,id)&&(id!=='inbox'||!entry(mail.id).read)).length;
      return `<button type="button" data-folder="${id}" aria-pressed="${id===folder}">${glyph(symbol)}<span>${label}</span>${count?`<small>${count}</small>`:''}</button>`;
    }).join('');
    const tabs=[['all','Барлық хаттар'],['unread',`Оқылмаған (${unread})`],['starred','Белгіленген']];
    $('.cqm-inbox-content').innerHTML=`<div class="cqm-list-tabs" role="group" aria-label="Хаттарды сүзу">${tabs.map(([id,label])=>
      `<button type="button" data-filter="${id}" aria-pressed="${id===filter}">${label}</button>`).join('')}</div>
      <div class="cqm-messages">${visible().map(mail=>{
        const state=entry(mail.id);
        return `<div class="cqm-mail-row" ${mail.id===selected?'data-selected':''}>
          <button type="button" data-mail="${mail.id}" class="cqm-message" aria-pressed="${mail.id===selected}">
            ${avatar(mail)}<span class="cqm-row-copy"><b>${esc(mail.name)}</b><strong>${esc(mail.subject)}</strong><small>${esc(mail.preview)}</small></span>
            <time>${mail.date==='Бүгін'?mail.time:mail.date}</time>
          </button>
          ${mail.kind?'':`<button type="button" class="cqm-row-star" data-star-mail="${mail.id}" aria-pressed="${Boolean(state.starred)}"
            aria-label="${esc(mail.subject)}: маңызды белгісі">${glyph('star')}</button>`}
        </div>`;
      }).join('')||'<p class="cqm-empty">Хат табылмады.</p>'}</div>`;
    $('.cqm-messages').scrollTop=scroll;
    $('.cqm-mail').dataset.layout=expanded?'reader':'split';
    $('[data-local="filters"]').setAttribute('aria-pressed',String(filter!=='all'));
  }

  function action(id,label,symbol,value='',pressed=false){
    return `<button type="button" class="cqm-icon-action" data-action-mail="${id}" data-value="${value}" aria-pressed="${pressed}" title="${label}" aria-label="${label}">${glyph(symbol)}</button>`;
  }

  function selectedExample(mail){
    return mail.id===payload.sample?.id?payload.sample:null;
  }

  function renderReader(){
    const mail=active();
    const host=$('.cqm-reader');
    const returnIcon=`<button type="button" class="cqm-icon-action" data-local="mail-list" aria-label="Хаттар тізіміне қайту">${glyph('arrow')}</button>`;
    if(!mail){
      host.innerHTML=`<div class="cqm-reader-bar">${returnIcon}</div><p class="cqm-empty">Хаттар тізімінен бір хатты таңда.</p>`;
      return;
    }
    const state=entry(mail.id);
    const examples=selectedExample(mail);
    const location=folders.find(([id])=>id===folder)[2];
    const list=visible();
    const pos=list.findIndex(item=>item.id===mail.id);
    const destination=state.destination?state.destination.host+state.destination.path:examples?.link;
    const controls=mail.kind==='draft'?`<button type="button" class="cqm-glow-button" data-local="compose">${glyph('pencil')} Жобаны өңдеу</button>
      <button type="button" class="cqm-icon-action" data-local="discard" aria-label="Жобаны өшіру">${glyph('trash')}</button>`:mail.kind?'':`
      ${state.reported?'':action('archive',state.archived?'Кіріс хаттарға қайтару':'Мұрағатқа жылжыту','archive',state.archived?'off':'on')}
      ${state.reported?'':action('trash',state.trashed?'Қоқыстан қалпына келтіру':'Қоқысқа жылжыту','trash',state.trashed?'off':'on')}
      ${action('read',state.read?'Оқылмаған деп белгілеу':'Оқылды деп белгілеу','mail',state.read?'unread':'read')}
      ${action('star',state.starred?'Белгіні алып тастау':'Маңызды деп белгілеу','star',state.starred?'off':'on',Boolean(state.starred))}
      <details class="cqm-more"><summary aria-label="Қосымша әрекеттер">${glyph('dots')}</summary><div>
        <button type="button" data-local="headers">Хат тақырыптарын ашу</button>
        <button type="button" data-mail="${list[pos-1]?.id??''}" ${pos>0?'':'disabled'}>Алдыңғы хат</button>
        <button type="button" data-mail="${list[pos+1]?.id??''}" ${pos>=0&&list[pos+1]?'':'disabled'}>Келесі хат</button>
      </div></details>`;
    host.innerHTML=`<div class="cqm-reader-bar"><div>${returnIcon}${controls}</div>
      <button type="button" class="cqm-icon-action" data-local="expand" aria-pressed="${expanded}" title="Оқу аймағын кеңейту" aria-label="Оқу аймағын кеңейту">${glyph('expand')}</button></div>
      <div class="cqm-letter">
        <div class="cqm-letter-head"><h2 tabindex="-1">${esc(mail.subject)}</h2><span>${location}</span></div>
        <div class="cqm-sender">${avatar(mail)}
          ${mail.kind?`<div><b>Кімге: ${esc(mail.name)}</b></div>`:`<div><b>${esc(mail.name)}</b><span>&lt;${mail.from}&gt;</span>
            <button type="button" data-local="headers" class="cqm-header-trigger" aria-label="Хат тақырыптары" aria-expanded="${headersOpen}">Кімге: Оқу аккаунты ${glyph('chevron')}</button></div>`}
          <time>${mail.time?mail.date+', '+mail.time:''}</time></div>
        ${headersOpen&&state.headers?`<dl class="cqm-headers"><div><dt>From</dt><dd>${state.headers.from}</dd></div><div><dt>Reply-To</dt><dd>${state.headers.reply_to}</dd></div></dl>`:''}
        <div class="cqm-letter-body">
          ${examples?'<div class="cqm-campus"><span><b>Campus Academy</b><small>Оқу порталы</small></span></div>':''}
          ${mail.body.map(line=>`<p>${esc(line)}</p>`).join('')}
          ${mail.link_label?`<button type="button" class="cqm-glow-button cqm-letter-link" data-action-mail="destination">${glyph(examples?'calendar':'link')} ${mail.link_label}</button>`:''}
          ${destination?`<button type="button" class="cqm-destination" data-local="destination-detail">${glyph('link')}<span>Сілтеменің нақты бағыты<code>${destination}</code></span>${glyph('open')}</button>`:''}
        </div>
        <div class="cqm-letter-foot"><span>Хат ID: <code>${mail.id}</code></span>
          ${mail.size_kb?`<span>Көлемі: ${mail.size_kb} КБ</span>`:''}${state.reported?`<span>${glyph('shield')} Карантинде</span>`:''}</div>
      </div>`;
  }

  function observed(state,key){
    if(key==='from')return state.headers?.from;
    if(key==='reply_to')return state.headers?.reply_to;
    return state.destination?.host;
  }

  const tone=matched=>matched===true?'is-match':matched===false?'is-mismatch':'';

  function renderAnalysis(){
    const mail=active();
    const eligible=Boolean(mail&&!mail.kind);
    const state=eligible?entry(mail.id):{};
    const example=eligible?selectedExample(mail):null;
    const trusted=directory(record||example?.record);
    const compared=Boolean(record&&state.record===record);
    const sampleView=Boolean(example&&trusted?.id===example.record&&!compared);
    const pins=compared?state.pins??[]:[];
    const comparison=compared?state.matches:sampleView?example.matches:{};
    const sourceValue=key=>observed(state,key)??(sampleView?example[key]?.split('/')[0]:null);
    const [key,,title]=sources.find(([id])=>id===focusedNode);
    const report=state.reported?payload.state.report:null;
    $('#cqm-tip').textContent=payload.completed?'Күмәнді хатқа жауап бермей, аккаунт күйін ресми порталдан тексеріңіз.':
      'From, Reply-To және сілтеменің нақты бағытын ашып, ресми анықтамалықтағы домендермен салыстырыңыз.';
    $('.cqm-analysis').innerHTML=`<section class="cqm-forensics-map">
      <header class="cqm-forensics-head"><span>${glyph('scan')}</span><div><h2 id="cqm-forensics-title" tabindex="-1">DOMAIN FORENSICS</h2><p>Домендерді терең талдау</p></div>
        <button type="button" class="cqm-glow-button cqm-nexo" data-local="hint" aria-expanded="${!$('#cqm-tip').hidden}" aria-controls="cqm-tip">${glyph('robot')} NEXO</button></header>
      <div class="cqm-graph ${scanning?'is-scanning':''}" aria-label="Домендер картасы">
        <button type="button" class="cqm-anchor" data-local="tools" aria-expanded="${showTools}" ${eligible?'':'disabled'}>${glyph('shield')}<span><b>Ресми домен</b><small>${trusted?.link??'Анықтамалықты ашу'}</small></span></button>
        <div class="cqm-hub" aria-hidden="true">${glyph('server')}</div>
        <div class="cqm-nodes">${sources.map(([id,symbol,name])=>`<button type="button" class="cqm-node cqm-signal ${tone(comparison[id])}"
          data-node="${id}" aria-pressed="${showNode&&focusedNode===id}">
          ${glyph(symbol)}<strong>${name}</strong><small title="${esc(sourceValue(id)??'')}">${esc(sourceValue(id)??'Дерек ашылмаған')}</small>
          <span>${comparison[id]===true?glyph('check')+' Сәйкес':comparison[id]===false?glyph('alert')+' Сәйкес емес':'Күтілуде'}</span></button>`).join('')}</div>
        ${scanning?'<div class="cqm-scan-line" aria-hidden="true"></div>':''}
      </div>
      ${showTools?`<div class="cqm-tools"><label for="cqm-directory">Ресми анықтамалық</label><select id="cqm-directory" ${state.reported?'disabled':''}><option value="">Жазбаны таңда</option>
        ${payload.directory.map(item=>`<option value="${item.id}" ${item.id===record?'selected':''}>${item.name}</option>`).join('')}</select>
        <button type="button" class="cqm-glow-button cqm-scan" data-action-mail="scan" ${state.reported||scanning?'disabled':''}>${glyph('scan')} Домендерді салыстыру</button></div>`:''}
      ${showNode?`<dl id="cqm-node-details" class="cqm-inspector" aria-label="${title} дерегі"><div><dt>${title} · Хаттағы дерек</dt><dd>${domainLabel(sourceValue(key)??'Ашылмаған')}</dd></div>
        <div><dt>Ресми домен</dt><dd>${domainLabel(trusted?.[key]??'—')}</dd></div></dl>`:''}
    </section>
    <section class="cqm-evidence" aria-label="Дәлелдер">
      <header><h3>${glyph('mail')} Дәлелдер</h3><strong>${pins.length} / 3</strong></header>
      <div class="cqm-rail">${sources.map(([id,symbol,,label])=>`<button type="button" data-evidence="${id}" aria-pressed="${pins.includes(id)}" ${state.reported?'disabled':''}>
        <span class="cqm-check">${pins.includes(id)?glyph('check'):''}</span><span class="cqm-evidence-icon">${glyph(symbol)}</span><span>${label}</span></button>`).join('')}</div>
      ${report?`<div class="cqm-result"><strong>${glyph('check')} Жағдаят аяқталды</strong><p>Есеп пен дәлелдер сақталды. Хат карантинде.</p><p>${esc(report.reason)}</p></div>`:
      `<button type="button" class="cqm-glow-button cqm-next" data-local="decision" ${eligible?'':'disabled'}>${glyph('balance')} Шешім қабылдау ${glyph('arrow')}</button>`}
      ${showDecision&&!report?`<div class="cqm-decision">
        ${pins.length<3?'<p>Шешімге дейін үш дәлелді бекітіңіз.</p>':!state.verified?
          `<button type="button" class="cqm-glow-button" data-action-mail="verify">${glyph('shield')} Ресми порталдан тексеру</button>`:
          `<p class="cqm-portal">${state.portal_result}</p><form class="cqm-report"><label for="cqm-reason">Қорытынды есеп</label>
            <textarea id="cqm-reason" rows="3" maxlength="1000" minlength="20" required placeholder="Байқаған сәйкессіздіктерді жазыңыз">${esc(note)}</textarea>
            <button type="submit" class="cqm-glow-button">${glyph('flag')} Хабарлау және оқшаулау</button></form>`}
        </div>`:''}
    </section>`;
  }

  function render(){
    renderHeader();
    renderList();
    renderReader();
    renderAnalysis();
  }

  function select(id){
    selected=id;
    record=id?entry(id).record??'':'';
    headersOpen=Boolean(id&&entry(id).headers);
    showNode=showTools=showDecision=false;
    focusedNode='from';
    note='';
  }

  function switchFolder(value){
    folder=value;
    filter='all';
    query='';
    expanded=false;
    $('.cqm-search input').value='';
    select(visible()[0]?.id);
  }

  async function update(operation,onDone,{scan=false,focus}={}){
    if(request||!payload)return;
    const opened=sequence;
    alert('');
    scanning=scan;
    if(scan)renderAnalysis();
    try{
      const motion=scan&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&document.documentElement.dataset.cqAnimations!=='off';
      request=Promise.all([operation(),motion?new Promise(resolve=>setTimeout(resolve,500)):null]);
      const [next]=await request;
      onProgress(next);
      if(opened!==sequence)return;
      payload={...payload,...next};
      onDone?.();
    }catch(error){
      if(opened===sequence){
        alert(error.message,true);
        $('.cqm-alert[role="status"]').scrollIntoView({block:'nearest'});
      }
    }finally{
      scanning=false;
      request=null;
      if(opened===sequence){
        render();
        if(focus)$(focus)?.focus({preventScroll:true});
      }
    }
  }

  function perform(action,value='',id=selected){
    if(!id?.startsWith('CQ-'))return;
    return update(()=>api(endpoint,{action,value,message_id:id,reason:action==='report'?note:''}),()=>{
      if(action==='headers')headersOpen=true;
      if(action==='report'){
        switchFolder('quarantine');
        select(id);
      }
      if((action==='trash'||action==='archive'||action==='star')&&selected===id&&!inFolder(active(),folder))select(visible()[0]?.id);
    },{scan:action==='scan',focus:action==='pin'?`[data-evidence="${value}"]`:action==='headers'?'.cqm-header-trigger':null});
  }

  function compose(){
    const dialog=$('.cqm-compose');
    const draft=payload.state.draft??{};
    dialog.innerHTML=`<form><h2 id="cqm-compose-title">Жаңа хат</h2><p>Жергілікті оқу поштасы</p>
      <label>Алушы<select name="recipient"><option value="">Алушыны таңда</option>
        ${Object.entries(payload.recipients).map(([id,name])=>`<option value="${id}" ${draft.recipient===id?'selected':''}>${esc(name)}</option>`).join('')}</select></label>
      <label>Тақырып<input name="subject" maxlength="120" value="${esc(draft.subject??'')}"></label>
      <label>Мәтін<textarea name="body" maxlength="1000" rows="5">${esc(draft.body??'')}</textarea></label>
      <footer><button type="button" data-local="close-compose">Жабу</button><button type="submit" name="action" value="save">Жобаға сақтау</button>
        <button type="submit" name="action" value="send" class="cqm-glow-button">${glyph('send')} Симуляцияда жіберу</button></footer>
      <p class="cqm-compose-status" role="status"></p></form>`;
    dialog.showModal();
  }

  function openNode(key){
    focusedNode=key;
    showNode=true;
    renderAnalysis();
    $(`[data-node="${key}"]`)?.focus({preventScroll:true});
  }

  element.addEventListener('input',event=>{
    if(!payload)return;
    if(event.target.matches('.cqm-search input')){query=event.target.value;expanded=false;renderList();}
    if(event.target.id==='cqm-reason')note=event.target.value;
  });
  element.addEventListener('change',event=>{
    if(event.target.id==='cqm-directory'){
      record=event.target.value;
      renderAnalysis();
      $('#cqm-directory').focus({preventScroll:true});
    }
  });
  element.addEventListener('submit',async event=>{
    event.preventDefault();
    if(event.target.matches('.cqm-report')){perform('report');return;}
    if(!event.target.closest('.cqm-compose')||request)return;
    const fields=Object.fromEntries(new FormData(event.target));
    const action=event.submitter?.value??'save';
    request=api(endpoint+'/outbox',{...fields,action});
    try{
      const next=await request;
      payload={...payload,...next};
      $('.cqm-compose').close();
      switchFolder(action==='send'?'sent':'draft');
      render();
    }catch(error){$('.cqm-compose-status').textContent=error.message;}
    finally{request=null;}
  });
  element.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    const {local,folder:place,mail,starMail,filter:filterId,actionMail,value,node,evidence}=button.dataset;
    if(local==='back'){onBoard();return;}
    if(local==='retry'){open();return;}
    if(local==='close-compose'){$('.cqm-compose').close();return;}
    if(!payload||request)return;
    if(place){
      switchFolder(place);render();
      $(`[data-folder="${place}"]`)?.focus({preventScroll:true});return;
    }
    if(filterId||local==='filters'){
      filter=filterId??(filter==='unread'?'all':'unread');renderList();return;
    }
    if(mail){
      select(mail);render();
      if(matchMedia('(max-width: 720px)').matches)$('.cqm-reader').scrollIntoView({block:'start'});
      if(mail.startsWith('CQ-')&&!entry(mail).read)perform('read','read');
      return;
    }
    if(starMail){perform('star',entry(starMail).starred?'off':'on',starMail);return;}
    if(actionMail){perform(actionMail,actionMail==='scan'?record:value);return;}
    if(node){openNode(node);return;}
    if(evidence){
      const state=entry(selected);
      if(record&&state.record===record)perform('pin',evidence);
      else{
        focusedNode=evidence;showNode=showTools=true;renderAnalysis();
        alert('Дәлелді бекітпес бұрын хат тақырыптары мен сілтемені ашып, ресми домендермен салыстырыңыз.');
      }
      return;
    }
    if(local==='compose'){compose();return;}
    if(local==='discard'){
      update(()=>api(endpoint+'/outbox',{action:'discard'}),()=>switchFolder('draft'));return;
    }
    if(local==='hint'){
      const tip=$('#cqm-tip');
      tip.hidden=!tip.hidden;
      element.querySelectorAll('[data-local="hint"]').forEach(control=>control.setAttribute('aria-expanded',String(!tip.hidden)));
      if(!tip.hidden)tip.scrollIntoView({block:'nearest'});
      return;
    }
    if(local==='headers'){
      const state=entry(selected);
      if(state.headers){headersOpen=!headersOpen;renderReader();$('.cqm-header-trigger')?.focus({preventScroll:true});}
      else perform('headers');
      return;
    }
    if(local==='destination-detail'){openNode('link');$('.cqm-forensics').scrollIntoView({block:'nearest'});return;}
    if(local==='tools'){
      showTools=!showTools;renderAnalysis();(showTools?$('#cqm-directory'):$('[data-local="tools"]'))?.focus({preventScroll:true});
      return;
    }
    if(local==='decision'){
      showDecision=!showDecision;renderAnalysis();
      if(showDecision)($('.cqm-decision textarea')??$('.cqm-decision button'))?.focus({preventScroll:true});
      $('.cqm-decision')?.scrollIntoView({block:'nearest'});
      return;
    }
    if(local==='expand'||local==='mail-list'){
      expanded=local==='expand'?!expanded:false;
      renderList();renderReader();
      if(local==='mail-list')$('[data-mail]')?.focus({preventScroll:true});
    }
  });

  async function open(){
    const instance=++sequence;
    element.hidden=false;
    $('#cqm-title').focus({preventScroll:true});
    alert('Пошта жүктелуде…');
    try{
      await request?.catch(()=>{});
      const result=await getMailCase(api);
      if(sequence!==instance)return;
      payload=result;
      switchFolder(payload.completed?'quarantine':'inbox');
      if(!payload.completed){
        const recent=visible().find(item=>entry(item.id).record);
        if(recent)select(recent.id);
      }
      alert('');
      render();
      onProgress(payload);
    }catch(error){
      if(sequence!==instance)return;
      alert(error.message,true);
      $('.cqm-alert[role="status"]').insertAdjacentHTML('beforeend',' <button type="button" data-local="retry">Қайта жүктеу</button>');
    }
  }

  return {element,open,close(){
    sequence++;
    element.hidden=true;
    $('#cqm-tip').hidden=true;
    const dialog=$('.cqm-compose');
    if(dialog.open)dialog.close();
  }};
}
