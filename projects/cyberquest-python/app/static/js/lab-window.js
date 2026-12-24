const SVG = {
  minimize:'<path d="M4 12h16"/>',
  fullscreen:'<rect x="4" y="4" width="16" height="16" rx="1"/>',
  restore:'<path d="M8 8V4h12v12h-4M4 8h12v12H4z"/>',
  close:'<path d="m5 5 14 14M19 5 5 19"/>',
};
const icon=name=>`<svg viewBox="0 0 24 24" aria-hidden="true">${SVG[name]}</svg>`;

export async function createLabWindow(root){
  const style=document.createElement('link');
  style.rel='stylesheet';
  style.href='/static/css/lab-window.css?v=2';
  await new Promise((resolve,reject)=>{
    style.onload=resolve;
    style.onerror=()=>reject(new Error('Зертхана көрінісі жүктелмеді.'));
    document.head.append(style);
  });
  const controls=document.createElement('div');
  controls.className='lab-window-controls';
  controls.setAttribute('role','group');
  controls.setAttribute('aria-label','Зертхана терезесін басқару');
  controls.innerHTML=`
    <button type="button" data-lab-window="minimize" aria-label="Кішірейту" title="Кішірейту">${icon('minimize')}</button>
    <button type="button" data-lab-window="fullscreen" aria-label="Толық экран" title="Толық экран" aria-pressed="false">${icon('fullscreen')}</button>
    <button type="button" data-lab-window="close" aria-label="Терезені жабу" title="Терезені жабу">${icon('close')}</button>`;
  const maximize=controls.querySelector('[data-lab-window=fullscreen]');
  const html=document.documentElement;
  let active, fallback=false, frame=0, changing=false;
  const fitMode=()=>Boolean(document.fullscreenElement)||fallback;
  const resize=new ResizeObserver(queueFit);
  const mutations=new MutationObserver(queueFit);
  mutations.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','data-reference','class']});

  function queueFit(){
    if(!fitMode()||frame)return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      fit();
    });
  }

  function canFit(){
    return active?.fit&&innerWidth>=1024&&
      !active.surface.querySelector('.lab01-window.is-active:not([hidden])');
  }

  function fit(){
    if(!active)return;
    const surface=active.surface;
    const enabled=fitMode()&&canFit();
    surface.classList.toggle('lab-window-fit',Boolean(enabled));
    if(!enabled){
      surface.style.removeProperty('--lab-window-zoom');
      return;
    }
    const available=innerHeight-surface.getBoundingClientRect().top-1;
    if(available<=0)return;
    let scale=1;
    surface.style.setProperty('--lab-window-zoom','1');
    for(let step=0;step<4;step++){
      const height=surface.getBoundingClientRect().height;
      if(height<=available+.5||scale<=.72)break;
      scale=Math.max(.72,Math.floor((scale*available/height)*1000)/1000);
      surface.style.setProperty('--lab-window-zoom',String(scale));
    }
  }

  function update(){
    const enabled=fitMode();
    document.body.classList.toggle('lab-window-full',enabled);
    maximize.setAttribute('aria-pressed',String(enabled));
    maximize.setAttribute('aria-label',enabled?'Толық экраннан шығу':'Толық экран');
    maximize.title=maximize.getAttribute('aria-label');
    maximize.innerHTML=icon(enabled?'restore':'fullscreen');
    fit();
  }

  async function toggle(){
    if(changing)return;
    changing=true;
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else if(fallback)fallback=false;
      else if(document.fullscreenEnabled){
        try{await html.requestFullscreen();}
        catch{fallback=true;}
      }else fallback=true;
    }finally{
      changing=false;
      update();
      window.scrollTo({top:0,behavior:'instant'});
    }
  }

  controls.addEventListener('click',event=>{
    const action=event.target.closest('button')?.dataset.labWindow;
    if(action==='fullscreen')void toggle();
    if(action==='minimize'){
      if(fitMode())void toggle();
      else active?.onMinimize();
    }
    if(action==='close')active?.onClose();
  });
  document.addEventListener('fullscreenchange',update);
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&fallback&&!document.querySelector('dialog[open]')){
      event.preventDefault();
      event.stopPropagation();
      void toggle();
    }
  },true);
  window.addEventListener('resize',queueFit);
  document.fonts?.ready.then(queueFit);

  return {
    isFull:fitMode,
    show({surface,host=surface,room=false,fit=true,onClose=()=>location.assign('/labs'),onMinimize=onClose}){
      if(active?.surface!==surface){
        active?.surface.classList.remove('lab-window-fit');
        active?.surface.style.removeProperty('--lab-window-zoom');
        resize.disconnect();
        resize.observe(surface);
      }
      active={surface,fit,onClose,onMinimize};
      controls.classList.toggle('is-overlaid',room);
      host.append(controls);
      update();
    },
  };
}
