
const arenaIcons = {
  'cq-shield': '<path d="m12 2 9 4-2 10q-2 4-7 6-5-2-7-6L3 6z"/><path d="m12 6 1.6 3.3 3.7.5-2.7 2.6.6 3.7-3.2-1.7-3.2 1.7.6-3.7-2.7-2.6 3.7-.5z" fill="currentColor" stroke-width=".6"/>',
  mic: '<rect x="8" y="2" width="8" height="13" rx="4"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/>',
  call: '<path d="M5 3h4l2 5-3 2q2 4 6 6l2-3 5 2v4q0 2-2 2C10 21 3 14 3 5q0-2 2-2z"/>',
  hangup: '<path d="M3 15v-3q9-8 18 0v3h-5v-3q-4-2-8 0v3z"/>',
  telegram: '<path d="m3 11 18-7-4 16-5-5-3 2v-4l8-6-9 5z"/>',
  gem: '<path d="M2 9l5-6h10l5 6-10 12zM2 9h20M7 3l5 18 5-18"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  paperclip: '<path d="M8 13l6-6a3 3 0 0 1 4 4l-8 8a4 4 0 0 1-6-6l8-8a2 2 0 0 1 3 3l-6 6"/>',
  trash: '<path d="M4 6h16M9 6V3h6v3m3 0-1 15H7L6 6m4 4v7m4-7v7"/>',
};

export function arenaIcon(base, name) {
  return Object.hasOwn(arenaIcons, name)
    ? `<i data-icon="${name}"><svg viewBox="0 0 24 24" aria-hidden="true">${arenaIcons[name]}</svg></i>`
    : base(name);
}

export const milestones = [
  {id: 'headers', title: 'Хатты тексеру', text: 'Хаттың қайнар көзін тексеру', icon: 'mail', app: 'mail'},
  {id: 'trace', title: 'Доменді талдау', text: 'Сілтеме мен доменді талдау', icon: 'search', app: 'browser'},
  {id: 'attachment', title: 'Зиянды кодты табу', text: 'Күмәнді тіркемені талдау', icon: 'code', app: 'security'},
  {id: 'containment', title: 'Қорытынды шығару', text: 'Қауіпсіздік қорытындысын шығару', icon: 'shield', app: 'report'},
];

export function terminalMarkup(icon) {
  return `
    <div class="lab01-terminal">
      <nav class="lab01-term-tabs" aria-label="Терминал бөлімдері">
        <button type="button" data-l1-action="term-tab" data-l1-value="journal" aria-pressed="true">Терминал</button>
        <button type="button" data-l1-action="term-tab" data-l1-value="analysis" aria-pressed="false">Талдау</button>
        <button type="button" data-l1-action="term-tab" data-l1-value="logs" aria-pressed="false">Оқиғалар</button>
      </nav>
      <div class="lab01-terminal-output" id="lab01-terminal-output" role="log" tabindex="0" aria-label="Терминал шығысы"></div>
      <form class="lab01-command-line" data-l1-form="command">
        <label for="lab01-command" id="lab01-prompt">agent@cq-lab:~/case$</label>
        <input name="command" id="lab01-command" placeholder="help" autocomplete="off" spellcheck="false" maxlength="150" aria-label="Симуляция командасы">
        <button type="submit" aria-label="Команданы орындау">${icon('arrow')}</button>
      </form>
    </div>`;
}

