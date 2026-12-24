const art = '/static/assets/labs/lab02-board/';
const cases = [
  {
    category:'Аккаунтқа кіру', title:'Бөтен құрылғыдан кіру',
    description:'Бір құпиясөз екі сервисте қолданылған. Кіру журналын талдап, аккаунттарды қорға.',
    tool:'кіру журналы', minutes:8, art:'login', action:'device'
  },
  {
    category:'Пошта қауіпсіздігі', title:'Поштаны қалпына келтіру хаты',
    description:'Жұмыс поштаңа шұғыл хат келді. Домен мен хат тақырыптарын салыстырып, шешім қабылда.',
    tool:'хат тақырыптары', minutes:10, art:'recovery', action:'mail'
  },
  {
    category:'Көп факторлы қорғау', title:'2FA және сеанстарды басқару',
    description:'Аккаунтта бейтаныс сеанс анықталды. TOTP орнатып, сақтық кодтарын сақта және бөтен сеансты жап.',
    tool:'аутентификатор', minutes:10, art:'sessions', action:'sessions'
  }
];

const boardGlyphs = {
  gem:'<path d="M12 2 22 12 12 22 2 12Z M2 12l10 3 10-3M12 2v20"/>',
  clock:'<circle cx="12" cy="12" r="9.5"/><path d="M12 6v6h5"/>',
  wrench:'<path d="m14 6 4 4 3-3a6 6 0 0 1-8 8l-7 7-4-4 7-7a6 6 0 0 1 8-8z"/>',
  gift:'<path d="M3 10h18v4H3zM5 14v8h14v-8M12 10v12m0-12c-2-7-9-7-7-2 1 2 7 2 7 2zm0 0c2-7 9-7 7-2-1 2-7 2-7 2z"/>',
  waiting:'<path d="M22 12A10 10 0 0 0 5 5m0 0H2m3 0V2m-3 10a10 10 0 0 0 17 7m0 0h3m-3 0v3"/>',
  'brand-shield':'<path d="m12 2 9 4-1.7 8c-1.1 4.1-4.1 6.4-7.3 8-3.4-1.8-6.3-4.2-7.3-8L3 6Z M8 12l3 3 5-6"/>'
};

const renderGlyph = (icon, name) => Object.hasOwn(boardGlyphs,name)
  ? `<i aria-hidden="true"><svg viewBox="0 0 24 24">${boardGlyphs[name]}</svg></i>`
  : icon(name);

function caseCard(item, index, glyph) {
  const number=String(index+1).padStart(2,'0');
  const badge=index===1?'waiting':'clock';
  return `
    <article class="cqb-case cqb-case--${item.art}" aria-labelledby="cqb-case-${index}">
      <div class="cqb-case-shell">
        <header class="cqb-case-heading">
          <strong>${number}</strong><span class="cqb-slash">/</span>
          <span>${item.category}</span><span class="cqb-case-state">${glyph(badge)}</span>
        </header>
        <div class="cqb-case-art" aria-hidden="true">
          <img src="${art}${item.art}.webp" alt="" width="800" height="340" decoding="async">
        </div>
        <div class="cqb-case-details">
          <h3 id="cqb-case-${index}">${item.title}</h3>
          <p>${item.description}</p>
          <span class="cqb-tool">${glyph('wrench')} Құралдар: ${item.tool}</span>
          <div class="cqb-case-meta">
            <span>${glyph('clock')} ≈ ${item.minutes} минут</span>
            <span class="cqb-status">${glyph(badge)} Қолжетімді</span>
          </div>
          <div class="cqb-case-progress">
            <progress value="0" max="100" aria-label="${item.title}: орындалу барысы"></progress><span>0%</span>
          </div>
          <button type="button" class="cqb-case-button" data-cqb-${item.action}>
            <span>${glyph('play')} Бастау</span>
          </button>
        </div>
      </div>
    </article>`;
}

