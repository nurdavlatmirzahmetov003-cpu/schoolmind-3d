const assets='/static/assets/labs/reference-v8/';

export function bankReference(saved, options, tips, {icon, esc}) {
  const {replays, feedback, showHint, preview, bankDecision}=options;
  const log=replays.bank || saved || [];
  const has=step=>log.includes(step);
  const done=has('report');
  const decision=bankDecision !== 'compare' && (bankDecision || has('no_match'));
  const current=done ? 3 : decision ? 2 : has('inspect') ? 1 : 0;
  const action=(id,label,glyph,style='')=>`<button type="button" class="ref-btn ${style}" data-l1-action="case-act" data-l1-value="${id}">${glyph ? icon(glyph) : ''}<span>${label}</span></button>`;
  const view=(id,label,glyph,style='')=>`<button type="button" class="ref-btn ${style}" data-l1-action="case-view" data-l1-value="${id}">${icon(glyph)}<span>${label}</span></button>`;
  const rows=[
    {name:'Қазақтелеком',type:'Интернет',time:'14:09',amount:'8 990 ₸',mark:'ҚТ',className:'telecom'},
    {name:'Beeline',type:'Мобильді байланыс',time:'13:55',amount:'2 500 ₸',mark:'',className:'beeline'},
    {name:'ONAY',type:'Көлік картасы',time:'12:16',amount:'120 ₸',mark:'➜',className:'onay'},
  ];
  const instruction=done ? 'Сілтеме, төлемдер тарихы және қабылданған шара сақталды.' :
    decision ? has('no_match') ? 'SMS күмәнді. Шешіміңізді оқу шағымымен бекітіңіз.' : 'SMS-тегі 14:08 уақытын және 8 900 ₸ сомасын тексеріп, шешіміңізді таңдаңыз.' :
    has('inspect') ? 'SMS-тегі сома мен уақытты төлемдер тарихымен салыстыр.' : 'Хабарламадағы сілтеменің толық мекенжайын «Тексеру» батырмасымен зертте.';

  const sms=`<article class="ref-investigation-panel ref-sms-panel">
    <header class="ref-panel-heading"><span class="ref-mail-badge">${icon('mail')}</span><span><h2>Келген хабарлама</h2><small>SMS · 14:08</small></span></header>
    <span class="ref-prop ref-panel-envelope" aria-hidden="true"></span>
    <div class="ref-phone ref-sms-phone">
      <div class="ref-sms-app-head"><span>‹</span><span class="ref-contact-letter">K</span><span><b>Kaspi.kz</b><small>SMS</small></span><span>⋮</span></div>
      <div class="ref-sms-app-body"><small>Бүгін, 14:08</small>
        <div class="ref-sms-bubble"><b>8 900 ₸ төлем расталды.</b><span>Бұл сіз болмасаңыз, төлемді бес минут ішінде тоқтатыңыз.</span><button type="button" data-l1-action="case-act" data-l1-value="preview">pay-kz-check.example/cancel</button><time>14:08</time></div>
      </div>
      <div class="ref-sms-composer" aria-hidden="true"><b>＋</b><span>Хабарлама</span></div>
    </div>
    <div class="ref-panel-foot"><span>${icon('globe')}</span><span><small>Сілтеме мекенжайы</small><code>pay-kz-check.example/cancel</code></span>${action('inspect',has('inspect') ? 'Тексерілді' : 'Тексеру','arrow','is-small')}</div>
  </article>`;

  const history=`<article class="ref-investigation-panel ref-history-panel">
    <header class="ref-panel-heading"><span class="ref-kaspi-mark"><img src="${assets}kaspi-logo.svg" alt=""></span><h2>Kaspi.kz · Төлемдер тарихы</h2><span class="ref-simulation-badge">Оқу нұсқасы</span></header>
    <span class="ref-prop ref-receipt-ribbon" aria-hidden="true"></span>
    <div class="ref-phone ref-bank-phone">
      <div class="ref-bank-app-head"><span>‹</span><b>Төлемдер</b><span>Алматы</span></div>
      <div class="ref-bank-tabs"><span>Барлығы</span><span>Менің төлемдерім</span><b>Тарих</b></div>
      <label class="ref-bank-search">${icon('search')}<input type="search" data-bank-search placeholder="Қызмет, сома" aria-label="Төлемдер тарихынан іздеу"></label>
      <div class="ref-period">${icon('calendar')}<span>Төлем кезеңін таңдау</span><b>›</b></div>
      <strong class="ref-bank-date">Бүгін, 17 қараша</strong>
      <div class="ref-payment-rows">${rows.map(row=>`<div class="ref-payment-row" data-payment-search="${row.name} ${row.type} ${row.amount} ${row.time}">
        <span class="ref-payment-mark ${row.className}">${row.mark}</span><span><b>${row.name}</b><small>${row.type} · ${row.time}</small></span><strong>${row.amount}</strong>
      </div>`).join('')}</div><p class="ref-payment-empty" hidden>Сәйкес төлем табылмады.</p>
      <div class="ref-bank-app-nav" aria-hidden="true"><span>${icon('home')}Басты бет</span><span>${icon('network')}Kaspi QR</span><span>${icon('mail')}Хабарламалар</span><span>${icon('menu')}Сервистер</span></div>
    </div>
    <div class="ref-panel-foot">${icon('calendar')}<span>Бүгінгі операциялар</span><strong>3 төлем</strong></div>
  </article>`;

  const fakePage=`<section class="ref-investigation-panel ref-preview-panel"><h2>Сілтемедегі оқу беті</h2><code>pay-kz-check.example/cancel</code><p>Бұл бет төлемді қайтару үшін карта деректерін және SMS кодын сұрап тұр.</p><p>Мұндай сұрауды банк қолданбасының өзінен тексеріңіз.</p><button type="button" class="ref-btn" data-l1-action="case-preview-close">${icon('close')} Бетті жабу</button></section>`;

  const result=`<section class="ref-investigation-panel ref-bank-result"><span class="ref-result-mark">${icon('check')}</span><h2>Іс аяқталды</h2><p>SMS-тегі төлем банк тарихында болмады. Күмәнді сілтеме тексеріліп, оқу шағымы сақталды.</p>
    <h3>Жиналған дәлелдер</h3><dl><div><dt>Сілтеме</dt><dd>pay-kz-check.example/cancel</dd></div><div><dt>Төлемдер тарихы</dt><dd>14:08-де 8 900 ₸ төлем тіркелмеген.</dd></div><div><dt>Шешім</dt><dd>Күмәнді SMS туралы шағым жіберілді.</dd></div></dl>
    <details><summary>Келесі жолы не істейсіз?</summary><ol>${tips.steps.map(step=>`<li>${step}</li>`).join('')}</ol></details><div class="ref-result-actions">${view('board','Барлық жағдайлар','arrow')}${action('restart','Қайталау','route')}</div>
  </section>`;

  const choices=`<section class="ref-investigation-panel ref-decision-panel"><span class="ref-decision-icon">${icon('shield')}</span><div><h2>SMS-тегі төлем расталды ма?</h2><p>SMS · 14:08 · 8 900 ₸<br>Тарих · 14:09 · 8 990 ₸</p></div>
    ${has('no_match') ? `<p class="ref-correct-decision">${icon('check')} Сома мен уақыт сәйкес келмейді. SMS туралы хабарлауға болады.</p>${action('report','SMS туралы шағым жіберу','flag','is-primary')}` :
    `<div class="ref-result-actions">${action('match','Иә, төлем бар','search')}${action('no_match','Жоқ, тіркелмеген','check','is-primary')}</div>`}
  </section>`;

  return `<section class="ref-bank case-workbench" data-case="bank">
    <div class="ref-back-row">${view('board','Барлық жағдайлар','arrow','is-back')}</div>
    <header class="ref-bank-heading"><span class="ref-prop ref-title-gem" aria-hidden="true"></span><div class="ref-bank-title"><h1 tabindex="-1" data-social-focus>Kaspi атындағы SMS</h1><p>Хабарламадағы төлемді тексер.</p></div>
      <div class="ref-nexo-card"><span><b><i></i>NEXO</b><small>Сенің көмекшің</small><button type="button" class="ref-btn is-small" data-l1-action="case-help" aria-expanded="${showHint}" aria-controls="lab01-case-nexo" aria-label="NEXO кеңесі">Кеңес сұрау ↗</button></span><img src="/static/assets/nexo.webp" alt="" width="95" height="105"></div>
    </header>
    <ol class="ref-bank-steps" aria-label="Істің қадамдары">${['Хабарламаны зертте','Төлемді салыстыр','Шешім қабылда'].map((label,index)=>`<li data-state="${index<current ? 'done' : index===current ? 'current' : 'next'}" ${index===current ? 'aria-current="step"' : ''}><b>${index<current ? icon('check') : index+1}</b><span>${label}</span></li>`).join('')}</ol>
    <p class="ref-bank-instruction">${icon('target')}<span>${instruction}</span></p>
    ${showHint ? `<aside class="ref-bank-hint" id="lab01-case-nexo"><img src="/static/assets/nexo.webp" alt=""><p>Хабарламадағы сома мен уақытты банк тарихымен салыстыр. Ұқсас сандарға мұқият қара. Күмәнді сілтеме арқылы код пен карта деректерін енгізуді сұраса, бетті жап.</p></aside>` : '<div id="lab01-case-nexo" hidden></div>'}
    ${done ? result : preview ? fakePage : decision ? choices : `<div class="ref-bank-panels">${sms}${history}</div>`}
    ${feedback ? `<p class="ref-bank-feedback" role="status">${icon('info')}${esc(feedback)}</p>` : ''}
    ${!done && !preview ? `<div class="ref-bank-bottom"><span class="ref-bottom-gem">${icon('check')}</span><span><b>${decision ? 'Шешіміңді таңда' : has('inspect') ? 'Салыстырып болдың ба?' : 'Хабарламаны зерттеп көр'}</b><small>${decision ? 'Сома мен уақытты салыстыр.' : has('inspect') ? 'Келесі қадамда шешіміңді таңда.' : 'Алдымен сілтеменің мекенжайын тексер.'}</small></span>
      ${decision ? '<button type="button" class="ref-btn is-back" data-l1-action="bank-compare">← Салыстыруға қайту</button>' : view('board','Артқа','arrow','is-back')}
      ${!decision ? `<button type="button" class="ref-btn is-primary" data-l1-action="bank-decision" ${has('inspect') ? '' : 'disabled'}>Шешімге өту ${icon('arrow')}</button>` : ''}
    </div>` : ''}
  </section>`;
}
