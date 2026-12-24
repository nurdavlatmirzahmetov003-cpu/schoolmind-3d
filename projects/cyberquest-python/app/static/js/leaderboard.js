const scopes=['overall','weekly','monthly','friends'];
const labels={overall:'Жалпы рейтинг',weekly:'Апталық рейтинг',monthly:'Айлық рейтинг',friends:'Достар',university:'Университет рейтингі'};
const colors={1:'gold',2:'silver',3:'bronze'};
const asset='/static/assets/leaderboard/reference/';
const fmt=n=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,'\u202f');
const dateLabel=iso=>iso.split('-').reverse().join('.');
const role=value=>value==='teacher'?'Оқытушы':'Студент';

export async function initLeaderboard({api,icon,show,escapeHTML:esc}){
  const root=document.querySelector('#leaderboard-page'),$=s=>root.querySelector(s);
  const board=$('#lb-results');
  let scope=new URLSearchParams(location.search).get('scope')||'overall';
  if(!Object.hasOwn(labels,scope))scope='overall';
  let data,request=0,sortKey='rank',sortDirection=1;

  const medal=(rank,tone)=>`<span class="lb-medal ${tone}" aria-hidden="true">${rank}</span>`;
  const portrait=(agent,small=false)=>`<span class="lb-avatar ${small?'small':''} ${['violet','cyan','rose'].includes(agent.avatar_key)?agent.avatar_key:'violet'}" aria-hidden="true"></span>`;
  const medalArt=(name)=>`<img src="${asset}${name}.webp" width="250" height="230" alt="" decoding="async">`;

  function podiumAgent(place,agent){
    const tone=colors[place], empty=!agent, own=agent&&agent.profile_id===data?.personal.profile_id;
    const className=`lb-podium-agent place-${place} ${tone} ${empty?'empty':''} ${own?'is-own':''}`;
    const content=`<span class="lb-medallion">${agent?portrait(agent):`<span class="lb-empty-portrait">${icon('user')}</span>`}${medalArt(tone)}${medal(agent?.rank??place,tone)}</span>
      <span class="lb-podium-plaque"><strong>${empty?'Орын бос':own?'Сен · '+esc(agent.name):esc(agent.name)}</strong>${empty?'<small>Қатысушы әлі жоқ</small>':`<small>${fmt(agent.xp)} XP</small><span class="lb-level">${agent.level}-деңгей</span>`}</span>`;
    return empty?`<div class="${className}">${content}</div>`:
      `<button type="button" class="${className}" data-lb-agent="${agent.profile_id}" aria-label="${esc(agent.name)}, ${agent.rank}-орын, ${fmt(agent.xp)} XP${own?', өз нәтижең':''}">${content}</button>`;
  }
  function renderPodium(agents=[]){
    $('#lb-podium').innerHTML=[2,1,3].map(place=>podiumAgent(place,agents[place-1])).join('');
  }

  function emptyCopy(){
    const states={
      friends_empty:['Достар рейтингі әлі бос','Рейтингте көрінетін расталған достар пайда болғанда, олардың нәтижелері осы жерде көрсетіледі.'],
      friends_unregistered:['Достар рейтингі қолжетімсіз','Бұл рейтингке қатысу үшін тіркелген, рейтингі ашық профиль және расталған достар қажет.'],
      university_missing:['Оқу орны көрсетілмеген','Университет рейтингіне оқу орны тіркелген профильдер қатысады.'],
      empty:['Арена алғашқы агенттерді күтуде','Тіркелген және рейтингте көрінуге келісім берген қатысушылар әзірге жоқ.']
    };
    return states[data?.state]||['Үздік үштік подиумда','Кесте төртінші қатысушы қосылғанда толығады.'];
  }
  function badgePreview(agent){
    if(!agent.badges.length)return '<span class="lb-no-badges" aria-label="Ашылған жетістік жоқ">—</span>';
    return `<span class="lb-row-badges" aria-label="${agent.achievements} жетістік">${agent.badges.map(b=>`<span class="lb-badge ${['gold','cyan','blue','green','purple'].includes(b.color)?b.color:'purple'}" title="${esc(b.title)}">${icon(b.icon)}</span>`).join('')}${agent.achievements>3?`<small>+${agent.achievements-3}</small>`:''}</span>`;
  }
  function renderTable(){
    const rows=data.top.slice(3);
    rows.sort((a,b)=>(sortKey==='name'?a.name.localeCompare(b.name,'kk-KZ'):a[sortKey]-b[sortKey])*sortDirection||a.rank-b.rank||a.profile_id-b.profile_id);
    const own=data.personal.profile_id;
    $('#lb-table-body').innerHTML=rows.length?rows.map(agent=>`
      <tr class="${agent.profile_id===own?'lb-own-row':''}" ${agent.profile_id===own?'aria-label="Сенің нәтижең"':''}>
        <td>${agent.rank}</td><th scope="row"><button type="button" class="lb-agent-cell" data-lb-agent="${agent.profile_id}" title="${esc(agent.name)}">${portrait(agent,true)}<strong>${agent.profile_id===own?'Сен · ':''}${esc(agent.name)}</strong>${agent.profile_id===own?icon('arrow'):''}</button></th>
        <td><span class="lb-level">${agent.level}</span></td><td>${fmt(agent.xp)} XP</td><td>${agent.completed_lessons} / ${agent.lesson_total}</td><td>${badgePreview(agent)}</td>
      </tr>`).join(''):(()=>{
        const [title,note]=emptyCopy();
        return `<tr><td colspan="6"><div class="lb-empty-state">${icon(data.state.startsWith('friends')?'user':'ranking')}<h3>${title}</h3><p>${note}</p>${!data.top.length?`<a href="/learning-path">Оқу жолына өту ${icon('arrow')}</a>`:''}</div></td></tr>`;
      })();
    root.querySelectorAll('[data-lb-sort]').forEach(button=>{
      const th=button.closest('th');
      if(button.dataset.lbSort===sortKey)th.setAttribute('aria-sort',sortDirection===1?'ascending':'descending');
      else th.removeAttribute('aria-sort');
    });
    $('#lb-participant-count').textContent=`${labels[scope]} · ${fmt(data.participant_count)} қатысушы`;
    $('#lb-status').textContent=rows.length?`${rows.length} агент кестеде көрсетілген.`:emptyCopy()[0];
  }

  function renderSeason(){
    const season=data.season;
    const headings={active:'Ағымдағы маусым',upcoming:'Келесі маусым',ended:'Соңғы маусым'};
    $('#lb-season-heading').textContent=season?headings[season.status]:headings.active;
    $('#lb-season-title').textContent=season?.title||'Жарияланбаған';
    $('#lb-season-dates').innerHTML=season?`${icon('timer')} ${dateLabel(season.start)} – ${dateLabel(season.end)}`:'Маусым мерзімі жарияланбаған.';
    $('#lb-reward-grid').innerHTML=data.rewards.length?data.rewards.map(reward=>`
      <button type="button" class="lb-reward ${colors[reward.rank]}" data-lb-reward="${reward.rank}" aria-label="${reward.rank}-орын: ${esc(reward.title)}" title="${esc(reward.title)}">
        <span class="lb-reward-rank">${reward.rank}</span><img src="${asset}chest-${reward.rank}.webp" width="160" height="100" alt="" decoding="async">
      </button>`).join(''):'<p class="lb-rewards-empty">Марапаттар әлі жарияланбаған.</p>';
  }

  function renderPersonal(){
    const p=data.personal;
    $('#lb-personal-rank').textContent=p.rank??'—';
    $('#lb-personal-state').textContent=p.rank===null?'Рейтингтегі орын әлі жоқ':p.rank<=10?'Үздік ондықтасың!':`${p.rank}-орын`;
    $('#lb-personal-note').textContent=p.xp_to_next_rank!==null?
      `${p.next_rank}-орынға жету үшін тағы ${fmt(p.xp_to_next_rank)} XP қажет.`:
      p.rank===1?'Осы рейтингте көш бастап тұрсың.':`Жиналғаны: ${fmt(p.xp)} XP · ${p.level}-деңгей`;
    const towardRank=p.xp_to_next_rank!==null;
    const percent=towardRank?Math.round(p.period_xp/(p.period_xp+p.xp_to_next_rank)*100):Math.round(p.level_progress/5);
    const bar=$('#lb-level-progress');
    bar.setAttribute('aria-label',towardRank?'Келесі орынға ілгерілеу':'Келесі деңгейге ілгерілеу');
    bar.setAttribute('aria-valuenow',percent);
    bar.firstElementChild.style.width=percent+'%';
  }

  function renderAdvice(){
    $('#lb-advice').innerHTML=data.advice.map(t=>`<li>${t.href?
      `<a href="${esc(t.href)}">${esc(t.label)}</a>`:`<button type="button" data-action="${esc(t.action)}">${esc(t.label)}</button>`}</li>`).join('');
  }
  function agentDetails(id){
    const agent=[...(data?.top||[]),...(data?.rising||[])].find(a=>a.profile_id===id);
    if(!agent)return;
    const extra=agent.level!==undefined?`<div><strong>${agent.level}</strong><small>Деңгей</small></div><div><strong>${agent.completed_lessons} / ${agent.lesson_total}</strong><small>Оқылған сабақ</small></div><div><strong>${agent.completed_labs}</strong><small>Аяқталған зертхана</small></div><div><strong>${agent.achievements}</strong><small>Жетістік</small></div>`:
      `<div><strong>+${fmt(agent.xp_growth)}</strong><small>Апталық XP өсімі</small></div>`;
    show(`<div class="modal-subtitle">${role(agent.role)}</div><h2 id="modal-title">${esc(agent.name)}</h2><p>${agent.rank?`Рейтингтегі орны: ${agent.rank}. `:''}${agent.university?`Оқу орны: ${esc(agent.university)}.`:'Оқу орны көрсетілмеген.'}</p><div class="lb-dialog-metrics"><div><strong>${fmt(agent.xp)} XP</strong><small>Таңдалған рейтингте</small></div><div><strong>${agent.missions}</strong><small>Орындалған миссия</small></div>${extra}</div>`);
  }
  function rewardDetails(rank){
    const item=data?.rewards.find(r=>r.rank===rank);
    if(!item)return;
    show(`<div class="modal-subtitle">${item.rank}-ОРЫНҒА АРНАЛҒАН МАРАПАТ</div><h2 id="modal-title">${esc(item.title)}</h2><p>${esc(item.description)}</p><p>Марапатты тарату әзірге іске қосылмаған.</p>`);
  }
  function rules(){
    const rising=data?.rising||[];
    show(`<h2 id="modal-title">Рейтинг қалай есептеледі?</h2><p>Орын таңдалған кезеңде жиналған XP бойынша анықталады. Бірдей XP жинаған агенттер бір орынды бөліседі. Кестені сұрыптау орындарды өзгертпейді.</p><p>Апта дүйсенбіде, ай бірінші күні басталады (UTC+6). Күні тіркелмеген XP жалпы рейтингке кіреді. Сабақтар, зертханалар мен жетістіктер барлық уақыт бойынша есептеледі.</p><p>Достар рейтингінде расталған және рейтингте көрінетін достар көрсетіледі. Жергілікті профиль қоғамдық рейтингке автоматты түрде қосылмайды.</p><h3>Апталық өсім</h3>${rising.length?`<ul>${rising.map(a=>`<li>${esc(a.name)} · +${fmt(a.xp_growth)} XP</li>`).join('')}</ul>`:'<p>Апталық XP өсімі әлі тіркелмеген.</p>'}<div class="modal-actions"><a class="button outline" href="/leaderboard?scope=university">Университет рейтингі ${icon('arrow')}</a></div>`);
  }

  async function load(){
    const version=++request;
    board.setAttribute('aria-busy','true');$('#lb-refresh').disabled=true;
    $('#lb-status').textContent='Рейтинг жаңартылуда…';
    try{
      const result=await api('/leaderboard?scope='+scope);
      if(version!==request)return;
      data=result;renderPodium(data.podium);renderTable();renderSeason();renderPersonal();renderAdvice();
    }catch{
      if(version!==request)return;
      data=undefined;renderPodium();
      $('#lb-table-body').innerHTML='<tr><td colspan="6"><div class="lb-empty-state"><h3>Рейтингті жүктеу мүмкін болмады</h3><p>Байланысты тексеріп, «Жаңарту» батырмасын бас.</p></div></td></tr>';
      $('#lb-status').textContent='Рейтингті жүктеу мүмкін болмады.';
    }finally{
      if(version===request){board.setAttribute('aria-busy','false');$('#lb-refresh').disabled=false;}
    }
  }
  function switchScope(next,focus=false){
    if(!Object.hasOwn(labels,next))return;
    const changed=scope!==next;
    scope=next;
    for(const button of root.querySelectorAll('[data-lb-scope]')){
      const active=button.dataset.lbScope===scope;
      button.setAttribute('aria-selected',active);
      button.tabIndex=active||(scope==='university'&&button.dataset.lbScope==='overall')?0:-1;
    }
    if(scope==='university'){board.removeAttribute('aria-labelledby');board.setAttribute('aria-label',labels[scope]);}
    else{board.removeAttribute('aria-label');board.setAttribute('aria-labelledby','lb-tab-'+scope);}
    const url=new URL(location.href);url.searchParams.set('scope',scope);history.replaceState(null,'',url);
    if(focus)$('#lb-tab-'+scope)?.focus();
    if(changed){data=undefined;sortKey='rank';sortDirection=1;renderPodium();$('#lb-table-body').innerHTML='<tr><td colspan="6" class="lb-loading">Рейтинг жүктелуде…</td></tr>';$('.lb-table-scroll').scrollTop=0;}
    void load();
  }

  root.addEventListener('click',event=>{
    const tab=event.target.closest('[data-lb-scope]');if(tab){switchScope(tab.dataset.lbScope);return;}
    const agent=event.target.closest('[data-lb-agent]');if(agent){agentDetails(Number(agent.dataset.lbAgent));return;}
    const reward=event.target.closest('[data-lb-reward]');if(reward){rewardDetails(Number(reward.dataset.lbReward));return;}
    const sort=event.target.closest('[data-lb-sort]');
    if(sort&&data){
      const next=sort.dataset.lbSort;
      sortDirection=next===sortKey?-sortDirection:['name','rank'].includes(next)?1:-1;
      sortKey=next;renderTable();$('.lb-table-scroll').scrollTop=0;return;
    }
    if(event.target.closest('#lb-refresh'))void load();
    if(event.target.closest('#lb-rules'))rules();
  });
  $('.lb-tabs').addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    event.preventDefault();const i=Math.max(0,scopes.indexOf(scope));
    switchScope(event.key==='Home'?scopes[0]:event.key==='End'?scopes.at(-1):scopes[(i+(event.key==='ArrowRight'?1:3))%scopes.length],true);
  });
  window.addEventListener('cyberquest:progress-updated',load);
  window.addEventListener('pageshow',event=>{if(event.persisted)void load();});
  switchScope(scope);
}
