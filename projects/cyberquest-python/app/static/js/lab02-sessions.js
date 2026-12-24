const endpoint='/labs/password-forge/cases/sessions';
const icons={
  shieldCheck:'<path d="m12 2 9 4-2 10q-2 4-7 6-5-2-7-6L3 6zM8 12l3 3 5-6"/>',
  bars:'<path d="M4 20v-4m5 4v-8m5 8V8m5 12V4" stroke-width="3"/>',
  laptop:'<rect x="4" y="3" width="16" height="13" rx="1"/><path d="m4 16-2 4h20l-2-4"/>',
  pin:'<path d="M19 9c0 5-7 12-7 12S5 14 5 9a7 7 0 1 1 14 0z"/><circle cx="12" cy="9" r="2"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6h4"/>',
  dots:'<circle cx="12" cy="5" r=".9"/><circle cx="12" cy="12" r=".9"/><circle cx="12" cy="19" r=".9"/>',
  grid:'<path d="M3 3h6v6H3zm12 0h6v6h-6zm-12 12h6v6H3zm12 0h3m3 0v3m-6 3h3m3-1v1"/>',
  key:'<circle cx="16" cy="7" r="5"/><path d="m12.5 10.5-10 10V22h4v-3h3v-3l5-5"/>',
  exit:'<path d="M11 3H3v18h8m-1-9h12m-5-5 5 5-5 5"/>',
  pencil:'<path d="m3 17 14-14 4 4L7 21H3zm11-11 4 4"/>',
  balance:'<path d="M12 3v18m-6 0h12M2 7h20M5 7l-3 8h6L5 7zm14 0-3 8h6l-3-8z"/>',
  next:'<path d="m3 5 7 7-7 7m10-14 7 7-7 7"/>',
  external:'<path d="M6 18 18 6M8 6h10v10"/>',
  alert:'<path d="m12 3 10 18H2Zm0 6v5m0 3v.1"/>',
};
const stages=['Сеанстарды тексеру','2FA қосу','Аккаунтты қорғау'];
const hints=[
  'Тізімдегі құрылғыны, қаланы және уақытты карта мен кіру тарихынан салыстыр. 2FA күйін де тексеріп, екі дәлелді бекіт.',
  'Аутентификаторды іске қос. Телефондағы алты таңбалы кодты растау өрісіне енгіз. Резервтік кодтарды ашып, сақтағаныңды белгіле.',
  'Тергеуде анықталған құрылғыны ғана таңда. Сеансты аяқтап, тізімдегі жаңа күйін тексер.',
];
const statusLabels={current:'Менің құрылғым',unknown:'Белгісіз құрылғы',trusted:'Таныс құрылғы'};
const tabs=[['security','gear','Қауіпсіздік'],['devices','laptop','Құрылғылар'],['mfa','lock','Екі қадамды растау']];

export const getSessionsCase=api=>api(endpoint);

