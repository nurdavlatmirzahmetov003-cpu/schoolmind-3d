const app = document.querySelector("#app");
const path = location.pathname.replace(/\/$/, "") || "/";
const state = {code:"", room:null, notes:"", surveyStep:-1, answers:Array(8).fill(null), receipt:crypto.randomUUID()};
const columns = [
  {name:"Енгізу", symbol:"↳", color:"mint", hint:"Ақпаратты компьютерге қандай құрылғылар енгізеді?"},
  {name:"Өңдеу және сақтау", symbol:"▦", color:"violet", hint:"Ақпарат қайда өңделеді және қайда сақталады?"},
  {name:"Шығару", symbol:"▣", color:"peach", hint:"Нәтижені қай құрылғылар көрсетеді, басып шығарады немесе дыбыстайды?"},
  {name:"Ортақ қорытынды", symbol:"✓", color:"blue", hint:"Мәтінді теруден қағазға шығаруға дейінгі жолды түсіндіріңдер."},
];
const teamNames = ["1-топ","2-топ","3-топ","4-топ","Жеке"];
const defaultClass = "7-сынып · Компьютер құрылғылары";
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[char]));
const codeOf = (value) => {
  try {
    const input = value.trim();
    return (input.startsWith("https://") ? new URL(input).searchParams.get("code") ?? "" : input).trim().toUpperCase();
  } catch { return ""; }
};
const link = (route, code) => route + "?code=" + encodeURIComponent(code);
const focusHeading = () => app.querySelector("[data-heading]")?.focus();
const status = (message, id = "status") => { const el = document.getElementById(id); if (el) el.textContent = message; };
async function api(url, {method = "GET", body, key} = {}) {
  const headers = {};
  if (body) headers["Content-Type"] = "application/json";
  if (key) headers["X-Teacher-Key"] = key;
  const response = await fetch("/api/" + url, {method, headers, body:body ? JSON.stringify(body) : undefined});
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}
function nav() {
  document.querySelectorAll(".top nav a").forEach(a => {
    const route = a.getAttribute("href");
    if (route === path) a.setAttribute("aria-current", "page");
    if (state.code && route !== "/mugalim") a.href = link(route, state.code);
  });
}
function hero() {
  return `<div class="hero">
    <div class="hero-copy"><p class="eyebrow">7-сынып · Информатика</p>
      <h1 data-heading tabindex="-1">${topic}</h1>
      <p>Құрылғыларды қызметіне қарай топтастырып, сабақ туралы ойыңмен бөліс.</p></div>
    <div class="device-art" aria-hidden="true"><div class="art-orbit"></div><div class="monitor"><span></span><span></span><span></span></div><div class="stand"></div><div class="keyboard"></div><div class="mouse"></div></div>
  </div>`;
}
function home() {
  app.innerHTML = hero() + `<div class="tools">
    <a class="tool mint" href="/takta"><span class="tool-icon" aria-hidden="true">▦</span><h2>Бірлескен тақта</h2><p>Құрылғыларды зертте, топпен жазба қос, ортақ қорытынды жаса.</p><span class="tool-link">Тақтаны ашу</span></a>
    <a class="tool violet" href="/pikir"><span class="tool-icon" aria-hidden="true">✎</span><h2>Кері байланыс</h2><p>8 қысқа сұраққа жауап бер. Аты-жөнің сұралмайды.</p><span class="tool-link">Сауалнаманы ашу</span></a>
  </div>`;
}
function join(value = "", initialError = "") {
  const isBoard = path === "/takta";
  app.innerHTML = `<section class="panel join">
    <span class="tool-icon ${isBoard ? "mint" : "violet"}" aria-hidden="true">${isBoard ? "▦" : "✎"}</span>
    <p class="eyebrow">7-сынып · Информатика</p>
    <h1 data-heading tabindex="-1">${isBoard ? "Бірлескен тақта" : "Сабақ туралы пікір"}</h1>
    <p>${topic}</p>
    <form id="join"><label for="code">Сынып коды немесе сілтемесі</label><div class="row">
      <input id="code" name="code" value="${esc(value)}" placeholder="Мұғалім берген код" required maxlength="240" autocomplete="off">
      <button type="submit">Кіру</button>
    </div><p class="status" id="status" aria-live="polite">${esc(initialError)}</p></form>
    <a class="text-link" href="/mugalim">Мұғалім панелі</a>
  </section>`;
  document.querySelector("#join").addEventListener("submit", event => {
    event.preventDefault();
    enroll(codeOf(new FormData(event.target).get("code")));
  });
}
async function enroll(code) {
  if (!/^[A-Z2-9]{10}$/.test(code)) {
    status("Сынып кодын тексеріңіз. Код 10 таңбадан тұрады.");
    return;
  }
  const button = document.querySelector("#join button");
  if (button) button.disabled = true;
  status("Сынып ашылып жатыр…");
  try {
    state.room = await api("room/" + code);
    state.code = code;
    history.replaceState(null, "", link(path, code));
    nav();
    if (path === "/takta") board();
    else survey();
    focusHeading();
  } catch (error) {
    if (!document.querySelector("#join")) join(code, error.message);
    else status(error.message);
  } finally {
    if (button) button.disabled = false;
  }
}
function board() {
  app.innerHTML = `<section class="board-head">
    <div><p class="eyebrow">Бірлескен оқу тақтасы · ${esc(state.room.title)}</p><h1 data-heading tabindex="-1">${topic}</h1>
      <p>Мақсат — компьютер құрылғыларының қызметін ажыратып, ақпараттың қалай өтетінін түсіндіру.</p></div>
    <div class="head-actions"><button id="copy-board" class="secondary" type="button">Тақта сілтемесін көшіру</button><span class="code-tag">${state.code}</span></div>
  </section>
  <details class="instructions" open><summary>Топтық тапсырма · 15 минут</summary>
    <ol><li>Пернетақта, тінтуір, жүйелік блок, SSD, монитор және принтердің қызметін талқылаңдар.</li>
    <li>Әр топ тиісті бағанға кемінде екі құрылғыны қосып, қызметін бір сөйлеммен түсіндірсін. Жүйелік блоктың ішіндегі процессор мен SSD қызметін бөлек сипаттаңдар.</li>
    <li>«Ортақ қорытынды» бағанында оқушы мәтінді тергенде, сақтағанда және басып шығарғанда қандай құрылғылар қолданылатынын ретімен жазыңдар.</li></ol>
  </details>
  <div class="board-toolbar"><p id="board-status" class="status" aria-live="polite">Тақта жүктеліп жатыр…</p><a href="${link("/pikir",state.code)}" class="text-link">Сабаққа пікір қалдыру</a></div>
  <div class="lanes">${columns.map((column,index) => `<section class="lane ${column.color}">
    <div class="lane-top"><span class="lane-icon" aria-hidden="true">${column.symbol}</span><h2>${column.name}</h2><span id="count-${index}" class="count">0</span></div>
    <p class="lane-hint">${column.hint}</p><div class="notes" id="notes-${index}"></div>
    <button class="add" data-lane="${index}" type="button">+ Жазба қосу</button>
  </section>`).join("")}</div>
  <dialog id="composer" aria-labelledby="composer-title"><form id="note-form">
    <h2 id="composer-title">Жазба қосу</h2>
    <label for="team">Топ</label><select name="team" id="team">${teamNames.map(team => `<option>${team}</option>`).join("")}</select>
    <label for="note">Жазба</label><textarea name="note" id="note" required maxlength="400" rows="4" placeholder="Құрылғы және оның қызметі"></textarea>
    <p class="status" id="note-status" aria-live="polite"></p><div class="actions"><button id="cancel-note" class="secondary" type="button">Бас тарту</button><button type="submit">Қосу</button></div>
  </form></dialog>`;
  const dialog = document.querySelector("#composer");
  const form = document.querySelector("#note-form");
  let openedLane = 0;
  let noteId;
  document.querySelectorAll(".add").forEach(button => button.addEventListener("click", () => {
    openedLane = Number(button.dataset.lane);
    noteId = crypto.randomUUID();
    form.elements.note.value = "";
    status("", "note-status");
    document.querySelector("#composer-title").textContent = columns[openedLane].name;
    dialog.showModal();
  }));
  document.querySelector("#cancel-note").onclick = () => dialog.close();
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const button = form.querySelector("[type=submit]");
    button.disabled = true;
    status("Жазба сақталып жатыр…", "note-status");
    try {
      await api("room/" + state.code + "/notes", {method:"POST", body:{id:noteId, lane:openedLane, team:form.elements.team.value, note:form.elements.note.value}});
      dialog.close();
      await refreshBoard();
    } catch (error) { status(error.message, "note-status"); }
    finally { button.disabled = false; }
  });
  document.querySelector("#copy-board").onclick = () => copyURL(link("/takta",state.code), "board-status");
  refreshBoard();
  setInterval(() => { if (!document.hidden) refreshBoard(); }, 4000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshBoard(); });
}
async function refreshBoard() {
  try {
    const notes = await api("room/" + state.code + "/notes");
    const encoded = JSON.stringify(notes);
    if (state.notes !== encoded) {
      state.notes = encoded;
      columns.forEach((_,index) => {
        const list = notes.filter(note => note.lane === index);
        document.querySelector("#count-" + index).textContent = list.length;
        document.querySelector("#notes-" + index).innerHTML = list.map(note => `<article class="note"><span>${esc(note.team)}</span><p>${esc(note.note)}</p></article>`).join("");
      });
    }
    if (!document.querySelector("#board-status").textContent.startsWith("Сілтеме")) status("Жазбалар автоматты түрде жаңарады", "board-status");
  } catch (error) { status(error.message, "board-status"); }
}
async function copyURL(relative, target) {
  const url = new URL(relative, location.href).href;
  try {
    await navigator.clipboard.writeText(url);
    status("Сілтеме көшірілді.", target);
  } catch { status(url, target); }
}
function survey() {
  const step = state.surveyStep;
  if (step === -1) {
    app.innerHTML = `<section class="panel join feedback-panel"><span class="tool-icon violet" aria-hidden="true">✎</span>
      <p class="eyebrow">Сабақ туралы пікір · ${esc(state.room.title)}</p><h1 data-heading tabindex="-1">${topic}</h1>
      <p>Сабақ қалай өтті? 8 сұраққа жауап бер. Аты-жөніңді немесе жеке деректеріңді жазба.</p>
      <div class="chips"><span>Шамамен 3 минут</span><span>Анонимді</span></div>
      <button id="begin" type="button">Бастау</button></section>`;
    document.querySelector("#begin").onclick = () => { state.surveyStep = 0; survey(); focusHeading(); };
    return;
  }
  if (step === questions.length) {
    app.innerHTML = `<section class="panel join feedback-panel"><span class="tool-icon mint" aria-hidden="true">✓</span>
      <h1 data-heading tabindex="-1">Жауабың жіберілді</h1><p>Сабақ туралы ойыңмен бөліскеніңе рақмет!</p>
      <a class="button secondary" href="${link("/takta", state.code)}">Тақтаға оралу</a></section>`;
    return;
  }
  const question = questions[step];
  const current = state.answers[step];
  const last = step === questions.length - 1;
  const choices = question.options ? `<div class="choices">${question.options.map((option, index) =>
    `<label class="choice"><input type="radio" name="answer" value="${index}" ${index === current ? "checked" : ""} required><span>${option}</span></label>`).join("")}</div>` :
    `<label for="answer" class="sr">${question.title}</label><textarea id="answer" name="answer" rows="5" maxlength="500" placeholder="${question.placeholder}" ${step === 5 ? "required" : ""}>${esc(current)}</textarea>`;
  app.innerHTML = `<section class="panel survey"><div class="survey-meta"><span class="eyebrow">Сұрақ ${step + 1} / ${questions.length}</span><span>Анонимді</span></div>
    <progress max="${questions.length}" value="${step + 1}" aria-label="Сауалнама барысы"></progress>
    <form id="survey-form"><h1 data-heading tabindex="-1">${question.title}</h1>${question.hint ? `<p>${question.hint}</p>` : ""}
    ${choices}<p class="status" id="status" aria-live="polite"></p><div class="actions">
      <button class="secondary" id="back" type="button">Артқа</button><button type="submit">${last ? "Жауапты жіберу" : "Келесі сұрақ"}</button>
    </div></form></section>`;
  const form = document.querySelector("#survey-form");
  function capture() {
    const answer = new FormData(form).get("answer");
    state.answers[step] = question.options ? (answer === null ? null : Number(answer)) : (answer ?? "").trim();
  }
  document.querySelector("#back").onclick = () => { capture(); state.surveyStep--; survey(); focusHeading(); };
  form.addEventListener("submit", async event => {
    event.preventDefault();
    capture();
    if (step === 5 && !state.answers[step]) { status("Жауапты бір сөйлеммен жазыңыз."); return; }
    if (!last) { state.surveyStep++; survey(); focusHeading(); return; }
    const button = form.querySelector("[type=submit]");
    const back = document.querySelector("#back");
    button.disabled = back.disabled = true;
    status("Жауап жіберіліп жатыр…");
    try {
      await api("room/" + state.code + "/feedback", {method:"POST", body:{id:state.receipt, answers:state.answers}});
      state.surveyStep++;
      survey();
      focusHeading();
    } catch (error) {
      status(error.message);
      button.disabled = back.disabled = false;
    }
  });
}
function teacherLogin() {
  app.innerHTML = `<section class="panel join"><span class="tool-icon blue" aria-hidden="true">⌘</span>
    <h1 data-heading tabindex="-1">Мұғалім панелі</h1><p>Сынып ашыңыз, сілтемелерді көшіріңіз және жауаптарды қараңыз.</p>
    <form id="login"><label for="key">Мұғалім кілті</label><div class="row"><input id="key" name="key" type="password" required autocomplete="current-password"><button>Кіру</button></div><p class="status" id="status" aria-live="polite"></p></form></section>`;
  document.querySelector("#login").addEventListener("submit", async event => {
    event.preventDefault();
    const button = event.target.querySelector("button");
    const key = new FormData(event.target).get("key").trim();
    button.disabled = true;
    try { teacher(key, await api("teacher", {key})); focusHeading(); }
    catch (error) { status(error.message); }
    finally { button.disabled = false; }
  });
}
function teacher(key, rooms, selectedCode = rooms[0]?.code) {
  app.innerHTML = `<section class="board-head"><div><p class="eyebrow">7-сынып · Информатика</p><h1 data-heading tabindex="-1">Мұғалім панелі</h1><p>${topic}</p></div><button id="logout" class="secondary" type="button">Шығу</button></section>
    <div class="teacher-grid"><section class="panel"><h2>Жаңа сынып</h2><form id="create-room">
      <label for="title">Сынып атауы</label><input id="title" name="title" value="${defaultClass}" required maxlength="80">
      <button type="submit">Сынып ашу</button><p class="status" id="create-status" aria-live="polite"></p></form></section>
    <section class="panel"><h2>Сыныптар</h2>${rooms.length ? `<label for="rooms">Сыныпты таңдаңыз</label><select id="rooms">${rooms.map(room => `<option value="${room.code}" ${room.code === selectedCode ? "selected" : ""}>${esc(room.title)} · ${room.code}</option>`).join("")}</select><div id="room-links"></div>` : "<p>Екі құралға ортақ код жасау үшін сынып ашыңыз.</p>"}</section></div>
    <div id="results"></div>`;
  document.querySelector("#logout").onclick = teacherLogin;
  document.querySelector("#create-room").addEventListener("submit", async event => {
    event.preventDefault();
    const button = event.target.querySelector("button");
    button.disabled = true;
    try {
      const room = await api("teacher", {method:"POST", key, body:{title:new FormData(event.target).get("title")}});
      teacher(key, [room, ...rooms], room.code);
    } catch (error) { status(error.message,"create-status"); }
    finally { button.disabled = false; }
  });
  const select = document.querySelector("#rooms");
  if (select) {
    const show = () => roomPanel(key, select.value);
    select.onchange = show;
    show();
  }
}
function roomPanel(key, code) {
  document.querySelector("#room-links").innerHTML = `<p class="code-tag">Сынып коды · ${code}</p><div class="share">
    <a class="button secondary" href="${link("/takta", code)}">Тақтаны ашу</a><button class="secondary" id="share-board">Тақта сілтемесін көшіру</button>
    <a class="button secondary" href="${link("/pikir", code)}">Сауалнаманы ашу</a><button class="secondary" id="share-survey">Сауалнама сілтемесін көшіру</button>
    </div><p class="status" id="share-status" aria-live="polite"></p>`;
  document.querySelector("#share-board").onclick = () => copyURL(link("/takta",code), "share-status");
  document.querySelector("#share-survey").onclick = () => copyURL(link("/pikir",code), "share-status");
  results(key, code);
}
async function results(key, code) {
  const target = document.querySelector("#results");
  if (!target) return;
  target.dataset.code = code;
  target.innerHTML = `<section class="panel results"><h2>Жауаптар</h2><p role="status">Жүктеліп жатыр…</p></section>`;
  try {
    const [rows, notes] = await Promise.all([
      api("teacher/" + code + "/feedback", {key}),
      api("room/" + code + "/notes"),
    ]);
    if (!target.isConnected || target.dataset.code !== code) return;
    const average = rows.length ? new Intl.NumberFormat("kk-KZ",{maximumFractionDigits:1}).format(rows.reduce((sum,row) => sum + row.answers[1] + 1, 0) / rows.length) + " / 5" : "—";
    target.innerHTML = `<section class="panel results"><div class="results-head"><div><h2>Сауалнама нәтижелері</h2><p>${rows.length} жауап · Түсіну деңгейінің орташа бағасы ${average}</p></div>
      <div class="actions"><button id="refresh" class="secondary">Жаңарту</button><button id="download" ${rows.length ? "" : "disabled"}>CSV жүктеу</button></div></div>
      ${rows.length ? `<div class="summary">${questions.slice(0,5).map((question, index) => `<details ${index < 2 ? "open" : ""}><summary>${question.title}</summary><ul>${question.options.map((option, i) => {
        const count = rows.filter(row => row.answers[index] === i).length;
        return `<li><span>${esc(option)}</span><meter value="${count}" min="0" max="${rows.length}">${count}</meter><strong>${count}</strong></li>`;
      }).join("")}</ul></details>`).join("")}</div>
      <details><summary>Жазбаша жауаптар</summary>${rows.map(row => `<article class="open-response">${questions.slice(5).map((question,index) => `<p><strong>${question.title}</strong><br>${esc(row.answers[index + 5]) || "—"}</p>`).join("")}</article>`).join("")}</details>`
      : "<p>Жауаптар келгенде осы жерде көрінеді.</p>"}</section>
      <section class="panel results"><h2>Тақта жазбалары</h2><p>${notes.length} жазба</p>
        <p id="moderation-status" class="status" aria-live="polite"></p>
        ${notes.map(note => `<article class="moderation"><div><strong>${esc(note.team)} · ${columns[note.lane].name}</strong><p>${esc(note.note)}</p></div><button class="secondary" data-delete="${note.id}">Жою</button></article>`).join("")}</section>`;
    target.querySelector("#refresh").onclick = () => results(key, code);
    target.querySelector("#download").onclick = () => downloadCSV(rows, code);
    target.querySelectorAll("[data-delete]").forEach(button => button.onclick = async () => {
      if (!confirm("Осы жазбаны тақтадан жоясыз ба?")) return;
      button.disabled = true;
      try { await api("room/" + code + "/notes/" + button.dataset.delete, {method:"DELETE",key}); results(key,code); }
      catch (error) { status(error.message,"moderation-status"); button.disabled = false; }
    });
  } catch (error) {
    if (!target.isConnected || target.dataset.code !== code) return;
    target.innerHTML = `<section class="panel results"><p role="alert">${esc(error.message)}</p><button id="retry">Қайталау</button></section>`;
    target.querySelector("#retry").onclick = () => results(key,code);
  }
}
function downloadCSV(rows, code) {
  const cell = value => '"' + String(value).replace(/^[\s]*[=+\-@]/, match => "'" + match).replaceAll('"','""') + '"';
  const table = [["Уақыты (UTC)", ...questions.map(q => q.title)], ...rows.map(row =>
    [new Date(row.created_at).toISOString(), ...row.answers.map((answer,i) => questions[i].options?.[answer] ?? answer)])];
  const csv = "\uFEFF" + table.map(row => row.map(cell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], {type:"text/csv;charset=utf-8"}));
  const a = document.createElement("a");
  a.href = url; a.download = "keri-bailanys-" + code + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
nav();
if (path === "/") home();
else if (path === "/mugalim") teacherLogin();
else {
  const code = codeOf(new URL(location.href).searchParams.get("code") ?? "");
  join(code);
  if (code) enroll(code);
}
