const galleryOrder=['first','book','lab','target','code','shield','pro','top'];
const categories=[
  ['all','shield','Барлық жетістік'],['learning','book','Оқу жолы'],
  ['labs','flask','Зертханалар'],['missions','target','Миссиялар'],['special','star','Арнайы']
];
const specialCategories=['security','special','collections'];
const cardCaptions={
  first:['Сабақты не жаттығуды аяқта','Алғашқы оқу нәтижесі сақталды'],
  book:['10 сабақтың материалын оқы','10 сабақтың материалы оқылды'],
  lab:['Бір виртуалды зертхананы аяқта','Алғашқы зертхана аяқталды'],
  target:['5 тапсырманы дұрыс орында','5 дұрыс нәтиже тіркелді'],
  code:['Веб қауіпсіздігі жаттығуын орында','Веб қауіпсіздігі жаттығуы орындалды'],
  shield:['Желі модулін не Firewall сабағын аяқта','Желі қауіпсіздігі бойынша шарт орындалды'],
  pro:['Ортақ бағдарламадағы модульдерді аяқта','Барлық оқу модулі аяқталды'],
  top:['Оқу арқылы 10 000 XP жина','10 000 XP жиналды']
};
const tiers=[
  {name:'Бастаушы',level:1,tone:'silver'},{name:'Оқушы',level:2,tone:'violet'},
  {name:'Киберагент',level:3,tone:'gold'},{name:'Сарапшы',level:5,tone:'pink'},
  {name:'Кибершебер',level:8,tone:'cyan'}
];
const pageSize=8,recentSize=4;
const number=n=>Number(n).toLocaleString('kk-KZ');

