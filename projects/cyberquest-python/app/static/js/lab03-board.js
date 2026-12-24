const networkLab='/labs/network-bastion';
const tasks=[
  {id:'wifi',icon:'network',name:'Wi-Fi қосылымын талдау',label:'Wi-Fi талдау',minutes:15,
    description:'Қолжетімді Wi-Fi желілерін талда, күмәнді немесе қауіпсіз емес қосылымдарды анықта және қауіпсіз желіні таңда.',
    brief:'Желі атауын, ашық не қорғалғанын және шифрлау түрін салыстыр.'},
  {id:'router',icon:'router',name:'Маршрутизаторды қорғау',label:'Маршрутизатор қауіпсіздігі',minutes:20,
    description:'Маршрутизатор параметрлерін тексер, белгісіз құрылғыларды анықта және негізгі қауіпсіздік баптауларын күшейт.',
    brief:'Қосылған құрылғылар тізімін және маршрутизатордың қорғаныс күйін қара.'},
  {id:'protection',icon:'shieldCheck',name:'Wi-Fi желісін қорғау',label:'Желіні қорғау',minutes:15,
    description:'Wi-Fi желісін қауіпсіз бапта: шифрлау, қонақ желісі, брандмауэр, әкімші құпиясөзі және микробағдарлама.',
    brief:'Шифрлау мен брандмауэр параметрлерін қарап, әрқайсысының не үшін қажет екенін анықта.'},
];
const glyphs={
  router:'<rect x="2" y="13" width="20" height="7" rx="2"/><path d="M7 13V4m10 9V4M6 16.5h.1m4 0h.1m4 0h.1"/>',
  shieldCheck:'<path d="m12 2 9 4-2 10q-2 4-7 6-5-2-7-6L3 6Zm-4 10 3 3 5-6"/>',
  gem:'<path d="M12 2 21 7v10l-9 5-9-5V7Zm0 4 5 3v6l-5 3-5-3V9Z"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  warning:'<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 3h.01"/>',
  phone:'<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M10 18h4"/>',
  refresh:'<path d="M21 4v5h-5M3 20v-5h5m-4 0A8 8 0 0 0 19 17M5 7a8 8 0 0 1 15 2"/>',
  gift:'<path d="M2 8h20v5H2zm2 5h16v9H4zm8-5v14M12 8c-6 0-8-1-8-4a2 2 0 0 1 3-2q4 2 5 6Zm0 0c6 0 8-1 8-4a2 2 0 0 0-3-2q-4 2-5 6Z"/>',
  laptop:'<rect x="4" y="3" width="16" height="14" rx="1"/><path d="m4 17-2 4h20l-2-4"/>',
  pencil:'<path d="m4 17-1 4 4-1L20 7l-3-3Zm10-10 3 3"/>',
};
const networks=[
  ['HomeNet_5G','Қосылған, қорғалған (WPA3)','selected'],
  ['OfficeNet','Қорғалған (WPA2)','protected'],
  ['Free_WiFi_Cafe','Ашық желі (қорғаныс жоқ)','open'],
  ['HomeNet_2.4G','Қорғалған (WPA2)','protected'],
  ['Guest_Hotel','Қорғалған (WPA2)','protected'],
];
const connected=[
  ['laptop','MyLaptop','192.168.1.101','A4:5E:60:28:91:E3'],
  ['phone','Phone (Aina)','192.168.1.102','B8:27:EB:4C:12:77'],
  ['monitor','SmartTV','192.168.1.103','D0:76:50:9A:3F:21'],
  ['warning','Белгісіз құрылғы','192.168.1.150','3C:97:0E:60:44:82'],
];
const config=[
  ['lock','Шифрлау','Wi-Fi қауіпсіздігі','WPA3 (ұсынылады)','select'],
  ['gear','Қонақ желісі','Қонақтар үшін бөлек желі','Қосулы','switch'],
  ['shieldCheck','Брандмауэр (Firewall)','Желіні сыртқы шабуылдардан қорғау','Қосулы','switch'],
  ['user','Әкімші құпиясөзі','••••••••••','Күшті','password'],
  ['refresh','Микробағдарлама','v1.4.7 (Өзекті)','','firmware'],
];
const routerMenu=[
  ['home','Шолу'],['laptop','Қосылған құрылғылар'],['sliders','Желі параметрлері'],
  ['gear','Қауіпсіздік'],['shield','Жүйе'],['refresh','Микробағдарлама'],
];

