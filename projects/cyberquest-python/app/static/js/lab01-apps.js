
export const apps = {
  terminal: {title: 'Терминал', icon: 'code', width: 765, height: 475},
  case: {title: 'Іс жоспары', icon: 'target', width: 630, height: 490},
  mail: {title: 'Пошта', icon: 'mail', width: 878, height: 580},
  browser: {title: 'Браузер', icon: 'globe', width: 735, height: 530},
  security: {title: 'Қауіпсіздік', icon: 'shield', width: 655, height: 500},
  files: {title: 'Файлдар', icon: 'folder', width: 765, height: 530},
  trash: {title: 'Қоқыс жәшігі', icon: 'trash', width: 540, height: 375},
  journal: {title: 'Журнал', icon: 'book', width: 620, height: 460},
  report: {title: 'Іс есебі', icon: 'flag', width: 710, height: 570},
  nexo: {title: 'NEXO', icon: 'robot', width: 485, height: 370},
};

const pageTitles = {
  plan: 'Апталық оқу жоспары',
  materials: 'Сабақ материалдары',
  verification: 'Есептік жазбаны растау',
  receiver: 'Сұрау қабылдау беті',
  blocked: 'Кіру бұғатталды',
};
export const activityLabels = {
  inspect_attachment: 'Тіркеме қауіпсіз талданды',
  open_mail: 'Хат ашылды',
  headers: 'Хаттың техникалық деректері тексерілді',
  read_file: 'Іс материалы ашылды',
  browse: 'Оқу браузерінде мекенжай ашылды',
  analyze_url: 'Сілтеме талданды',
  quarantine: 'Хат карантинге жіберілді',
  block_domain: 'Домен бұғатталды',
  hint: 'NEXO кеңесі ашылды',
  'submit:headers': 'Жіберуші туралы дәлел тексерілді',
  'submit:trace': 'Сілтеме туралы дәлел тексерілді',
  'submit:containment': 'Тергеу есебі тексерілді',
};
const activityTime = new Intl.DateTimeFormat('kk-KZ', {hour: '2-digit', minute: '2-digit', second: '2-digit'});
const fileFolders = {
  material: ['Іс материалдары', 'folder'],
  evidence: ['Дәлелдер', 'shield'],
  report: ['Есеп', 'flag']
};

