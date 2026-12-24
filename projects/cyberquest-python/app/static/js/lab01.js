import {investigationApp, reportText} from './lab01-social-workspace.js?v=6';

import {apps, activityLabels, labAppRenderer} from './lab01-apps.js?v=8';
import {arenaIcon, arenaMarkup, milestones, terminalMarkup} from './lab01-arena.js?v=14';
import {createLabWindows} from './lab01-windows.js?v=9';

import {caseActionLabel, completedCases, scenarioView} from './lab01-scenario.js?v=17';

import {createLabRingtone} from './lab01-ringtone.js?v=3';
import {createCallVoice} from './lab01-call-voice.js?v=2';

const endpoint = '/labs/phishing-trace';
const clock = new Intl.DateTimeFormat('kk-KZ', {hour: '2-digit', minute: '2-digit'});

function loadStyles(file) {
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = '/static/css/' + file;
  return new Promise((resolve, reject) => {
    style.addEventListener('load', resolve, {once: true});
    style.addEventListener('error', () => reject(new Error('LAB-01 көрінісі жүктелмеді.')), {once: true});
    document.head.append(style);
  });
}

export async function mountLab01(root, deps) {
  const {api, escapeHTML: esc, beginTraining, stopTraining, refresh, announceProgress} = deps;
  const icon = name => arenaIcon(deps.icon, name);
  const [lab] = await Promise.all([api(endpoint), loadStyles('lab01.css?v=14'), loadStyles('lab01-scenario.css?v=11'), loadStyles('lab01-reference.css?v=3'), loadStyles('lab01-workspace.css?v=5'), loadStyles('lab01-observatory.css?v=4')]);
  const model = {
    lab, mailFolder: 'inbox', mailID: '', headers: {},
    browser: {address: '', page: null, error: ''}, history: [], historyIndex: -1, chain: [],
    folder: 'material', file: null, hint: '', reportDraft: '', domainDraft: '',
  };
  document.body.classList.add('lab01-arena-active');
  root.innerHTML = arenaMarkup(icon);
  const $ = selector => root.querySelector(selector);
  const arena = $('#lab01-os');
  const desktop = $('.lab01-desktop');
  const computer = $('#lab01-computer');
  const scene = $('#lab01-scenario');
  const roomView = $('#lab01-room');
  const roomScene = $('#lab01-room-scene');
  const enter = $('#lab01-enter');
  const exit = $('#lab01-exit');
  const showRoomWindow = () => deps.labWindow.show({surface:arena,host:roomView,room:true,fit:false});
  showRoomWindow();
  const roomStatus = $('#lab01-room-status');
  const feedback = $('#lab01-feedback');
  const toolTray = $('#lab01-tool-tray');
  const toolToggle = $('#lab01-tools-toggle');
  const shortcuts = [...arena.querySelectorAll('.lab01-case-dock [data-l1-value]')];
  const renderApp = labAppRenderer(model, {icon, esc});
  const windows = createLabWindows({surface: desktop, dock: toolTray, dockToggle: toolToggle, apps: {...apps,evidence:{title:"Дәлелдер қоры",icon:"folder",width:720,height:555},"technical-report":{...apps.report,title:"Хаттың техникалық есебі"}}, icon,
    render(id) {
      if (id==='technical-report') return renderApp('report');
      const investigation=investigationApp(id,model.lab.run?.state.case_files||{},model.lab.run?.state.case_replays||{},model.lab.run.activity,{icon,esc});
      if (investigation !== null) return id==='report' ? investigation + '<div class="iv-technical-link"><button type="button" class="iv-button is-text" data-l1-action="app" data-l1-value="technical-report">Электрондық хаттың техникалық есебін ашу ↗</button></div>' : investigation;
      if (id === 'terminal') {
        queueMicrotask(terminalOutput);
        return terminalMarkup(icon);
      }
      return id === 'case' ? renderCase() : renderApp(id);
    }});

  let trainingID = null;
  let screen = 'board';
  let caseFeedback = '';
  let actionEffect = '';
  let preview = false;
  let bankDecision = false;
  let chatThread = 'new';
  let chatProfile = false;
  let chatMenu = false;
  let callSMS = false;
  let arrivalCall = false;
  let muted = false;
  try { muted = localStorage.getItem('cq-lab01-muted') === 'true'; } catch {}
  const ringtone = createLabRingtone(updateRingtoneControls);
  const callVoice = createCallVoice({icon, esc});
  let showHint = false;
  const records = () => model.lab.run?.state.case_files || {};
  const replays = () => model.lab.run?.state.case_replays || {};

  function updateRingtoneControls() {
    const {state} = ringtone;
    const incoming = scene.querySelector('[data-l1-action="case-sound"]');
    const previewButton = scene.querySelector('[data-l1-action="ringtone-preview"]');
    const status = scene.querySelector('[data-ringtone-status]');
    const failed = state === 'blocked' || state === 'error';
    if (incoming) {
      const enabled = !muted && !failed;
      incoming.setAttribute('aria-pressed', String(enabled));
      incoming.querySelector('span').textContent = enabled ? 'Мелодияны өшіру' : 'Мелодияны қосу';
    }
    if (previewButton) {
      const playing = state === 'loading' || state === 'playing';
      previewButton.setAttribute('aria-pressed', String(playing));
      previewButton.querySelector('span').textContent = playing ? 'Мелодияны тоқтату' : 'Мелодияны тыңдау';
    }
    if (status) {
      status.textContent = state === 'blocked' ? 'Дыбысты қосу үшін батырманы басыңыз.'
        : state === 'error' ? 'Мелодия жүктелмеді. Қайта басып көріңіз.' : '';
    }
  }

  function syncRingtone() {
    const visible = arena.isConnected && !computer.hidden && !document.hidden;
    const ringing = Boolean(scene.querySelector('.case-call-stage[data-call=ringing]'));
    const previewAvailable = Boolean(scene.querySelector('[data-l1-action="ringtone-preview"]'));
    const approaching = roomScene.hasAttribute('data-approaching') && !document.hidden;
    if (!visible || ringing || !previewAvailable) ringtone.set((approaching || visible && ringing) && !muted);
    updateRingtoneControls();
    callVoice.setActive(visible && Boolean(scene.querySelector('#lab01-call-voice')));
  }
  let pending = false;
  let tab = 'journal';
  let terminalLines = [];
  let terminalCleared = false;
  let directory = 'case';
  let historyPosition = 0;
  let historyDraft = '';
  const commandHistory = [];
  let diagnostics = [];
  const stageDone = id => id === 'attachment'
    ? Boolean(model.lab.run.state.attachment_evidence || model.lab.run.finished)
    : model.lab.run.completed.includes(id);
  const activeStage = () => milestones.find(item => !stageDone(item.id));
  const evidenceCount = run => [run.evidence.headers, run.evidence.trace, run.state.attachment_evidence].filter(Boolean).length;
  function terminalOutput() {
    const output = $('#lab01-terminal-output');
    if (!output) return;
    const terminal = output.closest('.lab01-terminal');
    const lines = tab === 'analysis' ? diagnostics : tab === 'logs'
      ? model.lab.run.activity.slice(0, 14).reverse().map(event => [event.correct === 0 ? 'error' : 'log',
        `[${clock.format(new Date(event.created_at * 1000))}] ${activityLabels[event.kind] || event.kind}`])
      : [...(terminalCleared ? [] : [['system', 'CyberQuest OS · LAB-01'],
        ['info', 'Тергеу ортасы қосылды. Пәрмендер тізімі үшін help енгізіңіз.']]), ...terminalLines];
    const empty = tab === 'journal' ? [] : [['info', tab === 'analysis' ? 'Талдау нәтижесі әзірге жоқ.' : 'Логтар әзірге бос.']];
    output.innerHTML = (lines.length ? lines : empty)
      .map(([tone, line], index) => `<p class="is-${tone}" style="--lab01-line:${Math.max(0, index - lines.length + 5)}">${esc(line)}</p>`).join('');
    $('#lab01-prompt').textContent = `agent@cq-lab:~/${directory}$`;
    output.scrollTop = output.scrollHeight;
    for (const button of terminal.querySelectorAll('[data-l1-action="term-tab"]')) {
      button.setAttribute('aria-pressed', String(button.dataset.l1Value === tab));
    }
  }

  function renderCase() {
    const run = model.lab.run;
    const active = activeStage()?.id;
    return `<div class="lab01-app-pad lab01-case-app">
      <div><span class="lab01-meta">LAB-01 · CQ-1042</span><h3>Фишинг және алаяқ хаттар</h3>
        <p>Хаттың шынайылығын тексеріп, қауіптің қайнар көзін анықтаңыз.</p></div>
      <ol class="lab01-case-steps">${milestones.map((item, index) => {
        const done = stageDone(item.id);
        const current = item.id === active;
        return `<li><button type="button" data-l1-action="app" data-l1-value="${item.app}" ${done || current ? '' : 'disabled'}
          ${current ? 'aria-current="step"' : ''}>
          <b>${String(index+1).padStart(2,'0')}</b>${icon(item.icon)}<span>${esc(item.title)}</span>
          ${icon(done ? 'check' : current ? 'arrow' : 'lock')}</button></li>`;
      }).join('')}</ol>
      <div class="lab01-toolbar">
        <button type="button" class="lab01-control" data-l1-action="folder" data-l1-value="evidence">${icon('folder')} Дәлелдер ${evidenceCount(run)}/3</button>
        <button type="button" class="lab01-control" data-l1-action="app" data-l1-value="nexo">${icon('robot')} NEXO кеңесі</button>
        <span class="lab01-case-xp">${icon('gem')} +${model.lab.reward_xp} XP</span>
      </div>
    </div>`;
  }

  function hud() {
    const count = completedCases(records());
    const percent = Math.round(100 * count / 3);
    $('#lab01-os-progress').value = percent;
    $('#lab01-percent').textContent = percent + '%';
    $('#lab01-current').textContent = count + ' / 3 іс';
    windows.refresh('case','evidence','report','journal');
  }

  function renderScenario(focus = false) {
    const selected = scene.contains(document.activeElement) ? document.activeElement.dataset : {};
    computer.dataset.reference = ['board','bank','call','telegram'].includes(screen) ? screen : '';
    scene.innerHTML = scenarioView(records(), screen, {
      feedback: caseFeedback, showHint, muted, soundAvailable: ringtone.available, replays: replays(), preview, bankDecision, chatThread, chatProfile, chatMenu, callSMS, arrivalCall
    }, {icon, esc});
    callVoice.attach(scene.querySelector('#lab01-call-voice'));
    scene.dataset.effect = actionEffect;
    actionEffect = '';
    syncRingtone();
    for (const shortcut of shortcuts) {
      shortcut.setAttribute('aria-pressed', String(shortcut.dataset.l1Value === screen));
    }
    const same = [...scene.querySelectorAll('[data-l1-action]')].find(item =>
      selected.l1Action === item.dataset.l1Action && selected.l1Value === item.dataset.l1Value
    );
    if (focus) (same || scene.querySelector('[data-social-focus]')).focus({preventScroll: true});
  }

  async function caseAction(value) {
    const endingRing = screen === 'call' && ['answer', 'decline'].includes(value);
    if (endingRing) ringtone.stop();
    if (screen === 'call' && ['hangup','decline'].includes(value)) callVoice.setActive(false);
    let result;
    try {
      result = await api(endpoint + '/cases/' + screen, {action: value, session_id: trainingID});
    } catch (error) {
      if (endingRing) {
        await reload();
        renderScenario(true);
      }
      throw error;
    }
    preview = value === 'preview' && Boolean(result.feedback);
    actionEffect = value;
    if (result.feedback) {
      caseFeedback = result.feedback;
      renderScenario(true);
      status('Әрекет салдары көрсетілді.');
      return;
    }
    caseFeedback = '';
    if (screen === 'call' && value === 'restart') {
      ringtone.stop();
      callVoice.reset();
      callSMS = false;
    }
    if (screen === 'telegram' && value === 'restart') {chatThread='new';chatProfile=false;chatMenu=false;}
    if (screen === 'bank' && value === 'restart') bankDecision = false;
    await reload();
    renderScenario(true);
    const message = value === 'restart' ? 'Іс қайталау үшін ашылды.' : caseActionLabel(screen, value);
    status(result.xp ? message + ' +' + result.xp + ' XP' : message);
    if (completedCases(records()) === 3 && trainingID) {
      trainingID = null;
      await stopTraining();
    } else if (result.xp) {
      await refresh();
    }
    if (result.xp || completedCases(records()) === 3) {
      announceProgress();
      window.dispatchEvent(new Event('cyberquest:progress-updated'));
    }
  }

  function status(message, error = false) {
    feedback.textContent = message;
    feedback.classList.toggle('is-error', error);
  }

  async function guard(task) {
    if (pending) return;
    pending = true;
    exit.disabled = true;
    arena.setAttribute('data-busy', '');
    status('Өңделуде…');
    try {
      await task();
    } catch (error) {
      status(error.message, true);
    } finally {
      pending = false;
      exit.disabled = false;
      arena.removeAttribute('data-busy');
    }
  }

  async function reload() {
    model.lab = await api(endpoint);
    hud();
  }

  async function tool(operation, value) {
    const result = await api(endpoint + '/tool', {operation, value});
    await reload();
    windows.refresh('journal');
    terminalLines.push(['log', `[LOG] ${activityLabels[operation] || operation}`], [result.correct ? 'info' : 'error', result.message]);
    terminalLines = terminalLines.slice(-26);
    if (result.headers) diagnostics = [['system', '[ТАЛДАУ] Хат деректері'],
      ...Object.entries(result.fields).map(([key, detail]) => [detail.includes('fail') ? 'error' : 'log', `${key}: ${detail}`])];
    if (result.chain) diagnostics = [['system', '[ТАЛДАУ] Сілтеме бағыты'], ...result.chain.map(hop => ['log', `${hop.host} · ${hop.status}`])];
    if (result.attachment) diagnostics = [['system', '[ТАЛДАУ] Оқу тіркемесі'], ['log', result.attachment.name],
      ['log', `SHA-256: ${result.attachment.sha256}`], ['error', result.attachment.indicator]];
    terminalOutput();
    status(result.message, !result.correct);
    return result;
  }

  async function submit(challenge, findings) {
    const result = await api(endpoint + '/submit', {challenge, findings, session_id: trainingID});
    if (result.correct) model.hint = '';
    await reload();
    windows.refresh('mail', 'files', 'security', 'report', 'nexo', 'journal');
    terminalLines.push([result.correct ? 'info' : 'error', result.finished ? 'Тергеу аяқталды. Есеп сақталды.' : result.message]);
    terminalOutput();
    status(result.xp ? `${result.message} +${result.xp} XP` : result.message, !result.correct);
    if (!result.correct) return;
    if (result.finished && trainingID) {
      trainingID = null;
      await stopTraining();
    } else {
      await refresh();
    }
    announceProgress();
    window.dispatchEvent(new Event('cyberquest:progress-updated'));
  }

  const openApp = id => windows.open(id);

  async function browse(value, index = null) {
    const address = value.trim();
    if (!address) return status('Мекенжайды енгізіңіз.', true);
    const result = await tool('browse', address);
    if (result.correct && index !== null) model.historyIndex = index;
    else if (result.correct && model.history[model.historyIndex] !== address) {
      model.history = [...model.history.slice(0, model.historyIndex + 1), address];
      model.historyIndex = model.history.length - 1;
    }
    if (!model.chain.some(hop => hop.host === result.host)) model.chain = [];
    model.browser = {address, page: result.correct ? result : null, error: result.correct ? '' : result.message};
    windows.refresh('browser', 'security');
    openApp('browser');
  }

  async function navigateHistory(offset) {
    const index = model.historyIndex + offset;
    const address = model.history[index];
    if (address) await browse(address, index);
  }

  async function readFile(value) {
    const result = await tool('read_file', value);
    if (!result.correct) return;
    model.folder = 'material';
    model.file = result;
    windows.refresh('files');
    openApp('files');
  }

  const actions = {
    async 'read-mail'(id) {
      const result = await tool('open_mail', id);
      if (result.correct) {
        model.mailID = result.message_id;
        windows.refresh('mail');
      }
    },
    async headers(id) {
      const result = await tool('headers', id);
      if (result.correct) {
        model.headers[id] = result;
        windows.refresh('mail');
        tab = 'analysis';
        terminalOutput();
      }
    },
    browse,
    back: () => navigateHistory(-1),
    forward: () => navigateHistory(1),
    async trace(url) {
      const result = await tool('analyze_url', url);
      if (result.correct) {
        model.chain = result.chain;
        tab = 'analysis';
        terminalOutput();
      }
      windows.refresh('browser', 'security');
    },
    file: readFile,
    async attachment(filename) {
      model.hint = '';
      const result = await tool('inspect_attachment', filename);
      windows.refresh('security', 'files', 'report', 'mail');
      if (result.correct) {
        tab = 'analysis';
        terminalOutput();
        openApp('security');
      }
    },
    'open-quarantine'() {
      model.mailFolder = 'quarantine';
      model.mailID = '';
      windows.refresh('mail');
      openApp('mail');
    },
    async 'record-sender'(id) {
      const from = model.headers[id]?.fields.From;
      if (from) await submit('headers', {message_id: id, sender_domain: from.split('@').at(-1).replace(/>$/, '').trim()});
    },
    async 'record-receiver'(index) {
      if (model.file?.filename !== 'dns-cache.csv') return;
      const row = model.file.content.trim().split('\n').slice(1)[Number(index)];
      if (!row) return;
      const [destination_domain, destination_ip] = row.split(',');
      await submit('trace', {destination_domain, destination_ip});
    },
    async quarantine(id) {
      const result = await tool('quarantine', id);
      if (result.correct && model.lab.run.state.quarantined.includes(id)) {
        model.mailFolder = 'quarantine';
        model.mailID = id;
      }
      windows.refresh('mail', 'security', 'trash');
    },
    async hint() {
      const challenge = model.lab.challenges.find(item => !stageDone(item.id));
      if (!challenge) return;
      const result = await api(endpoint + '/hint', {challenge: challenge.id});
      model.hint = activeStage()?.id === 'attachment'
        ? 'Поштадағы тіркемені талдағышпен ашыңыз. Табылған деректі «Дәлелдер» бумасынан көресіз.'
        : result.answer;
      await reload();
      windows.refresh('nexo', 'journal');
      terminalOutput();
      status('Осы кезеңнің NEXO кеңесі ашылды.');
    },
  };

  function terminalFiles() {
    const mail = model.lab.mailbox.map((_, index) => `mail_0${index + 1}.eml`);
    return {
      case: ['logs/', 'mail/', 'evidence/'],
      'case/logs': model.lab.virtual_files,
      'case/mail': mail,
      'case/evidence': Object.keys(terminalEvidence()),
    };
  }

  function terminalEvidence() {
    const {headers, trace} = model.lab.run.evidence;
    const attachment = model.lab.run.state.attachment_evidence;
    return {
      ...(headers ? {'sender.txt': `Хат: ${headers.message_id} · Домен: ${headers.sender_domain}`} : {}),
      ...(trace ? {'route.txt': `${trace.destination_domain} · ${trace.destination_ip}`} : {}),
      ...(attachment ? {'attachment.txt': `${attachment.name} · SHA-256: ${attachment.sha256}`} : {}),
    };
  }

  async function command(line) {
    if (!line) return;
    commandHistory.push(line);
    if (commandHistory.length > 40) commandHistory.shift();
    historyPosition = commandHistory.length;
    const [verb, ...args] = line.split(/\s+/);
    const value = args.join(' ');
    const fileName = args.at(-1)?.match(/^(?:(?:~\/|\/home\/agent\/)?case\/)?(?:(?:logs|mail|evidence)\/)?([^/]+)$/)?.[1];
    const evidence = terminalEvidence();
    const add = (tone, line) => terminalLines.push([tone, line]);
    const list = terminalFiles();
    tab = 'journal';
    add('prompt', `agent@cq-lab:~/${directory}$ ${line}`);
    if (verb === 'help') {
      add('info', 'pwd · ls · cd logs · cd mail · cat <файл> · grep <мәтін> <файл>');
      add('info', 'analyze mail_02.eml · trace <URL> · dig <домен> · scan <тіркеме> · history · whoami · clear');
    } else if (verb === 'clear') {
      terminalCleared = true;
      terminalLines = [];
    } else if (verb === 'pwd') {
      add('log', '/home/agent/' + directory);
    } else if (verb === 'whoami') {
      add('log', 'agent');
    } else if (verb === 'history') {
      commandHistory.forEach((entry, index) => add('log', `${index+1}  ${entry}`));
    } else if (verb === 'ls') {
      add('log', list[directory].join('  ') || 'Бума бос.');
    } else if (verb === 'cd') {
      const folder = value.replace(/\/$/, '').replace(/^(?:~\/|\/home\/agent\/)/, '');
      const next = ['', '~', '..', 'case'].includes(folder) ? 'case' : folder.startsWith('case/') ? folder : 'case/' + folder;
      if (Object.hasOwn(list,next)) directory = next;
      else add('error', 'cd: оқу бумасы табылмады.');
    } else if (verb === 'analyze' && /^mail_0[1-3]\.eml$/.test(value)) {
      await actions.headers(model.lab.mailbox[Number(value[6]) - 1].id);
      terminalLines.push(...diagnostics);
    } else if (verb === 'trace' && value) {
      await actions.trace(value);
      terminalLines.push(...diagnostics);
    } else if (verb === 'dig' && value) {
      const file = await tool('read_file', 'dns-cache.csv');
      const row = file.content?.split('\n').slice(1).map(row => row.split(','))
        .find(([host]) => host === value.toLowerCase().replace(/\.$/, ''));
      if (row) add('log', `${row[0]}    IN    A    ${row[1]}`);
      else add('info', 'DNS оқу журналында мұндай жазба жоқ.');
    } else if (verb === 'cat' && Object.hasOwn(evidence, fileName)) {
      add('log', evidence[fileName]);
    } else if ((verb === 'cat' || verb === 'grep') && model.lab.virtual_files.includes(fileName)) {
      const file = await tool('read_file', fileName);
      if (file.correct) {
        const pattern = args.slice(0,-1).join(' ').replace(/^["']|["']$/g, '').toLowerCase();
        const rows = file.content.trimEnd().split('\n');
        const result = verb === 'grep' ? rows.filter(row => row.toLowerCase().includes(pattern)) : rows;
        if (result.length) result.forEach(row => add('log', row));
        else add('info', 'Сәйкес жол табылмады.');
      }
    } else if (verb === 'cat' && /^mail_0[1-3]\.eml$/.test(fileName)) {
      const mail = model.lab.mailbox[Number(fileName[6]) - 1];
      const result = await tool('headers', mail.id);
      if (result.correct) {
        model.headers[mail.id] = result;
        add('log', result.headers + '\n\n' + mail.body);
        windows.refresh('mail');
      }
    } else if (['scan','sha256sum'].includes(verb) && value) {
      await actions.attachment(value);
      if (model.lab.run.state.attachment_evidence?.name === value) terminalLines.push(...diagnostics);
    } else {
      add('error', `${verb}: оқу пәрмені немесе файл табылмады. help пәрменін қолданыңыз.`);
    }
    tab = 'journal';
    terminalLines = terminalLines.slice(-40);
    terminalOutput();
    if (feedback.textContent === 'Өңделуде…') status('Команда өңделді.');
  }

  arena.addEventListener('keydown', event => {
    if (event.target.id !== 'lab01-command') return;
    if (event.ctrlKey && event.key.toLowerCase() === 'l') {
      event.preventDefault();
      void guard(() => command('clear'));
      return;
    }
    if (!['ArrowUp','ArrowDown'].includes(event.key) || !commandHistory.length) return;
    event.preventDefault();
    if (historyPosition === commandHistory.length) historyDraft = event.target.value;
    historyPosition = Math.max(0, Math.min(commandHistory.length, historyPosition + (event.key === 'ArrowUp' ? -1 : 1)));
    event.target.value = commandHistory[historyPosition] ?? historyDraft;
  });

  function toggleTools(open) {
    toolTray.hidden = !open;
    toolToggle.setAttribute('aria-expanded', String(open));
  }
  toolToggle.addEventListener('click', () => toggleTools(toolTray.hidden));
  arena.addEventListener('keydown', event => {
    if (event.key === 'Escape' && (chatProfile || chatMenu) && screen==='telegram') {
      event.preventDefault();chatProfile=false;chatMenu=false;renderScenario();
      scene.querySelector('[data-l1-action="chat-profile"]')?.focus({preventScroll:true});return;
    }
    if (event.key === 'Escape' && !toolTray.hidden) {
      toggleTools(false);
      toolToggle.focus();
    }
  });

  arena.addEventListener('click', event => {
    if (!toolTray.hidden && !event.target.closest('#lab01-tools-toggle')) toggleTools(false);
    const target = event.target.closest('[data-l1-action]');
    if (!target) return;
    const {l1Action: action, l1Value: value} = target.dataset;
    if (action === 'app') openApp(value);
    else if (action === 'case-act') void guard(() => caseAction(value));
    else if (action === 'chat-thread' && !pending) {
      chatThread=value==='known'?'known':'new';chatProfile=false;chatMenu=false;caseFeedback='';actionEffect='chat';renderScenario();
    }
    else if (action === 'chat-profile' && !pending) void guard(async () => {
      chatMenu=false;chatProfile=true;
      const log=replays().telegram||records().telegram||[];
      if (chatThread==='new'&&!log.includes('profile')) await caseAction('profile');
      else renderScenario();
    });
    else if (action === 'chat-profile-close' && !pending) {chatProfile=false;renderScenario();}
    else if (action === 'chat-menu' && !pending) {chatMenu=!chatMenu;renderScenario();}
    else if (action === 'call-sms' && !pending) {callSMS=!callSMS;renderScenario();if(callSMS) scene.querySelector('.iv-sms-inspector')?.scrollIntoView({block:'nearest',behavior:'smooth'});}
    else if (action === 'call-support' && !pending) {
      const target=scene.querySelector('.iv-support');target?.scrollIntoView({block:'nearest',behavior:'smooth'});
      target?.querySelector('button')?.focus({preventScroll:true});
    }
    else if (action === 'download-case-report') {
      const blob=new Blob([reportText(records(),replays())],{type:'text/plain;charset=utf-8'});
      const url=URL.createObjectURL(blob),link=document.createElement('a');
      link.href=url;link.download='CyberQuest-LAB01-report.txt';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
    else if (action === 'call-voice' && !pending) callVoice.command(value);
    else if (action === 'bank-decision' && !pending) void guard(async () => {
      const log = replays().bank || records().bank || [];
      if (!log.includes('inspect')) return;
      if (!log.includes('compare')) await caseAction('compare');
      bankDecision = true;
      renderScenario(true);
    });
    else if (action === 'bank-compare' && !pending) {
      bankDecision = 'compare';
      renderScenario(true);
    }
    else if (action === 'case-view' && !pending) {
      ringtone.stop();
      arrivalCall = false;
      screen = value;
      chatThread='new';chatProfile=false;chatMenu=false;callSMS=false;
      bankDecision = false;
      caseFeedback = '';
      preview = false;
      actionEffect = 'open';
      showHint = false;
      windows.showDesktop();
      desktop.scrollTop = 0;
      renderScenario(true);
    } else if (action === 'arrival-resume') {
      ringtone.stop();
      arrivalCall = false;
      actionEffect = 'open';
      desktop.scrollTop = 0;
      renderScenario(true);
    } else if (action === 'case-sound') {
      const retry = ringtone.state === 'blocked' || ringtone.state === 'error';
      muted = retry ? false : !muted;
      try { localStorage.setItem('cq-lab01-muted', String(muted)); } catch {}
      if (muted) ringtone.stop();
      else ringtone.play(true);
      updateRingtoneControls();
    } else if (action === 'ringtone-preview') {
      if (ringtone.state === 'loading' || ringtone.state === 'playing') ringtone.stop();
      else ringtone.play(false);
    } else if (action === 'case-preview-close' && !pending) {
      preview = false;
      caseFeedback = '';
      renderScenario(true);
    } else if (action === 'case-help' && !pending) {
      showHint = !showHint;
      renderScenario(true);
    } else if (action === 'term-tab') {
      tab = value;
      terminalOutput();
    } else if (action === 'mail-folder') {
      model.mailFolder = value;
      model.mailID = '';
      windows.refresh('mail');
    } else if (action === 'folder') {
      model.folder = value;
      windows.refresh('files');
      openApp('files');
    } else if (actions[action]) void guard(() => actions[action](value));
  });
  document.addEventListener('keydown', event => {
    if (event.key!=='Escape' || !arena.isConnected || computer.hidden || screen!=='telegram' || !(chatProfile||chatMenu)) return;
    event.preventDefault();chatProfile=false;chatMenu=false;renderScenario();
    scene.querySelector('[data-l1-action="chat-profile"]')?.focus({preventScroll:true});
  });
  arena.addEventListener('input', event => {
    if (event.target.matches('[data-bank-search]')) {
      const query = event.target.value.trim().toLocaleLowerCase('kk-KZ');
      const rows = [...scene.querySelectorAll('[data-payment-search]')];
      for (const row of rows) row.hidden = !row.dataset.paymentSearch.toLocaleLowerCase('kk-KZ').includes(query);
      scene.querySelector('.ref-payment-empty').hidden = rows.some(row => !row.hidden);
    }
    if (event.target.id === 'lab01-summary') model.reportDraft = event.target.value;
    if (event.target.id === 'lab01-address-input') model.browser.address = event.target.value;
    if (event.target.id === 'lab01-domain') model.domainDraft = event.target.value;
  });
  arena.addEventListener('submit', event => {
    const form = event.target;
    if (!form.dataset.l1Form) return;
    event.preventDefault();
    const data = new FormData(form);
    void guard(async () => {
      switch (form.dataset.l1Form) {
        case 'chat-verify':
          if (screen==='telegram') await caseAction('verify');
          break;
        case 'command':
          await command(data.get('command').trim());
          form.reset();
          break;
        case 'browse':
          await browse(data.get('url'));
          break;
        case 'block': {
          const result = await tool('block_domain', data.get('domain'));
          if (result.correct) model.domainDraft = '';
          windows.refresh('security', 'browser');
          break;
        }
        case 'report':
          await submit('containment', {summary: data.get('summary')});
          break;
      }
    });
  });

  let engine = null;
  let starting = false;
  let previousStop = Promise.resolve();
  const time = () => {$('#lab01-time').textContent = clock.format(new Date());};
  let timer = 0;
  const isTrainingActive = () => !computer.hidden && !document.querySelector('#modal[open]');

  async function enterDesktop() {
    if (starting || roomView.hidden) return;
    starting = true;
    enter.disabled = true;
    roomScene.dataset.approaching = '';
    roomStatus.textContent = '';
    if (!muted && !document.hidden) ringtone.set(true);
    try {
      await previousStop;
      const approach = engine ? new Promise(resolve => engine.focusMonitor(resolve)) : Promise.resolve();
      [model.lab] = await Promise.all([api(endpoint + '/start', {workbench: true}), approach]);
      if (completedCases(records()) !== 3) {
        trainingID = await beginTraining('lab:phishing-trace', isTrainingActive);
      }
      engine?.pause();
      roomView.hidden = true;
      computer.hidden = false;
      arena.dataset.labView = 'desk';
      deps.labWindow.show({surface:arena,host:computer.querySelector('.lab01-os-head'),onClose:()=>exit.click(),onMinimize:()=>exit.click()});
      hud();
      windows.refresh('mail', 'files', 'security', 'report', 'nexo', 'journal');
      windows.reflow();
      windows.showDesktop();
      screen = 'call';
      const callProgress = replays().call || records().call || [];
      arrivalCall = callProgress.length > 0;
      showHint = false;
      callSMS = false;
      caseFeedback = '';
      actionEffect = 'open';
      desktop.scrollTop = 0;
      renderScenario(true);
      status('CyberQuest OS қосылды.');
      time();
      timer = setInterval(time, 15000);
    } catch (error) {
      ringtone.stop();
      engine?.reset();
      roomStatus.textContent = error.message;
    } finally {
      starting = false;
      enter.disabled = false;
      delete roomScene.dataset.approaching;
    }
  }

  exit.addEventListener('click', () => {
    ringtone.stop();
    callVoice.setActive(false);
    toggleTools(false);
    clearInterval(timer);
    computer.hidden = true;
    roomView.hidden = false;
    arena.dataset.labView = 'room';
    showRoomWindow();
    engine?.reset();
    engine?.resume();
    enter.focus({preventScroll: true});
    if (trainingID) {
      trainingID = null;
      previousStop = stopTraining().catch(error => {roomStatus.textContent = error.message;});
    }
  });
  enter.addEventListener('click', enterDesktop);
  $('#lab01-reset-view').addEventListener('click', () => engine?.reset());
  $('#lab01-inspect-room').addEventListener('click', () => engine?.inspect());
  for (const button of arena.querySelectorAll('[data-room-move]')) {
    button.addEventListener('click', () => engine?.nudge(button.dataset.roomMove));
  }
  document.addEventListener('visibilitychange', syncRingtone);
  window.addEventListener('pagehide', () => {
    ringtone.stop();
    callVoice.dispose();
    clearInterval(timer);
  });
  window.addEventListener('pageshow', async event => {
    if (!event.persisted) return;
    if (!roomView.hidden) {
      engine?.resume();
      return;
    }
    time();
    timer = setInterval(time, 15000);
    syncRingtone();
    if (completedCases(records()) !== 3) {
      previousStop = beginTraining('lab:phishing-trace', isTrainingActive)
        .then(id => {
          if (computer.hidden) return stopTraining();
          trainingID = id;
        }).catch(error => status(error.message, true));
    }
  });

  function fallback() {
    engine = null;
    roomView.dataset.fallback = '';
    roomScene.dataset.fallback = '';
    $('#lab01-inspect-room').hidden = true;
    enter.classList.remove('is-projected');
    roomStatus.textContent = '3D режимі қолжетімсіз. Компьютерді аша аласыз.';
  }
  enter.disabled = true;
  import('./lab01-room.js?v=4').then(({mountLabRoom}) => {
    engine = mountLabRoom({container: roomScene, hotspot: enter, activate: enterDesktop, fallback});
  }).catch(fallback).finally(() => {enter.disabled = false;});
}