export function lab03Glyph(icon){
  return name=>glyphs[name]?`<i aria-hidden="true"><svg viewBox="0 0 24 24">${glyphs[name]}</svg></i>`:icon(name);
}

export function lab03System(glyph){
  const badge=(symbol,text)=>`<span>${glyph(symbol)} ${text}</span>`;
  return `    <header class="cqn-system">
      <div class="cqn-brand">${glyph('gem')}<span><strong>CyberQuest OS</strong><small>CYBER ACADEMY</small></span></div>
      <div class="cqn-system-lab">${badge('flask','LAB-03')}<span>Желілік қауіпсіздік</span>${badge('ranking','Орта деңгей')}</div>
      <div class="cqn-profile">
        <span>${glyph('gem')} <b data-cqn-xp>—</b> XP</span>
        <span>${glyph('crown')} <b data-cqn-level>—</b> деңгей</span>
      </div>
      <div class="cqn-window">
        <button type="button" data-action="notifications" aria-label="Хабарландырулар" title="Хабарландырулар">${glyph('bell')}<span data-cqn-unread hidden></span></button>
      </div>
    </header>`;
}

export async function syncLab03Profile(element,api){
  const number=new Intl.NumberFormat('kk-KZ');
  const profile=await api('/dashboard');
  element.querySelector('[data-cqn-xp]').textContent=number.format(profile.xp);
  element.querySelector('[data-cqn-level]').textContent=number.format(profile.level);
}

