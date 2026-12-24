import {sessionReady} from './auth-session.js?v=1';
import {preferences,preferencesReady} from './preferences.js?v=5';
import {reveal} from './motion.js?v=1';

export async function initSettings({api,icon,toast,escapeHTML:esc}){
  const identity=await sessionReady;
  const root=document.querySelector('#settings-page');const $=s=>root.querySelector(s);const $$=s=>[...root.querySelectorAll(s)];
  const tabs=['general','design','access','learning','audio','language','profile'];
  let tab=new URLSearchParams(location.search).get('tab')||'general';if(!tabs.includes(tab))tab='general';
  let serial=0;
  let record=await preferencesReady;
  let draft=preferences.saved(),baseline={...draft},profile=record.profile,pending=false,dirty=false;
  let hasSavedPreferences=Boolean(record.updated_at);
  const fieldCheck=(name,title,note='',image='')=>{const id='pref-'+name+'-'+serial++;return `<label class="settings-switch-row" for="${id}">${image?icon(image):''}<span><strong>${title}</strong>${note?`<small>${note}</small>`:''}</span><span class="settings-switch"><input id="${id}" name="${name}" type="checkbox" role="switch" ${draft[name]?'checked':''} aria-label="${title}"><span></span></span></label>`;};
  const heading=(image,title,text='')=>`<div class="settings-card-heading">${icon(image)}<div><h2>${title}</h2>${text?`<p>${text}</p>`:''}</div></div>`;
  const assetRoot='/static/assets/settings/reference-v5/';
  const art=(name,cls='')=>`<img class="settings-hologram ${cls}" src="${assetRoot}${name}.webp" alt="" width="135" height="135" decoding="async">`;
  const illustrated=(name,content)=>`<div class="settings-illustrated"><div class="settings-card-controls">${content}</div>${art(name)}</div>`;
  const scale=v=>`${v}%`;
  const rate=v=>`${Number(v).toFixed(2).replace(/0$/,'')}×`;
  function cardTheme(){return `<section class="settings-card settings-theme-card">${heading('palette','Көрініс режимі<span class="settings-new-badge">Жаңа</span>','Платформаның сыртқы көрінісі')}<fieldset class="settings-theme-options"><legend class="cq-sr-only">Тақырып режимі</legend>${[['dark','Түнгі режим'],['light','Жарық режим'],['contrast','Жоғары контраст'],['calm','Тыныш режим'],['pastel','Пастель режим'],['focus','Фокус режимі']].map(([value,title])=>`<label class="settings-theme-choice ${value}"><input type="radio" name="theme" value="${value}" ${draft.theme===value?'checked':''} aria-label="${title}"><span class="settings-theme-selected">${icon('check')}</span><img src="${assetRoot}${value}.webp" width="350" height="175" alt="" decoding="async"><strong>${title}</strong></label>`).join('')}</fieldset></section>`;}
  function cardScale(){return `<section class="settings-card settings-scale-card">${heading('zoom','Интерфейс масштабы','Мәтін мен элементтердің өлшемі')}<div class="settings-range-row"><button type="button" data-scale-step="-5" aria-label="Масштабты азайту">−</button><input type="range" name="interface_scale" min="80" max="150" step="1" value="${draft.interface_scale}" aria-label="Интерфейс масштабы"><button type="button" data-scale-step="5" aria-label="Масштабты үлкейту">+</button><output data-pref-output="interface_scale">${scale(draft.interface_scale)}</output></div><div class="settings-size-presets">${[[90,'A− Кіші'],[100,'A Орташа'],[110,'A+ Үлкен'],[120,'A++ Өте үлкен']].map(([value,title])=>`<button type="button" data-set-pref="interface_scale" data-pref-value="${value}" aria-pressed="${draft.interface_scale===value}">${title}</button>`).join('')}</div></section>`;}
  function cardSpeed(){return `<section class="settings-card">${heading('timer','Оқу жылдамдығы','Мәтінді дыбыстау жылдамдығын реттеу (TTS)')}<div class="settings-range-row settings-voice-range"><span aria-hidden="true">−</span><input type="range" name="voice_rate" min="0.5" max="2" step="0.05" value="${draft.voice_rate}" aria-label="Дауыстап оқу жылдамдығы"><span aria-hidden="true">+</span><output data-pref-output="voice_rate">${rate(draft.voice_rate)}</output></div><small class="settings-card-note">0.5× — баяу · 2.0× — жылдам</small></section>`;}
  function cardMotion(){
    const controls=`${fieldCheck('animations','Анимацияларды қосу')}${fieldCheck('visual_effects','Визуалды әсерлер','Фон, параллакс, өтулер')}${fieldCheck('reduced_motion','Қозғалысты азайту','Қозғалысқа сезімталдықты ескеру')}`;
    return `<section class="settings-card settings-motion-card">${heading('layers','Анимация және визуал','Қозғалыс пен көрнекі әсерлер')}${illustrated('cubes',controls)}<details class="settings-compact-help" ${tab==='general'?'hidden':''}><summary>Режимдер туралы</summary><p>Тыныш және Фокус режимдері әсерлерді автоматты түрде азайтады.</p></details></section>`;
  }
  function cardTypography(){return `<section class="settings-card settings-type-card">${heading('text','Оқуға ыңғайлы мәтін','Оқу материалының көрінісін баптау')}<label class="settings-select-row"><span>Қаріп түрі</span><select name="font" aria-label="Қаріп түрі">${[['system','Жүйелік қаріп'],['arial','Arial'],['georgia','Georgia']].map(([value,title])=>`<option value="${value}" ${draft.font===value?'selected':''}>${title}</option>`).join('')}</select></label><label class="settings-select-row"><span>Мәтін өлшемі</span><select name="font_size" aria-label="Мәтін өлшемі">${[14,16,18,20,22,24].map(v=>`<option value="${v}" ${draft.font_size===v?'selected':''}>${v} px</option>`).join('')}</select></label><div class="settings-typography-row"><span>Жоларалық қашықтық</span><div>${[['default','Қалыпты'],['comfortable','Кең'],['wide','Өте кең']].map(([value,title],i)=>`<button type="button" data-set-pref="line_spacing" data-pref-value="${value}" aria-label="${title} жоларалық қашықтық" aria-pressed="${draft.line_spacing===value}"><span class="settings-lines lines-${i}"></span></button>`).join('')}</div></div><div class="settings-typography-row"><span>Әріп аралығы</span><div>${[['normal','Қалыпты'],['comfortable','Кең'],['wide','Өте кең']].map(([value,title],i)=>`<button type="button" class="settings-letter letter-${i}" data-set-pref="letter_spacing" data-pref-value="${value}" aria-label="${title} әріп аралығы" aria-pressed="${draft.letter_spacing===value}">A</button>`).join('')}</div></div></section>`;}
  function cardReading(){return `<section class="settings-card settings-reading-card">${heading('book','Мәтінді тыңдап көру','Қаріп пен дыбыстауды осы жерде тексеріңіз')}<p class="settings-reading-sample">Киберқауіпсіздік — күнделікті саналы әрекеттерден басталады. Өз қарқыныңмен үйреніп, дағдыңды дамыт.</p><div id="settings-voices"></div><div class="settings-reading-buttons"><button type="button" class="button outline" id="settings-speech-test" ${!draft.text_to_speech||!preferences.kazakhVoices().length?'disabled':''}>${icon('play')} Тыңдап көру</button><button type="button" id="settings-speech-stop" aria-label="Дауыстап оқуды тоқтату">${icon('close')}</button></div><p class="settings-card-note" id="settings-voice-status">${preferences.speechAvailable()?'Қазақша дауыстар құрылғыдан жүктеледі. Қолжетімді дауыс болмаса, мәтін күйінде оқыңыз.':'Бұл браузерде дыбыстап оқу қолжетімсіз.'}</p></section>`;}
  function cardSimple(){
    const controls=`${fieldCheck('simple_mode','Жеңілдетілген оқу режимі','Назарды сабаққа аударуға көмектеседі')}<label class="settings-select-row settings-time-row"><span>${icon('timer')} Тапсырма уақыты</span><select name="time_limit" aria-label="Уақыт шегі">${[['none','Шектеусіз'],['10','10 минут'],['15','15 минут (+50%)'],['30','30 минут']].map(([v,t])=>`<option value="${v}" ${draft.time_limit===v?'selected':''}>${t}</option>`).join('')}</select></label>`;
    return `<section class="settings-card settings-simple-card">${heading('book','Оқу параметрлері','Сабақ көрінісі мен тапсырма уақыты')}${illustrated('book',controls)}<details class="settings-compact-help" ${tab==='general'?'hidden':''}><summary>Уақыт шегі туралы</summary><p>Оқу жолының келесі жаттығу таймеріне қолданылады. Зертхана уақыты өзгермейді.</p></details></section>`;
  }
  function cardAccess(){
    const controls=`${fieldCheck('keyboard_help','Пернетақта көмегі','','keyboard')}${fieldCheck('screen_reader','Экраннан оқу көмегі','','volume')}${fieldCheck('focus_highlight','Фокус аймағын көрсету','','target')}${fieldCheck('color_safe','Түстерді ажырату','','eye')}`;
    return `<section class="settings-card settings-access-card">${heading('access','Интерфейс қолжетімділігі','Әртүрлі қажеттіліктерге бейімдеу')}${illustrated('access',controls)}<details class="settings-keyboard-help" ${draft.keyboard_help?'':'hidden'}><summary>Пернетақта нұсқаулығы</summary><p>Tab — келесі элемент, Shift + Tab — алдыңғы элемент. Enter немесе бос орын — таңдау. Ctrl + K — іздеу. Қойындыларда ← және → қолданыңыз. Esc — диалогті жабу.</p></details></section>`;
  }
  function cardProfile(){return `<section class="settings-card settings-profile-card">${heading('user',identity?.is_demo?'Демо профиль':'Жеке профиль','Есептік жазба және оқу нәтижелері')}<div class="settings-profile-name"><span>${icon('shield')}</span><div><strong>${esc(profile?.name||'Жергілікті профиль')}</strong><small>${profile?profile.level+'-деңгей':'Профиль жүктелмеді'}</small></div></div><div class="settings-profile-metrics"><div><strong>${profile?.xp??'—'}</strong><small>Жеке XP</small></div><div><strong>SQLite</strong><small>Жергілікті сақтау</small></div></div><p>${identity?.is_demo?'Баптаулар мен оқу нәтижелері осы демо сеансқа сақталады.':esc(identity?.email||'')+' · Баптаулар мен оқу нәтижелері жеке есептік жазбаңызға сақталады.'}</p><button type="button" class="button outline" data-action="profile">Профильді қарау ${icon('arrow')}</button></section><section class="settings-card">${heading('shield','Оқу нәтижелері сақталады')}<p class="settings-section-copy">Көрініс пен қолжетімділік баптаулары XP, жетістіктер, сабақтар мен зертханалардың орындалу нәтижесін өзгертпейді.</p><a href="/statistics" class="settings-text-link">Оқу статистикасына өту ${icon('arrow')}</a></section>`;}
  function cardAudio(){
    const controls=`${fieldCheck('text_to_speech','Мәтінді дауыстап оқу (TTS)','','text')}${fieldCheck('subtitles','Бейнесабақ субтитрлері','','captions')}${fieldCheck('sound_effects','Дыбыс әсерлері','','volume')}`;
    return `<section class="settings-card settings-audio-card">${heading('volume','Дыбыс және медиа','Дыбыстау, субтитр және дыбыс әсерлері')}${illustrated('headphones',controls)}<button type="button" class="settings-text-link" id="settings-sound-test" ${tab==='general'?'hidden':''} ${draft.sound_effects?'':'disabled'}>Дыбысты тексеру ${icon('play')}</button></section>`;
  }
  function cardLanguage(){
    const controls=`<label class="settings-language-select"><span aria-hidden="true">KZ</span><select name="language" aria-label="Интерфейс тілі"><option value="kk">Қазақ тілі</option><option disabled>Орыс тілі — әзірленуде</option><option disabled>Ағылшын тілі — әзірленуде</option></select></label>`;
    return `<section class="settings-card settings-language-card">${heading('globe','Интерфейс тілі','Платформа интерфейсінің тілі')}${illustrated('globe',controls)}<p class="settings-card-note" ${tab==='general'?'hidden':''}>Қазір қазақ тілі қолжетімді.</p></section>`;
  }
  const rangeField=(name,title,min,max,step=1)=>`<label class="settings-slider-label">${title}<span class="settings-range-row"><input type="range" name="${name}" min="${min}" max="${max}" step="${step}" value="${draft[name]}" aria-label="${title}"><output data-pref-output="${name}">${draft[name]}%</output></span></label>`;
  function cardMusic(){const state=preferences.music.state();return `<section class="settings-card settings-music-card">${heading('music','Фондық музыка','Жеңіл, тыныш әуен — желіден жүктелмейді')}${fieldCheck('music_enabled','Фондық музыканы қосу')}${rangeField('music_volume','Музыка дыбысының деңгейі',0,100)}<button type="button" class="button outline" data-settings-music ${draft.music_enabled&&state.supported?'':'disabled'}>${icon('play')} <span>${state.playing?'Кідірту':'Ойнату'}</span></button><p class="settings-card-note">${state.supported?'Әуен тек «Ойнату» басылғанда басталады. Жаңа бетте ойнатқыш арқылы жалғастыра аласыз.':'Бұл браузер Web Audio дыбысын қолдамайды.'}</p></section>`;}
  function cardAppearance(){return `<section class="settings-card">${heading('sun','Неон және курсор','Барлық бетке ортақ көрініс')}${rangeField('neon_brightness','Неон жарықтығы',0,100)}<label class="settings-select-row"><span>Курсор өлшемі</span><select name="cursor_size" aria-label="Курсор өлшемі">${[['default','Қалыпты'],['large','Үлкен'],['extra','Өте үлкен']].map(([v,t])=>`<option value="${v}" ${draft.cursor_size===v?'selected':''}>${t}</option>`).join('')}</select></label><p class="settings-card-note">Тыныш режимде жарқыл шектеледі; Фокус режимінде өшеді.</p></section>`;}
  function cardExtras(){return `<section class="settings-card settings-extras-card">${heading('gear','Қосымша баптаулар','Оқу тәжірибесін жақсартатын мүмкіндіктер')}<div class="settings-extra-actions">${[['music','music','Фондық музыка'],['neon','sun','Неон жарығы'],['cursor','cursor','Курсор өлшемі'],['captions','captions','Субтитр'],['adapt','brain','Оқуға бейімдеу'],['export','cloud','Көшірме']].map(([id,img,title])=>`<button type="button" data-settings-extra="${id}"><span>${icon(img)}</span><strong>${title}</strong></button>`).join('')}</div></section>`;}
  function renderPanel(){
    const panel=$('#settings-panel');panel.setAttribute('aria-labelledby','settings-tab-'+tab);
    $$('[data-settings-tab]').forEach(button=>{const active=button.dataset.settingsTab===tab;button.setAttribute('aria-selected',active);button.tabIndex=active?0:-1;});
    if(tab==='general')panel.innerHTML=`<div class="settings-reference-grid">
      ${cardTheme()}${cardMotion()}${cardSimple()}
      ${cardScale()}${cardTypography()}${cardAccess()}
      ${cardAudio()}${cardLanguage()}${cardExtras()}
    </div>`;
    else panel.innerHTML=`<div class="settings-focused-grid">${tab==='design'?cardTheme()+cardMotion()+cardScale()+cardAppearance():tab==='access'?cardAccess()+cardAppearance()+cardScale():tab==='learning'?cardSimple()+cardTypography()+cardReading()+cardSpeed():tab==='audio'?cardAudio()+cardMusic()+cardSpeed()+cardReading():tab==='language'?cardLanguage()+cardTypography()+cardReading():cardProfile()}</div>`;
    renderVoices();syncControls();
  }
  function openExtra(kind){let dialog=$('#settings-extra-dialog');if(!dialog){dialog=document.createElement('dialog');dialog.id='settings-extra-dialog';dialog.className='settings-extra-dialog';root.append(dialog);}const content=kind==='music'?cardMusic():kind==='neon'||kind==='cursor'?cardAppearance():kind==='adapt'?cardSimple()+cardTypography():kind==='captions'?`<section class="settings-card">${heading('captions','Бейнесабақ субтитрлері')}${fieldCheck('subtitles','Бейнесабақтарға субтитр қосу')}<p class="settings-section-copy">Субтитр жолы бар бейнелерге қолданылады. Оқу жолындағы бейнесабақтар әзірге қосылмаған.</p></section>`:`<section class="settings-card">${heading('cloud','Параметрлерді сақтау')}<p class="settings-section-copy">«Сақтау» таңдауларды ортақ SQLite профиліне жазады. Осы жерден ағымдағы параметрлердің JSON көшірмесін жүктей аласыз. XP мен оқу деректері кірмейді.</p><button type="button" class="button outline" data-export-settings>JSON көшірмесін жүктеу</button></section>`;dialog.innerHTML=`<button type="button" class="settings-dialog-close" data-settings-close aria-label="Қосымша баптауларды жабу">${icon('close')}</button>${content}`;dialog.setAttribute('aria-label','Қосымша баптаулар');dialog.showModal();syncControls();}
  function renderVoices(){const el=$('#settings-voices');if(!el)return;const voices=preferences.kazakhVoices();el.innerHTML=voices.length?`<label class="settings-select-row"><span>Қазақша дауыс</span><select name="voice_uri" aria-label="Қазақша дауыс"><option value="">Қолжетімді алғашқы дауыс</option>${voices.map(v=>`<option value="${esc(v.voiceURI)}" ${draft.voice_uri===v.voiceURI?'selected':''}>${esc(v.name)}</option>`).join('')}</select></label>`:`<p class="settings-card-note">${preferences.speechAvailable()?'Құрылғыда қазақша дауыс табылмады. Қазақша дауыс орнатылғанда осы жерде таңдауға болады.':'Бұл браузер мәтінді дыбыстауды қолдамайды.'} Материалды мәтін күйінде оқи аласыз.</p>`;}
  function syncControls(){
    $$('[data-pref-output]').forEach(el=>el.value=el.dataset.prefOutput==='voice_rate'?rate(draft.voice_rate):scale(draft[el.dataset.prefOutput]));
    $$('[data-set-pref]').forEach(button=>button.setAttribute('aria-pressed',String(draft[button.dataset.setPref])===button.dataset.prefValue));
    for(const input of $$('input[name],select[name]')){
      if(!(input.name in draft))continue;
      const value=draft[input.name];
      if(input.type==='radio')input.checked=String(value)===input.value;
      else if(input.type==='checkbox')input.checked=Boolean(value);
      else if(input.name==='voice_uri'&&![...input.options].some(option=>option.value===value))input.value='';
      else if(input.value!==String(value))input.value=value;
    }
    $$('[data-scale-step]').forEach(button=>{
      button.disabled=Number(button.dataset.scaleStep)<0?draft.interface_scale<=80:draft.interface_scale>=150;
    });
    $$('[data-settings-music]').forEach(button=>{const state=preferences.music.state();button.disabled=!draft.music_enabled||!state.supported;button.querySelector('span').textContent=state.playing?'Кідірту':'Ойнату';});
    const speech=$('#settings-speech-test');if(speech)speech.disabled=!draft.text_to_speech||!preferences.kazakhVoices().length;
    const sound=$('#settings-sound-test');if(sound)sound.disabled=!draft.sound_effects;
    const help=$('.settings-keyboard-help');if(help)help.hidden=!draft.keyboard_help;
    dirty=JSON.stringify(draft)!==JSON.stringify(baseline);
    $('#settings-status').textContent=dirty?'Сақталмаған өзгерістер бар':hasSavedPreferences?'Баптаулар сақталған':'Әдепкі параметрлер';
    $('#settings-status').dataset.dirty=String(dirty);
    for(const range of $$('input[type=range]'))range.style.setProperty('--range-percent',`${(Number(range.value)-Number(range.min))/(Number(range.max)-Number(range.min))*100}%`);
  }
  function update(name,value){
    if(!(name in draft)||draft[name]===value)return;
    draft[name]=value;preferences.preview(draft);syncControls();
  }
  root.addEventListener('input',event=>{
    const input=event.target;
    if(input.type==='range')update(input.name,Number(input.value));
  });
  root.addEventListener('change',event=>{
    const input=event.target;
    if(!input.name||input.type==='range'||(input.type==='radio'&&!input.checked))return;
    update(input.name,input.type==='checkbox'?input.checked:input.name==='font_size'?Number(input.value):input.value);
  });
  function switchTab(next,focus=false){if(!tabs.includes(next))return;const changed=tab!==next;tab=next;const url=new URL(location.href);url.searchParams.set('tab',tab);history.replaceState(null,'',url);renderPanel();if(changed)reveal([$('#settings-panel')]);if(focus)$('#settings-tab-'+tab).focus();}
  root.addEventListener('click',event=>{
    const extra=event.target.closest('[data-settings-extra]');if(extra){openExtra(extra.dataset.settingsExtra);return;}
    if(event.target.closest('[data-settings-close]')){$('#settings-extra-dialog').close();return;}
    if(event.target.closest('[data-settings-music]')){
      const playing=preferences.music.state().playing;
      preferences.music.toggle().then(started=>{
        syncControls();
        if(!playing&&!started)toast('Фондық әуен ойнатылмады. Браузердің дыбыс баптауларын тексеріңіз.');
      });
      return;
    }
    if(event.target.closest('[data-export-settings]')){const blob=new Blob([JSON.stringify(draft,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='CyberQuest-baptaular.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Параметрлер көшірмесі жүктелді.');return;}
    const tabButton=event.target.closest('[data-settings-tab]');if(tabButton){switchTab(tabButton.dataset.settingsTab);return;}
    const set=event.target.closest('[data-set-pref]');if(set){const name=set.dataset.setPref;update(name,name==='interface_scale'?Number(set.dataset.prefValue):set.dataset.prefValue);return;}
    const step=event.target.closest('[data-scale-step]');if(step){update('interface_scale',Math.max(80,Math.min(150,draft.interface_scale+Number(step.dataset.scaleStep))));return;}
    if(event.target.closest('#settings-reset')){draft={...preferences.defaults};preferences.preview(draft);renderPanel();$('#settings-status').textContent='Әдепкі мәндер таңдалды. Қолдану үшін «Сақтау» батырмасын басыңыз.';return;}
    if(event.target.closest('#settings-cancel')){draft=preferences.revert();baseline={...draft};renderPanel();$('#settings-status').textContent='Сақталмаған өзгерістер қайтарылды.';toast('Өзгерістер қайтарылды.');return;}
    if(event.target.closest('#settings-speech-test'))preferences.speak($('.settings-reading-sample').textContent);
    if(event.target.closest('#settings-speech-stop'))preferences.stopSpeech();
    if(event.target.closest('#settings-sound-test'))toast(preferences.playSound()?'Дыбыс ойнатылды.':'Дыбыс қолжетімсіз немесе өшірілген.');
  });
  $('.settings-tabs').addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();const i=tabs.indexOf(tab);switchTab(event.key==='Home'?tabs[0]:event.key==='End'?tabs.at(-1):tabs[(i+(event.key==='ArrowRight'?1:tabs.length-1))%tabs.length],true);});
  $('#settings-form').addEventListener('submit',async event=>{
    event.preventDefault();
    if(pending)return;
    pending=true;
    const active=document.activeElement, controls=$$('input,select,button'), disabled=controls.map(el=>el.disabled);
    controls.forEach(el=>el.disabled=true);
    let status;
    try{
      const result=await preferences.save(draft);
      hasSavedPreferences=true;baseline={...result.preferences};draft={...baseline};profile=result.profile;
      status='Баптаулар сәтті сақталды.';
    }catch(error){status=error.message;}
    finally{
      pending=false;controls.forEach((el,i)=>el.disabled=disabled[i]);syncControls();
      $('#settings-status').textContent=status;toast(status);
      if(active?.isConnected)active.focus({preventScroll:true});
    }
  });
  document.addEventListener('cyberquest:voice-status',event=>{const status=$('#settings-voice-status');if(status)status.textContent=event.detail;});
  document.addEventListener('cyberquest:preferences-external',()=>{
    const edited=Object.fromEntries(Object.entries(draft).filter(([key,value])=>value!==baseline[key]));
    hasSavedPreferences=true;
    baseline=preferences.saved();draft={...baseline,...edited};
    preferences.preview(draft);syncControls();
    $('#settings-status').textContent=dirty?'Басқа қойындыдағы баптаулар қолданылды. Осы қойындыдағы өзгерістер әлі сақталмаған.':'Басқа қойындыда сақталған баптаулар қолданылды.';
  });
  window.addEventListener('pageshow',event=>{if(event.persisted)preferences.preview(draft);});
  document.addEventListener('cyberquest:voices-changed',()=>{renderVoices();syncControls();});
  document.addEventListener('cyberquest:music-volume-request',event=>update('music_volume',event.detail));
  document.addEventListener('cyberquest:music-state',()=>{$$('[data-settings-music]').forEach(button=>{const state=preferences.music.state();button.disabled=!draft.music_enabled||!state.supported;button.querySelector('span').textContent=state.playing?'Кідірту':'Ойнату';});});
  window.addEventListener('cyberquest:progress-updated',event=>{
    if(!profile||!event.detail)return;
    profile={...profile,xp:event.detail.xp,level:event.detail.level};
    if(tab==='profile'){
      $('.settings-profile-name small').textContent=profile.level+'-деңгей';
      $('.settings-profile-metrics strong').textContent=profile.xp;
    }
  });
  renderPanel();if(record.error){$('#settings-status').textContent=record.error;toast(record.error);}
}
