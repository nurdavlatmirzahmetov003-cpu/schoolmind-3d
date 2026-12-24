const APPS={chat:['Чат','mail'],browser:['Браузер','globe'],mail:['Пошта','mail'],files:['Файлдар','folder'],network:['Желі','globe'],terminal:['Терминал','code'],settings:['Баптаулар','gear'],authenticator:['Растау коды','lock'],report:['Оқиға есебі','book'],software:['Жаңартулар','layers'],backup:['Көшірмелер','layers'],logs:['Журналдар','code'],editor:['Код редакторы','code'],vault:['Кілт қоймасы','lock'],access:['Рұқсаттар','shield']};


const waterfall = '<span class="mp-cascade"><span class="mp-water"></span></span>';

function renderIslandArt(id) {
 const source = `/static/assets/missions/${id}-reference.webp`;
 const artwork = {
  junior: waterfall.repeat(3) + '<span class="mp-controller-light"></span>' +
   '<span class="mp-petal"></span>'.repeat(4),
  explorer: waterfall.repeat(4) +
   '<span class="mp-book-orbit"><span></span><span></span></span>',
  advanced: `<img class="mp-satellite" src="${source}" alt="" decoding="async">
   <span class="mp-crystal-flow"></span><span class="mp-shield-light"></span>`,
 };
 return `<span class="mp-island-art" aria-hidden="true">
  <span class="mp-island-scene">
   <img class="mp-island-picture" src="${source}" alt="" decoding="async">
   <span class="mp-island-effects">${artwork[id] || ''}</span>
  </span>
 </span>`;
}

