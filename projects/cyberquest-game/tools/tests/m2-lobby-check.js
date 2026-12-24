// M2 regression check: accounts, saves, economy, lobby and scene switching.
// Run in the browser console of the dev build (http://127.0.0.1:5180/) with the local server running, while NOT signed in.
// It creates throw-away accounts (test…@cq.local) on the local server. Returns PASS/FAIL lines.
// Note: panels use enter/exit animations; in a hidden/background tab animations are paused, so this script
// checks dialogs by their aria-label instead of waiting for exits to finish.
(async () => {
  const G = window.cq.game, S = () => G.getState(), out = [], wait = ms => new Promise(r => setTimeout(r, ms));
  const ok = (name, cond, info = '') => out.push(`${cond ? 'PASS' : 'FAIL'}  ${name}  ${info}`);
  if (S().user) await S().logout();
  ok('server online', S().serverOnline === true);

  // ---- account ----
  const email = `test${Date.now()}@cq.local`, pass = 'Kupiya-soz-2040';
  let err = ''; try { await S().register({ nickname: 'A', email, password: 'short', age: 12 }); } catch (e) { err = e.message; }
  ok('register rejects bad data', !!err);
  await S().register({ nickname: 'Айдос', email, password: pass, age: 9 });
  ok('register -> lobby as account', S().screen === 'lobby' && S().user.mode === 'account');
  ok('age 9 -> tier 1', S().profile.tier === 1);
  ok('daily login mission progress', S().profile.missions.progress['d:login'] === 1);

  // ---- economy ----
  const g0 = S().profile.gold;
  S().buyEmote('byebye'); ok('buy emote costs 300 gold', S().profile.gold === g0 - 300 && S().profile.emotes.includes('byebye'));
  S().buyCompanion('barys'); ok('cannot afford BARYS', !S().profile.companions.barys);
  // M10: a running city event may multiply mission gold (e.g. «Қаланы қорға!» ×2)
  const mg = Math.round(100 * (await import('/src/app/events.ts')).bonus().missionGold);
  S().claimMission('d_login'); S().claimMission('d_login'); ok('mission reward only once', S().profile.gold === g0 - 300 + mg, `+${mg}`);
  S().readCodex('sms'); S().readCodex('sms'); ok('codex counts once per day', S().profile.stats.codexOpened === 1);
  S().claimMail('welcome'); ok('mail reward +300', S().profile.gold === g0 + mg);
  const t0 = S().profile.tokens; ok('tier-1 wheel is a fixed track', S().spinWheel() === -1 && S().profile.tokens === t0 - 2);

  // ---- lobby scene ----
  S().patch(p => { p.hero = 'aiko'; }); await window.cq.lobby.setHero('aiko'); ok('lobby hero swaps', window.cq.lobby.hero.id === 'aiko');
  S().playEmote('wave'); await wait(100); ok('emote plays on the hero', window.cq.lobby.hero.animator.playingShot === 'wave');
  S().setSettings({ largeText: true }); await wait(50); ok('setting applies to the page', document.documentElement.classList.contains('large-text')); S().setSettings({ largeText: false });
  const titles = { shop: 'Дүкен', wheel: 'Джекпот дөңгелегі', pass: 'Кибер-пас · 1-маусым (50 деңгей)', missions: 'Миссиялар', events: 'Оқиғалар', codex: 'Кибер-кітап', inventory: 'Рюкзак', arsenal: 'Арсенал', heroes: 'Кейіпкер', companions: 'Көмекшілер', wardrobe: 'Гардероб', lab: 'Зертхана', profile: 'Профиль', settings: 'Баптаулар', friends: 'Рейтинг пен достар', mail: 'Хаттар', chapters: 'Бөлімдер' };
  const missing = [];
  for (const [p, t] of Object.entries(titles)) { S().open(p); await wait(200); if (!document.querySelector(`[role=dialog][aria-label="${t}"]`)) missing.push(p); }
  S().open(null); ok('all 17 panels render', missing.length === 0, missing.join(','));

  // ---- persistence ----
  await wait(1200);
  const me = await (await fetch('/api/me')).json(); ok('profile saved on the server', me.user && me.profile.gold === S().profile.gold && me.profile.hero === 'aiko');
  const bad = await fetch('/api/profile', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ profile: { ...me.profile, gold: -5 }, rev: me.rev }) });
  ok('server rejects negative gold', bad.status === 400);
  await S().logout(); ok('logout clears the session', (await (await fetch('/api/me')).json()).user === null);
  err = ''; try { await S().login(email, 'wrong-password'); } catch (e) { err = e.message; } ok('wrong password rejected', !!err);
  await S().login(email, pass); ok('login restores the profile', S().profile.hero === 'aiko' && S().profile.emotes.includes('byebye'));

  // ---- game scene ----
  S().play({ kind: 'arena' }); for (let i = 0; i < 60 && !(window.cq.sandbox && window.cq.sandbox.player.hero && window.cq.sandbox.input.enabled); i++) await wait(250);
  const sb = window.cq.sandbox; ok('arena opens with the selected hero', S().screen === 'game' && sb?.heroId === 'aiko' && sb.input.enabled);
  sb.input.virtual.moveY = 1; sb.advance(1.5); ok('hero runs', Math.abs(sb.player.motor.speed - 3.4) < 0.1); sb.input.virtual.moveY = 0; sb.advance(0.5);
  S().go('lobby'); await wait(300); ok('back to lobby disables game input', !sb.input.enabled);
  await S().logout();

  // ---- guest and demo ----
  localStorage.removeItem('cq.guest.v1'); S().guest('Қонақ', 13); ok('guest at tier 2', S().user.mode === 'guest' && S().profile.tier === 2);
  S().buyEmote('call'); await wait(900); ok('guest saved in this browser', JSON.parse(localStorage.getItem('cq.guest.v1') || '{}').emotes?.includes('call'));
  const idx = S().spinWheel(); ok('tier-2 wheel picks a random slot', idx >= 0 && idx < 8);
  await S().register({ nickname: 'Жаңа аккаунт', email: 'g' + email, password: pass, age: 13 }); ok('guest -> account keeps purchases', S().user.mode === 'account' && S().profile.emotes.includes('call') && localStorage.getItem('cq.guest.v1') === null);
  await S().logout(); S().demo(); const d = S().profile; ok('demo: everything unlocked', d.gold >= 999999 && d.emotes.length === 11 && Object.keys(d.companions).length === 4 && d.chapters['3'].unlocked === 10);
  S().buyItem('medkit'); await wait(900); ok('demo is never saved', (await (await fetch('/api/me')).json()).user === null && localStorage.getItem('cq.guest.v1') === null);
  await S().logout();
  return out.join('\n');
})();