export function arenaMarkup(icon) {
  return `
    <section class="lab01-os" id="lab01-os" data-lab-view="room" aria-label="LAB-01 виртуалды зертханасы">
      <section class="lab01-room" id="lab01-room" aria-labelledby="lab01-room-title">
        <div class="lab01-room-scene" id="lab01-room-scene">
          <div class="lab01-fallback-scene" aria-hidden="true"><div><span>CyberQuest <b>OS</b></span></div></div>
          <button type="button" class="lab01-enter" id="lab01-enter">${icon('monitor')} Компьютерге кіру ${icon('arrow')}</button>
        </div>
        <header class="lab01-room-info">
          <a href="/labs" class="lab01-room-back">${icon('arrow')} Зертханаларға қайту</a>
          <div class="lab01-room-case"><span><i></i> LAB-01 · ЦИФРЛЫҚ ТЕРГЕУ</span><h1 id="lab01-room-title">Фишинг және<br>алаяқ хаттар</h1>
            <p>Компьютерге кір. Алғашқы қоңырауды қабылдап, тергеуді баста.</p></div>
        </header>
        <div class="lab01-room-controls">
          <p class="lab01-room-keys"><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> <span>Қозғалу</span><span class="lab01-move-hint">· Тінтуірмен сүйреп бұрылыңыз</span></p>
          <div class="lab01-touch-controls" aria-label="Бөлмеде қозғалу">
            <button data-room-move="left" type="button" aria-label="Солға">←</button>
            <button data-room-move="forward" type="button" aria-label="Алға">↑</button>
            <button data-room-move="backward" type="button" aria-label="Артқа">↓</button>
            <button data-room-move="right" type="button" aria-label="Оңға">→</button>
          </div>
          <button type="button" id="lab01-inspect-room" class="lab01-inspect-room">${icon('search')} <span>Дәлел үстелін қарау</span></button>
          <button class="lab01-reset-view" id="lab01-reset-view" type="button" aria-label="Көріністі қалпына келтіру" title="Көріністі қалпына келтіру">${icon('target')}</button>
        </div>
        <p class="lab01-room-status" id="lab01-room-status" role="status"></p>
      </section>

      <section class="lab01-computer" id="lab01-computer" aria-labelledby="lab01-os-title" hidden>
        <header class="lab01-os-head">
          <div class="lab01-os-brand">${icon('cq-shield')}<strong id="lab01-os-title"><i>Cyber<span>Quest</span></i> OS</strong><span>CQ-1042</span></div>
          <button type="button" class="lab01-os-progress" data-l1-action="case-view" data-l1-value="board" aria-label="Істер мен прогресті ашу">
            ${icon('target')}<span id="lab01-current">Тергеу</span><progress id="lab01-os-progress" max="100" value="0" aria-label="Зертхана прогресі"></progress><output id="lab01-percent">0%</output>
          </button>
          <button type="button" class="lab01-exit" id="lab01-exit">${icon('arrow')} <span>Бөлмеге қайту</span></button>
        </header>
        <div class="lab01-desktop"><div id="lab01-scenario"></div></div>
        <p class="lab01-os-feedback" id="lab01-feedback" role="status"></p>
        <footer class="lab01-taskbar">
          <span class="ref-safe-environment"><i></i><span>Қауіпсіз оқу ортасы</span></span>
          <nav class="iv-desktop-tools" aria-label="Зерттеу құралдары"><button type="button" data-l1-action="app" data-l1-value="case">${icon('target')}<span>Іс жоспары</span></button><button type="button" data-l1-action="app" data-l1-value="evidence">${icon('folder')}<span>Дәлелдер</span></button></nav>
          <button type="button" class="lab01-case-button" data-l1-action="case-view" data-l1-value="board" aria-label="Барлық істер">${icon('layers')}<span>Істер</span></button>
          <nav class="lab01-case-dock" aria-label="Іске жылдам өту">
            <button type="button" data-l1-action="case-view" data-l1-value="bank" aria-label="Kaspi атындағы SMS" aria-pressed="false">${icon('mail')}<span>Kaspi SMS</span></button>
            <button type="button" data-l1-action="case-view" data-l1-value="call" aria-label="Бейтаныс қоңырау" aria-pressed="false">${icon('call')}<span>Қоңырау</span></button>
            <button type="button" data-l1-action="case-view" data-l1-value="telegram" aria-label="Telegram-дағы жалған дос" aria-pressed="false">${icon('telegram')}<span>Telegram</span></button>
          </nav>
          <div class="lab01-tool-area">
            <button type="button" class="lab01-tools-toggle" id="lab01-tools-toggle" aria-label="Құралдар" aria-expanded="false" aria-controls="lab01-tool-tray">${icon('sliders')}<span>Құралдар</span>${icon('chevron')}</button>
            <nav class="lab01-dock" id="lab01-tool-tray" aria-label="CyberQuest OS құралдары" hidden></nav>
          </div>
          <time id="lab01-time"></time>
        </footer>
      </section>
    </section>`;
}
