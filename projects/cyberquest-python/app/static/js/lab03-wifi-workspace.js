const devices = [
  {id:'laptop', icon:'laptop', label:'Ноутбук', title:'Зерттеу ноутбугі', role:'Оқу құрылғысы'},
  {id:'phone', icon:'phone', label:'Телефон', title:'Кітапхана телефоны', role:'Сымсыз клиент'},
  {id:'printer', icon:'printer', label:'Принтер', title:'Кітапхана принтері', role:'Сымды құрылғы'},
];

export function workstationMarkup(frame, heading, glyph) {
  const deviceButton = device => `<button type="button" data-cqw-device="${device.id}" aria-pressed="${device.id==='laptop'}">${glyph(device.icon)}<span>${device.label}</span></button>`;
  return `<section class="cqw-panel cqw-workstation" aria-label="Желі құрылғылары">
    ${frame}${heading('laptop','Желі құрылғылары','<small class="cqw-workstation-badge">4 · Оқу желісі</small>')}
    <div class="cqw-workstation-body">
      <div class="cqw-workstation-scene">
        <div class="cqw-device-view cqw-laptop-view" data-cqw-device-view="laptop">
          <div class="cqw-laptop">
            <button type="button" class="cqw-laptop-screen" data-cqw-action="settings" aria-label="Виртуалды ноутбуктің Wi-Fi параметрлерін ашу">
              <span class="cqw-laptop-app">${glyph('win')} <span>Параметрлер</span></span>
              <span class="cqw-laptop-screen-title">${glyph('network')} Wi-Fi <i class="cqw-laptop-switch" aria-hidden="true"></i></span>
              <span class="cqw-laptop-network" data-cqw-laptop-network>Сканерлеуге дайын</span>
              <span class="cqw-laptop-taskbar">${glyph('win')}${glyph('network')}</span>
            </button>
            <span class="cqw-laptop-deck" aria-hidden="true"></span>
          </div>
        </div>
        <div class="cqw-device-view cqw-router-art" data-cqw-device-view="router" hidden>
          <div class="cqw-router-visual" aria-hidden="true">
            <svg class="cqw-router-waves" viewBox="0 0 100 72">
              <path d="M35 43Q50 30 65 43"/><path d="M21 33Q50 10 79 33"/><path d="M7 23Q50 -11 93 23"/>
            </svg>
          </div>
        </div>
        <div class="cqw-device-view cqw-phone-view" data-cqw-device-view="phone" hidden>
          <div class="cqw-phone" aria-hidden="true"><span>Wi-Fi</span>${glyph('network')}<small>Кітапхана желісі</small><i></i></div>
        </div>
        <div class="cqw-device-view cqw-printer-view" data-cqw-device-view="printer" hidden>
          <div class="cqw-printer" aria-hidden="true"><i></i><b></b><span></span></div>
        </div>
      </div>
      <div class="cqw-topology" data-cqw-path="laptop" aria-label="Жергілікті оқу желісінің сызбасы">
        <div class="cqw-topology-router">${deviceButton({id:'router',icon:'network',label:'Роутер'})}</div>
        <svg class="cqw-topology-links" viewBox="0 0 180 27" preserveAspectRatio="none" aria-hidden="true">
          <path data-link="laptop" d="M90 0v11H30v16"/><path data-link="phone" d="M90 0v27"/><path data-link="printer" d="M90 0v11h60v16"/>
        </svg>
        <div class="cqw-topology-clients">${devices.map(deviceButton).join('')}</div>
        <p class="cqw-topology-route" data-cqw-route></p>
      </div>
    </div>
    <div class="cqw-device-caption">
      <div><strong data-cqw-device-title>Зерттеу ноутбугі</strong><p data-cqw-device-detail></p></div>
      <button type="button" class="cqw-settings" data-cqw-device-action></button>
    </div>
  </section>`;
}

export function updateWorkstation(root, device, {scanned, connected, active, count}) {
  const info = {
    laptop:['Зерттеу ноутбугі',connected?'Тергеуде расталған желіге оқу қосылымы орнатылды.':'Роутерге қосылар алдында Wi-Fi желілерін зертте.',scanned?'Желілерді ашу':'Сканерлеу',scanned?'networks':'scan'],
    router:['Кіру нүктесі','Роутер Wi-Fi клиенттері мен сымды принтер арасында дерек өткізеді.','Профильді қарау','settings'],
    phone:['Кітапхана телефоны','Телефон принтерге тапсырманы Wi-Fi арқылы роутерге жібереді.','Роутерді ашу','router'],
    printer:['Кітапхана принтері','Принтер роутерге Ethernet арқылы жалғанған. Телефоннан келген тапсырма осы жерге жетеді.','Роутерді ашу','router'],
  };
  const paths = {
    laptop:connected?'Ноутбук → Роутер':'Ноутбук · Қосылым күтілуде',
    router:'Телефон → Роутер → Принтер',
    phone:'Телефон → Роутер → Принтер',
    printer:'Роутер → Принтер',
  };
  root.querySelectorAll('[data-cqw-device]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.cqwDevice===device)));
  root.querySelectorAll('[data-cqw-device-view]').forEach(view=>{
    view.hidden=view.dataset.cqwDeviceView!==device;
  });
  root.querySelector('.cqw-topology').dataset.cqwPath=device;
  root.querySelector('.cqw-topology').dataset.cqwConnected=String(connected);
  root.querySelector('[data-cqw-route]').textContent=paths[device];
  const [title,detail,buttonText,action]=info[device];
  root.querySelector('[data-cqw-device-title]').textContent=title;
  root.querySelector('[data-cqw-device-detail]').textContent=detail;
  const control=root.querySelector('[data-cqw-device-action]');
  control.textContent=buttonText;
  control.dataset.cqwDeviceAction=action;
  root.querySelector('[data-cqw-laptop-network]').textContent=active||(scanned?`${count} оқу желісі табылды`:'Сканерлеуге дайын');
}