export function createLab03Board({api,icon,onRoom,onWifi,labWindow}){
  const element=document.createElement('section');
  element.className='cqn';
  element.hidden=true;
  element.setAttribute('aria-labelledby','cqn-title');
  const glyph=lab03Glyph(icon);
  const frame='<div class="cqn-frame" aria-hidden="true"></div>';
  const badge=(symbol,text)=>`<span>${glyph(symbol)} ${text}</span>`;
  const glowShield=`<div class="cqn-glow-shield" aria-hidden="true"><div>${glyph('network')}</div></div>`;
  const switchPreview=`<span class="cqn-switch" title="Қосулы" role="img" aria-label="Қосулы"></span>`;
  const briefDialog=`
    <dialog class="cqn-dialog" aria-labelledby="cqn-dialog-title">
      <header><h2 id="cqn-dialog-title"></h2><button type="button" data-cqn-close-dialog aria-label="Терезені жабу">${glyph('close')}</button></header>
      <div class="cqn-dialog-body"></div>
    </dialog>`;
  const deviceTable=(full=false)=>`<div class="cqn-device-table ${full?'is-expanded':''}"><table>
    <thead><tr><th>Құрылғы атауы</th><th>IP мекенжайы</th><th>MAC мекенжайы</th></tr></thead>
    <tbody>${connected.map(([kind,name,ip,mac])=>`<tr class="${kind==='warning'?'is-unknown':''}">
      <td>${glyph(kind)} <span>${name}</span></td><td>${ip}</td><td>${mac}</td></tr>`).join('')}</tbody>
    </table></div>`;
  const previews={
    wifi:`<div class="cqn-wifi-preview" aria-label="Wi-Fi желілерінің үлгісі">
      <section class="cqn-preview-box cqn-networks"><header>${glyph('arrow')}<h3>Wi-Fi</h3>${switchPreview}</header>
        <ul>${networks.map(([name,description,state])=>`<li data-network-state="${state}">
          <span>${glyph('network')}</span><div><strong>${name}</strong><small>${description}</small></div>
          ${glyph(state==='selected'?'check':state==='open'?'warning':'lock')}</li>`).join('')}</ul></section>
      <div class="cqn-wifi-stats"><section class="cqn-preview-box"><header><h3>Желіні талдау</h3>${glyph('info')}</header>
        <dl><div>${glyph('network')}<dt>Желілер саны</dt><dd>${networks.length}</dd></div>
          <div class="cqn-green">${glyph('shieldCheck')}<dt>Қорғалған</dt><dd>${networks.filter(network=>network[2]!=='open').length}</dd></div>
          <div class="cqn-red">${glyph('warning')}<dt>Ашық</dt><dd>${networks.filter(network=>network[2]==='open').length}</dd></div></dl>
      </section><section class="cqn-preview-box cqn-risk"><h3>Қауіп деңгейі</h3><b>Орташа</b><div aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div></section></div></div>`,
    router:`<div class="cqn-preview-box cqn-router-preview" aria-label="Маршрутизатор интерфейсінің үлгісі">
      <div class="cqn-router-side"><div>${glyph('network')}<span><b>CyberQuest Router</b><small>AX3000</small></span></div>
        <ul>${routerMenu.map(([symbol,label],i)=>`<li ${i===0?'class="is-active"':''}>${glyph(symbol)}<span>${label}</span></li>`).join('')}</ul></div>
      <div class="cqn-router-main"><div class="cqn-router-banner">
        <div class="cqn-router-art" aria-hidden="true"></div>
        <section><span>${glyph('shieldCheck')}</span><div><small>Қауіпсіздік күйі</small><strong>Қорғалған</strong></div>
          <p>WPA3 · Брандмауэр қосулы</p></section></div>
      <section class="cqn-connected"><header><h3>Қосылған құрылғылар (${connected.length})</h3>
        <button type="button" data-cqn-devices>Толық тізім ${glyph('arrow')}</button></header>${deviceTable()}</section>
      <div class="cqn-router-footer">${[
          ['network','Wi-Fi қауіпсіздігі','WPA3 (AES)'],['shieldCheck','Брандмауэр','Қосулы'],['refresh','Микробағдарлама','v1.4.7 (Өзекті)']
        ].map(([symbol,title,status])=>`<span>${glyph(symbol)}<span><small>${title}</small><b>${status}</b></span></span>`).join('')}</div></div></div>`,
    protection:`<div class="cqn-preview-box cqn-protection-preview" aria-label="Wi-Fi қорғаныс параметрлерінің үлгісі">
      <header>${glyph('gear')}<h3>Желінің қауіпсіздік параметрлері</h3></header>
      <div class="cqn-protection-content"><div class="cqn-shield-column">${glowShield}<span>Wi-Fi қорғауы</span><b>Белсенді</b></div>
        <dl>${config.map(([symbol,title,subtitle,value,type])=>`<div data-config-kind="${type}">${glyph(symbol)}
          <div><dt>${title}</dt><dd>${subtitle}</dd></div>
          ${type==='switch'?switchPreview:type==='password'?`<span class="cqn-password"><span class="cqn-strong">${value}<i class="cqn-strength-meter" aria-hidden="true"></i></span>${glyph('pencil')}</span>`:type==='firmware'?glyph('refresh'):`<span class="cqn-option">${value} ${glyph('chevron')}</span>`}
        </div>`).join('')}</dl></div></div>`,
  };
  const taskCard=(task,i)=>`
    <article class="cqn-card" id="cqn-${task.id}" aria-labelledby="cqn-title-${task.id}">
      ${frame}<header class="cqn-card-heading">
        ${glyph(task.icon)}
        <h2 id="cqn-title-${task.id}">Тапсырма ${i+1}. ${task.name}</h2>
        <div class="cqn-task-meta">${badge('clock',`≈ ${task.minutes} минут`)}${badge('gem','+150 XP')}</div>
      </header>
      <p class="cqn-card-description">${task.description}</p>
      ${previews[task.id]}
      <button type="button" class="cqn-launch" data-cqn-task="${task.id}" aria-label="${task.name} · Бастау">Бастау ${glyph('arrow')}</button>
    </article>`;
  element.innerHTML=`
    ${lab03System(glyph)}
    <div class="cqn-body">
      <section class="cqn-hero" aria-labelledby="cqn-title">
        ${frame}<div class="cqn-hero-art" aria-hidden="true"></div>
        <div class="cqn-hero-copy">
          <div class="cqn-kicker"><b>LAB-03</b><i aria-hidden="true"></i></div>
          <h1 id="cqn-title" tabindex="-1">Желілік <em>қауіпсіздік</em></h1>
          <p>Жергілікті желінің қауіпсіздігін талдау, маршрутизаторды қорғау және Wi-Fi желісінің параметрлерін дұрыс баптау.</p>
          <nav aria-label="LAB-03 тапсырмалары">${tasks.map(task=>`<button type="button" data-cqn-focus="${task.id}">${glyph(task.icon)}<span>${task.label}</span></button>`).join('')}</nav>
        </div>
        <aside class="cqn-nexo" aria-label="NEXO көмекшісі">
          <img src="/static/assets/nexo.webp" width="122" height="137" alt="">
          <div><h2>NEXO</h2><p>AI ассистенті</p></div>
          <p class="cqn-nexo-message">Сәлем! Бұл зертханада сен желілік қауіпсіздіктің маңызды аспектілерін практикада орындайсың. Маршрутизаторды қорғап, Wi-Fi параметрлерін дұрыс баптайық!
          <span class="cqn-wave" aria-hidden="true">${Array.from({length:17},(_,i)=>`<i style="--bar:${4+Math.round(Math.abs(Math.sin(i*.76))*21*(1-Math.abs(i-8)/10))}px"></i>`).join('')}</span></p>
        </aside>
      </section>
      <div class="cqn-grid">${tasks.map(taskCard).join('')}</div>
      <footer class="cqn-progress">
        ${frame}
        <div class="cqn-progress-title">${glyph('flask')}<span><strong>LAB-03 прогресі</strong><small>Желілік қауіпсіздік</small></span></div>
        <ol>${tasks.map((task,i)=>`<li><span>${String(i+1).padStart(2,'0')}</span><b>${['Wi-Fi талдау','Маршрутизаторды қорғау','Wi-Fi желісін қорғау'][i]}</b><small data-cqn-progress="${task.id}">—/1</small></li>`).join('')}</ol>
        <div class="cqn-reward" title="Жоспарланған сыйақы"><span>Жалпы сыйақы</span><strong>${glyph('gem')} 500 XP</strong></div>
        <div class="cqn-achievement">${glyph('gift')}<span>LAB-03 аяқтағаны үшін <strong>арнайы жетістік</strong></span></div>
      </footer>
    </div>${briefDialog}`;
  const $=selector=>element.querySelector(selector);
  const dialog=$('.cqn-dialog');
  let lastTrigger=null;
  let pending;
  function showDialog(title,body,trigger){
    $('#cqn-dialog-title').textContent=title;
    $('.cqn-dialog-body').innerHTML=body;
    lastTrigger=trigger;
    dialog.showModal();
  }
  function syncNotice(){
    $('[data-cqn-unread]').hidden=document.querySelector('#notification-dot')?.hidden!==false;
  }
  const notification=document.querySelector('#notification-dot');
  if(notification){
    new MutationObserver(syncNotice).observe(notification,{attributeFilter:['hidden']});
    syncNotice();
  }
  dialog.addEventListener('close',()=>lastTrigger?.focus({preventScroll:true}));
  element.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    if(button.hasAttribute('data-cqn-close-dialog'))dialog.close();
    if(button.dataset.cqnFocus){
      const card=$('#cqn-'+button.dataset.cqnFocus);
      card.scrollIntoView({block:'nearest',behavior:'instant'});
      card.querySelector('.cqn-launch').focus({preventScroll:true});
    }
    if(button.dataset.cqnTask){
      const task=tasks.find(item=>item.id===button.dataset.cqnTask);
      if(task.id==='wifi'){onWifi();return;}
      showDialog(task.name,`<p>${task.brief}</p><p class="cqn-dialog-status">${glyph('info')} Ішкі тапсырма экраны әзірленуде.</p>`,button);
    }
    if(button.hasAttribute('data-cqn-devices'))showDialog('Қосылған құрылғылар',deviceTable(true),button);
  });
  element.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!dialog.open&&!labWindow.isFull()&&!event.defaultPrevented){
      event.preventDefault();
      onRoom();
    }
  });
  return {
    element,
    open(){
      element.hidden=false;
      $('#cqn-title').focus({preventScroll:true});
      pending??=Promise.allSettled([syncLab03Profile(element,api),api(networkLab)])
        .then(([,lab])=>{
          if(lab.status==='fulfilled'){
            const completed=new Set(lab.value.run?.completed??[]);
            tasks.forEach(task=>{$(`[data-cqn-progress="${task.id}"]`).textContent=`${Number(completed.has(task.id))}/1`;});
            const launch=$('[data-cqn-task="wifi"]');
            const label=completed.has('wifi')?'Қайта қарау':'Бастау';
            launch.innerHTML=label+' '+glyph('arrow');
            launch.setAttribute('aria-label',tasks[0].name+' · '+label);
          }
        }).finally(()=>{pending=null;});
    },
    close(){
      if(dialog.open)dialog.close();
      element.hidden=true;
    },
  };
}
