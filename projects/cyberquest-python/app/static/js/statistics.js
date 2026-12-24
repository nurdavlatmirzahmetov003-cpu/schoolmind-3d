import {createStatisticsOverview} from './statistics-overview.js?v=3';

export async function initStatistics({api,icon,run,show,toast,escapeHTML}){
  const root=document.querySelector('#statistics-page');
  const params=new URLSearchParams(location.search);
  let data, selected=params.get('module')||'network',filter='all',sort='position',direction=1,requestVersion=0;
  const $=s=>root.querySelector(s);
  const tabs=['overview','modules','labs','missions','activity'];
  let activeTab=tabs.includes(params.get('tab'))?params.get('tab'):params.has('module')?'modules':'overview';
  function switchTab(next,focus=false,updateUrl=true){
    if(!tabs.includes(next))return;
    activeTab=next;
    for(const tab of tabs){
      const button=$('#st-tab-'+tab);
      button.setAttribute('aria-selected',tab===next);
      button.tabIndex=tab===next?0:-1;
      $('#st-panel-'+tab).hidden=tab!==next;
    }
    if(updateUrl){
      const url=new URL(location.href);
      url.searchParams.set('tab',next);
      history.replaceState(null,'',url);
    }
    if(focus)$('#st-tab-'+next).focus();
  }
  switchTab(activeTab,false,false);
  const renderOverview=createStatisticsOverview(root,{icon,escapeHTML,show},switchTab);
  const duration=value=>{if(value===null||value===undefined)return '—';const s=Math.floor(value);return s>=3600?`${Math.floor(s/3600)} сағ ${Math.floor(s%3600/60)} мин`:s>=60?`${Math.floor(s/60)} мин ${s%60} с`:`${s} с`;};
  const label=m=>m.status==='completed'?'Аяқталды':m.status==='unavailable'?'Әзірленуде':m.status==='in_progress'?'Оқу басталды':'Басталмады';
  function render(){
    const chosen=data.modules.find(m=>m.id===selected)||data.modules.find(m=>m.id==='network');selected=chosen.id;
    $('#stats-sync-label').textContent='Деректер жаңартылды';
    $('#roadmap-total').textContent=`${data.completed_modules} / ${data.modules.length} АЯҚТАЛДЫ`;
    $('#roadmap-grid').innerHTML=data.modules.map(m=>`<button class="roadmap-module ${m.id===selected?'selected':''} ${m.progress===100?'completed':''} ${!m.available?'unavailable':''}" data-module-select="${m.id}" aria-pressed="${m.id===selected}" aria-label="${escapeHTML(m.title)}, ${m.progress}%, ${label(m)}"><span class="roadmap-number">${String(m.position).padStart(2,'0')}</span><strong class="roadmap-code">${m.code}</strong><span class="roadmap-name">${m.title}</span><span class="roadmap-mini-track"><span style="width:${m.progress}%"></span>${m.progress===100?icon('check'):''}</span><span class="roadmap-percent">${m.progress}%</span><small class="roadmap-availability">${m.available?'Қолжетімді':'Әзірленуде'}</small></button>`).join('');
    $('#active-training').innerHTML=`<div class="training-illustration"><img src="/static/assets/training-lab.webp" width="500" height="375" alt="Киберзертханадағы неон қалқан бейнеленген ноутбук"><span class="training-illustration-label">${icon(chosen.icon)} CYBERQUEST ACADEMY</span></div><div class="training-info"><p class="training-kicker">${chosen.available?'ТАҢДАЛҒАН ОҚУ МОДУЛІ':'АЛДАҒЫ ОҚУ МОДУЛІ'}</p><h2 id="active-training-title">${chosen.title}</h2><div class="training-tags"><span>${chosen.code}</span><span>${chosen.available?(chosen.content_key==='phishing'?'Практикалық сценарий':'Қысқа сабақ'):'Мазмұн әзірленуде'}</span></div><p class="training-description">${chosen.description}</p><div class="training-metrics"><div class="training-metric">${icon('timer')}<div><strong>${duration(chosen.duration_seconds)}</strong><small>Тіркелген уақыт</small></div></div><div class="training-metric">${icon('layers')}<div><strong>${chosen.attempts}</strong><small>Жауап беру әрекеті</small></div></div><div class="training-metric"><strong>${chosen.progress}%</strong><small>Орындалды</small></div></div><div class="training-action-row"><div class="training-progress" role="progressbar" aria-label="${chosen.title}" aria-valuenow="${chosen.progress}" aria-valuemin="0" aria-valuemax="100"><span style="width:${chosen.progress}%"></span></div>${chosen.available?`<button class="button primary" data-action="${chosen.action}">${chosen.progress===100?'Қайталау':'Оқуды бастау'} ${icon('arrow')}</button>`:`<button class="button outline" data-stat-action="unavailable">${icon('lock')} Әзірленуде</button>`}</div>${chosen.lab_id?`<a class="case-rules-link" href="/labs/${chosen.lab_id}?view=challenges">Практикалық зертхананы ашу</a>`:''}<div class="training-status ${chosen.available?'':'unavailable'}">${chosen.available?'<span class="online-dot"></span>':icon('lock')}${label(chosen)}</div></div>`;
    $('#performance-grid').innerHTML=[{icon:'layers',value:data.completed_scenarios,label:'Аяқталған сценарий',note:`${data.scenario_attempts} тіркелген жауап`},{icon:'chart',value:data.average_score,label:'Орташа ұпай',note:data.has_scenario_scores?'Тіркелген жауаптар бойынша':'Әзірге бағаланған жауап жоқ'},{icon:'trophy',value:data.achievement_count,label:'Ашылған жетістік',note:'Басты бетпен ортақ',gold:true},{icon:'star',value:data.best_score,label:'Ең жоғары ұпай',note:data.has_scenario_scores?'Сценарий нәтижесі':'Әзірге нәтиже жоқ',gold:true}].map(m=>`<div class="performance-metric ${m.gold?'gold':''}">${icon(m.icon)}<div><strong>${m.value}</strong><small>${m.label}</small><em>${m.note}</em></div></div>`).join('');
    $('#labs-stat-summary').innerHTML=`<div>${icon('flask')} Зертханалар: <strong>${data.completed_labs} / ${data.lab_total}</strong></div><div>Расталған кезең: <strong>${data.completed_lab_challenges}</strong></div><a href="/labs">Зертханаларға өту ${icon('arrow')}</a>`;
    $('#stats-xp-total').textContent=`${data.xp.toLocaleString('kk-KZ')} XP`;
    renderTable();
  }
  function renderTable(){
    let modules=data.modules.filter(m=>filter==='all'||(filter==='available'&&m.available)||(filter==='completed'&&m.progress===100));
    modules.sort((a,b)=>{const av=a[sort]??-1,bv=b[sort]??-1;return (av-bv)*direction;});
    $('#breakdown-count').textContent=`${modules.length} МОДУЛЬ`;
    $('#module-table-body').innerHTML=modules.length?modules.map(m=>`<tr class="${m.id===selected?'is-selected':''}"><td>${m.position}</td><th scope="row"><button class="module-name-button" data-module-select="${m.id}"><span>${m.code}</span><span>${m.title}</span></button></th><td><span class="row-status"><span class="status-dot ${m.progress===100?'green':m.available?'cyan':'muted'}"></span>${m.progress}%</span></td><td>${m.available?(m.content_key==='phishing'?'Сценарий':'Сабақ'):'Әзірленуде'}</td><td><span class="row-status">${m.status==='completed'?icon('check'):''}${label(m)}</span></td><td class="${m.best_score===100?'score-value':m.best_score===0?'score-zero':''}">${m.best_score??'—'}</td><td><span class="duration-cell">${icon('timer')}${duration(m.duration_seconds)}</span></td></tr>`).join(''):'<tr><td class="stats-empty" colspan="7">Аяқталған модуль әзірге жоқ. Қолжетімді сабақтан бастаңыз.</td></tr>';
    root.querySelectorAll('[data-sort]').forEach(button=>{button.closest('th').setAttribute('aria-sort',button.dataset.sort===sort?(direction===1?'ascending':'descending'):'none');});
  }
  async function load(){const current=++requestVersion;try{const result=await api('/statistics');if(current!==requestVersion)return;data=result;$('#statistics-error').hidden=true;render();renderOverview(result);}catch(error){if(current!==requestVersion)return;$('#statistics-error').hidden=false;$('#stats-sync-label').textContent='Байланысты тексеріңіз';toast(error.message);}}
  async function reports(){
    const {reports,limit}=await api('/statistics/reports');
    show(`<div class="modal-subtitle">ОРТАҚ ОҚУ ТАРИХЫ</div><h2 id="modal-title">Орындалу есептері</h2><p>Сабақ пен сценарийде берілген жауаптар. Дұрыс жауап — 100 ұпай, қате жауап — 0 ұпай.</p>${reports.length?`<table class="statistics-report-table"><thead><tr><th>Оқу мазмұны</th><th>Нәтиже</th><th>Ұпай</th></tr></thead><tbody>${reports.map(r=>`<tr><td>${r.title}<br><small>${new Date(r.created_at*1000).toLocaleString('kk-KZ',{timeZone:'Asia/Bishkek',dateStyle:'short',timeStyle:'short'})}</small></td><td>${r.correct?'Дұрыс жауап':'Қате жауап'}</td><td class="${r.correct?'score-value':'score-zero'}">${r.score}</td></tr>`).join('')}</tbody></table><p class="demo-note">Соңғы ${limit} жазбаға дейін көрсетіледі. Бұрын тіркелмеген ұпайлар мен уақыт автоматты түрде толтырылмайды.</p>`:'<p class="feedback">Әзірге жауап беру тарихы жоқ. Желі қауіпсіздігі сабағын немесе фишинг сценарийін орындаңыз.</p><div class="modal-actions"><button class="button primary" data-action="lesson">Сабақты ашу</button></div>'}`);
  }
  root.addEventListener('click',e=>{
    const tab=e.target.closest('[data-st-tab]');
    if(tab){switchTab(tab.dataset.stTab);return;}
    const module=e.target.closest('[data-module-select]');
    if(module&&data){selected=module.dataset.moduleSelect;const url=new URL(location.href);url.searchParams.set('module',selected);history.replaceState(null,'',url);render();root.querySelector('.roadmap-module.selected')?.focus({preventScroll:true});return;}
    const f=e.target.closest('[data-filter]');if(f){filter=f.dataset.filter;root.querySelectorAll('[data-filter]').forEach(b=>{b.classList.toggle('selected',b===f);b.setAttribute('aria-pressed',b===f);});renderTable();return;}
    const sorting=e.target.closest('[data-sort]');if(sorting){direction=sort===sorting.dataset.sort?-direction:1;sort=sorting.dataset.sort;renderTable();return;}
    const action=e.target.closest('[data-stat-action]')?.dataset.statAction;
    if(action==='retry')load();
    if(action==='reports')reports().catch(error=>toast(error.message));
    if(action==='unavailable'){const m=data.modules.find(m=>m.id===selected);show(`<div class="modal-subtitle">${m.code} · ӘЗІРЛЕНУДЕ</div><h2 id="modal-title">${m.title}</h2><p>${m.description}</p><p>Бұл модульдің оқу мазмұны әлі қосылған жоқ. Оны аяқтау немесе XP алу мүмкіндігі әзірге қолжетімсіз.</p><div class="modal-actions"><button class="button primary" data-action="lesson">Қолжетімді сабақты ашу ${icon('arrow')}</button></div>`);}
  });
  $('.st-tabs').addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    const index=tabs.indexOf(activeTab);
    const next=e.key==='Home'?0:e.key==='End'?tabs.length-1:(index+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
    switchTab(tabs[next],true);
  });
  window.addEventListener('cyberquest:progress-updated',load);
  await load();
}
