import {createLab02Board,updateLab02Profile,updateCaseProgress} from './lab02-board.js?v=6';
import {createDeviceCase,getDeviceCase} from './lab02-device.js?v=3';
import {createMailCase,getMailCase} from './lab02-mail.js?v=6';
import {createSessionsCase,getSessionsCase} from './lab02-sessions.js?v=4';

function loadStyle(path) {
  return new Promise((resolve,reject)=>{
    const style=document.createElement('link');
    style.rel='stylesheet';
    style.href=path;
    style.onload=resolve;
    style.onerror=()=>reject(new Error('LAB-02 көрінісі жүктелмеді.'));
    document.head.append(style);
  });
}

export async function mountLab02(root,{api,icon,escapeHTML,labWindow}) {
  await Promise.all([
    loadStyle('/static/css/lab02.css?v=4'),
    loadStyle('/static/css/lab02-board.css?v=4'),
    loadStyle('/static/css/lab02-device.css?v=4'),
    loadStyle('/static/css/lab02-mail.css?v=6'),
    loadStyle('/static/css/lab02-sessions.css?v=4')
  ]);
  document.body.classList.add('lab02-open');
  root.innerHTML=`
    <section class="lab02" aria-labelledby="lab02-title" data-view="room">
      <div class="lab02-stage">
        <div class="lab02-fallback" aria-hidden="true"><div>CyberQuest OS<small>LAB-02</small></div></div>
        <button type="button" class="lab02-monitor-button" data-lab02-view="monitor">
          ${icon('monitor')} <span>Зертхананы бастау</span> ${icon('arrow')}
        </button>
      </div>
      <a class="lab02-back" href="/labs">${icon('arrow')} Зертханаларға қайту</a>
      <aside class="lab02-brief">
        <div class="lab02-brief-title">
          <span class="lab02-lock">${icon('shield')}${icon('lock')}</span>
          <div><p class="lab02-code">LAB-02 · ОРТА ДЕҢГЕЙ</p>
          <h1 id="lab02-title">Құпиясөздер және <span>аутентификация</span></h1></div>
        </div>
        <p class="lab02-description">Аккаунттарды қауіпсіз қорғау әдістерін тәжірибе жүзінде үйрен.</p>
        <ol class="lab02-topics" aria-label="Алдағы тапсырмалар">
          <li><span>01</span> Қайталанатын құпиясөз</li>
          <li><span>02</span> Құпиясөзді қалпына келтіру хаты</li>
          <li><span>03</span> 2FA кодын сұрау</li>
        </ol>
      </aside>
      <p class="lab02-mode" role="status" hidden>Бұл браузерде 3D режимі қолжетімсіз.</p>
      <nav class="lab02-controls" aria-label="Бөлмені басқару">
        <p class="lab02-keys"><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> Қозғалу <span>· Көріністі сүйреп бұр</span></p>
        <div class="lab02-touch" aria-label="Қозғалыс">
          <button data-lab02-move="left" type="button" aria-label="Солға">←</button>
          <button data-lab02-move="forward" type="button" aria-label="Алға">↑</button>
          <button data-lab02-move="back" type="button" aria-label="Артқа">↓</button>
          <button data-lab02-move="right" type="button" aria-label="Оңға">→</button>
        </div>
        <div class="lab02-views">
          <button type="button" data-lab02-view="hologram">${icon('shield')} <span>Голограмманы қарау</span></button>
          <button type="button" data-lab02-view="room" aria-label="Бастапқы көрініс" title="Бастапқы көрініс">${icon('target')}</button>
        </div>
      </nav>
    </section>`;
  const lab=root.querySelector('.lab02');
  const stage=lab.querySelector('.lab02-stage');
  const monitor=lab.querySelector('.lab02-monitor-button');
  let scene;
  let profileRequest;
  const board=createLab02Board({icon,onReturn:returnToRoom,onDevice:()=>openView('device'),onMail:()=>openView('mail'),onSessions:()=>openView('sessions')});
  const deviceProgress=({state,progress})=>updateCaseProgress(board,'login',progress,state.completed,icon);
  const mailProgress=({progress,completed})=>updateCaseProgress(board,'recovery',progress,completed,icon);
  const device=createDeviceCase({
    api,icon,escapeHTML,onBoard:returnToBoard,onRoom:returnToRoom,
    onProgress:deviceProgress
  });
  const mail=createMailCase({api,icon,escapeHTML,onBoard:returnToBoard,onProgress:mailProgress});
  const sessionsProgress=({progress,completed})=>updateCaseProgress(board,'sessions',progress,completed,icon);
  const sessions=createSessionsCase({api,icon,escapeHTML,onRoom:returnToRoom,onBoard:returnToBoard,onProgress:sessionsProgress});
  root.append(board,device.element,mail.element,sessions.element);
  let current='room';
  const surfaces={
    tasks:[board,'.cqb-account',returnToRoom],
    device:[device.element,'.cqd-top',returnToBoard],
    mail:[mail.element,'.cqm-system>div:last-child',returnToBoard],
    sessions:[sessions.element,'.cqs-profile',returnToBoard],
  };
  const showRoomWindow=()=>labWindow.show({surface:lab,room:true,fit:false});
  showRoomWindow();

  function syncView() {
    const hash=location.hash.slice(1);
    const view=['device','mail','sessions','tasks'].includes(hash)?hash:'room';
    if(view===current)return;
    current=view;
    lab.hidden=view!=='room';
    board.hidden=view!=='tasks';
    if(view!=='device')device.close();
    if(view!=='mail')mail.close();
    if(view!=='sessions')sessions.close();
    scene?.setVisible(view==='room');
    if(view==='room')showRoomWindow();
    else{
      const [surface,selector,back]=surfaces[view];
      labWindow.show({surface,host:surface.querySelector(selector)??surface,onClose:back,onMinimize:back});
    }
    window.scrollTo({top:0,behavior:'instant'});
    if(view==='device'){
      device.open();
    }else if(view==='mail'){
      mail.open();
    }else if(view==='sessions'){
      sessions.open();
    }else if(view==='tasks'){
      board.querySelector('h1').focus({preventScroll:true});
      getDeviceCase(api).then(progress=>{if(current==='tasks')deviceProgress(progress);}).catch(()=>{});
      getMailCase(api).then(progress=>{if(current==='tasks')mailProgress(progress);}).catch(()=>{});
      getSessionsCase(api).then(progress=>{if(current==='tasks')sessionsProgress(progress);}).catch(()=>{});
      profileRequest??=api('/dashboard')
        .then(profile=>updateLab02Profile(board,profile))
        .catch(()=>{})
        .finally(()=>{profileRequest=null;});
    }else{
      visit('room');
    }
  }
  function openView(view) {
    if(current===view)return;
    history.pushState({lab02From:current,lab02Depth:(history.state?.lab02Depth??0)+1},'','#'+view);
    syncView();
  }
  function returnToBoard() {
    if(history.state?.lab02From==='tasks'){
      history.back();
    }else{
      history.replaceState(history.state,'','#tasks');
      syncView();
    }
  }
  function returnToRoom() {
    const depth=history.state?.lab02Depth;
    if(depth){
      history.go(-depth);
    }else{
      const roomURL=location.pathname+location.search;
      history.replaceState(null,'',roomURL);
      syncView();
    }
  }
  function visit(target) {
    if(target==='monitor'){
      openView('tasks');
      return;
    }
    scene?.inspect(target);
    lab.dataset.view=target;
    monitor.hidden=target!=='room';
    if(target==='room')monitor.focus({preventScroll:true});
  }
  function place(x,y){
    const projected=x!==null;
    monitor.classList.toggle('is-aligned',projected);
    if(projected){
      monitor.style.left=x+'%';
      monitor.style.top=y+'%';
    }else{
      monitor.style.removeProperty('left');
      monitor.style.removeProperty('top');
    }
  }
  function onFallback(){
    lab.dataset.fallback='';
    lab.querySelector('.lab02-mode').hidden=false;
    place(null,null);
  }
  lab.addEventListener('click',event=>{
    const control=event.target.closest('button');
    if(control?.dataset.lab02Move) scene?.move(control.dataset.lab02Move);
    if(control?.dataset.lab02View) visit(control.dataset.lab02View);
  });
  lab.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!labWindow.isFull()&&!event.defaultPrevented&&lab.dataset.view!=='room') visit('room');
  });
  board.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!labWindow.isFull()&&!event.defaultPrevented)returnToRoom();
  });
  const notificationDot=document.querySelector('#notification-dot');
  if(notificationDot){
    const boardDot=board.querySelector('[data-cqb-unread]');
    const syncNotification=()=>{boardDot.hidden=notificationDot.hidden;};
    new MutationObserver(syncNotification).observe(notificationDot,{attributeFilter:['hidden']});
    syncNotification();
  }
  window.addEventListener('popstate',syncView);
  syncView();
  try {
    const {mountLab02Scene}=await import('./lab02-camera.js?v=3');
    scene=mountLab02Scene({stage,place,visit,onFallback,visible:!lab.hidden});
  } catch {
    onFallback();
  }
}