function dateLabel(value){
  if(value===null)return 'Уақыты тіркелмеген';
  return new Date(value*1000).toLocaleString('kk-KZ',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Bishkek'});
}

export async function initAchievements({api,icon,show,escapeHTML:esc}){
  const root=document.querySelector('#achievement-hall'),$=s=>root.querySelector(s);
  const filter=$('#ah-filter'),search=$('#ah-search'),subcategory=$('#ah-subcategory');
  let data,category='all',page=0,recentPage=0,version=0;

  const art=b=>galleryOrder.includes(b.id)
    ?`<img class="ah-medal" src="/static/assets/achievements/reference/${b.id}.webp" alt="" width="224" height="178" decoding="async">`
    :`<span class="ah-badge-art art-${b.art}" aria-hidden="true"></span>`;
  const shield=(tone,symbol='star')=>`<span class="ah-shield ${tone}" aria-hidden="true"><span>${icon(symbol)}</span></span>`;
  const meter=(value,label)=>`<span class="ah-meter" role="progressbar" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${value}"><span style="width:${value}%"></span></span>`;
  const currentTier=()=>tiers.findLastIndex(tier=>data.level>=tier.level);

  function renderOverview(){
    const tier=tiers[currentTier()];
    $('#ah-rank-art').innerHTML=shield(tier.tone);
    $('#ah-rank-name').textContent=tier.name;
    $('#ah-level').textContent=`${data.level}-деңгей`;
    const track=$('#ah-level-track');
    track.setAttribute('aria-valuemax',data.level_span);
    track.setAttribute('aria-valuenow',data.level_progress);
    track.firstElementChild.style.width=`${data.level_progress/data.level_span*100}%`;
    $('#ah-level-note').textContent=`${number(data.level_progress)} / ${number(data.level_span)} XP`;
    const stats=[
      ['trophy',`${data.unlocked} / ${data.total}`,'Жетістік','<button type="button" data-ah-earned>'],
      ['layers',`${data.completed_modules} / ${data.module_total}`,'Модуль','<a href="/learning-path?tab=progress">'],
      ['flask',`${data.completed_labs} / ${data.lab_total}`,'Зертхана','<a href="/labs">'],
      ['target',number(data.completed_missions),'Миссия','<button type="button" data-action="mission">']
    ];
    $('#ah-statistics').innerHTML=stats.map(([symbol,count,label,control])=>
      `<div><dt>${control}${icon(symbol)}<span>${label}</span>${control.startsWith('<a')?'</a>':'</button>'}</dt><dd>${count}</dd></div>`).join('');
  }

  function renderRankPath(){
    const current=currentTier();
    $('#ah-wheel').style.setProperty('--ah-rank-progress',`${current/4*100}%`);
    $('#ah-wheel').innerHTML=tiers.map((tier,i)=>{
      const state=i===current?'current':i<current?'reached':'locked';
      const status=i===current?'Қазіргі дәреже':i<current?'Алынған дәреже':'Құлыптаулы';
      const finalLock=i===tiers.length-1&&i>current;
      return `<li class="${state}"><button type="button" data-ah-tier="${i}" ${i===current?'aria-current="step"':''} aria-label="${tier.name} · ${status} · ${tier.level}-деңгей">${shield(finalLock?'locked':tier.tone,finalLock?'lock':'star')}<span>${tier.name}</span>${i===current?'<small>(қазіргі)</small>':''}</button><span class="ah-rank-dot" aria-hidden="true">${i>current?icon('lock'):''}</span></li>`;
    }).join('');
  }

  function renderRecent(){
    const count=Math.ceil(data.recent.length/recentSize);
    recentPage=Math.max(0,Math.min(recentPage,count-1));
    const badges=data.recent.slice(recentPage*recentSize,(recentPage+1)*recentSize);
    $('#ah-recent-list').innerHTML=badges.length
      ?badges.map(b=>`<button type="button" data-ah-badge="${b.id}" aria-label="${esc(b.title)}: ашылған" title="${esc(b.title)} · ${esc(dateLabel(b.unlocked_at))}">${art(b)}</button>`).join('')
      :`<div class="ah-recent-empty">${icon('trophy')}<div><strong>Алғашқы жетістік алда</strong><a href="/learning-path">Оқу жолына өту ${icon('arrow')}</a></div></div>`;
    $('#ah-recent-prev').disabled=recentPage===0;
    $('#ah-recent-next').disabled=recentPage>=count-1;
    $('#ah-recent-dots').innerHTML=Array.from({length:count},(_,i)=>
      `<button type="button" data-ah-recent-page="${i}" aria-current="${i===recentPage?'page':'false'}" aria-label="Ашылған белгілер, ${i+1}-бет"></button>`).join('');
  }

  function goals(){
    return [
      {label:'Оқу модульдерін аяқта',value:data.completed_modules,target:Math.min(2,data.module_total),href:'/learning-path?tab=modules'},
      {label:'Виртуалды зертханадан өт',value:data.completed_labs,target:1,href:'/labs'},
      {label:'Күнделікті миссияны сәтті орында',value:data.completed_missions,target:3,action:'mission'}
    ];
  }
  function renderPlan(){
    $('#ah-plan').innerHTML=goals().map(g=>{
      const done=g.value>=g.target;
      return `<li class="${done?'done':''}"><span class="ah-plan-dot" aria-label="${done?'Орындалған':'Әлі орындалмаған'}">${done?icon('check'):''}</span><span>${g.label}</span><strong>${Math.min(g.value,g.target)}/${g.target}</strong></li>`;
    }).join('');
  }

  function renderCategories(){
    $('#ah-categories').innerHTML=categories.map(([id,symbol,label])=>
      `<button type="button" data-ah-category="${id}" aria-pressed="${category===id}">${icon(symbol)}<span>${label}</span></button>`).join('');
    subcategory.hidden=category!=='special';
  }

  function renderGallery(){
    if(!data)return;
    const query=search.value.trim().toLocaleLowerCase('kk-KZ'),status=filter.value;
    const order=[...galleryOrder,...data.badges.map(b=>b.id).filter(id=>!galleryOrder.includes(id))];
    const rows=order.map(id=>data.badges.find(b=>b.id===id)).filter(b=>{
      if(!b)return false;
      const matchingCategory=category==='all'||(category==='special'?
        specialCategories.includes(b.category)&&(subcategory.value==='all'||subcategory.value===b.category):b.category===category);
      return matchingCategory&&(status==='all'||b.unlocked===(status==='unlocked'))&&
        (!query||(b.title+' '+b.description).toLocaleLowerCase('kk-KZ').includes(query));
    });
    const pages=Math.max(1,Math.ceil(rows.length/pageSize));
    page=Math.min(page,pages-1);
    $('#ah-collectibles').innerHTML=rows.length?rows.slice(page*pageSize,(page+1)*pageSize).map(b=>`
      <button class="ah-collectible ${b.unlocked?'unlocked':'locked'} ${galleryOrder.indexOf(b.id)>=0&&galleryOrder.indexOf(b.id)<4?'featured':''}" type="button" data-ah-badge="${b.id}" aria-label="${esc(b.title)}: ${b.unlocked?'ашылған':'құлыпталған'}" title="${esc(b.description)}">
        <span class="ah-badge-state" aria-hidden="true">${icon(b.unlocked?'check':'lock')}</span>
        ${art(b)}<span class="ah-badge-plaque"><strong>${esc(b.title)}</strong><small>${esc(cardCaptions[b.id]?.[Number(b.unlocked)]||(b.unlocked?'Талап орындалды':b.description))}</small></span>
      </button>`).join(''):`<div class="ah-no-results">${icon('search')}<p>Бұл сүзгіге сай белгі табылмады.</p><button type="button" id="ah-reset-filters">Сүзгілерді тазарту</button></div>`;
    $('#ah-result-count').textContent=`${rows.length} белгі`;
    $('[data-ah-category="all"] span').textContent=status==='unlocked'?'Ашылған жетістіктер':status==='locked'?'Құлыптаулы белгілер':'Барлық жетістік';
    $('#ah-page-number').textContent=`${page+1} / ${pages}`;
    $('#ah-prev').disabled=page===0;
    $('#ah-next').disabled=page===pages-1;
  }
  function setCategory(next,focus=false){
    category=next;page=0;subcategory.value='all';
    renderCategories();renderGallery();
    if(focus)$(`[data-ah-category="${next}"]`).focus();
  }

  async function details(id){
    try{
      const b=await api('/achievements/'+encodeURIComponent(id));
      show(`<div class="ah-detail"><div class="ah-detail-art ${b.unlocked?'':'locked'}">${art(b)}</div><div class="modal-subtitle">${esc(b.category_title)}</div><h2 id="modal-title">${esc(b.title)}</h2><p class="ah-detail-state">${icon(b.unlocked?'check':'lock')} ${b.unlocked?'Ашылған':'Құлыптаулы'}</p><h3>Ашылу шарты</h3><p>${esc(b.description)}</p>${meter(b.progress,b.title)}<p>${number(b.current)} / ${number(b.target)} ${esc(b.unit)} · ${b.progress}%</p><h3>Марапат</h3><p>${esc(b.reward)}</p>${b.unlocked?`<p>Алынған уақыты: ${dateLabel(b.unlocked_at)}</p>`:''}<div class="modal-actions">${b.href?`<a class="button primary" href="${esc(b.href)}">Қатысты бөлімге өту ${icon('arrow')}</a>`:''}${b.action?`<button class="button outline" data-action="${b.action}">${b.action==='mission'?'Күнделікті миссияны ашу':'Қысқа сабақты ашу'} ${icon('arrow')}</button>`:''}</div></div>`);
    }catch(error){$('#ah-load-status').textContent=error.message;}
  }
  function rankDetails(tier){
    const remaining=Math.max(0,(tier.level-1)*data.level_span-data.xp);
    show(`<div class="ah-detail"><div class="ah-detail-rank">${shield(tier.tone)}</div><h2 id="modal-title">${tier.name}</h2><p>Дәреже ${tier.level}-деңгейден бастап беріледі.</p><p>${remaining?`Осы дәрежеге дейін тағы ${number(remaining)} XP қажет.`:'Бұл дәреже ашылған.'}</p><p>Жалпы XP: ${number(data.xp)} · ${data.level}-деңгей.</p><div class="modal-actions"><a href="/leaderboard" class="button outline">Көшбасшылар ${icon('arrow')}</a></div></div>`);
  }
  function overviewDetails(){
    const rank=data.rank===null?'Рейтингтегі орын әлі жоқ.':`Рейтингтегі орның — №${data.rank} / ${data.rank_participants}.`;
    show(`<h2 id="modal-title">Агенттің нәтижелері</h2><p>${number(data.xp)} XP · ${data.level}-деңгей. Келесі деңгейге ${number(data.next_level_xp)} XP қажет.</p><p>${rank}</p><h3>Жетістіктер · ${data.unlocked} / ${data.total}</h3>${meter(data.overall,'Ашылған жетістіктер үлесі')}<p>Ашылғаны — ${data.overall}%. Құлыптаулы белгілер — ${data.locked}.</p><h3>Оқу сериясы</h3><p>Қазіргі серия — ${data.streak.current} күн. Ең ұзағы — ${data.streak.best} күн.</p><ol id="ah-week" class="ah-week" aria-label="Апталық оқу белсенділігі">${data.streak.week.map(d=>`<li class="${d.active?'active':''}"><span aria-label="${esc(d.date)}: ${d.active?'белсенді':'белсенділік тіркелмеген'}">${d.active?icon('check'):'·'}</span>${esc(d.label)}</li>`).join('')}</ol><div class="modal-actions"><a href="/leaderboard" class="button outline">Көшбасшылар ${icon('arrow')}</a></div>`);
  }
  function showPlan(){
    const next=tiers[currentTier()+1];
    show(`<h2 id="modal-title">NEXO ұсынған оқу жоспары</h2><p>${next?`«${next.name}» дәрежесіне жету үшін ${next.level}-деңгей керек. Оқу жоспары төменде, ал дәреже жинаған XP-ге қарай өседі.`:'Ең жоғары дәреже ашылған. Қалған белгілерді жинау үшін оқу жоспарын жалғастыр.'}</p><ul class="ah-plan-details">${goals().map(g=>`<li><strong>${g.label} · ${Math.min(g.value,g.target)} / ${g.target}</strong>${g.href?`<a href="${g.href}">Бөлімге өту ${icon('arrow')}</a>`:`<button type="button" data-action="${g.action}">Миссияны ашу ${icon('arrow')}</button>`}</li>`).join('')}</ul><div class="modal-actions"><button type="button" class="button primary" data-action="assistant" data-nexo-topic="analysis" data-nexo-draft="Оқу нәтижелерімді қарап, келесі қадамды ұсын.">${icon('robot')} NEXO-дан сұрау</button></div>`);
  }
  async function load(){
    const request=++version;
    try{
      const result=await api('/achievements');if(request!==version)return;
      const firstLoad=!data;
      data=result;
      if(firstLoad){
        for(const c of data.categories.filter(c=>specialCategories.includes(c.id))){
          subcategory.append(new Option(c.title,c.id));
        }
      }
      renderOverview();renderRankPath();renderRecent();renderPlan();renderCategories();renderGallery();
      $('#ah-load-status').textContent='';
    }catch(error){
      if(request===version)$('#ah-load-status').innerHTML=`${esc(error.message)} <button type="button" id="ah-retry">Қайта жүктеу</button>`;
    }finally{
      if(request===version)$('#ah-overview').setAttribute('aria-busy','false');
    }
  }

  root.addEventListener('click',event=>{
    const target=event.target;
    if(target.closest('#ah-retry')){void load();return;}
    if(!data)return;
    const badge=target.closest('[data-ah-badge]');if(badge){void details(badge.dataset.ahBadge);return;}
    const tab=target.closest('[data-ah-category]');if(tab){setCategory(tab.dataset.ahCategory,true);return;}
    const tier=target.closest('[data-ah-tier]');if(tier){rankDetails(tiers[Number(tier.dataset.ahTier)]);return;}
    const dot=target.closest('[data-ah-recent-page]');
    if(dot){
      recentPage=Number(dot.dataset.ahRecentPage);renderRecent();
      $(`[data-ah-recent-page="${recentPage}"]`)?.focus();return;
    }
    if(target.closest('#ah-recent-prev')){recentPage--;renderRecent();return;}
    if(target.closest('#ah-recent-next')){recentPage++;renderRecent();return;}
    if(target.closest('#ah-prev')){page=Math.max(0,page-1);renderGallery();return;}
    if(target.closest('#ah-next')){page++;renderGallery();return;}
    if(target.closest('#ah-show-earned,[data-ah-earned]')){
      filter.value='unlocked';search.value='';setCategory('all');
      $('#ah-gallery').scrollIntoView({block:'start'});
      $('[data-ah-category="all"]').focus({preventScroll:true});return;
    }
    if(target.closest('#ah-reset-filters')){filter.value='all';search.value='';setCategory('all',true);return;}
    if(target.closest('#ah-show-plan')){showPlan();return;}
    if(target.closest('#ah-rank-info')){overviewDetails();return;}
    if(target.closest('#ah-reward-info')){
      show(`<h2 id="modal-title">Марапаттар туралы</h2><p>Шарты орындалған белгі жеке коллекцияға сақталады. XP оқу әрекеттері мен күнделікті миссия үшін ортақ есепке қосылады.</p><p>Белгі үшін қосымша XP, заттар және коллекция бонустары әзірге берілмейді.</p>`);
    }
  });
  root.addEventListener('keydown',event=>{
    const tab=event.target.closest('[data-ah-category]');
    if(!tab||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    event.preventDefault();
    const index=categories.findIndex(([id])=>id===tab.dataset.ahCategory);
    const next=event.key==='Home'?0:event.key==='End'?categories.length-1:
      (index+(event.key==='ArrowRight'?1:-1)+categories.length)%categories.length;
    setCategory(categories[next][0],true);
  });
  function applyFilter(){page=0;renderGallery();}
  search.addEventListener('input',applyFilter);
  filter.addEventListener('change',applyFilter);
  subcategory.addEventListener('change',applyFilter);
  window.addEventListener('cyberquest:progress-updated',load);
  await load();
}