export function createLab02Board({icon,onReturn,onDevice,onMail,onSessions}) {
  const glyph=name=>renderGlyph(icon,name);
  const board=document.createElement('section');
  board.className='cqb';
  board.setAttribute('aria-labelledby','cqb-title');
  board.hidden=true;
  board.innerHTML=`
    <header class="cqb-top">
      <button type="button" class="cqb-brand" title="Бөлмеге қайту" aria-label="CyberQuest OS · Бөлмеге қайту">
        ${glyph('brand-shield')}<strong>Cyber<em>Quest</em> OS</strong>
      </button>
      <span class="cqb-code">CQ–1042</span>
      <div class="cqb-account">
        <span class="cqb-stat cqb-xp">${glyph('gem')} <b data-cqb-xp>—</b> XP</span>
        <a href="/achievements" class="cqb-stat cqb-achievements">${glyph('layers')} <span><b data-cqb-achievements>—</b> жетістік</span></a>
        <button type="button" class="cqb-notifications" data-action="notifications" aria-label="Хабарландырулар">
          ${glyph('bell')}<span class="cqb-unread" data-cqb-unread hidden aria-hidden="true">1</span>
        </button>
        <a href="/nexo" class="cqb-nexo"><img src="/static/assets/nexo.webp" alt="" width="38" height="38"><strong>NEXO</strong>${glyph('chevron')}</a>
      </div>
    </header>
    <div class="cqb-hero">
      <div class="cqb-hero-art" aria-hidden="true"></div>
      <div class="cqb-copy">
        <div class="cqb-labels"><span>${glyph('flask')} <b>LAB–02</b></span><span>${glyph('chart')} Орта деңгейі</span></div>
        <h1 id="cqb-title" tabindex="-1">Құпиясөздер және <span>аутентификация</span></h1>
        <p>Нақты жағдайды зертте. Дәлелдерді салыстыр. Аккаунтты қорға.</p>
        <div class="cqb-hero-meta">
          <span>${glyph('layers')} 3 практикалық тапсырма</span><span>${glyph('clock')} 25–30 минут</span>
        </div>
      </div>
    </div>
    <section class="cqb-main" aria-label="LAB-02 оқу симуляциясы">
      <div class="cqb-section-head">
        <div><h2>Практикалық тапсырмалар</h2><span>Оқу симуляциясы</span></div>
        <div class="cqb-progress"><strong>0 / 3 аяқталды</strong><progress value="0" max="3" aria-label="Аяқталған тапсырмалар"></progress></div>
      </div>
      <div class="cqb-grid">${cases.map((item,index)=>caseCard(item,index,glyph)).join('')}</div>
    </section>
    <footer class="cqb-result" aria-label="Жоспарланған зертхана нәтижесі">
      <strong>${glyph('trophy')} Зертхана нәтижесі</strong>
      <span>Аккаунтты дәлелге сүйеніп қорғау</span>
      <span class="cqb-reward" title="Жоспарланған сыйақы">${glyph('gift')} Сыйақы: +150 XP</span>
      <span title="Жоспарланған жетістік">+1 жетістік</span>
    </footer>`;
  board.querySelector('.cqb-brand').addEventListener('click',onReturn);
  board.querySelector('[data-cqb-device]').addEventListener('click',onDevice);
  board.querySelector('[data-cqb-mail]').addEventListener('click',onMail);
  board.querySelector('[data-cqb-sessions]').addEventListener('click',onSessions);
  return board;
}

export function updateCaseProgress(board, art, progress, completed, icon) {
  const card=board.querySelector('.cqb-case--'+art);
  const badge=completed?'check':progress?'play':'eye';
  const status=completed?'Аяқталды':progress?'Жалғасуда':'Қолжетімді';
  card.querySelector('.cqb-case-state').innerHTML=icon(badge);
  card.querySelector('.cqb-status').innerHTML=icon(badge)+' '+status;
  card.querySelector('progress').value=progress;
  card.querySelector('.cqb-case-progress span').textContent=progress+'%';
  card.querySelector('.cqb-case-button span').innerHTML=icon(completed?'eye':'play')+' '+(completed?'Қайта қарау':progress?'Жалғастыру':'Бастау');
  card.toggleAttribute('data-complete',completed);
  const count=board.querySelectorAll('[data-complete]').length;
  board.querySelector('.cqb-progress strong').textContent=count+' / 3 аяқталды';
  board.querySelector('.cqb-progress progress').value=count;
}

export function updateLab02Profile(board, profile) {
  const locale=new Intl.NumberFormat('kk-KZ');
  board.querySelector('[data-cqb-xp]').textContent=locale.format(profile.xp);
  board.querySelector('[data-cqb-achievements]').textContent=locale.format(profile.achievement_count);
}

