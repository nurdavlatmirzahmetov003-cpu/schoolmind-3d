const dayLabels=['Дс','Сс','Ср','Бс','Жм','Сб','Жс'];
const eventIcons={lesson:'check',lab:'flask',mission:'target',achievement:'star'};
const pointsToString=points=>points.map(p=>p.join(',')).join(' ');
const calendarIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 2v6m8-6v6m-8 6h1m3 0h1m3 0h1"/></svg>';
const clockIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 5v7l5 3"/></svg>';
const months=['қаңтар','ақпан','наурыз','сәуір','мамыр','маусым','шілде','тамыз','қыркүйек','қазан','қараша','желтоқсан'];
function formatDate(iso){
  if(!iso)return 'Күні тіркелмеген';
  const [year,month,day]=iso.split('-').map(Number);
  return `${year} жылғы ${day} ${months[month-1]}`;
}

export function createStatisticsOverview(root,{icon,escapeHTML:esc,show},openTab){
  const $=s=>root.querySelector(s);
  let data;
  const number=value=>String(value).replace(/\B(?=(\d{3})+(?!\d))/g,'\u202f');
  const heading=(title,symbol,extra='')=>`<header class="st-heading"><h2>${symbol} ${title}</h2>${extra}</header>`;
  const link=(item,label,cls='')=>item.href?`<a class="${cls}" href="${esc(item.href)}">${label}</a>`:
    `<button class="${cls}" type="button" data-action="${esc(item.action)}">${label}</button>`;
  const gauge=(value,label)=>`<span class="st-meter" role="progressbar" aria-label="${esc(label)}" aria-valuenow="${value}" aria-valuemin="0" aria-valuemax="100"><span style="width:${value}%"></span></span>`;

  function rank(){
    const o=data.overview, pct=Math.round(100*o.level_xp/o.level_span);
    $('#st-agent').innerHTML=`<div class="st-agent-medal"><img src="/static/assets/statistics/reference/agent-crest.webp" width="120" height="87" alt=""><span>${data.level}-деңгей</span></div><div class="st-agent-body"><h2>Киберагент</h2><div>${gauge(pct,'Келесі деңгейге ілгерілеу')}<span>${number(o.level_xp)} / ${number(o.level_span)} XP</span></div></div>`;
    const metrics=[
      ['layers',`${o.completed_modules} / ${o.module_total}`,'Модуль','modules'],
      ['flask',`${data.completed_labs} / ${data.lab_total}`,'Зертхана','labs'],
      ['target',number(o.completed_missions),'Миссия','missions'],
      ['trophy',number(data.achievement_count),'Жетістік',null]
    ];
    $('#st-kpis').innerHTML=metrics.map(([symbol,value,label,tab])=>{
      const content=`${icon(symbol)}<strong>${value}</strong><span>${label}</span>`;
      return tab?`<button type="button" class="st-frame st-kpi" data-st-open="${tab}">${content}</button>`:
        `<a class="st-frame st-kpi" href="/achievements">${content}</a>`;
    }).join('');
  }

  function donut(){
    const o=data.overview;
    const metrics=[['book','Аяқталған модуль',`${o.completed_modules} / ${o.module_total}`],
      ['play-circle','Оқылған сабақ',`${o.completed_lessons} / ${o.lesson_total}`],
      ['star','Жиналған XP',`${number(data.xp)} XP`]];
    $('#st-progress').innerHTML=heading('Жалпы прогресс',icon('ranking'))+
      `<div class="st-progress-body"><div class="st-ring" role="progressbar" aria-label="Оқу жолының жалпы прогресі" aria-valuenow="${o.progress}" aria-valuemin="0" aria-valuemax="100" style="--st-progress:${o.progress}%"><strong>${o.progress}%</strong></div><dl>${metrics.map(([symbol,label,value])=>`<div><dt>${icon(symbol)}${label}</dt><dd>${value}</dd></div>`).join('')}</dl></div>`;
  }

  function history(items,withDates=false){
    return items.length?`<ul class="st-events">${items.map(item=>{
      const description=`<span class="st-event-icon ${item.kind}">${icon(eventIcons[item.kind])}</span><span class="st-event-text"><strong>${esc(item.title)}</strong>${withDates?`<small>${esc(formatDate(item.day))}</small>`:''}</span>${item.xp>0?`<span class="st-event-xp">+${number(item.xp)} XP</span>`:''}`;
      return `<li>${link(item,description,'st-event')}</li>`;
    }).join('')}</ul>`:'<p class="st-empty">Оқу әрекеттері әлі тіркелген жоқ.</p>';
  }

  function radar(){
    const skills=data.overview.skills;
    const radius=[82,65],center=[225,105];
    const point=(i,portion)=>{
      const angle=i*Math.PI*2/5-Math.PI/2;
      return [Number((center[0]+Math.cos(angle)*radius[0]*portion).toFixed(2)),
        Number((center[1]+Math.sin(angle)*radius[1]*portion).toFixed(2))];
    };
    const positions=[[225,12],[369,60],[350,141],[108,141],[84,60]];
    const values=skills.map((s,i)=>point(i,s.value/100));
    const outer=skills.map((s,i)=>point(i,1));
    const hasValues=skills.some(s=>s.value>0);
    const description=skills.map(s=>`${s.label} ${s.value}%, ${s.completed} / ${s.total}`).join('; ');
    $('#st-radar').innerHTML=heading('Дағды көрсеткіштері',icon('star'))+
      `<svg class="st-radar-svg" viewBox="0 0 450 208" role="img" aria-label="${esc(description)}"><title>Дағды бойынша орындалған оқу әрекеттерінің үлесі</title>
        <defs><linearGradient id="st-radar-edge" x1="0" x2="1" y1="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#31dfff"/><stop offset=".55" stop-color="#ce55ff"/><stop offset="1" stop-color="#ff78f9"/></linearGradient><radialGradient id="st-radar-fill"><stop stop-color="#9d39f5" stop-opacity=".35"/><stop offset="1" stop-color="#f145ff" stop-opacity=".77"/></radialGradient></defs>
        ${[.2,.4,.6,.8,1].map(n=>`<polygon class="st-radar-grid" points="${pointsToString(skills.map((s,i)=>point(i,n)))}"/>`).join('')}
        ${outer.map(([x,y])=>`<line class="st-radar-grid" x1="${center[0]}" y1="${center[1]}" x2="${x}" y2="${y}"/><circle class="st-radar-outer-point" cx="${x}" cy="${y}" r="3"/>`).join('')}
        ${hasValues?`<polygon class="st-radar-values" points="${pointsToString(values)}"/>${values.map(([x,y])=>`<circle class="st-radar-dot" cx="${x}" cy="${y}" r="3.6"/>`).join('')}`:''}
        ${skills.map((s,i)=>`<g><title>${esc(s.label)}: ${s.completed} / ${s.total} орындалды</title><text x="${positions[i][0]}" y="${positions[i][1]}" text-anchor="middle">${esc(s.label)}</text><text class="st-chart-value" x="${positions[i][0]}" y="${positions[i][1]+20}" text-anchor="middle">${s.value}%</text></g>`).join('')}
      </svg>${hasValues?'':`<p class="st-chart-empty st-radar-empty">${icon('info')} Дағды нәтижелері әлі тіркелмеген.</p>`}`;
  }

  function calendar(){
    const days=data.overview.days;
    return `<div class="st-heatmap" role="group" aria-label="Соңғы сегіз аптадағы оқу белсенділігі">${dayLabels.map((label,row)=>
      `<span class="st-heat-label">${label}</span>${Array.from({length:8},(_,col)=>{
        const day=days[col*7+row];
        const intensity=day.count===0?0:day.count===1?1:day.count<=3?2:3;
        const text=`${formatDate(day.date)} · ${day.future?'әлі келмеген күн':day.count+' оқу жазбасы'}`;
        return `<button class="st-heat-cell intensity-${intensity} ${day.today?'is-today':''}" type="button" data-st-day="${day.date}" aria-label="${esc(text)}" title="${esc(text)}" ${day.future?'disabled':''}></button>`;
      }).join('')}`).join('')}</div><div class="st-heat-legend"><span><i class="intensity-1"></i>Төмен</span><span><i class="intensity-2"></i>Орташа</span><span><i class="intensity-3"></i>Жоғары</span></div>`;
  }

  function weekly(){
    const series=data.overview.weekly;
    const xs=[211,355,503,645], top=12,bottom=122, axisX=96, endX=675;
    const pts=series.weeks.map((w,i)=>[xs[i],bottom-(bottom-top)*w.value/100]);
    const desc=series.has_data?series.weeks.map((w,i)=>`${i+1}-апта: ${w.value}%`).join('; '):'Күні тіркелген нәтиже әлі жоқ.';
    const last=pts[pts.length-1];
    const axis=Array.from({length:6},(_,i)=>{
      const y=top+i*(bottom-top)/5;
      return `<line class="st-week-grid" x1="${axisX}" y1="${y}" x2="${endX}" y2="${y}"/><text x="${axisX-9}" y="${y+4}" text-anchor="end">${100-i*20}%</text>`;
    }).join('');
    const curve=series.has_data?`<path d="M${pts[0][0]} ${bottom} L${pts.map(p=>p.join(' ')).join(' L')} V${bottom}Z" fill="url(#st-week-fill)"/>
      <polyline class="st-week-line" points="${pointsToString(pts)}"/>
      ${pts.map(([x,y],i)=>`<circle class="st-week-dot" cx="${x}" cy="${y}" r="4.5"><title>${esc(formatDate(series.weeks[i].end))}: ${series.weeks[i].value}%</title></circle>`).join('')}
      <g transform="translate(${last[0]},${Math.max(19,last[1]-15)})"><rect x="-27" y="-17" width="54" height="21" rx="8" class="st-week-pill"/><text class="st-chart-value" x="0" y="-2" text-anchor="middle">${series.weeks.at(-1).value}%</text></g>`:'';
    $('#st-weekly').innerHTML=heading('Топ-дағды динамикасы',icon('ranking'))+
      `<svg class="st-week-svg" viewBox="0 0 710 150" role="img" aria-label="${esc(series.label+': '+desc)}"><title>${esc(series.label)}: күні тіркелген нәтижелердің жинақталған үлесі</title>
      <defs><linearGradient id="st-week-fill" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#d42afa" stop-opacity=".65"/><stop offset="1" stop-color="#2de3ff" stop-opacity=".12"/></linearGradient></defs>
      ${axis}${xs.map((x,i)=>`<line class="st-week-grid" x1="${x}" y1="${top}" x2="${x}" y2="${bottom}"/><text x="${x}" y="142" text-anchor="middle">${i+1}-апта</text>`).join('')}
      <path class="st-week-axis" d="M${axisX} ${top}V${bottom}H${endX}"/>${curve}</svg>${series.has_data?'':`<p class="st-chart-empty st-week-empty">${icon('chart')} Күні тіркелген нәтиже әлі жоқ.</p>`}`;
  }

  function renderTabs(){
    const o=data.overview;
    $('#st-panel-labs').innerHTML=`<section class="st-detail-panel"><header><h2>${icon('flask')} Зертхана нәтижелері</h2><a href="/labs">Виртуалды зертханалар ${icon('arrow')}</a></header><p>Аяқталған зертханалар: ${data.completed_labs} / ${data.lab_total} · Расталған кезеңдер: ${data.completed_lab_challenges}</p><ul class="st-detail-list">${data.lab_summaries.map(l=>`<li><a href="/labs/${esc(l.id)}?view=challenges"><strong>${esc(l.title)}</strong><span>${l.finished?'Аяқталды':l.available?'Қолжетімді':'Әзірленуде'}</span>${gauge(l.progress,l.title)}<b>${l.progress}%</b></a></li>`).join('')}</ul></section>`;
    $('#st-panel-missions').innerHTML=`<section class="st-detail-panel"><header><h2>${icon('target')} Миссия нәтижелері</h2><button type="button" data-action="mission">Күнделікті миссия ${icon('arrow')}</button></header><p>Сәтті аяқталған миссиялар: ${number(o.completed_missions)}</p>${history(o.mission_history,true)}</section>`;
    $('#st-panel-activity').innerHTML=`<div class="st-detail-activity"><section class="st-detail-panel"><header><h2>${calendarIcon} Оқу белсенділігі</h2></header>${calendar()}<p class="st-method">Күнді таңдасаң, сол күнге тіркелген оқу жазбаларының санын көресің.</p></section><section class="st-detail-panel"><header><h2>${clockIcon} Әрекеттер тарихы</h2><button type="button" data-stat-action="reports">Жауап беру есептері ${icon('arrow')}</button></header>${history(o.history,true)}</section></div>`;
  }

  root.addEventListener('click',event=>{
    const target=event.target.closest('[data-st-open],[data-st-day]');
    if(!target||!data)return;
    if(target.dataset.stOpen){openTab(target.dataset.stOpen,true);return;}
    const day=data.overview.days.find(d=>d.date===target.dataset.stDay);
    if(day&&!day.future){
      const results=data.overview.history.filter(e=>e.day===day.date);
      show(`<h2 id="modal-title">${esc(formatDate(day.date))}</h2><p>Тіркелген оқу жазбалары: ${day.count}</p>${results.length?history(results,true):`<p>${day.count?'Бұл күнге қатысты соңғы нәтижелер тізімінде жазба жоқ.':'Бұл күні оқу белсенділігі тіркелмеген.'}</p>`}`);
    }
  });

  return result=>{
    data=result;
    rank();donut();radar();weekly();
    $('#st-calendar').innerHTML=heading('Оқу белсенділігі',calendarIcon)+calendar();
    $('#st-recent').innerHTML=heading('Соңғы әрекеттер',clockIcon,`<button type="button" data-st-open="activity">Барлығы ${icon('arrow')}</button>`)+history(data.overview.history.slice(0,3));
    renderTabs();
  };
}