export function labAppRenderer(model, {icon, esc}) {
  const action = (id, title, glyph, value, style = '') =>
    `<button type="button" class="lab01-control ${style}" data-l1-action="${id}"${value === undefined ? '' : ` data-l1-value="${esc(value)}"`}>${icon(glyph)}<span>${title}</span></button>`;
  const openFiles = (title, folder) => action('folder', title, 'folder', folder);
  const text = (value, fallback) => esc(value || fallback);
  const run = () => model.lab.run;
  const state = () => run().state;
  const active = () => model.lab.challenges.find(challenge => !run().completed.includes(challenge.id));

  function mailView() {
    const inQuarantine = model.mailFolder === 'quarantine';
    const mailbox = model.lab.mailbox.filter(mail => state().quarantined.includes(mail.id) === inQuarantine);
    const mail = mailbox.find(item => item.id === model.mailID);
    const metadata = mail && model.headers[mail.id];
    const hasEvidence = run().completed.includes('headers');
    return `
      <div class="lab01-folder-nav" aria-label="Пошта бумалары">
        <button type="button" data-l1-action="mail-folder" data-l1-value="inbox" aria-pressed="${!inQuarantine}">${icon('mail')} Кіріс хаттар <b>${model.lab.mailbox.length - state().quarantined.length}</b></button>
        <button type="button" data-l1-action="mail-folder" data-l1-value="quarantine" aria-pressed="${inQuarantine}">${icon('lock')} Карантин <b>${state().quarantined.length}</b></button>
      </div>
      <div class="lab01-mail">
        <nav class="lab01-mail-list" aria-label="Хаттар">
          ${mailbox.length ? mailbox.map(item => `<button type="button" class="${state().opened_mail.includes(item.id) ? '' : 'unread'}" aria-pressed="${item.id === model.mailID}" data-l1-action="read-mail" data-l1-value="${esc(item.id)}">
            ${icon('mail')}<span><small>${esc(item.sender.split('<')[0].trim())}</small><strong>${esc(item.subject)}</strong></span><time>${esc(item.time)}</time>
          </button>`).join('') : '<p class="lab01-muted">Бума бос.</p>'}
        </nav>
        <article class="lab01-mail-letter">${mail ? `
          <small class="lab01-meta">${esc(mail.id)} · ${esc(mail.time)}${inQuarantine ? ' · Карантин' : ''}</small>
          <p class="lab01-sender">Жіберуші <strong>${esc(mail.sender)}</strong></p>
          <div class="lab01-toolbar">
            ${action('headers', 'Хаттың деректерін ашу', 'code', mail.id)}
            ${inQuarantine || run().finished ? '' : action('quarantine', 'Карантинге жіберу', 'lock', mail.id, 'is-danger')}
          </div>
          <section class="lab01-letter-sheet">
            <span class="lab01-letter-logo">${icon('shield')} <b>${mail.attachment ? 'CyberQuest Bank' : 'CyberQuest Academy'}</b></span>
            <h3 title="${esc(mail.subject)}">${mail.attachment ? 'Шұғыл әрекет қажет!' : esc(mail.subject)}</h3><p>${esc(mail.body)}</p>
            ${mail.url ? action('browse', mail.attachment ? 'Қазір тексеру →' : 'Оқу бетін ашу →', 'globe', mail.url, 'lab01-mail-cta') : ''}
            ${mail.attachment ? action('attachment', esc(mail.attachment), 'paperclip', mail.attachment, 'lab01-attachment-link') : ''}
          </section>
          ${metadata ? `<section class="lab01-subpanel"><h4>Хаттың техникалық деректері</h4>
            <dl class="lab01-fields">${Object.entries(metadata.fields).map(([key, value]) => `<div><dt>${esc(key)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
            <details><summary>Толық тақырыптар</summary><pre>${esc(metadata.headers)}</pre></details>
            <div class="lab01-toolbar">
              ${action('file', 'Ресми домендерді салыстыру', 'folder', 'allowlist.txt')}
              ${hasEvidence ? '' : action('record-sender', 'Осы жіберушіні дәлелге тіркеу', 'flag', mail.id, 'is-primary')}
            </div>
          </section>` : ''}
        ` : `<div class="lab01-empty lab01-mail-idle">
          <div class="lab01-mail-emblem" aria-hidden="true"><span></span>${icon(inQuarantine ? 'lock' : 'mail')}</div>
          <h3>${inQuarantine ? 'Карантин' : 'Зерттеуге хат таңдаңыз'}</h3>
          <p>${inQuarantine ? (mailbox.length ? 'Оқшауланған хатты таңдаңыз.' : 'Оқшауланған хаттар осы жерден көрінеді.') : 'Хатты ашып, жіберуші мекенжайын, сілтемесін және тіркемесін тексеріңіз.'}</p>
        </div>`}</article>
      </div>`;
  }

  function routeView() {
    if (!model.chain.length) return '';
    return `<section class="lab01-subpanel"><h4>Сілтеме бағыты</h4><ol class="lab01-route">
      ${model.chain.map(hop => `<li>${icon('globe')}<div><strong>${esc(hop.host)}</strong><small>${esc(hop.status)}</small></div>
        ${hop.destination ? action('browse', 'Келесі бетті ашу', 'arrow', hop.destination) : ''}</li>`).join('')}
      </ol><div class="lab01-toolbar">
        ${action('file', 'Бағыттау журналын ашу', 'book', 'redirects.log')}
        ${action('file', 'DNS жазбаларын ашу', 'folder', 'dns-cache.csv')}
      </div></section>`;
  }

  function browserView() {
    const page = model.browser.page;
    const blocked = page && state().blocked.includes(page.host);
    const kind = blocked ? 'blocked' : page?.page;
    const pageCopy = {
      plan: 'Осы аптада желі қауіпсіздігі сабағы мен практикалық жұмыс жоспарланған.',
      materials: 'Желі қауіпсіздігі сабағының нұсқаулығы мен оқу материалдары.',
      verification: 'Бұл бет есептік жазба мен SMS кодын сұрайтын кіру парағын бейнелейді. Домен атауы мен бағыттау тізбегін тексеріңіз.',
      receiver: 'Оқу сценарийіндегі бағыттау тізбегі осы қабылдаушыда аяқталады. Оның IP мекенжайын DNS журналымен растаңыз.',
      blocked: 'Қауіпсіздік ережесі бұл доменге сұрауды тоқтатты.',
    };
    return `
      <form class="lab01-address" data-l1-form="browse">
        <div class="lab01-browser-nav" aria-label="Беттер тарихы">
          <button type="button" class="lab01-control" data-l1-action="back" aria-label="Алдыңғы бет" title="Алдыңғы бет" ${model.historyIndex <= 0 ? 'disabled' : ''}>${icon('arrow')}</button>
          <button type="button" class="lab01-control" data-l1-action="forward" aria-label="Келесі бет" title="Келесі бет" ${model.historyIndex >= model.history.length - 1 ? 'disabled' : ''}>${icon('arrow')}</button>
        </div>
        <label for="lab01-address-input">${icon('globe')} Мекенжай</label>
        <input id="lab01-address-input" name="url" type="text" inputmode="url" autocomplete="off" required value="${esc(model.browser.address)}">
        <button class="lab01-control" type="submit">Ашу</button>
      </form>
      <div class="lab01-app-pad">
        ${model.browser.error ? `<p class="lab01-error">${esc(model.browser.error)}</p>` : ''}
        ${kind ? `<article class="lab01-virtual-page" data-page-kind="${kind}">
          ${icon(kind === 'blocked' ? 'lock' : 'globe')}<small class="lab01-meta">${esc(page.host)} · Жергілікті оқу беті</small>
          <h3>${pageTitles[kind]}</h3><p>${pageCopy[kind]}</p>
          ${page.page !== 'receiver' ? action('trace', 'Сілтемені талдау', 'target', page.url, 'is-primary') : ''}
          ${kind === 'blocked' ? action('browse', 'Қайта тексеру', 'check', page.url) : ''}
        </article>` : '<p class="lab01-muted">Поштадан сілтемені ашыңыз немесе оқу ортасының мекенжайын енгізіңіз.</p>'}
        ${routeView()}
      </div>`;
  }

  function securityView() {
    const lesson = active();
    return `<div class="lab01-app-pad lab01-stack">
      <section class="lab01-subpanel"><h3>Қауіпсіздік панелі</h3>
        ${lesson?.id === 'containment' ? '<p>Бағыттау тізбегіндегі екі веб-доменді бұғаттаңыз. Одан кейін браузерден қайта тексеріңіз.</p>' : '<p>Хаттың деректері мен браузердегі бағытты зерттеңіз. Бұғаттау ережелерін дәлел жиналған соң орнатыңыз.</p>'}
        <form class="lab01-inline-form" data-l1-form="block">
          <label for="lab01-domain">Веб-домен</label>
          <input id="lab01-domain" name="domain" placeholder="Домен атауын енгізіңіз" autocomplete="off" value="${esc(model.domainDraft)}" required ${run().finished ? 'disabled' : ''}>
          <button class="lab01-control is-danger" type="submit" ${run().finished ? 'disabled' : ''}>Бұғаттау</button>
        </form>
      </section>
      <section class="lab01-subpanel"><h4>Белсенді ережелер</h4>
        ${state().blocked.length ? `<ul class="lab01-rules">${state().blocked.map(host => `<li>${icon('lock')}<code>${esc(host)}</code><span>Бұғатталды</span></li>`).join('')}</ul>` : '<p class="lab01-muted">Бұғатталған домен әлі жоқ.</p>'}
      </section>
      <section class="lab01-subpanel"><h4>Тергеу күйі</h4><div class="lab01-status-list">
        <p>${icon(state().quarantined.length ? 'check' : 'mail')} Карантиндегі хаттар <b>${state().quarantined.length}</b></p>
        <p>${icon(state().url_analyzed ? 'check' : 'globe')} Бағыттау тізбегі <b>${state().url_analyzed ? 'Талданды' : 'Күтілуде'}</b></p>
      </div></section>
      ${attachmentPanel()}
      ${routeView()}
    </div>`;
  }

  function attachmentPanel() {
    const evidence = state().attachment_evidence;
    const sample = model.lab.mailbox.find(mail => mail.attachment)?.attachment;
    if (!sample) return '';
    return `<section class="lab01-subpanel"><h4>${icon('code')} Тіркемені талдау</h4>
      ${evidence ? `<dl class="lab01-fields">
        <div><dt>Файл</dt><dd>${esc(evidence.name)}</dd></div>
        <div><dt>Түрі</dt><dd>${esc(evidence.type)}</dd></div>
        <div><dt>SHA-256</dt><dd>${esc(evidence.sha256)}</dd></div>
        <div><dt>Оқу белгісі</dt><dd>${esc(evidence.indicator)}</dd></div>
      </dl>` : `<p>Істің тіркемесін оқу талдағышымен тексеріңіз.</p>${action('attachment', 'Тексеру · ' + esc(sample), 'code', sample)}`}
    </section>`;
  }

  function evidenceView() {
    const {headers, trace} = run().evidence;
    return `<div class="lab01-evidence">
      ${headers ? `<section class="lab01-subpanel"><h4>${icon('mail')} Жіберуші расталды</h4><p>${esc(headers.message_id)} · <code>${esc(headers.sender_domain)}</code></p></section>` : ''}
      ${trace ? `<section class="lab01-subpanel"><h4>${icon('globe')} Соңғы қабылдаушы расталды</h4><p><code>${esc(trace.destination_domain)}</code> · <code>${esc(trace.destination_ip)}</code></p></section>` : ''}
      ${state().attachment_evidence ? attachmentPanel() : ''}
      ${headers || trace || state().attachment_evidence ? '' : '<p class="lab01-muted">Дәлелдер расталғаннан кейін осы бумада сақталады.</p>'}
    </div>`;
  }

  function filePreview() {
    const file = model.file;
    if (!file) return '<div class="lab01-empty"><p>Іс материалын таңдаңыз.</p></div>';
    const isDNS = file.filename === 'dns-cache.csv';
    const rows = isDNS ? file.content.trim().split('\n').slice(1).map(line => line.split(',')) : [];
    return `<div class="lab01-file-preview"><h3>${esc(file.filename)}</h3>
      ${isDNS ? `<table class="lab01-table"><thead><tr><th>Домен</th><th>IP мекенжайы</th>${active()?.id === 'trace' ? '<th>Дәлел</th>' : ''}</tr></thead><tbody>
      ${rows.map(([host, ip], index) => `<tr><td><code>${esc(host)}</code></td><td><code>${esc(ip)}</code></td>${active()?.id === 'trace' ? `<td>${action('record-receiver', 'Тіркеу', 'flag', index)}</td>` : ''}</tr>`).join('')}
      </tbody></table>` : `<pre>${esc(file.content)}</pre>`}</div>`;
  }

  function filesView() {
    return `<div class="lab01-folder-nav" aria-label="Файл бумалары">${Object.entries(fileFolders).map(([id, [title, glyph]]) =>
      `<button type="button" data-l1-action="folder" data-l1-value="${id}" aria-pressed="${model.folder === id}">${icon(glyph)}${title}</button>`
    ).join('')}</div>
    ${model.folder === 'material' ? `<div class="lab01-file-grid">
      <nav class="lab01-file-list" aria-label="Іс файлдары">${model.lab.virtual_files.map(name => action('file', esc(name), 'book', name)).join('')}</nav>
      ${filePreview()}</div>` : `<div class="lab01-app-pad">${model.folder === 'evidence' ? evidenceView() : run().finished ? `<h3>Сақталған есеп</h3><p class="lab01-report-copy">${esc(state().report)}</p>` : '<p class="lab01-muted">Есеп тапсырылған соң осы бумада көрінеді.</p>'}</div>`}`;
  }

  function journalView() {
    return `<div class="lab01-app-pad"><h3>Әрекеттер журналы</h3>
      ${run().activity.length ? `<ol class="lab01-activity">${run().activity.map(event => `
        <li><time>${activityTime.format(new Date(event.created_at * 1000))}</time>
        <span>${esc(activityLabels[event.kind] || event.kind)}</span>
        <span class="${event.correct === 0 ? 'is-error' : 'lab01-muted'}">${event.correct === 0 ? 'Тексерілмеді' : event.correct === 1 ? 'Тіркелді' : 'Кеңес'}</span></li>`).join('')}</ol>` : '<p class="lab01-muted">Алғашқы әрекетіңіз осы жерде көрінеді.</p>'}
    </div>`;
  }

  function reportView() {
    if (run().finished) {
      return `<div class="lab01-app-pad lab01-stack"><section class="lab01-success">${icon('trophy')}<div><h3>Тергеу аяқталды</h3><p>Нәтиже ${run().score} / 100. Есеп сақталды.</p></div></section>${evidenceView()}<section class="lab01-subpanel"><h4>Қорытынды есеп</h4><p class="lab01-report-copy">${esc(state().report)}</p></section><a class="lab01-control" href="/labs/phishing-trace?view=leaderboard">Нәтижелер кестесін ашу ${icon('arrow')}</a></div>`;
    }
    const lesson = active();
    const readyToWrite = lesson.id === 'containment' && (!state().workbench || state().attachment_evidence);
    return `<div class="lab01-app-pad lab01-stack"><section class="lab01-subpanel"><h3>Іс CQ-1042</h3><p>${esc(lesson.instruction)}</p></section>
      ${evidenceView()}
      ${lesson.id === 'containment' && !readyToWrite ? '<p>Есепке дейін тіркемені қауіпсіздік панелінде талдаңыз.</p>' : ''}
      ${readyToWrite ? `<form class="lab01-report-form lab01-subpanel" data-l1-form="report">
        <label for="lab01-summary">Қорытынды есеп</label>
        <p>Жіберушінің доменін, соңғы IP мекенжайын және қауіпті қалай оқшаулағаныңызды жазыңыз.</p>
        <textarea id="lab01-summary" name="summary" rows="5" required minlength="60" maxlength="5000" placeholder="Тергеу нәтижесі…">${esc(model.reportDraft)}</textarea>
        <button class="lab01-control is-primary" type="submit">${icon('check')} Есепті тапсыру</button>
      </form>` : `<div class="lab01-toolbar">${action('app', 'Поштаны ашу', 'mail', 'mail')}${openFiles('Іс материалдары', 'material')}</div>`}</div>`;
  }

  function nexoView() {
    return `<div class="lab01-app-pad lab01-stack"><header class="lab01-coach"><img src="/static/assets/nexo/avatar-reference.webp" alt="" width="60" height="60"><div><h3>NEXO</h3><p>Тергеудің келесі қадамын бірге табайық.</p></div></header>
      <section class="lab01-subpanel"><h4>${active() ? esc(active().title) : 'Іс аяқталды'}</h4>
        <p>${text(model.hint, active() ? 'Тұрып қалсаңыз, осы кезеңге кеңес аша аласыз.' : 'Сақталған есепті «Іс есебі» қолданбасынан көре аласыз.')}</p>
      </section>
      ${active() ? action('hint', 'Кеңес ашу · −2 ұпай', 'robot') : action('app', 'Есепті ашу', 'flag', 'report')}
    </div>`;
  }

  function trashView() {
    const messages = model.lab.mailbox.filter(mail => state().quarantined.includes(mail.id));
    return `<div class="lab01-app-pad lab01-stack">
      <h3>Оқшауланған хаттар</h3>
      ${messages.length ? `<ul class="lab01-rules">${messages.map(mail => `<li>${icon('lock')} ${esc(mail.subject)}</li>`).join('')}</ul>`
        : '<p class="lab01-muted">Оқшауланған хат жоқ.</p>'}
      ${action('open-quarantine','Пошта карантинін ашу','mail')}
    </div>`;
  }

  const views = {trash: trashView, mail: mailView, browser: browserView, security: securityView, files: filesView, journal: journalView, report: reportView, nexo: nexoView};
  return id => views[id]();
}
