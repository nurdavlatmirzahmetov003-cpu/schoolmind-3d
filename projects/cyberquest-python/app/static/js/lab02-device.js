const API = '/labs/password-forge/cases/device';
const steps = ['Кіру журналын талдау', 'Сеансты тексеру', 'Аккаунтты қорғау'];
const extras = {
  laptop:'<path d="M4 4h16v12H4zM4 16l-2 3h20l-2-3"/>',
  phone:'<rect x="6.5" y="2" width="11" height="20" rx="2"/><path d="M10 18h4"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
  alert:'<path d="m12 3 10 17H2Zm0 6v4m0 3h.01"/>',
  open:'<path d="M13 3h8v8m0-8-9 9m8 1v8H3V4h8"/>',
  dots:'<circle cx="5" cy="12" r=".9"/><circle cx="12" cy="12" r=".9"/><circle cx="19" cy="12" r=".9"/>',
  balance:'<path d="M12 2v19m-4 0h8M3 6h18M6 6l-4 9h8L6 6zm12 0-4 9h8l-4-9z"/>',
  compare:'<path d="M3 7h18m-5-4 5 4-5 4M21 17H3m5-4-5 4 5 4"/>',
  shield:'<path d="m12 2 9 4-2 9q-2 5-7 7-5-2-7-7L3 6Zm-4 10 3 3 5-6"/>'
};
const noticeFields = [
  ['phone','Құрылғы','device'],['globe','Браузер','browser'],['pin','Орын','city'],['clock','Уақыт','time']
];
const sessionBadges = {
  current:['check','Ағымдағы сеанс'],
  unknown:['alert','Белгісіз құрылғы'],
  trusted:['check','Таныс құрылғы']
};

export const getDeviceCase = api => api(API);