export async function initMissions(ctx){
 const {api,icon,escapeHTML:e,toast,refresh,announceProgress}=ctx;
 const root=document.querySelector('.mp-page');
 if(root){
  let data,group,selected,loading=false;
  const query=new URLSearchParams(location.search);
  const laurel='<svg class="mp-laurel" aria-hidden="true"><use href="#mp-laurel"/></svg>';
  const gem='<i class="mp-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#mp-gem"/></svg></i>';
  function choose(id){selected=id;renderSelection();const url=new URL(location.href);url.searchParams.set('group',group);url.searchParams.set('mission',id);history.replaceState(null,'',url);}
  function renderSelection(){
   const g=data.groups.find(x=>x.id===group),items=data.missions.filter(x=>x.group===group);
   const m=items.find(x=>x.id===selected)||items[0];selected=m.id;
   root.querySelectorAll('[data-age]').forEach(b=>{const yes=b.dataset.age===group;b.setAttribute('aria-selected',yes);b.tabIndex=yes?0:-1;});
   root.querySelector('#mp-group-title').textContent='('+g.title+')';
   root.querySelector('#mp-list').innerHTML=items.map((x,i)=>{
    const active=x.id===selected;
    const status=x.completed?'check':x.unlocked?'play':'lock';
    const state=x.completed?'Орындалды':x.unlocked?'Ашық':'Құлыптаулы';
    return `<button class="mp-mission-row ${active?'selected':''} ${x.completed?'completed':''} ${x.unlocked?'':'locked'}" type="button" data-mission="${x.id}" aria-pressed="${active}" title="${e(x.subtitle)} · ${state}"><span class="mp-number">${i+1}</span>${icon(x.icon)}<strong>${e(x.title)}</strong><span class="mp-row-status">${icon(status)}</span></button>`;
   }).join('');
   const art=m.id==='mail-trace'?'<img src="/static/assets/laptop.webp" alt=""><svg class="mp-mail-alert" viewBox="0 0 32 30" aria-hidden="true"><path d="M14 3a2.3 2.3 0 0 1 4 0l12 22a2 2 0 0 1-1.8 3H3.8A2 2 0 0 1 2 25Z"/><path d="M16 9v9m0 4v1" fill="none" stroke-linecap="round" stroke-width="2.4"/></svg>':m.id==='game-privacy'?'<img src="/static/assets/home/holographic-shield-v3.svg" alt="">':icon(m.icon);
   const state=m.completed?'Миссия орындалды · нәтиже сақталған':!m.unlocked?'Алдымен осы санаттағы алдыңғы миссияны аяқта.':m.done?`${m.done} / ${m.total} әрекет сақталған`:'';
   const launch=m.completed?'Нәтижені қарау':m.done?'Миссияны жалғастыру':'Миссияны бастау';
   root.querySelector('#mp-detail').innerHTML=`
    <div class="mp-mission-copy"><span class="mp-mission-tag">${items.indexOf(m)+1}-миссия</span><h2>${e(m.title)}</h2><p>${e(m.description)}</p></div>
    <div class="mp-laptop${m.id==='game-privacy'?' mp-shield-art':''}" aria-hidden="true">${art}</div>
    <div class="mp-specs">
      <div>${icon('target')}<span>Мақсаты<strong>${e(m.subtitle)}</strong></span></div>
      <div>${icon('ranking')}<span>Қиындық<strong class="mp-stars" aria-label="${m.difficulty} / 4">${'★'.repeat(m.difficulty)}<span>${'☆'.repeat(4-m.difficulty)}</span></strong></span></div>
      <div>${icon('timer')}<span>Уақыты<strong>≈ ${m.minutes} мин</strong></span></div>
      <div>${gem}<span>Сыйақы<strong>+${m.xp} XP</strong></span></div>
    </div>
    <p class="mp-mission-state" ${state?'':'hidden'}>${state}</p>
    <button type="button" class="mp-launch" data-launch="${m.id}" ${m.unlocked?'':'disabled'}>${icon(m.completed?'check':'play')} <span>${launch}</span> <b aria-hidden="true">»</b></button>`;
  }
  async function load(){
   if(loading)return;loading=true;
   root.querySelector('#mp-error').hidden=true;root.querySelector('#mp-retry').hidden=true;
   try{
    data=await api('/missions');group=data.groups.some(g=>g.id===query.get('group'))?query.get('group'):data.selected_group;
    selected=query.get('mission')||data.missions.find(m=>m.group===group&&!m.completed&&m.unlocked)?.id;
    root.querySelector('#mp-groups').innerHTML=data.groups.map(g=>`
      <button type="button" class="mp-island mp-${g.color}" role="tab" data-age="${g.id}" id="mp-age-${g.id}" aria-controls="mp-list" aria-selected="${g.id===group}" aria-label="${e(g.title)}, ${e(g.subtitle)}, ${g.total} миссия, ${g.completed} орындалған" tabindex="${g.id===group?'0':'-1'}">
        ${renderIslandArt(g.id)}
        <span class="mp-age-label">${laurel}<span><strong>${e(g.title)}</strong><small>${e(g.subtitle)}</small></span>${laurel}</span>
        <span class="mp-age-count">${icon('layers')} ${g.total} миссия <b aria-hidden="true">»</b></span>
      </button>`).join('');
    root.querySelector('#mp-overall-body').innerHTML=`
      <div class="mp-meter"><div class="mp-track" role="progressbar" aria-label="Миссиялардың жалпы прогресі" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${data.percent}">
        <span class="mp-fill" style="--progress:${data.percent}%"><span class="mp-progress-badge" aria-hidden="true">${icon('shield')}${icon('star')}</span></span>
      </div><strong>${data.percent}%</strong></div>
      <dl><div><dt>${icon('check')}Орындалған:</dt><dd><b>${data.completed}</b> / <b>${data.total}</b></dd></div>
      <div><dt>${icon('lock')}Қалған:</dt><dd><b>${data.total-data.completed}</b> / <b>${data.total}</b></dd></div></dl>`;
    root.querySelector('#mp-levels').innerHTML=[...data.levels].reverse().map(l=>{
      const current=data.level===l.level;
      const xp=l.xp===0?'Бастапқы деңгей':`${l.xp} XP`;
      return `<div class="mp-level ${l.unlocked?'unlocked':''} ${current?'current':''}" title="${xp}" ${current?'aria-current="step"':''}>
        <span class="mp-level-badge" aria-hidden="true">${icon('shield')}${icon('star')}</span>
        <span><strong>${l.level}-деңгей</strong><small>${e(l.title)}</small></span>
      </div>`;
    }).join('');
    renderSelection();
   }catch(error){root.querySelector('#mp-error').textContent=error.message;root.querySelector('#mp-error').hidden=false;root.querySelector('#mp-retry').hidden=false;}finally{loading=false;}
  }
  root.addEventListener('click',async event=>{
   const age=event.target.closest('[data-age]'),mission=event.target.closest('[data-mission]'),launch=event.target.closest('[data-launch]');
   if(age&&data){group=age.dataset.age;choose(data.missions.find(m=>m.group===group&&!m.completed&&m.unlocked)?.id||data.missions.find(m=>m.group===group).id);api('/missions/selection',{group}).catch(error=>toast(error.message));}
   if(mission)choose(mission.dataset.mission);
   if(launch&&!launch.disabled)location.assign('/missions/'+launch.dataset.launch);
   if(event.target.closest('#mp-retry'))void load();
  });
  root.querySelector('#mp-groups').addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)||!data)return;event.preventDefault();const count=data.groups.length;const i=data.groups.findIndex(g=>g.id===group);const next=event.key==='Home'?0:event.key==='End'?count-1:(i+(event.key==='ArrowRight'?1:count-1))%count;const button=root.querySelector(`[data-age="${data.groups[next].id}"]`);button.click();button.focus();});
  await load();return;
 }

 const os=document.querySelector('.cq-os');if(!os)return;
 const mid=location.pathname.split('/')[2];let view,activeApp,activeFile='',mailId='m1',busy=false,pulse;
 const q=s=>os.querySelector(s);const body=q('#os-app-content');
 const button=(action,label,value='',glyph='check')=>`<button type="button" class="os-button" data-operation="${action}" data-value="${e(value)}">${icon(glyph)}${label}</button>`;
 const form=(action,label,fields,submit='Сақтау')=>`<form class="os-form" data-operation="${action}"><h3>${label}</h3>${fields}<button type="submit" class="os-button">${icon('check')}${submit}</button></form>`;
 const input=(label,placeholder='',type='text')=>`<label>${label}<input name="value" type="${type}" placeholder="${e(placeholder)}" maxlength="3000" required autocomplete="off"></label>`;
 const note=text=>`<p class="os-note">${text}</p>`;
 const done=id=>view.state.done.includes(id);
 function renderTasks(){
  const m=view.mission,complete=view.completed;
  q('#os-mission-title').textContent=m.title;q('#os-brief').textContent=m.description;
  q('#os-progress').innerHTML=`<span>${view.state.done.length} / ${m.objectives.length} әрекет</span><div class="os-progress-track"><span style="width:${view.state.done.length/m.objectives.length*100}%"></span></div>`;
  q('#os-task-list').innerHTML=m.objectives.map(t=>`<li class="${done(t.id)?'done':''}">${icon(done(t.id)?'check':'target')}<span>${e(t.title)}</span></li>`).join('');
  q('#os-finish').disabled=complete||m.objectives.some(t=>!done(t.id));
  q('#os-finish').textContent=complete?'Миссия аяқталды':'Миссияны аяқтау';
  q('#os-result').hidden=!complete;q('#os-result').innerHTML=complete?`${icon('trophy')}<strong>Миссия орындалды</strong><p>${m.xp} XP сыйлығы есептелген. Нәтиже сақталды.</p><a href="/missions?group=${m.group}">Миссияларға қайту →</a>`:'';
  q('.os-signal').innerHTML=`<span></span>${complete?'Нәтиже сақталған':'Жүйе дайын'}`;
 }
 function renderApps(){
  q('#os-apps').innerHTML=view.mission.tools.map(id=>`<button type="button" class="os-app-icon" data-app="${id}">${icon(APPS[id][1])}<span>${APPS[id][0]}</span></button>`).join('');
  q('#os-dock').innerHTML=view.mission.tools.map(id=>`<button type="button" data-app="${id}" title="${APPS[id][0]}" aria-label="${APPS[id][0]}">${icon(APPS[id][1])}</button>`).join('');
 }
 function openApp(app){
  if(!view.mission.tools.includes(app))return;activeApp=app;
  q('#os-window').hidden=false;q('#os-window-title').innerHTML=icon(APPS[app][1])+APPS[app][0];
  const s=view.state,a=view.mission.artifacts;
  const status=(flag,text)=>done(flag)?`<p class="os-done">${icon('check')}${text}</p>`:'';
  if(app==='chat'){
   const chat=a.chat;
   body.innerHTML=`<article class="os-mail"><span class="os-kicker">${e(chat.channel)}</span>
     <h3>${e(chat.sender)}</h3><p>${e(chat.message)}</p>
     ${done('inspect')?`<div class="os-document"><p>${e(chat.detail)}</p></div>`:button('chat-inspect',e(chat.inspect_label),'','book')}
     ${done('inspect')&&!done('decision')?`<div class="os-toolbar">${chat.choices.map(choice=>button('chat-choice',e(choice.label),choice.id)).join('')}</div>`:''}
     ${status('decision',e(chat.feedback))}
     ${done('decision')&&!done('notify')?button('tell-adult','Сенетін ересекке хабарлау','','shield'):''}
     ${status('notify','Сенетін ересекке хабар берілді.')}</article>`;
  }else if(app==='mail'&&a.attachments){
   const mail=a.mail[0];
   body.innerHTML=`<article class="os-mail"><span class="os-kicker">КІРІС ХАТ</span><h3>${e(mail.subject)}</h3>
     <p class="os-mail-sender">Кімнен: ${e(mail.sender)}</p><p>${e(mail.body)}</p>
     <div class="os-document"><h3>Тіркелген файлдар</h3>
     ${a.attachments.map((file,index)=>{
      const inspected=s.inspected.includes(file.id);
      const quarantined=s.quarantined.includes(file.id);
      return `<div class="os-setting-row"><span><strong>${index+1}-тіркеме</strong>${inspected?`<small>${e(file.title)} · ${e(file.kind)}</small>`:''}</span>
        ${quarantined?`<span class="os-done">Карантинде</span>`:inspected?button('quarantine-attachment','Карантинге жіберу', file.id,'lock'):button('attachment-info','Файл мәліметтері',file.id,'book')}</div>`;
     }).join('')}</div>${status('quarantine','Файл оқшауланды. Мұғалімге жіберілетін есепті толтыр.')}</article>`;
  }else if(app==='mail'){
   const mail=a.mail.find(m=>m.id===mailId)||a.mail[0];
   body.innerHTML=`<div class="os-mail-layout"><nav aria-label="Хаттар">${a.mail.map(m=>`<button type="button" data-mail="${m.id}" class="${m.id===mail.id?'selected':''}">${icon('mail')}<span>${e(m.subject)}<small>${e(m.sender)}</small></span>${s.quarantined.includes(m.id)?icon('lock'):''}</button>`).join('')}</nav><article class="os-mail"><span class="os-kicker">КІРІС ХАТ</span><h3>${e(mail.subject)}</h3><p class="os-mail-sender">Кімнен: ${e(mail.sender)}</p><p>${e(mail.body)}</p><div class="os-toolbar">${button('headers','Толық тақырыптар',mail.id,'mail')}${button('quarantine','Карантинге жіберу',mail.id,'lock')}</div>${s.inspected.includes(mail.id)?`<pre>${e(mail.headers)}</pre>`:''}${s.quarantined.includes(mail.id)?status('quarantine','Хат карантинге жіберілді'):''}</article></div>`;
  }else if(app==='files'){
   const files=a.files||[];const f=files.find(f=>f.id===activeFile);
   body.innerHTML=`<div class="os-file-toolbar">${icon('folder')}<span>Академия / ${e(mid)}</span></div><div class="os-file-grid">${files.map(f=>`<button type="button" data-file="${f.id}">${icon('book')}<span>${e(f.title)}</span></button>`).join('')}</div>${f&&s.inspected.includes(f.id)?`<article class="os-document"><h3>${e(f.title)}</h3><pre>${e(f.body)}</pre></article>`:note('Файлды ашып, тапсырманың дәлелдері мен талаптарын оқы.')}${mid==='privacy-lock'?`<div class="os-folder-row">${icon('folder')}<span><strong>photos/</strong><small>${done('private')?'Тек иесіне қолжетімді':'Барлығына ашық'}</small></span>${button('private','Жеке ету','','lock')}</div>`:''}${mid==='backup-restore'&&done('restore')?`<div class="os-document"><h3>Қалпына келтірілген файлдар</h3><p>сабақ.txt · жоба.txt</p>${button('verify-files','Бақылау сомаларын тексеру')}${status('verify','Екі файлдың бақылау сомасы дұрыс.')}</div>`:''}`;
  }else if(app==='settings'){
   if(mid==='password-vault')body.innerHTML=note('Бұл — сынақ аккаунты. Жаттығуға арналған тіркесті қолдан.')+form('password','Құпиясөзді күшейту',input('Сынақ құпиясөз тіркесі','Кемінде 15 таңба','password'),'Тіркесті орнату')+status('password','Ұзын құпиясөз тіркесі орнатылды. Нақты мәні сақталмайды.')+form('mfa','Екі қадамды растау',input('Растау қолданбасындағы алты таңбалы код','000000'),'Растауды қосу')+status('mfa','Екі қадамды растау қосылды.')+`<h3>Белсенді сеанстар</h3>${a.sessions.map(x=>`<div class="os-setting-row"><span>${e(x.title)}</span>${s.revoked.includes(x.id)?'<span class="os-done">Жабылды</span>':button('revoke','Сеансты жабу',x.id,'close')}</div>`).join('')}`;
   else body.innerHTML=`<h3>Браузер рұқсаттары</h3>`+form('location','Орналасу деректері',`<label>Сайт рұқсаты<select name="value"><option value="allow">Әрқашан рұқсат беру</option><option value="deny" ${done('location')?'selected':''}>Рұқсат бермеу</option></select></label>`)+status('location','Орналасу деректеріне рұқсат алынды.');
  }else if(app==='authenticator'){
   body.innerHTML=`<div class="os-authenticator">${icon('lock')}<h3>Академия · сынақ аккаунты</h3><span class="os-otp">${e(a.code)}</span><p>Кодты «Баптаулар» қолданбасындағы екі қадамды растау өрісіне енгіз.</p></div>`;
  }else if(app==='network'){
   if(mid==='wifi-rescue')body.innerHTML=`<h3>Wi-Fi басқаруы</h3>${button('scan','Желілерді сканерлеу','','globe')}${done('scan')?`<div class="os-networks">${a.networks.map(n=>`<div class="os-setting-row"><span>${icon('globe')}<strong>${e(n.name)}</strong><small>${e(n.security)} · ${e(n.owner)}</small></span>${s.connected===n.id?'<span class="os-done">Қосылған</span>':button('connect','Қосылу',n.id,'arrow')}</div>`).join('')}</div>`:''}`+form('auto','Қосылу баптауы',`<label>Ашық желілерге автоматты қосылу<select name="value"><option value="on">Қосулы</option><option value="off" ${done('auto')?'selected':''}>Өшірулі</option></select></label>`)+status('auto','Ашық желілерге автоматты қосылу өшірілді.');
   else if(mid==='network-defense')body.innerHTML=note('Талаптарды «Файлдар» қолданбасынан оқы. Барлық өзгеріс тек виртуалды серверге қолданылады.')+form('network-policy','web-01 желі саясаты',`<label class="os-checkbox"><input type="checkbox" name="https" ${s.network_policy?.https?'checked':''}>TCP 443 / HTTPS рұқсат етілсін</label><label>SSH үшін басқару желісі<input name="ssh_network" value="${e(s.network_policy?.ssh_network||'0.0.0.0/0')}" required></label><label class="os-checkbox"><input type="checkbox" name="default_deny" ${s.network_policy?.default_deny?'checked':''}>Басқа кіріс трафик бұғатталсын</label>`)+button('policy-test','Үш қосылымды тексеру','','globe')+(s.test_output?`<pre>${e(s.test_output)}\nHTTPS сырттан: рұқсат\nSSH сырттан: тыйым\nSSH басқару желісінен: рұқсат</pre>`:'');
   else body.innerHTML=`<h3>Виртуалды желі қалқаны</h3>${mid==='incident-response'?form('isolate','Жұмыс станциясын оқшаулау',input('Станция идентификаторы','agent-…'),'Оқшаулау')+status('isolate','Станция оқшауланды.'):''}`+form('block','IP мекенжайын бұғаттау',input('Журналда табылған сыртқы IP','198.51.100.…'),'Бұғаттау')+`<h3>Бұғатталған мекенжайлар</h3><pre>${e(s.blocked.join('\n')||'Тізім бос')}</pre>`+(mid==='log-hunt'?form('revoke','Бөтен сеансты жабу',input('Журналдағы сеанс идентификаторы','remote-…'),'Сеансты жабу')+status('revoke','Бөтен сеанс жабылды.'):'');
  }else if(app==='logs'){
   body.innerHTML=`<h3>${mid==='log-hunt'?'auth.log':'incident.log'}</h3>${button('inspect','Журналды ашу','logs','book')}${s.inspected.includes('logs')?`<pre class="os-log">${e(a.logs)}</pre>`:note('Оқиғалардың уақытын, құрылғыны және сыртқы IP мекенжайын тексер.')}`;
  }else if(app==='terminal'){
   const command={'update-shield':'sha256sum browser-1.3.1.pkg','log-hunt':'grep failed auth.log','secret-vault':'scan-secrets config.json'}[mid];
   body.innerHTML=`<div class="os-terminal"><p>CyberQuest OS · оқу терминалы</p><p>Қолдаулы пәрмен: <code>${e(command)}</code></p>${s.terminal_output?`<pre>${e(s.terminal_output)}</pre>`:''}${form('terminal','agent@academy:~$',input('Пәрмен',command),'Орындау')}</div>`;
  }else if(app==='report'){
   const attachment=mid==='attachment-quarantine';
   const prompt=attachment?'Тіркеменің толық атауын, қауіп белгісін және қабылдаған шараңды қысқаша жаз.':
     'Қандай қауіп тапқаныңды, оның доменін не IP мекенжайын және қабылдаған шараңды қысқаша жаз.';
   body.innerHTML=note(prompt)+form(attachment?'report-attachment':'report','Оқиға есебі',`<label>Талдау және қабылданған шаралар<textarea name="value" minlength="25" maxlength="1500" rows="7" required placeholder="Тапқан дәлелдеріңді жаз…">${e(s.report||'')}</textarea></label>`,'Есепті жіберу')+status('report','Есеп қабылданды.');
  }else if(app==='software'){
   body.innerHTML=`<div class="os-software">${icon('globe')}<h3>Academy Browser</h3><p>${done('install')?'1.3.1 орнатылған':'Орнатылған: 1.2.0 · Жаңарту: 1.3.1'}</p><p>Ресми қойма: packages.academy.example</p>${status('verify','SHA-256 тексерісі сәтті.')}${button('install','Тексерілген пакетті орнату','','layers')}${button('restart','Браузерді қайта іске қосу','','play')}${status('restart','Браузер жаңартылып, қайта іске қосылды.')}</div>`;
  }else if(app==='backup'){
   const clean=mid==='backup-restore'?'clean-0900':'clean-1400';
   body.innerHTML=`<h3>Көшірме қоймасы</h3>${form('restore','Қалпына келтіру',`<label>Көшірме<select name="value"><option value="damaged-latest">Соңғы көшірме · бүлінген</option><option value="${clean}" ${s.restored?'selected':''}>${clean} · оқиғадан бұрын, integrity=ok</option></select></label>`,'Қалпына келтіру')}${status('restore',mid==='backup-restore'?'сабақ.txt және жоба.txt қайтарылды. Файлдар қолданбасында тұтастығын тексер.':'Таза жүйелік көшірме қайтарылды.')}`;
  }else if(app==='editor'){
   body.innerHTML=form('save-code',mid==='web-repair'?'app.js':'config.json',`<label>Файл мазмұны<textarea name="value" class="os-code" rows="10" spellcheck="false" required>${e(s.code)}</textarea></label>`,'Файлды сақтау')+status('patch','Түзету тексеріліп, сақталды.')+(mid==='web-repair'?note('Нәтижені «Браузер» қолданбасында сына.'):note('Кілттің өзі кодта сақталмауы керек.'));
  }else if(app==='browser'){
   body.innerHTML=`<div class="os-address">${icon('lock')}academy.local/message-preview</div><h3>Хабарлама шығару сынағы</h3><p>Тексеріс қалыпты мәтін мен HTML үлгісінің код болып орындалмауын тексереді.</p>${button('web-test','Екі сынақты іске қосу','','play')}${s.test_output?`<pre>${e(s.test_output)}</pre><div class="os-browser-preview">${e('<img src=x onerror=demo()>')}</div>`:''}`;
  }else if(app==='vault'){
   body.innerHTML=`<div class="os-software">${icon('lock')}<h3>ACADEMY_KEY</h3><p>Күйі: ${done('rotate')?'жаңа сынақ кілті белсенді':'кілт жария болған'}</p>${button('rotate','Кілтті ауыстыру','','lock')}${status('rotate','Ескі сынақ кілті жарамсыз. Жаңа кілт орта қоймасында.')}<p>Кодтағы сілтеме: <code>ENV:ACADEMY_KEY</code></p></div>`;
  }else if(app==='access'){
   body.innerHTML=form('access-policy','service-web рұқсаттары',`<label>Рұқсаттар (үтір арқылы)<textarea name="value" rows="4" required>${e(s.permissions?.join(', ')||'admin, read:catalog, write:orders, delete:users')}</textarea></label>`,'Саясатты сақтау')+button('policy-test','Саясатты тексеру','','shield')+(s.test_output?`<pre>${e(s.test_output)}\nread:catalog: рұқсат\nwrite:orders: рұқсат\nadmin, delete:users: тыйым</pre>`:'');
  }
  if(view.completed){body.querySelectorAll('[data-operation] button,button[data-operation],input,select,textarea').forEach(el=>el.disabled=true);}
 }
 async function operate(action,value=''){
  if(busy)return;busy=true;q('#os-feedback').classList.remove('error');
  const oldButtons=[...os.querySelectorAll('button')].filter(b=>!b.disabled);oldButtons.forEach(b=>b.disabled=true);
  try{
   const result=await api('/missions/'+mid+'/actions',{action,value});view=result;renderTasks();
   if(activeApp)openApp(activeApp);
   q('#os-feedback').textContent=result.message;
   if(action==='finish'){clearInterval(pulse);await refresh();announceProgress();toast(result.awarded?`Миссия аяқталды! +${result.awarded} XP`:'Нәтиже сақталған.');}
  }catch(error){q('#os-feedback').textContent=error.message;q('#os-feedback').classList.add('error');}
  finally{busy=false;oldButtons.filter(b=>b.isConnected).forEach(b=>b.disabled=false);if(view)renderTasks();}
 }
 os.addEventListener('click',event=>{
  const app=event.target.closest('[data-app]'),operation=event.target.closest('button[data-operation]'),file=event.target.closest('[data-file]'),mail=event.target.closest('[data-mail]');
  if(app)openApp(app.dataset.app);
  if(operation)void operate(operation.dataset.operation,operation.dataset.value||'');
  if(file){activeFile=file.dataset.file;void operate('inspect',activeFile);}
  if(mail){mailId=mail.dataset.mail;openApp('mail');}
  if(event.target.closest('#os-close,#os-minimize'))q('#os-window').hidden=true;
  if(event.target.closest('#os-maximize'))q('#os-window').classList.toggle('is-maximized');
  if(event.target.closest('#os-finish'))void operate('finish');
 });
 os.addEventListener('submit',event=>{
  const f=event.target.closest('form[data-operation]');if(!f)return;event.preventDefault();const values=new FormData(f);let value=values.get('value')||'';
  if(f.dataset.operation==='network-policy')value=JSON.stringify({https:values.has('https'),ssh_network:values.get('ssh_network').trim(),default_deny:values.has('default_deny')});
  void operate(f.dataset.operation,value);
 });
 try{
  view=await api('/missions/'+mid+'/start',{});renderTasks();renderApps();openApp(view.mission.tools[0]);
  q('#os-elapsed').textContent=`${String(Math.floor(view.active_seconds/60)).padStart(2,'0')}:${String(Math.floor(view.active_seconds%60)).padStart(2,'0')}`;
  async function tick(){if(view.completed)return;try{const result=await api('/training/tick',{session_id:view.training_id,active:document.visibilityState==='visible'&&document.hasFocus()});q('#os-elapsed').textContent=`${String(Math.floor(result.active_seconds/60)).padStart(2,'0')}:${String(Math.floor(result.active_seconds%60)).padStart(2,'0')}`;}catch(error){q('#os-feedback').textContent=error.message;}}
  if(!view.completed){pulse=setInterval(tick,10000);void tick();}
  window.addEventListener('pagehide',()=>clearInterval(pulse),{once:true});
 }catch(error){q('#os-mission-title').textContent='Миссия ашылмады';q('#os-brief').textContent=error.message;q('#os-feedback').innerHTML='<a href="/missions">Миссиялар тізіміне қайту →</a>';}
}
