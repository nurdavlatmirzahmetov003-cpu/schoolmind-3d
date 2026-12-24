const art = '/static/assets/labs/reference-v8/';

export function boardReference(files, records, replays, {icon}) {
  const count = files.filter(file => records[file.id]?.includes(file.last)).length;
  const previews = {
    bank: `<span class="ref-kaspi-token"><img src="${art}kaspi-logo.svg" alt=""></span><span class="ref-prop ref-prop-mail"></span>
      <span class="ref-sms-preview"><span><img src="${art}kaspi-logo.svg" alt=""><time>14:08</time></span><b>8 900 ₸ төлем расталды</b><small>Бұл сіз болмасаңыз, төлемді тоқтатыңыз.</small><em>⚠ pay-kz-check.example</em></span><span class="ref-alert">!</span>`,
    call: `<span class="ref-wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span><span class="ref-prop ref-prop-phone"></span>
      <span class="ref-incoming-preview"><small>Кіріс қоңырау</small><span class="ref-contact-icon">${icon('user')}</span><b>Белгісіз нөмір</b><span class="ref-call-controls"><i>${icon('hangup')}</i><i>${icon('call')}</i></span></span>`,
    telegram: `<span class="ref-prop ref-prop-telegram"></span><span class="ref-chat-preview"><span><span class="ref-telegram-avatar">${icon('telegram')}</span><b>Әли<small>● желіде</small></b><i>⋮</i></span><span class="ref-chat-bubble">Маған тез 15 000 ₸ жібере аласың ба?<time>17:42 <b>✓✓</b></time></span></span><span class="ref-alert">!</span>`,
  };
  const labels = ['SMS', 'ҚОҢЫРАУ', 'МЕССЕНДЖЕР'];
  const descriptions = [
    'Төлем туралы күмәнді хабарламаны тексер.',
    'Банк атын жамылған адамның мақсатын анықта.',
    'Танысыңның атынан жазған аккаунтты зертте.',
  ];
  return `<section class="case-board ref-board">
    <header class="iv-hub-hero">
      <div class="iv-hub-copy"><span class="iv-eyebrow"><i></i>LAB-01 / КИБЕРТЕРГЕУ ЖҰМЫС ОРНЫ</span><h1 tabindex="-1" data-social-focus>Фишинг және<br><span>алаяқ хаттар</span></h1><p>Бір хабарламаға сене салма.<br>Зертте. Дәлелде. Өзіңді қорға.</p><div class="iv-hub-tags"><span>Бастапқы деңгей</span><span>3 бөлек жағдай</span><span>10–15 минут</span></div></div>
      <div class="iv-hub-art" aria-hidden="true"><div class="iv-hub-orbit"></div><img src="${art}phishing-hero.webp" alt=""><span class="iv-hub-tag is-sms">${icon('mail')}SMS<span>01</span></span><span class="iv-hub-tag is-call">${icon('call')}Қоңырау<span>02</span></span><span class="iv-hub-tag is-chat">${icon('telegram')}Telegram<span>03</span></span><div class="iv-hub-art-caption"><i></i>CYBERQUEST · ҚАУІПСІЗ СИМУЛЯЦИЯ</div></div>
      <div class="iv-hub-progress"><span>${icon(count===3?'check':'target')}<b>${count===3?'Зертхана аяқталды':'Зерттеу барысы'}</b></span><div class="iv-hub-tracks">${files.map((f,i)=>`<span class="${records[f.id]?.includes(f.last)?'is-done':''}"><i>${records[f.id]?.includes(f.last)?icon('check'):String(i+1).padStart(2,'0')}</i>${['SMS','Қоңырау','Telegram'][i]}</span>`).join('')}</div><strong>${String(count).padStart(2,'0')}<small>/ 03 іс</small></strong></div>
    </header>
    <div class="ref-section-title"><h2>Қай жағдайды зерттейміз?</h2><p>Істі таңдап, виртуалды қолданбаны аш.</p></div>
    <div class="case-tiles ref-tiles">${files.map((file,index) => {
      const done=(replays[file.id] || records[file.id])?.includes(file.last);
      const started=replays[file.id] || records[file.id]?.length;
      return `<button type="button" class="case-tile ref-case-card" data-case="${file.id}" data-l1-action="case-view" data-l1-value="${file.id}">
        <span class="ref-card-rim"></span><span class="ref-card-tab">${String(index+1).padStart(2,'0')} <i>/</i> ${labels[index]}</span>
        ${done ? `<span class="ref-card-check">${icon('check')}<span class="cq-sr-only">Аяқталды</span></span>` : ''}
        <span class="ref-case-art" aria-hidden="true">${previews[file.id]}</span>
        <span class="ref-card-copy"><strong>${file.name}</strong><span>${descriptions[index]}</span><span class="ref-card-duration">${icon('timer')} 3–5 мин</span></span>
        <span class="ref-card-bottom"><span class="ref-card-state ${done ? 'is-done' : ''}">${icon(done ? 'check' : 'play')}${done ? 'Аяқталды' : started ? 'Жалғастыру' : 'Қолжетімді'}</span><span class="ref-card-button">${done ? 'Қайта қарау' : started ? 'Жалғастыру' : 'Істі ашу'} ↗</span></span>
      </button>`;
    }).join('')}</div>
  </section>`;
}