export function createDeviceCase({api,icon,escapeHTML:esc,onBoard,onRoom,onProgress}){
  const glyph = name => extras[name] ?
    `<i aria-hidden="true"><svg viewBox="0 0 24 24">${extras[name]}</svg></i>` : icon(name);
  const root = document.createElement('section');
  root.className='cqd';
  root.hidden=true;
  root.setAttribute('aria-labelledby','cqd-title');
  root.innerHTML=`
    <header class="cqd-top">
      <button type="button" data-local="board" class="cqd-brand" aria-label="CyberQuest OS · Тапсырмаларға қайту">
        ${glyph('shield')} <strong>CyberQuest OS</strong><span>LAB–02</span>
      </button>
      <button type="button" data-local="room" class="cqd-back">${glyph('arrow')} Бөлмеге қайту</button>
    </header>
    <div class="cqd-page">
      <header class="cqd-hero">
        <div class="cqd-hero-art" aria-hidden="true"><span>Жаңа кіру<br>(бөтен құрылғы?)</span></div>
        <div class="cqd-hero-copy">
          <span class="cqd-level">LAB–02 · ОРТА ДЕҢГЕЙ</span>
          <h1 id="cqd-title" tabindex="-1">Бөтен құрылғыдан кіру</h1>
          <p>Кіру журналын талдап, күмәнді сеанстың сіздікі екенін анықтаңыз.</p>
          <ol class="cqd-steps" aria-label="Тергеу кезеңдері"></ol>
        </div>
        <aside class="cqd-coach">
          <img src="/static/assets/nexo.webp" alt="" width="126" height="150">
          <div><h2>NEXO</h2><button type="button" data-local="hint" aria-expanded="false" aria-controls="cqd-hint">Кеңес сұрау <span aria-hidden="true">↗</span></button></div>
        </aside>
      </header>
      <p id="cqd-hint" class="cqd-banner" hidden></p>
      <p class="cqd-notice cqd-banner" role="status" aria-live="polite" hidden></p>
      <div class="cqd-work"></div>
      <div class="cqd-lower"></div>
    </div>`;
  const $ = selector => root.querySelector(selector);
  let data, request;
  let viewId=0;
  let range='seven', highlighted='', detail='';
  let hypothesis='', reason='', decision='', plan='';

  function hint(){
    return [
      'Хабарламадағы құрылғыны, уақытты және қаланы бір журнал жазбасымен салыстырыңыз. Қаланың өзі құрылғының кімге тиесілі екенін дәлелдемейді.',
      'Сеанстың соңғы белсенділігін қарап, құрылғыны сенімді құрылғылар тізімімен салыстырыңыз.',
      'Тек расталған бөтен сеансты жабыңыз. Бір сервистегі құпиясөз тараса, екіншісі қорғалған болып қалуы керек.'
    ][(data?.state.stage??1)-1];
  }

  function notice(message,error=false){
    const target=$('.cqd-notice');
    target.textContent=message;
    target.hidden=!message;
    target.classList.toggle('is-error',error);
  }

  function displayClient(item){
    return item.system&&item.browser?item.system+' · '+item.browser:item.client;
  }

  function notification(state,alert){
    const [device,browser]=alert.client.split(' · ');
    const fields={...alert,device:alert.device??device,browser:alert.browser??browser};
    return `<article class="cqd-panel cqd-alert" aria-labelledby="cqd-alert-title">
      <h2 id="cqd-alert-title">${glyph('bell')} Қауіпсіздік хабарламасы</h2>
      <div class="cqd-alert-card">
        <h3>${glyph('alert')} Жаңа құрылғыдан кіру анықталды</h3>
        <dl>${noticeFields.map(([symbol,label,key])=>`<div>${glyph(symbol)}<div><dt>${label}:</dt><dd>${key==='time'?'Бүгін, ':''}${fields[key]}${key==='city'?', Қазақстан':''}</dd>${key==='device'?'<small>(белгісіз модель)</small>':''}</div></div>`).join('')}</dl>
        <p>${glyph('info')} <span>Егер бұл сіз болмасаңыз, сеансты дереу тексеріп, аккаунтыңызды қорғаңыз.</span></p>
        <button type="button" class="cqd-button" ${state.stage===1?'data-do="pin_alert"':'data-local="journal"'}>Кіру журналын ашу ${glyph(state.alert_pinned?'check':'open')}</button>
      </div>
    </article>`;
  }

  function deviceArt(item){
    return `<span class="cqd-device-art cqd-art-${item.kind}" aria-hidden="true"></span>`;
  }

  function sessionRow(state,item){
    const tone=item.recognition??(item.id==='laptop'?'current':item.id==='android'?'unknown':'trusted');
    const [badge,label]=sessionBadges[tone];
    const action=state.stage===1?'pin_entry':'inspect';
    const matched=(state.stage===1?state.entry:state.inspected)===item.id;
    const isClosed=state.revoked&&state.inspected===item.id;
    return `<li class="cqd-device-row cqd-tone-${tone} ${matched?'is-selected':''} ${highlighted===item.id?'is-located':''}">
      <div class="cqd-device-main">
        <button type="button" class="cqd-device-button" data-do="${action}" data-value="${item.id}" aria-pressed="${matched}" aria-label="${item.name} · ${item.city}, ${item.time}">
          ${deviceArt(item)}
          <span class="cqd-device-text"><strong>${item.name}</strong><small>${displayClient(item)}</small>
            <span class="cqd-device-meta"><span>${glyph('pin')} ${item.city}, Қазақстан</span><span>${glyph('clock')} ${item.day}, ${item.time}</span></span>
          </span>
        </button>
        <div class="cqd-device-side"><span class="cqd-device-badge">${glyph(isClosed?'lock':badge)} <span>${isClosed?'Сеанс жабылды':label}</span></span>
          <button type="button" class="cqd-dots" title="Сеанс деректері" aria-label="${item.name} туралы деректер" data-detail="${item.id}" aria-expanded="${detail===item.id}">${glyph('dots')}</button>
        </div>
      </div>
      ${detail===item.id?`<div class="cqd-device-detail"><span>Кіру: <b>${item.time}</b></span><span>Соңғы белсенділік: <b>${item.last_seen}</b></span></div>`:''}
    </li>`;
  }

  function account(state){
    const choices=data.devices.filter(item=>range==='seven'||item.day==='Бүгін');
    const known=data.devices.filter(item=>item.id!==(data.alert.entry_id??'android')).map(item=>item.name).join(', ');
    return `<article class="cqd-panel cqd-account" aria-labelledby="cqd-account-title">
      <header class="cqd-account-head">
        ${glyph('shield')}<div><h2 id="cqd-account-title" tabindex="-1">Аккаунт қауіпсіздігі</h2><p>Сіздің аккаунтыңызға кірген құрылғылар мен сеанстар.</p></div>
        <label class="cqd-range"><select aria-label="Журнал кезеңі"><option value="seven" ${range==='seven'?'selected':''}>Соңғы 7 күн</option><option value="today" ${range==='today'?'selected':''}>Бүгін</option></select></label>
      </header>
      ${state.stage<3 ? `<h3 class="cqd-activity-title"><i aria-hidden="true"></i> Соңғы әрекеттер</h3>
        <ul class="cqd-devices">${choices.map(item=>sessionRow(state,item)).join('')}</ul>
        ${state.stage===2?`<p class="cqd-known">${glyph('shield')} <span>Сенімді құрылғылар: ${known}.</span></p>`:''}` :
      `<div class="cqd-protection">
        <h3>${glyph('lock')} Аккаунттағы сеанстарды басқару</h3>
        <p>Академия поштасы мен оқу платформасында бір құпиясөз қолданылған.</p>
        <div><strong>Android құрылғысы · ${data.alert.time}</strong>
          <p>${state.revoked?'Сеанс жабылды. Сенімді құрылғылар қосулы.':'Тексерілген бөтен сеансты жабыңыз.'}</p>
          ${state.revoked?`<span class="cqd-success">${glyph('check')} Жабылды</span>`:
          `<button type="button" class="cqd-button" data-do="revoke" data-value="${state.inspected}">Сеансты жабу ${glyph('lock')}</button>`}
        </div>
      </div>`}
    </article>`;
  }

  function intelligence(){
    const known=data.devices.find(item=>item.id==='laptop');
    const unknown=data.devices.find(item=>item.id===(data.alert.entry_id??'android'));
    const tile=(item,caption,tone)=>`<button type="button" class="cqd-intel-device cqd-tone-${tone}" data-locate="${item.id}" aria-pressed="${item.id===highlighted}">
      ${deviceArt(item)}<strong>${caption}</strong><small>${item.client}</small>
      <span>${glyph(tone==='unknown'?'alert':'check')} ${item.city}, ${item.time}</span>
    </button>`;
    const marker=(item,tone)=>`<button type="button" class="cqd-map-marker cqd-tone-${tone}" data-locate="${item.id}" aria-label="${item.city} · ${item.time} сеансын көрсету" aria-pressed="${item.id===highlighted}">
      ${glyph('pin')}<span><b>${item.city}</b><time>${item.time}</time></span></button>`;
    return `<article class="cqd-panel cqd-intel" aria-labelledby="cqd-intel-title">
      <header><span class="cqd-intel-icon">${glyph('layers')}</span><div><h2 id="cqd-intel-title">DEVICE INTELLIGENCE</h2><p>Құрылғыларды салыстыру және талдау</p></div></header>
      <div class="cqd-intel-pair">${tile(known,'Таныс сеанс','current')}<span class="cqd-compare">${glyph('compare')}</span>${tile(unknown,'Күмәнді сеанс','unknown')}</div>
      <div class="cqd-map" aria-label="Кіру орындарының картасы">${marker(unknown,'unknown')}${marker(known,'current')}</div>
    </article>`;
  }

  function gathered(state){
    const size=Number(state.alert_pinned)+Number(Boolean(state.entry));
    const card=(name,symbol,done)=>`<div class="cqd-evidence-tile ${done?'is-pinned':''}">${glyph(symbol)}<span>${name}</span><span aria-label="${done?'Бекітілді':'Күтілуде'}">${glyph(done?'check':'clock')}</span></div>`;
    return `<section class="cqd-panel cqd-evidence" aria-labelledby="cqd-evidence-title">
      <div class="cqd-collected">
        <header><h2 id="cqd-evidence-title">${glyph('layers')} Жиналған дәлелдер</h2><span aria-label="${size} / 2 дәлел">${size} / 2</span></header>
        <div class="cqd-evidence-grid">${card('Құрылғы сәйкестігі','laptop',state.alert_pinned)}${card('Уақыт пен орын','pin',Boolean(state.entry))}</div>
        ${state.stage===1&&size?`<button type="button" class="cqd-clear" data-do="clear">Дәлелдерді тазарту</button>`:''}
      </div>
      <div class="cqd-notebook">
        <div><h2><label for="cqd-note">Тергеу жазбасы</label></h2>
          <textarea id="cqd-note" maxlength="240" rows="3" placeholder="Қай құрылғы, уақыт және орын белгісіне сүйендіңіз?" ${state.stage>1?'readonly':''}>${esc(state.stage>1?state.reason:reason)}</textarea></div>
      </div>
    </section>`;
  }

  function choices(state){
    if(state.completed)return `<div class="cqd-done"><strong>${glyph('check')} Жағдаят аяқталды</strong><p>Бөтен сеанс жабылды. Екі сервиске бөлек құпиясөз таңдалды.</p></div>`;
    const radios=(name,items,pick)=>`<fieldset aria-label="Шешім нұсқалары">${items.map(([value,text])=>`<label><input type="radio" name="${name}" value="${value}" ${value===pick?'checked':''}><span>${text}</span></label>`).join('')}</fieldset>`;
    if(state.stage===1)return radios('hypothesis',[['recognized','Таныс сеанс (мен кірдім)'],['investigate','Күмәнді сеанс — тексеру қажет']],hypothesis);
    if(state.stage===2)return radios('decision',[['recognized','Құрылғы таныс'],['unrecognized','Құрылғы маған тиесілі емес']],decision);
    return radios('plan',[['reuse','Бір құпиясөзді екі сервиске қою'],['suffix','Ескі құпиясөзге сан қосу'],['unique','Әр сервиске бөлек құпиясөз орнату']],plan);
  }

  function outcome(state){
    const [action,label]=[['compare','Сеансты тексеру'],['verify','Аккаунтты қорғау'],['finish','Қорғауды аяқтау']][state.stage-1];
    return `<section class="cqd-panel cqd-outcome" aria-labelledby="cqd-decision-title">
      <h2 id="cqd-decision-title">${glyph('balance')} Шешіміңіз</h2>
      <div>${choices(state)}
        ${state.completed?`<button class="cqd-next" type="button" data-local="board">Тапсырмаларға қайту ${glyph('arrow')}</button>`:
        `<button class="cqd-next" type="button" data-do="${action}">${label} ${glyph('arrow')}</button>`}
      </div>
    </section>`;
  }

  function render(){
    const {state}=data;
    const done=idx=>state.completed||idx+1<state.stage;
    $('.cqd-steps').innerHTML=steps.map((label,idx)=>`<li class="${done(idx)?'is-done':''}" ${!state.completed&&state.stage===idx+1?'aria-current="step"':''}>
      <span>${done(idx)?glyph('check'):idx+1}</span><b>${label}</b>${idx<steps.length-1?glyph('arrow'):''}</li>`).join('');
    $('.cqd-work').innerHTML=notification(state,data.alert)+account(state)+intelligence();
    $('.cqd-lower').innerHTML=gathered(state)+outcome(state);
    $('#cqd-hint').textContent=hint();
  }

  function focusJournal(){
    const heading=$('#cqd-account-title');
    heading?.focus({preventScroll:true});
    heading?.scrollIntoView({block:'nearest'});
  }

  async function save(button){
    if(request||!data)return;
    const {do:action,value:entry}=button.dataset;
    const value=entry??({compare:hypothesis,verify:decision,finish:plan}[action]??'');
    const previous=data.state.stage;
    const shown=viewId;
    notice('');
    button.setAttribute('aria-busy','true');
    try{
      request=api(API,{action,value,reason:action==='compare'?reason:''});
      const next=await request;
      onProgress(next);
      if(viewId!==shown)return;
      data=next;
      if(action==='pin_entry'||action==='inspect')highlighted=entry;
      if(action==='inspect')detail=entry;
      if(action==='clear')highlighted='';
      render();
      if(data.state.stage!==previous||data.state.completed){
        $('#cqd-title').focus({preventScroll:true});
        window.scrollTo({top:0,behavior:'instant'});
      }else if(action==='pin_alert'){
        focusJournal();
      }else{
        [...root.querySelectorAll('[data-do]')].find(control=>control.dataset.do===action&&control.dataset.value===entry)?.focus({preventScroll:true});
      }
    }catch(error){
      if(viewId===shown){
        notice(error.message,true);
        $('.cqd-notice').scrollIntoView({block:'nearest'});
      }
    }finally{
      request=null;
      button.removeAttribute('aria-busy');
    }
  }

  root.addEventListener('input',event=>{
    if(event.target.id==='cqd-note')reason=event.target.value;
  });
  root.addEventListener('change',event=>{
    const {name,value}=event.target;
    if(name==='hypothesis')hypothesis=value;
    if(name==='decision')decision=value;
    if(name==='plan')plan=value;
    if(event.target.matches('.cqd-range select')){
      range=value;
      render();
      $('.cqd-range select').focus({preventScroll:true});
    }
  });
  root.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    const {local,locate,detail:details,do:action}=button.dataset;
    if(local==='board'){onBoard();return;}
    if(local==='room'){onRoom();return;}
    if(local==='retry'){open();return;}
    if(local==='hint'){
      const box=$('#cqd-hint');
      box.hidden=!box.hidden;
      box.textContent=hint();
      button.setAttribute('aria-expanded',String(!box.hidden));
      return;
    }
    if(!data||request)return;
    if(action){save(button);return;}
    if(local==='journal'){focusJournal();return;}
    if(details){
      detail=detail===details?'':details;
      render();
      $(`[data-detail="${details}"]`)?.focus({preventScroll:true});
    }
    if(locate){
      highlighted=locate;
      render();
      const row=$(`.cqd-device-button[data-value="${locate}"]`);
      if(row){row.focus({preventScroll:true});row.scrollIntoView({block:'nearest'});}
    }
  });

  async function open(initial){
    const instance=++viewId;
    root.hidden=false;
    $('#cqd-title').focus({preventScroll:true});
    if(!data)notice('Жағдаят жүктелуде…');
    try{
      await request?.catch(()=>{});
      const result=initial??await getDeviceCase(api);
      if(instance!==viewId)return;
      data=result;
      const state=data.state;
      highlighted=state.inspected??state.entry??'';
      detail=state.stage===2?state.inspected??'':'';
      hypothesis=state.hypothesis||hypothesis;
      reason=state.reason||reason;
      notice('');
      render();
      onProgress(data);
    }catch(error){
      if(instance!==viewId)return;
      notice(error.message,true);
      $('.cqd-notice').insertAdjacentHTML('beforeend',' <button type="button" data-local="retry">Қайта жүктеу</button>');
    }
  }

  return {element:root,open,close(){
    viewId++;
    root.hidden=true;
    $('#cqd-hint').hidden=true;
    $('[data-local="hint"]').setAttribute('aria-expanded','false');
  }};
}