export function createSessionsCase({api,icon,escapeHTML:esc,onRoom,onBoard,onProgress}){
  const glyph=name=>icons[name]?`<i aria-hidden="true"><svg viewBox="0 0 24 24">${icons[name]}</svg></i>`:icon(name);
  const element=document.createElement('section');
  element.className='cqs';
  element.hidden=true;
  element.setAttribute('aria-labelledby','cqs-title');
  element.innerHTML=`
    <header class="cqs-system">
      <button type="button" class="cqs-back" data-local="room">${glyph('arrow')} Бөлмеге қайту</button>
      <div class="cqs-brand">${glyph('shieldCheck')} <strong>CyberQuest OS</strong><span>LAB-02</span></div>
      <div class="cqs-profile">
        <span class="cqs-xp"><i aria-hidden="true">XP</i> <b data-xp>—</b></span>
        <a href="/achievements" aria-label="Жетістіктер">${glyph('star')} <b data-achievements>—</b></a>
        <button type="button" class="cqs-bell" data-action="notifications" aria-label="Хабарландырулар">${glyph('bell')}</button>
      </div>
    </header>
    <div class="cqs-main">
      <header class="cqs-hero cqs-glass">
        <div class="cqs-hero-art" aria-hidden="true"></div>
        <div class="cqs-hero-copy">
          <div class="cqs-heading"><h1 id="cqs-title" tabindex="-1">2FA және сеанстарды басқару</h1><span>Орта деңгей ${glyph('bars')}</span></div>
          <p>Аккаунтқа рұқсатты бақылау, екі қадамды растауды орнату және күдікті сеанстарды тоқтату.</p>
          <ol class="cqs-steps" aria-label="Тергеу кезеңдері"></ol>
        </div>
        <aside class="cqs-nexo"><img src="/static/assets/nexo.webp" alt="" width="117" height="145">
          <div><h2>NEXO</h2><button type="button" class="cqs-hint" data-local="hint" aria-expanded="false" aria-controls="cqs-tip">Кеңес сұрау ${glyph('external')}</button></div></aside>
      </header>
      <p id="cqs-tip" class="cqs-feedback" role="status" hidden></p>
      <p class="cqs-feedback" data-status role="status" hidden></p>
      <div class="cqs-workspace" hidden>
        <section class="cqs-account cqs-glass" aria-labelledby="cqs-account-title">
          <header>${glyph('shieldCheck')}<div><h2 id="cqs-account-title">Аккаунт қауіпсіздігі</h2><p>Аккаунтыңыздың кіру сеанстарын және қорғау параметрлерін басқарыңыз.</p></div></header>
          <div class="cqs-tabs" role="group" aria-label="Аккаунт параметрлері"></div>
          <div class="cqs-activity"></div>
        </section>
        <aside class="cqs-auth cqs-glass" aria-labelledby="cqs-auth-title">
          <div class="cqs-phone" aria-label="Оқу аутентификаторы">
            <div class="cqs-phone-screen">
              <div class="cqs-phone-status" aria-hidden="true"><span>09:19</span><i></i><span>${glyph('bars')} ▰</span></div>
              <div class="cqs-phone-logo">${glyph('shieldCheck')}</div>
              <p>CyberQuest<br>Authenticator</p>
              <code data-token>••• •••</code>
              <div class="cqs-countdown"><span><b data-countdown>—</b><small>сек</small></span></div>
              <span class="cqs-phone-label">Оқу аутентификаторы</span>
            </div>
          </div>
          <section class="cqs-settings">
            <h2 id="cqs-auth-title">${glyph('lock')} Екі қадамды растау (2FA)</h2>
            <div class="cqs-controls"></div>
          </section>
        </aside>
      </div>
      <form class="cqs-summary cqs-glass" hidden></form>
    </div>
    <dialog class="cqs-dialog" aria-labelledby="cqs-dialog-title"></dialog>`;
  const $=selector=>element.querySelector(selector);
  const highlight=code=>code?code.slice(0,3)+' '+code.slice(3):'••• •••';
  let payload, profile, request, timer, tokenEnd=0, tokenRequest=false, version=0;
  let pane='devices', range='7', chosen='', note='', responseFocus;
  const choices=new Set();

  function feedback(message,error=false){
    const box=$('[data-status]');
    box.textContent=message;
    box.hidden=!message;
    box.classList.toggle('is-error',error);
  }

  function syncProfile(){
    if(!profile)return;
    const format=new Intl.NumberFormat('kk-KZ');
    $('[data-xp]').textContent=format.format(profile.xp);
    $('[data-achievements]').textContent=format.format(profile.achievement_count);
  }

  function applyToken(token){
    tokenEnd=token?Date.now()+token.remaining*1000:0;
    $('[data-token]').textContent=highlight(token?.code);
    tick();
  }

  function tick(){
    const remaining=tokenEnd?Math.max(0,tokenEnd-Date.now()):0;
    $('[data-countdown]').textContent=tokenEnd?Math.ceil(remaining/1000):'—';
    $('.cqs-countdown').style.setProperty('--cqs-arc',Math.ceil(remaining*360/30000)+'deg');
    if(!tokenEnd||remaining>0||tokenRequest||request||element.hidden)return;
    tokenRequest=true;
    const opened=version;
    getSessionsCase(api).then(result=>{if(opened===version&&!request)applyToken(result.token);})
      .catch(()=>{if(opened===version)tokenEnd=Date.now()+2500;})
      .finally(()=>{tokenRequest=false;});
  }

  function devicesList(){
    const state=payload.state;
    const devices=payload.devices.filter(device=>range!=='1'||device.day==='Бүгін');
    const unknown=state.revoked?0:1;
    return `
      <section class="cqs-sessions" aria-label="Белсенді сеанстар">
        <div class="cqs-sessions-head"><h3>Белсенді сеанстар</h3>
          <small><i></i>${devices.filter(d=>!state.revoked||d.recognition!=='unknown').length} құрылғы · ${unknown} күмәнді</small>
          <label>${glyph('calendar')}<select aria-label="Кіру уақыты бойынша сүзу" id="cqs-range">
            ${[['1','Бүгін'],['7','Соңғы 7 күн'],['30','Соңғы 30 күн']].map(([value,label])=>`<option value="${value}" ${range===value?'selected':''}>${label}</option>`).join('')}
          </select>${glyph('chevron')}</label></div>
        <div class="cqs-session-list">${devices.map(device=>{
          const revoked=state.revoked&&device.recognition==='unknown';
          return `<button type="button" data-device="${device.id}" class="cqs-session" data-kind="${device.kind}" data-safety="${revoked?'revoked':device.recognition}">
            <span class="cqs-device-art" aria-hidden="true"></span>
            <span class="cqs-device-name"><b>${esc(device.name)}</b><small>${esc(device.system)} · ${esc(device.browser)}</small></span>
            <span class="cqs-session-place">${glyph('pin')} <span>${esc(device.city)},<br> Қазақстан</span></span>
            <span class="cqs-session-time">${glyph('clock')} ${esc(device.day)}, ${esc(device.time)}</span>
            <span class="cqs-session-tag">${glyph(revoked?'exit':device.recognition==='unknown'?'alert':'check')} ${revoked?'Аяқталды':statusLabels[device.recognition]}</span>
            ${glyph('dots')}</button>`;
        }).join('')}</div>
      </section>
      <section class="cqs-history" aria-label="Кіру әрекеттері">
        <div class="cqs-map" aria-label="Қазақстан картасы">
          <button type="button" data-device="android" class="cqs-map-marker cqs-map-astana">${glyph('pin')}<b>Астана</b></button>
          <button type="button" data-device="laptop" class="cqs-map-marker cqs-map-almaty">${glyph('pin')}<b>Алматы</b></button>
        </div>
        <h3>Кіру әрекеттері <small>(уақыт сызығы)</small></h3>
        <ul>${devices.map(d=>{
          const context=d.recognition==='unknown'?'Бейтаныс':d.recognition==='current'?'Сіздікі':'Таныс';
          const label=`${d.time} — ${d.city}, ${d.system.split(' ')[0]} · ${context}`;
          return `<li><button type="button" data-device="${d.id}" data-safety="${d.recognition}" title="${esc(label)}">
            <i aria-hidden="true">${d.recognition==='unknown'?'':glyph('check')}</i><span>${esc(label)}</span></button></li>`;
        }).join('')}</ul>
      </section>`;
  }

  function renderAccount(){
    const state=payload.state;
    $('.cqs-tabs').innerHTML=tabs.map(([id,symbol,label])=>`<button type="button" data-pane="${id}" aria-pressed="${id===pane}">${glyph(symbol)} ${label}</button>`).join('');
    const openDevices=`<button type="button" class="cqs-soft" data-pane="devices">${glyph('laptop')} Құрылғыларды ашу</button>`;
    $('.cqs-activity').innerHTML=pane==='devices'?devicesList():pane==='security'?`
      <section class="cqs-audit"><h3>${glyph('shieldCheck')} Қорғаныс күйі</h3><p>Кірулерді қарап, оқу аккаунтының қорғау күйін тексер.</p>
      <dl><div><dt>Белсенді сеанстар</dt><dd>${state.revoked?2:3}</dd></div>
      <div><dt>Екі қадамды растау</dt><dd>${state.enabled?'Қосылған':'Өшірулі'}</dd></div></dl>${openDevices}</section>`:`
      <section class="cqs-audit"><h3>${glyph('lock')} Екі қадамды растау</h3><p>Қорғау күйі: <strong>${state.enabled?'Қосылған':'Өшірулі'}</strong></p>
      <p>${state.enabled?'Резервтік кодтарды бөлек сақта.':'Құпиясөзден кейін аутентификатордың уақытша коды сұралады.'}</p>
      <button type="button" class="cqs-soft" data-local="mfa">${glyph('lock')} 2FA параметрін ашу</button> ${openDevices}</section>`;
  }

  function render(){
    syncProfile();
    const state=payload?.state;
    $('.cqs-steps').innerHTML=stages.map((label,i)=>{
      const done=state&&(state.stage>i+1||state.completed);
      return `<li class="${done?'is-done':''}" ${(state?.stage??1)===i+1&&!done?'aria-current="step"':''}><span>${done?glyph('check'):'0'+(i+1)}</span><b>${label}</b></li>`;
    }).join('');
    $('#cqs-tip').textContent=state?.completed?'Сеанстар мен дәлелдер тақтасында қорытындыны қайта қарай аласың.':hints[(state?.stage??1)-1];
    $('.cqs-workspace').hidden=!payload;
    $('.cqs-summary').hidden=!payload;
    if(!payload)return;
    renderAccount();
    $('.cqs-controls').innerHTML=`
      <button type="button" class="cqs-switch-row" role="switch" aria-checked="${state.enabled}" data-local="mfa">
        <span><b>2FA қосу</b><small>Аккаунтқа қосымша қорғау қабатын береді</small></span><i class="cqs-switch" aria-hidden="true"></i>
      </button>
      <button type="button" class="cqs-tool" data-local="mfa">${glyph('grid')}<span><b>Аутентификатор қолданбасы</b><small>${state.enabled?'Аутентификатор расталды':'Кодтарды генерациялау (ұсынылады)'}</small></span>${glyph(state.enabled?'check':'chevron')}</button>
      <button type="button" class="cqs-tool" data-local="backup">${glyph('key')}<span><b>Резервтік кодтар</b><small>${state.backup_saved?'Сақталды':'Қалпына келтіру кодтары (••••••)'}</small></span>${glyph(state.backup_saved?'check':'chevron')}</button>
      <button type="button" class="cqs-tool" data-local="revoke">${glyph('exit')}<span><b>Бөгде сеансты аяқтау</b><small>${state.revoked?'Бейтаныс сеанс аяқталды':'Таңдалған құрылғыдан шығу'}</small></span>${glyph(state.revoked?'check':'chevron')}</button>`;
    const evidenceCount=Number(state.session_evidence)+Number(state.mfa_evidence);
    const next=state.stage===3?'Тапсырманы аяқтау':'Келесі кезеңге өту';
    const evidence=(kind,symbol,label,pinned)=>`<button type="button" data-evidence="${kind}" aria-pressed="${pinned}" ${state.stage!==1?'disabled':''}>
       ${glyph(symbol)}<span>${label}</span>${glyph(pinned?'check':'layers')}</button>`;
    $('.cqs-summary').innerHTML=`
      <section class="cqs-evidence">
        <h2>${glyph('layers')} Дәлелдер тақтасы <span>(${evidenceCount}/2)</span></h2>
        <div>${evidence('session','laptop','Кіру журналындағы күмәнді құрылғы',state.session_evidence)}
          ${evidence('mfa','shieldCheck','2FA баптауы белсендірілмеген',state.mfa_evidence)}</div>
      </section>
      <section class="cqs-note">
        <h2>${glyph('pencil')} <label for="cqs-note">Тергеу жазбасы</label></h2>
        <textarea id="cqs-note" rows="3" maxlength="250" ${state.stage!==1?'readonly':''} placeholder="Қай құрылғы күмәнді? Қорғаныс күйі қандай?">${esc(note)}</textarea>
        <span data-count>${note.length} / 250</span>
      </section>
      <section class="cqs-decision">
        <div><h2>${glyph(state.completed?'check':'balance')} ${state.completed?(payload.lab_completed===3?'Зертхана аяқталды':'Тапсырма аяқталды'):'Шешіміңіз'}</h2>
          <div class="cqs-choices">${[['revoke','Күмәнді сеансты аяқтау'],['enable','Қорғанысты күшейту (2FA қосу)']].map(([id,text])=>
            `<label><input type="checkbox" name="${id}" ${(state.stage>1||choices.has(id))?'checked':''} ${state.stage>1?'disabled':''}><span>${text}</span></label>`).join('')}</div></div>
        ${state.completed?`<button type="button" class="cqs-next" data-local="board">${glyph('check')} Тапсырмалар ${glyph('arrow')}</button>`:
          `<button type="submit" class="cqs-next">${glyph('next')} ${next} ${glyph('arrow')}</button>`}
      </section>`;
  }

  function dialog(title,content){
    const modal=$('.cqs-dialog');
    if(!modal.open)responseFocus=document.activeElement;
    modal.innerHTML=`<header><h2 id="cqs-dialog-title">${title}</h2><button type="button" class="cqs-icon-button" data-local="close" aria-label="Жабу">${glyph('close')}</button></header>
      <div class="cqs-dialog-body">${content}<p data-modal-status role="status"></p></div>`;
    if(!modal.open)modal.showModal();
  }

  function closeDialog(){
    const modal=$('.cqs-dialog');
    if(modal.open)modal.close();
  }

  function showDevice(id){
    const device=payload.devices.find(item=>item.id===id);
    const state=payload.state;
    const unknown=device.recognition==='unknown';
    chosen=id;
    dialog(esc(device.name),`<dl><div><dt>Орналасу</dt><dd>${esc(device.city)}, Қазақстан</dd></div>
      <div><dt>Кіру уақыты</dt><dd>${esc(device.day)}, ${esc(device.time)}</dd></div><div><dt>Соңғы белсенділік</dt><dd>${esc(device.last_seen)}</dd></div>
      <div><dt>Жүйе</dt><dd>${esc(device.system)} · ${esc(device.browser)}</dd></div></dl>
      <p>${state.revoked&&unknown?'Бұл сеанс аяқталған.':statusLabels[device.recognition]}</p>
      ${state.stage===1&&unknown?`<button type="button" class="cqs-soft" data-act="pin_session">${glyph('layers')} Дәлелді бекіту</button>`:''}
      ${state.stage===3&&unknown&&!state.revoked?`<button type="button" class="cqs-danger" data-act="revoke" data-value="${id}">${glyph('exit')} Осы сеансты аяқтау</button>`:''}`);
  }

  function showMfa(){
    const state=payload.state;
    if(state.stage===1){
      dialog('Екі қадамды растау',`<p><strong>Ағымдағы күйі: өшірулі.</strong> Құпиясөзден кейін қосымша растау сұралмайды.</p>
        <button type="button" class="cqs-soft" data-act="pin_mfa">${glyph('layers')} Дәлелді бекіту</button>`);
    }else if(state.enabled){
      dialog('Аутентификатор',`<p>${glyph('check')} Екі қадамды растау қосылды.</p>
        ${!state.completed?`<button type="button" class="cqs-soft" data-local="backup">${glyph('key')} Резервтік кодтар</button>`:''}`);
    }else{
      dialog('Аутентификаторды қосу',`
        <p>Оқу телефонындағы кодты енгіз. Код 30 секунд сайын жаңарады.</p>
        <div class="cqs-modal-code" data-modal-token>${highlight(payload.token?.code)}</div>
        <form data-verify><label>Алты таңбалы код
          <input name="code" type="text" maxlength="6" pattern="[0-9]{6}" required inputmode="numeric" autocomplete="off"></label>
          <button type="submit" class="cqs-soft">${glyph('check')} Кодты растау</button></form>`);
    }
  }

  function showBackup(codes){
    dialog('Резервтік кодтар',`<p>Бұл оқу кодтары аутентификатор қолжетімсіз кезде аккаунтты қалпына келтіру үшін керек.</p>
      <div class="cqs-codes">${codes.map(code=>`<code>${code}</code>`).join('')}</div>
      ${!payload.state.backup_saved?`<button type="button" class="cqs-soft" data-act="save_backup">${glyph('check')} Кодтарды сақтадым</button>`:''}`);
  }

  async function mutate(action,value='',after){
    if(request||!payload)return;
    const opened=version;
    feedback('');
    request=api(endpoint,{action,value,note,actions:[...choices]});
    try{
      const result=await request;
      if(opened!==version)return;
      const newlyCompleted=!payload.completed&&result.completed;
      payload=result;
      applyToken(result.token);
      render();
      onProgress(result);
      after?.(result);
      if(newlyCompleted){
        if(result.awarded_xp)refreshProfile(opened);
        feedback(result.awarded_xp?`Зертхана аяқталды. Нәтиже сақталды · +${result.awarded_xp} XP.`:'2FA тапсырмасы аяқталды. Нәтиже сақталды.');
      }
    }catch(error){
      if(opened!==version)return;
      const modalStatus=$('.cqs-dialog[open] [data-modal-status]');
      if(modalStatus)modalStatus.textContent=error.message;
      else feedback(error.message,true);
    }finally{request=null;}
  }

  function refreshProfile(opened){
    api('/dashboard').then(result=>{if(opened===version){profile=result;syncProfile();}}).catch(()=>{});
  }

  element.addEventListener('input',event=>{
    if(event.target.id!=='cqs-note')return;
    note=event.target.value;
    $('[data-count]').textContent=note.length+' / 250';
  });
  element.addEventListener('change',event=>{
    if(event.target.id==='cqs-range'){range=event.target.value;renderAccount();$('#cqs-range').focus({preventScroll:true});}
    if(event.target.matches('.cqs-choices input')){
      if(event.target.checked)choices.add(event.target.name);
      else choices.delete(event.target.name);
    }
  });
  element.addEventListener('submit',event=>{
    if(event.target.matches('[data-verify]')){
      event.preventDefault();
      mutate('verify',new FormData(event.target).get('code'),()=>showMfa());
    }else if(event.target.matches('.cqs-summary')){
      event.preventDefault();
      mutate('advance','',result=>{
        if(result.state.stage===2&&!result.completed){
          feedback('Аутентификатор қолданбасын ашып, 2FA-ны қос.');
          $('[data-local="mfa"]')?.focus({preventScroll:true});
        }else if(result.state.stage===3&&!result.completed){
          feedback('Кіру журналынан күмәнді құрылғыны ашып, сеансты аяқта.');
          $('.cqs-session[data-safety="unknown"]')?.focus({preventScroll:true});
        }
      });
    }
  });
  $('.cqs-dialog').addEventListener('close',()=>{
    responseFocus?.focus({preventScroll:true});
    responseFocus=null;
  });
  element.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    const {local,pane:targetPane,device,evidence,act,value}=button.dataset;
    if(local==='room'){onRoom();return;}
    if(local==='board'){onBoard();return;}
    if(local==='reload'){open();return;}
    if(local==='close'){closeDialog();return;}
    if(local==='hint'){
      const tip=$('#cqs-tip');
      tip.hidden=!tip.hidden;
      button.setAttribute('aria-expanded',String(!tip.hidden));
      if(!tip.hidden)tip.scrollIntoView({block:'nearest'});
      return;
    }
    if(!payload||request)return;
    const state=payload.state;
    if(targetPane){
      pane=targetPane;
      renderAccount();
      $(`.cqs-tabs [data-pane="${targetPane}"]`)?.focus({preventScroll:true});
    }
    if(device){
      if(state.stage===1)mutate('inspect',device,()=>showDevice(device));
      else showDevice(device);
    }
    if(evidence){
      const action=evidence==='session'?'pin_session':'pin_mfa';
      mutate(action,'',()=>feedback('Дәлел тақтаға бекітілді.'));
    }
    if(act){
      mutate(act,value,()=>{
        closeDialog();
        const text=act==='revoke'?'Бейтаныс сеанс аяқталды.':act==='save_backup'?'Резервтік кодтар сақталды.':'Дәлел тақтаға бекітілді.';
        feedback(text);
      });
    }
    if(local==='mfa'){
      if(state.stage===1)mutate('inspect_mfa','',()=>showMfa());
      else if(state.stage===2&&!state.enabled&&!payload.token)mutate('enroll','',()=>showMfa());
      else showMfa();
    }
    if(local==='backup'){
      if(state.completed){dialog('Резервтік кодтар','<p>Оқу коды қауіпсіз жерде сақталған деп белгіленген.</p>');return;}
      if(!state.enabled){
        const text='Резервтік кодтарды ашу үшін алдымен 2FA-ны қос.';
        const modalStatus=$('.cqs-dialog[open] [data-modal-status]');
        if(modalStatus)modalStatus.textContent=text;
        else feedback(text,true);
        return;
      }
      mutate('backup','',result=>showBackup(result.backup_codes));
    }
    if(local==='revoke'){
      if(state.stage<3){feedback('Бейтаныс сеансты аяқтау үшін 2FA баптау кезеңін аяқта.',true);return;}
      if(!chosen){feedback('Алдымен сеанстар тізімінен құрылғыны таңда.',true);return;}
      showDevice(chosen);
    }
  });

  async function open(){
    const opened=++version;
    clearInterval(timer);
    element.hidden=false;
    $('#cqs-title').focus({preventScroll:true});
    feedback('Зерттеу жүктелуде…');
    refreshProfile(opened);
    try{
      await request?.catch(()=>{});
      const result=await getSessionsCase(api);
      if(opened!==version)return;
      payload=result;
      note=payload.state.note;
      pane='devices';
      range='7';
      chosen='';
      choices.clear();
      render();
      applyToken(result.token);
      timer=setInterval(()=>{
        tick();
        const modalCode=$('[data-modal-token]');
        if(modalCode)modalCode.textContent=$('[data-token]').textContent;
      },250);
      feedback('');
      onProgress(result);
    }catch(error){
      if(opened===version){
        feedback(error.message,true);
        $('[data-status]').insertAdjacentHTML('beforeend',' <button type="button" data-local="reload">Қайта жүктеу</button>');
      }
    }
  }
  render();
  return {element,open,close(){
    version++;
    clearInterval(timer);
    closeDialog();
    element.hidden=true;
    $('#cqs-tip').hidden=true;
    $('[data-local="hint"]').setAttribute('aria-expanded','false');
  }};
}
