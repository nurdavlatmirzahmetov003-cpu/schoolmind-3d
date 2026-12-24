import {formatRemaining} from './preference-utils.js';
import {reveal} from './motion.js?v=1';
export async function initLearning({api,icon,run,show,toast,escapeHTML:esc,beginTraining,stopTraining,refresh,announceProgress}){
  const $=(s,r=document)=>r.querySelector(s);
  const $$=(s,r=document)=>[...r.querySelectorAll(s)];
  const image=n=>`/static/assets/learning/island-${n}.webp`;
  const mapImage=n=>[3,4,5,6].includes(n)?`/static/assets/learning/reference/island-${n}.webp`:image(n);
  const moduleStatus=m=>m.locked?'Құлыптаулы':m.progress===100?'Аяқталды':'Қолжетімді';
  const labels={reading:'Материал және жеке жаттығу'};
  const meter=(value,label)=>`<div class="lp-meter" role="progressbar" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${value}"><span style="width:${value}%"></span></div>`;
  const status=l=>l.completed&&l.practice_completed?'Аяқталды':l.locked?'Құлыптаулы':l.available?'Қолжетімді':'Жақында';
  const tag=l=>{const label=status(l),done=label==='Аяқталды';return `<span class="lp-lesson-status ${done?'done':!l.available?'planned':''}">${icon(done?'check':l.available?'book':'lock')}${label}</span>`;};
  const root=$('#learning-page');
  if(root){
    let data,tab=new URLSearchParams(location.search).get('tab')||'map',moduleFilter='all',query='',version=0,trackPending=false;
    const tabs=['map','modules','lessons','practice'];
    const views=[...tabs,'progress','certificates'];
    const atlas='/static/assets/learning/reference/atlas-';
    const groupIcons={primary:'shield',middle:'book',upper:'crown'};
    const celebratedGroups=new Set();
    let fireworksObserver;
    if(!views.includes(tab))tab='map';
    function renderTracks(){
      const group=data.school_groups.find(group=>group.id===data.track.group)||data.school_groups[0];
      $('#lp-track-options').innerHTML=data.school_groups.map(item=>{
        const glyph=groupIcons[item.id];
        const [title,years]=item.title.split(' (');
        return `<button type="button" class="lp-track-choice lp-track-${item.color}" data-lp-school-group="${esc(item.id)}" aria-pressed="${item.id===group?.id}">
          <span class="lp-track-copy">${icon(glyph)}<b>${esc(title)}</b><small>(${esc(years)}</small></span>
          <img src="${atlas}v2-track-${esc(item.id)}.webp" alt="" width="164" height="140">
          <span class="lp-track-check" aria-hidden="true">${icon('check')}</span>
        </button>`;
      }).join('');
      const picker=$('#lp-grade-options');
      picker.hidden=!group;
      picker.innerHTML=group?`<label for="lp-select-grade">Сынып <select id="lp-select-grade" ${trackPending?'disabled':''}><option value="">Сыныпты таңдаңыз</option>${group.grades.map(grade=>`<option value="${esc(grade.id)}" ${grade.id===data.track.id?'selected':''}>${esc(grade.title)}</option>`).join('')}</select></label>`:'';
    }
    function renderInsights(){
      $('#lp-total').innerHTML=`<h2>${icon('chart')} Оқу прогресі</h2><div class="lp-total-body"><div class="lp-ring" style="--p:${data.overall}" role="progressbar" aria-label="Оқу жолының прогресі" aria-valuenow="${data.overall}" aria-valuemin="0" aria-valuemax="100"><strong>${data.overall}%</strong></div><dl><div><dt>${icon('book')} Аяқталған модуль</dt><dd>${data.completed_modules} / ${data.module_total}</dd></div><div><dt>${icon('play-circle')} Орындалған сабақ</dt><dd>${data.completed_lessons} / ${data.lesson_total}</dd></div><div><dt>${icon('star')} Жиналған XP</dt><dd>${data.xp.toLocaleString('kk-KZ')} XP</dd></div></dl></div>`;
      const l=data.current_lesson;
      $$('[data-nexo-draft],[data-lp-context]',root).forEach(button=>{
        button.dataset.nexoTopic=button.dataset.lpContext==='module'?'module:'+l.module_id:'lesson:'+l.id;
      });
    }
    async function renderLevel(v) {
      const panel=$('#lp-level-rank');
      const rankUrl='/leaderboard';
      let personal;
      try { ({personal}=await api(rankUrl)); } catch { /* Ranking is optional for the learning view. */ }
      if(v!==version)return;
      const xp=personal?.xp ?? data.xp;
      const level=personal?.level ?? 1+Math.floor(xp/500);
      const levelProgress=personal?.level_progress ?? xp%500;
      panel.innerHTML=`<div class="lp-level-grid">
        <div><h2>${icon('layers')} Деңгей</h2><strong>${level} деңгей</strong>
          ${meter(levelProgress/5,'Келесі деңгейге дейін')}<small>${levelProgress} / 500 XP</small>
        </div><a href="${rankUrl}" aria-label="Көшбасшылар рейтингін ашу"><h2>${icon('crown')} Рейтинг</h2><strong># ${personal?.rank ?? '—'}</strong></a>
      </div>
      <div class="lp-level-links"><a id="lp-extra-progress" href="?tab=progress" data-lp-switch="progress">Прогресс</a>
        <a id="lp-extra-certificates" href="?tab=certificates" data-lp-switch="certificates">Сертификаттар</a></div>`;
    }
    const badgeSlots=[['first','shield'],['code','code'],['shield','route'],['pro','shield']];
    async function renderAchievements(v){
      const host=$('#lp-achievement-badges');
      try{
        const {badges}=await api('/achievements');
        if(v!==version)return;
        host.innerHTML=badgeSlots.map(([id,symbol])=>{
          const badge=badges.find(b=>b.id===id);
          if(!badge)return '';
          const label=badge.title+' · '+(badge.unlocked?'Ашылды':'Құлыптаулы');
          return `<button class="lp-achievement ${badge.unlocked?'earned':''}" type="button" data-action="badge:${id}" aria-label="${esc(label)}" title="${esc(label)}">${icon(badge.unlocked?symbol:'lock')}</button>`;
        }).join('');
      }catch{
        if(v===version)host.textContent='Оқу жетістіктерін жүктеу мүмкін болмады.';
      }
    }
    function renderMap(){
      const lessons=data.map_courses[data.track.group]||[];
      const artwork=['bridge','vault','spire','pavilion','garden'];
      const project=data.project;
      const state=step=>step.progress===100?'completed':step.locked?'locked':'ready';
      const stateText={completed:'Аяқталды',locked:'Құлыптаулы',ready:'Қолжетімді'};
      const stateIcons={completed:'check',locked:'lock',ready:'play'};
      const laurel=side=>`<svg class="lp-project-laurel lp-project-laurel--${side}" viewBox="0 0 34 49" width="0" height="0" aria-hidden="true">
        <path d="M29 46C13 39 4 23 9 5" fill="none"/>
        <path d="M9 16C3 11 5 5 11 1c1 6 0 10-2 15ZM8 26C1 23 0 16 2 11c6 4 7 9 6 15Zm4 9C5 34 1 29 1 24c6 1 10 5 11 11Zm6 7C11 43 5 40 3 35c7-1 12 2 15 7Zm5 4c-6 3-11 2-15-1 6-4 11-2 15 1ZM10 23c-1-6 2-11 7-13 1 6-1 11-7 13Zm4 10c-2-6 1-11 5-14 2 6 0 11-5 14Zm5 8c-1-6 2-10 7-13 1 6-2 10-7 13Z"/>
      </svg>`;
      const islands=lessons.slice(0,artwork.length).map((lesson,index)=>{
        const step=state(lesson);
        return `<a class="lp-island lp-island--${artwork[index]} ${step}" href="${esc(lesson.url)}"
          aria-label="${index+1}. ${esc(lesson.title)} · ${stateText[step]}">
          <img src="${atlas}v4-${artwork[index]}.webp" alt="" decoding="async">
          <strong><span class="lp-step-number" aria-hidden="true">${index+1}</span><span class="lp-island-name${lesson.title.length>=38?' lp-island-name--long':''}">${esc(lesson.title)}</span>
            <span class="lp-step-status" aria-hidden="true">${icon(stateIcons[step])}</span></strong>
        </a>`;
      }).join('');
      return `<div class="lp-map" aria-label="Киберқауіпсіздік сабақтарының оқу картасы">
        <svg class="lp-map-route" viewBox="0 0 1000 500" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <defs><path id="lp-map-route-track" d="M292 108C425 58 611 58 752 108S968 186 862 284C858 366 711 393 522 428C324 395 177 371 182 284C76 191 149 139 292 108Z"/></defs>
          <use class="lp-route-glow" href="#lp-map-route-track"/>
          <use class="lp-route-rim" href="#lp-map-route-track"/>
          <use class="lp-route-light" href="#lp-map-route-track"/>
          <use class="lp-route-sparks" href="#lp-map-route-track"/>
        </svg>
        <a class="lp-map-core ${state(project)}" href="${esc(project.url)}" aria-label="Қорытынды жоба · ${stateText[state(project)]}">
          <img src="${atlas}v8-academy.webp" alt="" decoding="async">
          <span class="lp-academy-plaque"><span class="lp-project-crown" aria-hidden="true">${icon('crown')}</span>
            ${laurel('left')}Қорытынды жоба<small>(CYBER ACADEMY)</small>${laurel('right')}</span>
          ${project.locked?'':'<span class="lp-fireworks" aria-hidden="true"></span>'}
        </a>
        ${islands}
      </div>`;
    }
    function watchAcademyFireworks(){
      fireworksObserver?.disconnect();
      const fireworks=$('.lp-fireworks',root);
      const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
      if(!fireworks||reducedMotion.matches)return;
      const group=data.track.group;
      if(celebratedGroups.has(group))return;
      fireworksObserver=new IntersectionObserver(async ([entry],observer)=>{
        if(entry.intersectionRatio<.75)return;
        observer.disconnect();
        const account=await api('/auth/status').catch(()=>null);
        const profile=account?.identity?.profile_id;
        if(profile==null||!fireworks.isConnected||reducedMotion.matches||celebratedGroups.has(group))return;
        const key=`cyberquest:academy-fireworks:${profile}:${group}`;
        try{
          if(localStorage.getItem(key))return;
          localStorage.setItem(key,'seen');
        }catch{ /* Keep the celebration one-time for this page when storage is unavailable. */ }
        celebratedGroups.add(group);
        const sparks=Array.from({length:12},(_,i)=>`<i style="--angle:${i*30}deg"></i>`).join('');
        fireworks.innerHTML=['gold','lilac','cyan'].map(color=>`<span class="lp-firework lp-firework--${color}">${sparks}</span>`).join('');
      },{threshold:.75});
      fireworksObserver.observe(fireworks);
    }
    function renderModules(){
      return `<div class="lp-view-heading"><div><h2>Киберқауіпсіздік · ${data.module_total} тақырып</h2><p>${esc(data.track.title)} бағыты · ${data.lesson_total} сабақ</p></div><span>${data.completed_modules} / ${data.module_total}</span></div>
        <div class="lp-module-grid">${[...data.modules,data.project].map(m=>{
          const project=m.kind==='project';
          const label=project?'ҚОРЫТЫНДЫ ЖҰМЫС':'МОДУЛЬ '+String(m.number).padStart(2,'0');
          return `<article class="lp-module-card"><a href="${m.url}"><img src="${mapImage(m.art)}" alt="" width="160" height="200" loading="lazy"><span>${label}</span><h3>${esc(m.title)}</h3></a>
            <p>${esc(m.description)}</p><div><span>${project?moduleStatus(m):`${m.completed_lessons} / ${m.total_lessons} сабақ`}</span><strong>${m.progress}%</strong></div>
            ${meter(m.progress,m.title)}<a class="lp-text-link" href="${m.url}">${m.locked?'Ашылу шартын қарау':project?'Жобаны ашу':'Сабақтарды ашу'} ${icon(m.locked?'lock':'arrow')}</a></article>`;
        }).join('')}</div>`;
    }
    function lessonRows(){
      const rows=data.lessons.filter(l=>(moduleFilter==='all'||l.module_id===moduleFilter)&&(!query||l.title.toLocaleLowerCase('kk-KZ').includes(query.toLocaleLowerCase('kk-KZ'))));
      return rows.length?rows.map(l=>{const m=data.modules.find(m=>m.id===l.module_id);return `<a class="lp-lesson-row" href="${l.url}"><span class="lp-lesson-number">${m.number}.${l.number}</span><span class="lp-lesson-name"><strong>${l.title}</strong><small>${m.title} · ${labels[l.kind]}</small></span>${tag(l)}${icon('arrow')}</a>`;}).join(''):'<p class="lp-empty">Іздеу шартына сәйкес сабақ табылмады.</p>';
    }
    function renderLessons(){
      const modules=data.modules.filter(m=>m.kind==='module');
      return `<div class="lp-view-heading"><div><h2>Сабақтар кітапханасы</h2><p>${data.lesson_total} сабақ · ${esc(data.track.title)} бағыты</p></div></div>
        <div class="lp-lesson-filters"><input type="search" id="lp-lesson-search" aria-label="Сабақтан іздеу" placeholder="Сабақтан іздеу…" value="${esc(query)}"><label>Модуль <select id="lp-module-filter" aria-label="Сабақтарды модуль бойынша сүзу"><option value="all">Барлық модуль</option>${modules.map(m=>`<option value="${m.id}" ${moduleFilter===m.id?'selected':''}>${m.number}. ${esc(m.title)}</option>`).join('')}</select></label></div>
        <div id="lp-lesson-rows">${lessonRows()}</div>`;
    }
    function renderPractices(){
      return `<div class="lp-view-heading"><div><h2>Практикалық тапсырмалар</h2><p>${esc(data.track.title)} · ${data.completed_practices} / ${data.practice_total} орындалды</p></div></div>
        <div class="lp-lesson-list">${data.lessons.map(l=>`<a class="lp-lesson-row" href="${esc(l.url)}#practice">
          <span class="lp-lesson-number">${l.number}</span><span class="lp-lesson-name"><strong>${esc(l.title)}</strong><small>Жеке жаттығу</small></span>
          <span class="lp-lesson-status${l.practice_completed?' done':''}">${l.practice_completed?'Орындалды':l.locked?'Құлыптаулы':'Жаттығуды ашу'}</span>${icon(l.locked?'lock':'arrow')}
        </a>`).join('')}</div>`;
    }
    function learningDetails(){
      const l=data.current_lesson,m=l.kind==='project'?data.project:data.modules.find(item=>item.id===l.module_id);
      return `<div class="lp-progress-details"><section class="lp-glass lp-current"><h2>${icon(l.kind==='project'?'trophy':'book')} ${l.kind==='project'?'Қорытынды жоба':'Ағымдағы сабақ'}</h2><div class="lp-current-info"><img src="${mapImage(m.art)}" width="120" height="140" alt=""><div><h3>${esc(l.title)}</h3><p>${l.kind==='project'?'Оқу жолының соңғы қадамы':`${m.number}-модуль · ${l.number}-сабақ`}</p></div></div><a class="button primary" href="${l.url}">${l.kind==='project'?'Жобаны ашу':'Сабақты ашу'} ${icon('play')}</a></section><section class="lp-glass lp-skills"><h2>${icon('shield')} Дағдылар картасы</h2><div class="lp-skill-badges">${data.skills.map(skill=>`<div><span class="lp-skill-hex">${icon(skill.icon)}</span><strong>${skill.label}</strong>${meter(skill.value,skill.label)}<small>${skill.value}%</small></div>`).join('')}</div></section></div>`;
    }
    function renderProgress(){
      return `<div class="lp-view-heading"><div><h2>Оқу барысы</h2><p>${esc(data.track.title)} бағыты</p></div><span>${data.overall}%</span></div>
        <div class="lp-progress-summary"><div><strong>${data.completed_lessons} / ${data.lesson_total}</strong><small>Сабақ оқылды</small></div><div><strong>${data.completed_practices} / ${data.practice_total}</strong><small>Тәжірибе орындалды</small></div><div><strong>${data.xp} XP</strong><small>Платформадағы ортақ ұпай</small></div></div>
        ${learningDetails()}${data.modules.map(m=>`<a class="lp-progress-row" href="${m.url}"><span>${icon(m.icon)} ${m.kind==='module'?m.number+'. ':''}${esc(m.title)}</span><strong>${m.progress}%</strong>
          ${meter(m.progress,m.title)}<small>${m.kind==='project'?moduleStatus(m):`${m.completed_lessons} / ${m.total_lessons} сабақ · ${m.completed_practices} / ${m.total_lessons} жаттығу`}${m.historical_progress?' · бұрынғы нәтиже сақталған':''}</small></a>`).join('')}
        <a class="button outline lp-stats-button" href="/statistics">Ортақ статистика ${icon('arrow')}</a>`;
    }
    function renderCertificates(){return `<div class="lp-certificate-view"><div class="lp-certificate-illustration">${icon('trophy')}<span>CyberQuest</span><small>CYBER ACADEMY</small><i></i><i></i><i></i></div><div><p class="lp-kicker">БІЛІМІҢІЗДІҢ АЙҒАҒЫ</p><h2>Сертификатқа апарар жол</h2><p>${data.certificate_reason}</p><div class="lp-certificate-condition"><span>${icon('book')} ${data.module_total} модульді аяқтау</span><strong>${data.completed_modules} / ${data.module_total}</strong></div><p class="lp-view-note">Қазір берілген сертификаттар: ${data.certificates.length}. Жалған құжат немесе аяқталмаған оқу үшін марапат жасалмайды.</p><button class="button primary" data-lp-switch="modules">Модульдерді қарау ${icon('arrow')}</button></div></div>`;}
    function renderPanel(){
      $$('[data-lp-tab]',root).forEach(b=>{const selected=b.dataset.lpTab===tab;b.setAttribute('aria-selected',selected);b.tabIndex=selected?0:-1;});
      $('#lp-panel').setAttribute('aria-labelledby',(tabs.includes(tab)?'lp-tab-':'lp-extra-')+tab);
      $('#lp-panel').innerHTML=tab==='map'?renderMap():tab==='modules'?renderModules():tab==='lessons'?renderLessons():tab==='practice'?renderPractices():tab==='progress'?renderProgress():renderCertificates();
      watchAcademyFireworks();
      if(tab==='lessons'){
        $('#lp-lesson-search').addEventListener('input',e=>{query=e.target.value;$('#lp-lesson-rows').innerHTML=lessonRows();});
        $('#lp-module-filter').addEventListener('change',e=>{moduleFilter=e.target.value;$('#lp-lesson-rows').innerHTML=lessonRows();});
      }
    }
    function switchTab(next,focus=false){if(!views.includes(next))return;tab=next;const url=new URL(location.href);url.searchParams.set('tab',tab);history.replaceState(null,'',url);renderPanel();if(focus)$('#'+(tabs.includes(tab)?'lp-tab-':'lp-extra-')+tab)?.focus();}
    async function load(){const v=++version;const result=await api('/learning-path');if(v!==version)return;data=result;renderTracks();renderInsights();renderPanel();void renderAchievements(v);void renderLevel(v);}
    async function chooseTrack(id){
      if(trackPending||data.track.id===id)return;
      trackPending=true;
      try{
        $('#lp-select-grade').disabled=true;
        const {track}=await api('/learning-path/track',{track_id:id});
        moduleFilter='all';query='';
        await load();
        toast(`${track.title} таңдалды.`);
      }catch(error){toast(error.message);}
      finally{trackPending=false;renderTracks();$('#lp-select-grade')?.focus({preventScroll:true});}
    }
    root.addEventListener('click',e=>{
      const group=e.target.closest('[data-lp-school-group]');
      if(group){
        if(group.dataset.lpSchoolGroup===data.track.group)$('#lp-select-grade').focus();
        else void chooseTrack('school-'+group.dataset.lpSchoolGroup);
        return;
      }
      const b=e.target.closest('[data-lp-tab],[data-lp-switch]');
      if(b){e.preventDefault();switchTab(b.dataset.lpTab||b.dataset.lpSwitch);}
    });
    root.addEventListener('change',e=>{
      if(e.target.id==='lp-select-grade'&&e.target.value)void chooseTrack(e.target.value);
    });
    $('.lp-tabs').addEventListener('keydown',e=>{if(!['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return;e.preventDefault();const i=tabs.indexOf(tab);switchTab(e.key==='Home'?tabs[0]:e.key==='End'?tabs.at(-1):tabs[(i+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length],true);});
    $('#lp-introduction').addEventListener('click',()=>show(`<p class="modal-subtitle">ОҚУ ЖОЛЫ · ҚЫСҚА НҰСҚАУЛЫҚ</p><h2 id="modal-title">Білімнен тәжірибеге</h2><div class="lp-guide-steps"><p><strong>01 · Сынып санатын таңдаңыз</strong><br>Таңдалған санаттағы сабақтарды картадан немесе «Сабақтар» бөлімінен аша аласыз.</p><p><strong>02 · Материалды оқыңыз</strong><br>Оқылған материалды белгілеуге болады. Бұл әрекет XP қоспайды.</p><p><strong>03 · Дағдыны қолданыңыз</strong><br>«Тәжірибе» қойындысында осы сабақтың жеке шағын жаттығуын орындаңыз. Жауап осы бетте тексеріледі.</p><p><strong>04 · Оқу барысын қадағалаңыз</strong><br>Нәтиже ортақ дерекқорда сақталып, барлық бетте жаңарады. Сыныбыңызға сай тапсырманы орындап, материалды презентация арқылы қайталауға болады.</p></div><div class="modal-actions"><a class="button primary" href="${data.current_lesson.url}">Оқуды бастау ${icon('arrow')}</a></div>`));
    window.addEventListener('cyberquest:progress-updated',()=>load().catch(e=>toast(e.message)));
    await load();return;
  }
  const lessonRoot=$('#learning-lesson-page');
  const segments=location.pathname.split('/');
  const lessonID=segments[2]+'-'+(segments[3]||1);
  let lesson=await api('/learning-path/lessons/'+lessonID),section=location.hash==='#practice'?'practice':'material',session=null,pending=false,slide=0;
  const lessonSections=[['material','book','Материал'],['video','play-circle','Бейнесабақ'],['presentation','layers','Презентация'],['practice','flask','Тәжірибе']];
  const isProject=lesson.kind==='project';
  if(lesson.locked){
    const previous=lesson.prerequisite;
    lessonRoot.innerHTML=`<a class="lp-back" href="/learning-path">${icon('arrow')} Оқу картасына оралу</a>
      <header class="lp-lesson-header"><div><p class="lp-kicker">${isProject?'ҚОРЫТЫНДЫ ЖҰМЫС':lesson.module_number+'-МОДУЛЬ'}</p><h1>${esc(lesson.module_title)}</h1></div>${tag(lesson)}</header>
      <section class="lp-glass lp-locked-lesson"><h2>${icon('lock')} ${isProject?'Жоба':'Тақырып'} әзірге құлыптаулы</h2><p>${isProject?'Қорытынды жоба бес тақырыпты толық аяқтаған соң ашылады. ':''}Алдымен «${esc(previous.title)}» тақырыбының материалын оқып, жаттығуын орындаңыз.</p>
      ${meter(previous.progress,previous.title)}<p>Осы тақырыптың прогресі: ${previous.progress}%</p><div class="modal-actions"><a class="button primary" href="${esc(previous.url)}">Тақырыпқа өту ${icon('arrow')}</a><button class="button outline" data-action="assistant">${icon('robot')} NEXO-дан сұрау</button></div></section>`;
    return;
  }
  let draft={...lesson.practice_values},practiceFeedback=null,practiceClock=null,timerTick;
  function tickPracticeClock(){const host=$('#lp-practice-timer');if(!host||!practiceClock)return;const left=practiceClock.remaining_seconds===null?null:Math.max(0,practiceClock.remaining_seconds-(performance.now()-practiceClock.received)/1000);host.querySelector('time').textContent=formatRemaining(left);const button=$('#lp-practice-form [type=submit]');if(button)button.disabled=pending||left===0;host.querySelector('[role=status]').textContent=left===0?'Оқу уақыты аяқталды. Жауапты өшірмей таймерді қайта бастауға болады.':'';}
  window.addEventListener('pagehide',()=>clearInterval(timerTick));
  await api('/learning-path/lessons/'+lessonID+'/visit',{});
  function snapshotPractice(){const form=$('#lp-practice-form');if(!form)return;draft=Object.fromEntries(new FormData(form));if(lesson.practice.type==='order')draft.order=$$('[data-order-id]',form).map(e=>e.dataset.orderId);}
  function renderLesson(){
    lessonRoot.innerHTML=`<a class="lp-back" href="/learning-path">${icon('arrow')} Оқу картасына оралу</a><header class="lp-lesson-header"><div><p class="lp-kicker">${isProject ? 'ҚОРЫТЫНДЫ ЖҰМЫС' : `${lesson.module_number}-МОДУЛЬ · ${lesson.number}-САБАҚ`}</p><h1>${esc(lesson.title)}</h1><p>${isProject?'Бес тақырыпты біріктіретін жоба':esc(lesson.module_title)} · <span class="lp-track-chip">${esc(lesson.track.title)}</span></p></div>${tag(lesson)}</header><div class="lp-lesson-layout"><aside class="lp-lesson-sidebar"><img src="${image(lesson.art)}" alt="" width="220" height="275"><h2>${isProject?'Қорытынды жұмыс':'Модуль сабақтары'}</h2><nav aria-label="Осы модульдегі сабақтар">${lesson.siblings.map(l=>`<a href="${l.url}" ${l.id===lesson.id?'aria-current="page"':''}><b>${l.number}</b><span>${l.title}<small>${status(l)}${l.practice_completed?' · жаттығу орындалды':''}</small></span>${icon(l.completed?'check':'book')}</a>`).join('')}</nav><a class="lp-text-link" href="/learning-path?tab=modules">Барлық модуль ${icon('arrow')}</a></aside><div class="lp-lesson-content"><div class="lp-content-tabs" role="tablist" aria-label="Сабақ мазмұны">${lessonSections.map(([id,i,label])=>`<button id="lesson-tab-${id}" role="tab" aria-controls="lp-lesson-body" aria-selected="${section===id}" tabindex="${section===id?0:-1}" data-lesson-section="${id}">${icon(i)}${label}</button>`).join('')}</div><div class="lp-lesson-body" id="lp-lesson-body" role="tabpanel" aria-labelledby="lesson-tab-${section}" tabindex="0">${section==='video'?renderVideo():section==='presentation'?renderPresentation():section==='practice'?renderPractice():renderMaterial()}</div><aside class="lp-lesson-guidance"><img src="/static/assets/nexo.webp" alt="" width="58" height="70"><div><strong>NEXO нұсқаулығы</strong><p>${esc(lesson.guidance)}</p></div><button data-action="assistant" aria-label="NEXO көмекшісін ашу">${icon('arrow')}</button></aside></div></div>`;
    if(section==='practice'){
      tickPracticeClock();
      const filter=$('#lp-artifact-search');if(filter)filter.addEventListener('input',e=>{const lines=lesson.practice.artifact.split('\n');$('#lp-practice-artifact').textContent=lines.filter(l=>l.toLocaleLowerCase('kk-KZ').includes(e.target.value.toLocaleLowerCase('kk-KZ'))).join('\n')||'Сәйкес жол жоқ.';});
      $('#lp-practice-form').addEventListener('input',()=>{snapshotPractice();updatePreview();});updatePreview();
    }
  }
  function renderVideo(){if(lesson.video_url)return `<video class="lp-native-video" controls preload="metadata" src="${esc(lesson.video_url)}" aria-label="${esc(lesson.title)} бейнесабағы"></video>`;return `<div class="lp-video-frame"><img src="${image(lesson.art)}" alt="" width="190" height="220"><span class="lp-video-play">${icon('play')}</span><span class="lp-video-state">Бейнесабақ дайындалуда</span></div><div class="lp-video-description"><h2>${lesson.title}</h2><p>Бұл сабақтың бейне мазмұны кейін жүктеледі. Бейне қосылғанда осы аймақта ойнатқыш жұмыс істейді. Қазір материалды оқып, сабақтың жеке жаттығуын орындауға болады.</p><button class="button outline" data-lesson-section="material">Материалға оралу</button></div>`;}
  function renderPresentation(){
    const slides=[...lesson.sections,[lesson.practice.title,lesson.practice.instruction]];
    const [title,copy]=slides[slide];
    return `<section class="lp-slides" aria-label="Сабақ презентациясы">
      <div class="lp-slide"><div><p class="lp-kicker">${esc(lesson.track.title)} · ${slide+1} / ${slides.length}</p>
        <h2 id="lp-slide-title" tabindex="-1">${esc(title)}</h2><p>${esc(copy)}</p></div>
        <img src="${image(lesson.art)}" alt="" width="180" height="220"></div>
      <nav aria-label="Презентация слайдтары"><button type="button" class="button outline" data-slide-step="-1" ${slide===0?'disabled':''}>Алдыңғы слайд</button>
        ${slide===slides.length-1?`<button type="button" class="button primary" data-lesson-section="practice">Тәжірибеге өту ${icon('arrow')}</button>`:
        `<button type="button" class="button primary" data-slide-step="1">Келесі слайд ${icon('arrow')}</button>`}</nav></section>`;
  }
  function renderSource(){
    const s=lesson.source;
    if(!s)return '';
    return `<div class="lp-reflection"><strong>Оқулық және оқу мақсаты</strong><p>«${esc(s.book)}» · ${esc(s.authors)} · ${esc(s.publisher)}, ${esc(s.year)}${s.stream?' · '+esc(s.stream):''}</p><p>${s.basis==='program'?'Қосымша оқулық бөлімі:':'Осы сабаққа негіз болған оқулық бөлімі:'} ${esc(s.topic)} · ${esc(s.location_label)}.</p><p>${esc(s.goal_code)} · ${esc(s.goal)}</p><a class="lp-text-link" href="${esc(s.book_url)}" target="_blank" rel="noopener noreferrer">Оқулықты ашу ${icon('arrow')}</a> <a class="lp-text-link" href="${esc(s.goal_url)}" target="_blank" rel="noopener noreferrer">Оқу бағдарламасы ${icon('arrow')}</a></div>`;
  }
  function renderMaterial(){return `<article class="lp-reading"><div class="lp-reading-kicker">${icon('book')} КИБЕРҚАУІПСІЗДІК · ОҚУ МАТЕРИАЛЫ</div>${lesson.sections.map(([title,text],i)=>`<section><span>0${i+1}</span><h2>${esc(title)}</h2><p>${esc(text)}</p></section>`).join('')}<div class="lp-reflection"><strong>Осы сабақтағы тәжірибе</strong><p>${esc(lesson.practice.instruction)}</p><button class="lp-text-link" data-lesson-section="practice">Жеке жаттығуды ашу ${icon('arrow')}</button></div>${renderSource()}${lesson.historical?'<p class="lp-reading-done">Бұрынғы аяқталған оқу нәтижесі осы сабақта сақталған.</p>':''}<div class="lp-read-action"><button class="button ${lesson.completed?'outline':'primary'}" id="lp-mark-read" ${lesson.completed?'disabled':''}>${lesson.completed?'Оқылғаны сақталды':'Материалды оқып шықтым'} ${icon('check')}</button><p>Оқылғаны белгіленеді. XP қосылмайды.<br>Жаттығудың нәтижесі бөлек сақталады.</p></div></article>`;}
  function renderPractice(){
    const p=lesson.practice;
    let fields='';
    if(p.type==='order'){
      const valid=Array.isArray(draft.order)&&draft.order.length===p.items.length&&new Set(draft.order).size===p.items.length&&draft.order.every(id=>p.items.some(i=>i.id===id));
      const ids=valid?draft.order:[...p.items.slice(1),p.items[0]].map(i=>i.id);
      fields=`<p class="lp-practice-form-label">Қадамдарды реттеңіз</p><ol class="lp-order-list">${ids.map((id,index)=>{const item=p.items.find(i=>i.id===id);return `<li data-order-id="${id}"><b>${index+1}</b><span>${esc(item.label)}</span><div><button type="button" data-order-move="${index}" data-direction="-1" ${index===0?'disabled':''} aria-label="${esc(item.label)}: жоғары жылжыту">↑</button><button type="button" data-order-move="${index}" data-direction="1" ${index===ids.length-1?'disabled':''} aria-label="${esc(item.label)}: төмен жылжыту">↓</button></div></li>`;}).join('')}</ol>`;
    }else fields=p.fields.map(f=>`<label for="exercise-${f.name}">${esc(f.label)}</label>${f.multiline?`<textarea id="exercise-${f.name}" name="${f.name}" rows="8" maxlength="5000" required placeholder="${esc(f.placeholder||'Оқу тапсырмасына арналған мәтінді осында жазыңыз…')}">${esc(draft[f.name]??(p.type==='redact'?p.artifact:''))}</textarea>`:`<input id="exercise-${f.name}" name="${f.name}" value="${esc(draft[f.name]??'')}" placeholder="${esc(f.placeholder||'Материалға сүйеніп енгізіңіз')}" maxlength="400" autocomplete="off" required>`}`).join('');
    return `<div class="lp-practice-workspace"><header><p class="lp-kicker">${esc(lesson.track.title)} · ${isProject?'ҚОРЫТЫНДЫ ЖОБА':'ЖЕКЕ ЖАТТЫҒУ'}</p><h2>${esc(p.title)}</h2><p>${esc(p.instruction)}</p><span class="lp-practice-badge ${lesson.practice_completed?'done':''}">${icon(lesson.practice_completed?'check':'flask')}${lesson.practice_completed?'Орындалғаны сақталды':'Шағын оқу жаттығуы'}</span></header><div class="lp-practice-timer" id="lp-practice-timer"><span>Оқу таймері: <time>Жүктелуде…</time></span><button type="button" id="lp-practice-restart">Таймерді қайта бастау</button><p>Уақыт осы жаттығу ашылғаннан бастап есептеледі, басқа қойындыға ауысқанда да жалғасады. Қайта бастау жауапты өшірмейді.</p><p role="status" aria-live="polite"></p></div><div class="lp-practice-grid"><aside class="lp-practice-source"><h3>${icon('book')} Оқу деректері</h3>${p.artifact?`<input type="search" id="lp-artifact-search" aria-label="Оқу деректерінен іздеу" placeholder="Мәтіннен іздеу…"><pre id="lp-practice-artifact">${esc(p.artifact)}</pre>`:'<p>Жоғары-төмен батырмалары арқылы қадамдардың ретін өзгертіңіз. Пернетақтадағы Tab және Enter да қолданылады.</p>'}<button class="button outline" id="lp-practice-hint-button">${icon('robot')} Кеңесті көрсету</button><p class="lp-practice-hint" id="lp-practice-hint" hidden>${esc(p.hint)}</p></aside><form id="lp-practice-form"><h3>Жұмыс аймағы</h3>${fields}<div class="lp-practice-preview"><span>Жұмыс нобайы</span><pre id="lp-practice-preview"></pre></div><button class="button primary" type="submit" ${pending?'disabled':''}>${lesson.practice_completed?'Қайта тексеру':'Нәтижені тексеру'} ${icon('check')}</button>${practiceFeedback?`<p class="lp-practice-feedback ${practiceFeedback.correct?'success':'error'}" role="status">${esc(practiceFeedback.message)}</p>`:''}</form></div><footer><span>${icon('shield')} Тек осы сабақтың оқу деректері қолданылады. Нақты жүйе баптаулары өзгермейді.</span><span>Нәтиже SQLite-та сақталады · XP берілмейді</span></footer></div>`;
  }
  function updatePreview(){const preview=$('#lp-practice-preview');if(!preview)return;const form=$('#lp-practice-form');const values=Object.fromEntries(new FormData(form));preview.textContent=lesson.practice.type==='order'?$$('[data-order-id]',form).map((e,i)=>`${i+1}. ${e.querySelector('span').textContent}`).join('\n'):Object.entries(values).map(([k,v])=>`${lesson.practice.fields.find(f=>f.name===k)?.label||k}: ${v}`).join('\n')||'Жұмыс өрістерін толтырыңыз.';}
  async function ensureSession(force=false){
    if(['material','practice'].includes(section)&&(!session||(force&&section==='material'))){session=await beginTraining(lesson.content_key,()=>['material','practice'].includes(section)&&!$('#modal').open);practiceClock=null;}
    if(section==='practice'&&!practiceClock){const result=await api('/learning-path/lessons/'+lessonID+'/practice/start',{session_id:session});practiceClock={...result,received:performance.now()};clearInterval(timerTick);timerTick=setInterval(tickPracticeClock,1000);tickPracticeClock();}
  }
  async function changeSection(next){if(!lessonSections.some(([id])=>id===next)||pending)return;const changed=section!==next;snapshotPractice();section=next;if(session){await stopTraining();session=null;practiceClock=null;clearInterval(timerTick);}renderLesson();if(changed)reveal([$('#lp-lesson-body')]);window.dispatchEvent(new Event('cyberquest:nexo-context'));await ensureSession();}
  lessonRoot.addEventListener('click',async e=>{
    const slideControl=e.target.closest('[data-slide-step]');
    if(slideControl){
      slide=Math.max(0,Math.min(lesson.sections.length,slide+Number(slideControl.dataset.slideStep)));
      $('#lp-lesson-body').innerHTML=renderPresentation();
      $('#lp-slide-title').focus({preventScroll:true});
      return;
    }
    const tab=e.target.closest('[data-lesson-section]');if(tab){try{await changeSection(tab.dataset.lessonSection);}catch(error){toast(error.message);}return;}
    if(e.target.closest('#lp-practice-restart')){if(pending)return;snapshotPractice();try{await stopTraining();session=null;practiceClock=null;await ensureSession();toast('Оқу таймері қайта басталды.');}catch(error){toast(error.message);}return;}
    if(e.target.closest('#lp-practice-hint-button')){$('p#lp-practice-hint').hidden=!$('p#lp-practice-hint').hidden;return;}
    const move=e.target.closest('[data-order-move]');if(move){snapshotPractice();const from=Number(move.dataset.orderMove),to=from+Number(move.dataset.direction);if(to>=0&&to<draft.order.length){[draft.order[from],draft.order[to]]=[draft.order[to],draft.order[from]];renderLesson();}return;}
    if(e.target.closest('#lp-mark-read')&&!lesson.completed&&!pending){pending=true;try{await ensureSession(true);const result=await api('/learning-path/lessons/'+lessonID+'/read',{session_id:session,track_id:lesson.track.id});lesson=await api('/learning-path/lessons/'+lessonID);await refresh();announceProgress();renderLesson();toast(result.message);}catch(error){toast(error.message);}finally{pending=false;}}
  });
  lessonRoot.addEventListener('submit',async e=>{if(e.target.id!=='lp-practice-form')return;e.preventDefault();if(pending)return;snapshotPractice();pending=true;const button=e.target.querySelector('[type=submit]');button.disabled=true;try{await ensureSession(true);practiceFeedback=await api('/learning-path/lessons/'+lessonID+'/practice',{session_id:session,values:draft,track_id:lesson.track.id});lesson=await api('/learning-path/lessons/'+lessonID);await refresh();announceProgress();}catch(error){practiceFeedback={correct:false,message:error.message};}finally{pending=false;renderLesson();}});
  lessonRoot.addEventListener('keydown',e=>{if(!e.target.matches('[role="tab"]')||!['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return;e.preventDefault();const tabs=lessonSections.map(([id])=>id);const next=e.key==='Home'?tabs[0]:e.key==='End'?tabs.at(-1):tabs[(tabs.indexOf(section)+(e.key==='ArrowRight'?1:tabs.length-1))%tabs.length];changeSection(next).then(()=>$('#lesson-tab-'+next).focus()).catch(error=>toast(error.message));});
  window.addEventListener('cyberquest:progress-updated',()=>{if(pending)return;snapshotPractice();api('/learning-path/lessons/'+lessonID).then(result=>{if(pending)return;lesson=result;renderLesson();}).catch(()=>{});});
  renderLesson();await ensureSession();
}
