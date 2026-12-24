// Game state: session, profile (currencies, owned things, progress), UI navigation and saving.
// Accounts save to the local server; guests save to this browser; the demo profile is never saved.
import { API_BASE, API_CROSS_ORIGIN, embedded } from './embed';
import { create } from 'zustand';
import { content, defaultProfile, demoProfile, levelXp, companionXp, today, weekKey, type Profile, type Reward, type Settings, LAST_PLAYABLE } from './content';
import { WEAPON_PRICE, MAX_LEVEL, upgradeCost } from './arsenal';
import { checkAchievements, ACHIEVEMENTS } from './achievements';
import { bonus as eventBonus } from './events';
import economy from '@content/economy.json';

export type Screen = 'boot' | 'auth' | 'lobby' | 'game';
export type Panel = null | 'shop' | 'wheel' | 'pass' | 'missions' | 'events' | 'codex' | 'inventory' | 'arsenal' | 'heroes' | 'companions' | 'lab' | 'wardrobe' | 'profile' | 'settings' | 'friends' | 'mail' | 'chapters' | 'range' | 'teacher' | 'gallery';
export type Mode = 'account' | 'guest' | 'demo';
/** M10: role 'teacher' = teacher / parent account (class code, class view; not on the leaderboard) */
export interface User { mode: Mode; nickname: string; email?: string; role?: 'student' | 'teacher'; classCode?: string | null }
type ServerUser = { nickname: string; email: string; role?: 'student' | 'teacher'; classCode?: string | null };
const accountUser = (u: ServerUser): User => ({ mode: 'account', nickname: u.nickname, email: u.email, role: u.role ?? 'student', classCode: u.classCode ?? null });
interface Toast { id: number; text: string; kind: 'ok' | 'warn' | 'reward' }

const GUEST_KEY = 'cq.guest.v1';
let pingTimer: ReturnType<typeof setInterval> | undefined, breakTimer: ReturnType<typeof setInterval> | undefined;
let toastId = 1, saveTimer: ReturnType<typeof setTimeout> | undefined, saveNowImpl: () => Promise<void> = async () => {};

export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const r = await fetch(API_BASE + path, { method, credentials: API_CROSS_ORIGIN ? 'include' : 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error || 'Сервер қатесі'), { status: r.status, data });
  return data as T;
}

/** `phase`: demo only — fast-forward the chapter to that phase (story/skip.ts) */
export type PlayMode = { kind: 'chapter'; chapter: number; phase?: 'play' | 'fight' | 'boss' | 'final' | 'end' } | { kind: 'arena' } | { kind: 'city' } | { kind: 'mask' } | { kind: 'range'; set: string };
export interface ChapterReward { stars: number; best: number; gold: number; xp: number; diamonds: number; firstClear: boolean; evidence: string | null }

interface State {
  screen: Screen; panel: Panel; user: User | null; profile: Profile; rev: number; serverOnline: boolean | null;
  playMode: PlayMode;
  play(mode: PlayMode): void;
  completeChapter(tier: number, chapter: number, stars: number, evidence: string, codexId: string): ChapterReward;
  toasts: Toast[]; emoteWheelOpen: boolean; emoteRequest: { clip: string; n: number } | null; companionPoke: number;
  boot(): Promise<void>;
  register(d: { nickname: string; email: string; password: string; age: number; classCode?: string; role?: 'student' | 'teacher' }): Promise<void>;
  login(email: string, password: string): Promise<void>;
  guest(nickname: string, age: number): void;
  demo(): void;
  logout(): Promise<void>;
  go(screen: Screen): void; open(panel: Panel): void;
  toast(text: string, kind?: Toast['kind']): void;
  patch(fn: (p: Profile) => void): void;
  /** save right away (accounts: to the server) instead of the 0.6 s debounce */
  saveNow(): Promise<void>;
  grant(r: Reward, label?: string): void;
  spend(price: number, currency: 'gold' | 'diamonds' | 'tokens'): boolean;
  addStat(stat: string, n?: number): void;
  buyEmote(id: string): void; buyItem(id: string): void; buyCompanion(id: string): void; setWeaponSkin(wid: string, skin: string): void;
  /** M7 arsenal: buy a weapon, raise its level (1–5), take it into the hands */
  buyWeapon(id: string): void; upgradeWeapon(id: string): void; equipWeapon(id: string): void;
  buyPetItem(id: string): void;
  /** buy (if needed) and wear a companion skin */
  setCompanionSkin(companion: string, skin: string): void;
  /** feed / play with a companion: adds XP (levels up to 5); returns false when not possible */
  feedCompanion(companion: string, food: string): boolean; playWithCompanion(companion: string, toy: string): boolean;
  playEmote(id: string): void; setWheelSlot(slot: number, id: string | null): void; setEmoteWheel(open: boolean): void;
  pokeCompanion(): void;
  claimMission(id: string): void; claimPass(level: number): void; spinWheel(): number | null; readCodex(id: string): void;
  /** built-in letters by id; server mail (M10) passes its reward along */
  claimMail(id: string, server?: { reward: Reward }): void;
  setSettings(s: Partial<Settings>): void;
}

const tierForAge = (age: number) => age <= 10 ? 1 : age <= 14 ? 2 : 3;

export const useGame = create<State>((set, get) => {
  /** companion XP with level-ups (level 1 … 5) */
  const addCompanionXp = (cid: string, xp: number, label: string) => {
    let up = 0;
    get().patch(q => { const c = q.companions[cid]; if (!c || c.level >= 5) return; c.xp += xp; while (c.level < 5 && c.xp >= companionXp(c.level)) { c.xp -= companionXp(c.level); c.level++; up++; } if (c.level >= 5) c.xp = 0; });
    const name = content.companions.find(x => x.id === cid)?.name ?? cid, lv = get().profile.companions[cid]?.level;
    get().toast(up ? `${name} ${lv}-деңгейге көтерілді! 🎉` : `${label}: ${name} +${xp} XP`, 'reward');
  };
  const doSave = async () => {
    const { user, profile, rev } = get();
    if (!user || user.mode === 'demo') return;
    if (user.mode === 'guest') { try { localStorage.setItem(GUEST_KEY, JSON.stringify(profile)); } catch { /* storage may be blocked */ } return; }
    try { const r = await api<{ rev: number }>('/profile', 'PUT', { profile, rev }); set({ rev: r.rev }); }
    catch (e: any) {
      if (e.status === 409 && e.data?.rev) set({ rev: e.data.rev }); // another tab saved first: keep ours, retry with the new revision
      else get().toast('Сақталмады: сервермен байланыс жоқ', 'warn');
    }
  };
  const scheduleSave = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => void doSave(), 600); };
  saveNowImpl = async () => { clearTimeout(saveTimer); await doSave(); };
  /** daily/weekly resets and the login mission */
  const enterLobby = (p: Profile) => {
    const d = today(), w = weekKey();
    if (p.missions.day !== d) {
      for (const k of Object.keys(p.missions.progress)) if (k.startsWith('d:')) delete p.missions.progress[k];
      p.missions.claimed = p.missions.claimed.filter(id => !id.startsWith('d_'));
      const y = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
      p.loginStreak = { last: d, count: p.loginStreak.last === y ? p.loginStreak.count + 1 : 1 };
      p.missions.day = d; p.missions.progress['d:login'] = 1;
    }
    if (p.missions.week !== w) {
      for (const k of Object.keys(p.missions.progress)) if (k.startsWith('w:')) delete p.missions.progress[k];
      p.missions.claimed = p.missions.claimed.filter(id => !id.startsWith('w_'));
      p.missions.week = w;
    }
    return p;
  };
  const start = (user: User, profile: Profile, rev = 1) => {
    // fill fields added in later versions so old saves keep working
    const merged = { ...defaultProfile(), ...profile, settings: { ...defaultProfile().settings, ...profile.settings }, stats: { ...defaultProfile().stats, ...profile.stats } };
    set({ user, profile: user.mode === 'demo' ? merged : enterLobby(merged), rev, screen: 'lobby', panel: null });
    if (user.mode !== 'demo') scheduleSave();
    // M10 healthy play: a kind break reminder every 45 minutes of this session (setting «Демалыс ескертуі»)
    clearInterval(breakTimer); let minutes = 0;
    breakTimer = setInterval(() => {
      if (!get().user) { clearInterval(breakTimer); return; }
      minutes++; if (minutes % 45 !== 0 || !get().profile.settings.playReminder) return;
      get().toast(`Сен ${minutes} минут ойнадың. Көзіңе демалыс бер: орныңнан тұрып, 5 минут терезеден алысқа қара. 🌿`, 'ok');
    }, 60_000);
    // M10: «online» for friends — a ping every minute while signed in
    clearInterval(pingTimer);
    if (user.mode === 'account') pingTimer = setInterval(() => { if (get().user?.mode === 'account') void api('/ping', 'POST').catch(() => {}); else clearInterval(pingTimer); }, 60_000);
  };

  return {
    screen: 'boot', panel: null, user: null, profile: defaultProfile(), rev: 1, serverOnline: null,
    toasts: [], emoteWheelOpen: false, emoteRequest: null, companionPoke: 0,
    playMode: { kind: 'chapter', chapter: 1 },

    play(mode) { set({ playMode: mode, screen: 'game', panel: null, emoteWheelOpen: false }); },
    completeChapter(tier, chapter, stars, evidence, codexId) {
      const p = get().profile, prog = p.chapters[tier] ?? { unlocked: 1, stars: {} };
      const prev = prog.stars[chapter] ?? 0, firstClear = prev === 0;
      // full reward the first time; replays give a smaller amount, plus the difference when beating the best stars
      const E = economy.chapter;
      const gold = Math.round((firstClear ? E.first + stars * E.perStar : E.replay + Math.max(0, stars - prev) * E.perStar) * eventBonus().chapterGold);
      const xp = firstClear ? 150 : 50, diamonds = stars === 3 && prev < 3 ? 5 : 0;
      const newEvidence = !p.evidence.includes(evidence) ? evidence : null;
      get().patch(q => {
        const c = q.chapters[tier] ?? (q.chapters[tier] = { unlocked: 1, stars: {} });
        c.stars[chapter] = Math.max(prev, stars); c.unlocked = Math.max(c.unlocked, chapter + 1);
        if (newEvidence) q.evidence.push(newEvidence);
        if (!q.codexRead.includes(codexId)) q.codexRead.push(codexId);
        q.stats.chaptersCleared = (q.stats.chaptersCleared || 0) + 1;
        // M9: the finale's reward — the proud-bow emote (crown); the «Қала батыры» badge comes from the achievements (M10)
        if (chapter === 10 && !q.emotes.includes('bow_proud')) q.emotes.push('bow_proud');
      });
      if (chapter === 10 && firstClear) get().toast('«Қала батыры» атағы және «Мақтаншақ иілу» 👑 эмоциясы ашылды!', 'reward');
      get().grant({ gold, passXp: xp, diamonds }, `${chapter}-бөлім`);
      return { stars, best: Math.max(prev, stars), gold, xp, diamonds, firstClear, evidence: newEvidence };
    },

    async boot() {
      try {
        const me = await api<{ user: ServerUser | null; profile?: Profile; rev?: number }>('/me');
        set({ serverOnline: true });
        if (me.user && me.profile) return start(accountUser(me.user), me.profile, me.rev);
      } catch { set({ serverOnline: false }); }
      // v54: inside the website the learner is already signed in there — the site passes only a display name, its
      // mode and the level (?pmode=demo|guest&player=<name>&tier=1..3; never an e-mail, password or token), and the
      // game opens the lobby at once instead of a second sign-in form
      const q = new URLSearchParams(location.search), pm = q.get('pmode');
      // v55: ?go=mask | city | ch1…ch10 — a lesson plan's link opens that mode right after the lobby
      // v55: ?go=mask | city | ch1…ch10 — a lesson plan's link opens that mode as soon as the lobby is up
      const go = q.get('go'), goPlay = () => {
        const m = /^ch(10|[1-9])$/.exec(go ?? ''); if (go !== 'mask' && go !== 'city' && !m) return;
        const run = () => {
          if (go === 'mask') get().play({ kind: 'mask' });
          else if (go === 'city') get().play({ kind: 'city' });
          else if (m) {
            const ch = Number(m[1]);
            get().patch(p => {
              const c = p.chapters[p.tier] ?? (p.chapters[p.tier] = { unlocked: 1, stars: {} }); c.unlocked = Math.max(c.unlocked, ch);
              if (ch > 1) p.stats.filmSeen = 1; // the opening film belongs to chapter 1 only
            });
            get().play({ kind: 'chapter', chapter: ch });
          }
        };
        if (get().screen === 'lobby') return void setTimeout(run, 300);
        const off = useGame.subscribe(s => { if (s.screen === 'lobby') { off(); clearTimeout(t); setTimeout(run, 300); } });
        const t = setTimeout(off, 120_000);
      };
      if (embedded && pm) {
        if (go) goPlay();
        if (pm === 'demo') return get().demo();
        const tier = Number(q.get('tier')), name = (q.get('player') ?? '').replace(/[<>]/g, '').trim().slice(0, 24);
        get().guest(name, tier === 1 ? 9 : tier === 2 ? 12 : 15);
        if (name && get().profile.nickname !== name) { get().patch(p => { p.nickname = name; }); set(s => ({ user: s.user ? { ...s.user, nickname: name } : s.user })); }
        if (tier >= 1 && tier <= 3 && get().profile.tier !== tier) get().patch(p => { p.tier = tier; });
        return;
      }
      set({ screen: 'auth' });
    },
    async register(d) {
      const r = await api<{ user: ServerUser; profile: Profile; rev: number }>('/auth/register', 'POST', d);
      // a guest who registers keeps what they earned
      const guest = get().user?.mode === 'guest' ? get().profile : null;
      const profile = guest ? { ...guest, nickname: r.profile.nickname, tier: r.profile.tier } : r.profile;
      start(accountUser(r.user), profile, r.rev);
      if (guest) { try { localStorage.removeItem(GUEST_KEY); } catch { /* ignore */ } get().toast('Қонақ прогресі аккаунтқа көшірілді', 'ok'); }
    },
    async login(email, password) {
      const r = await api<{ user: ServerUser; profile: Profile; rev: number }>('/auth/login', 'POST', { email, password });
      start(accountUser(r.user), r.profile, r.rev);
    },
    guest(nickname, age) {
      let p: Profile | null = null;
      try { const s = localStorage.getItem(GUEST_KEY); if (s) p = JSON.parse(s); } catch { /* ignore */ }
      if (!p) { p = defaultProfile(); p.nickname = nickname || 'Қонақ'; p.tier = tierForAge(age); p.createdAt = Date.now(); }
      start({ mode: 'guest', nickname: p.nickname }, p);
    },
    demo() { const p = demoProfile(); p.achievements = ACHIEVEMENTS.map(a => a.id); start({ mode: 'demo', nickname: 'Демо' }, p); },
    async logout() {
      const mode = get().user?.mode;
      if (mode === 'account') { try { await api('/auth/logout', 'POST'); } catch { /* offline: cookie stays until next start */ } }
      set({ user: null, screen: 'auth', panel: null, profile: defaultProfile() });
    },

    // СТАРТ continues the story: the newest unlocked chapter of the chosen tier (chapters 1–5 are playable)
    go: screen => set(screen === 'game' ? { screen, panel: null, emoteWheelOpen: false, playMode: { kind: 'chapter', chapter: Math.min(LAST_PLAYABLE, get().profile.chapters[get().profile.tier]?.unlocked ?? 1) } } : { screen, panel: null, emoteWheelOpen: false }),
    open: panel => set({ panel, emoteWheelOpen: false }),
    toast(text, kind = 'ok') { const id = toastId++; set(s => ({ toasts: [...s.toasts, { id, text, kind }] })); setTimeout(() => set(s => ({ toasts: s.toasts.filter(t => t.id !== id) })), 3200); },

    patch(fn) {
      const p = structuredClone(get().profile); fn(p);
      // M10 achievements: every change is checked; new badges pay their diamonds once
      const fresh = checkAchievements(p);
      if (fresh.length) {
        for (const a of fresh) { p.achievements.push(a.id); p.diamonds += a.reward.diamonds ?? 0; p.gold += a.reward.gold ?? 0; p.tokens += a.reward.tokens ?? 0; }
        const gems = fresh.reduce((s, a) => s + (a.reward.diamonds ?? 0), 0);
        setTimeout(() => get().toast(fresh.length === 1 ? `🏅 Жетістік: «${fresh[0].name}» · +${gems} алмаз` : `🏅 ${fresh.length} жаңа жетістік · +${gems} алмаз`, 'reward'), 0);
      }
      set({ profile: p }); scheduleSave();
    },
    saveNow: () => saveNowImpl(),
    grant(r, label) {
      const parts: string[] = [];
      get().patch(p => {
        if (r.gold) { p.gold += r.gold; parts.push(`+${r.gold} алтын`); }
        if (r.diamonds) { p.diamonds += r.diamonds; parts.push(`+${r.diamonds} алмаз`); }
        if (r.tokens) { p.tokens += r.tokens; parts.push(`+${r.tokens} жетон`); }
        if (r.passXp) { p.pass.xp += r.passXp; p.xp += r.passXp; parts.push(`+${r.passXp} XP`); while (p.xp >= levelXp(p.level)) { p.xp -= levelXp(p.level); p.level++; parts.push(`Деңгей ${p.level}!`); } }
        if (r.item) { p.inventory[r.item] = (p.inventory[r.item] || 0) + (r.count || 1); parts.push(`+${r.count || 1} ${content.items.find(i => i.id === r.item)?.name ?? r.item}`); }
        if (r.emote && !p.emotes.includes(r.emote)) { p.emotes.push(r.emote); parts.push(`Жаңа эмоция: ${content.emotes.find(e => e.id === r.emote)?.name}`); }
      });
      if (parts.length) get().toast((label ? label + ': ' : '') + parts.join(' · '), 'reward');
    },
    spend(price, currency) {
      const p = get().profile;
      if (p[currency] < price) { get().toast(currency === 'gold' ? 'Алтын жетпейді' : currency === 'diamonds' ? 'Алмаз жетпейді' : 'Жетон жетпейді', 'warn'); return false; }
      if (price > 0) get().patch(q => { q[currency] -= price; });
      return true;
    },
    addStat(stat, n = 1) { get().patch(p => { p.stats[stat] = (p.stats[stat] || 0) + n; p.missions.progress['d:' + stat] = (p.missions.progress['d:' + stat] || 0) + n; p.missions.progress['w:' + stat] = (p.missions.progress['w:' + stat] || 0) + n; }); },

    buyEmote(id) {
      const e = content.emotes.find(x => x.id === id)!; if (get().profile.emotes.includes(id)) return;
      if (!get().spend(e.price, e.currency)) return;
      get().patch(p => { p.emotes.push(id); const free = p.emoteWheel.indexOf(null); if (free >= 0) p.emoteWheel[free] = id; });
      get().addStat('purchases'); get().toast(`«${e.name}» эмоциясы сатып алынды`, 'reward');
    },
    buyItem(id) {
      const it = content.items.find(x => x.id === id)!, p = get().profile;
      if (it.tier && p.tier < it.tier) return get().toast('Бұл зат тек «Кибер-операция» деңгейінде', 'warn');
      if ((it.type === 'tool' || it.type === 'armor') && p.inventory[id]) return get().toast(it.type === 'armor' ? 'Бұл броня сенде бар' : 'Бұл құрал сенде бар', 'warn');
      if (it.type !== 'upgrade') { const used = Object.keys(p.inventory).length; if (!p.inventory[id] && used >= p.backpackSlots) return get().toast('Рюкзак толы. Алдымен кеңейт.', 'warn'); }
      if (!get().spend(it.price, it.currency)) return;
      get().patch(q => { if (it.type === 'upgrade') q.backpackSlots += 4; else q.inventory[id] = (q.inventory[id] || 0) + 1; });
      get().addStat('purchases'); get().toast(`${it.name} сатып алынды`, 'reward');
    },
    setWeaponSkin(wid, skin) {
      const w = content.weapons.find(x => x.id === wid), sk = w?.skins.find(k => k.id === skin); if (!w || (!sk && skin !== 'default')) return;
      const cur = get().profile.weaponSkins?.[wid] ?? { own: [], on: 'default' }, owned = skin === 'default' || cur.own.includes(skin);
      if (!owned && sk && !get().spend(sk.price, sk.currency)) return;
      get().patch(q => { const ws = (q.weaponSkins ??= {}); const c = (ws[wid] ??= { own: [], on: 'default' }); if (!c.own.includes(skin) && skin !== 'default') c.own.push(skin); c.on = skin; });
      if (!owned) get().addStat('purchases');
      get().toast(skin === 'default' ? `${w.name}: стандарт түс` : owned ? `${w.name}: «${sk!.name}» скині` : `«${sk!.name}» скині сатып алынды`, 'reward');
    },
    buyWeapon(id) {
      const w = content.weapons.find(x => x.id === id), p = get().profile; if (!w) return;
      if (id === 'pistol' || p.weapons?.includes(id)) return get().toast('Бұл қару сенде бар', 'warn');
      if (p.tier < 3) return get().toast('Қару тек «Кибер-операция» деңгейінде', 'warn');
      const cost = WEAPON_PRICE[id]; if (cost && !get().spend(cost.price, cost.currency)) return;
      get().patch(q => { q.weapons = [...new Set([...(q.weapons ?? []), 'pistol', id])]; q.weaponLevels = { ...(q.weaponLevels ?? {}), [id]: q.weaponLevels?.[id] ?? 1 }; });
      get().addStat('purchases'); get().toast(`${w.name} — арсеналда!`, 'reward');
    },
    upgradeWeapon(id) {
      const w = content.weapons.find(x => x.id === id), p = get().profile; if (!w) return;
      if (id !== 'pistol' && !p.weapons?.includes(id)) return get().toast('Алдымен қаруды сатып ал', 'warn');
      const lv = p.weaponLevels?.[id] ?? 1; if (lv >= MAX_LEVEL) return get().toast('Ең жоғары деңгей', 'warn');
      const cost = upgradeCost(lv); if (!get().spend(cost.price, cost.currency)) return;
      get().patch(q => { q.weaponLevels = { ...(q.weaponLevels ?? {}), [id]: lv + 1 }; });
      get().toast(`${w.name}: ${lv + 1}-деңгей`, 'reward');
    },
    equipWeapon(id) {
      const w = content.weapons.find(x => x.id === id), p = get().profile; if (!w) return;
      if (id !== 'pistol' && !p.weapons?.includes(id)) return get().toast('Алдымен қаруды сатып ал', 'warn');
      get().patch(q => { q.weapon = id; }); get().toast(`Қолда: ${w.name}`, 'ok');
    },
    buyCompanion(id) {
      const c = content.companions.find(x => x.id === id)!; if (get().profile.companions[id]) return;
      if (!get().spend(c.price, c.currency)) return;
      get().patch(p => { p.companions[id] = { level: 1, xp: 0, skin: 'default' }; });
      get().addStat('purchases'); get().toast(`${c.name} енді сенің көмекшің!`, 'reward');
    },
    buyPetItem(id) {
      const it = content.petItems.find(x => x.id === id)!, p = get().profile;
      if (it.kind === 'toy' && p.toys.includes(id)) return get().toast('Бұл ойыншық сенде бар', 'warn');
      if (!get().spend(it.price, it.currency)) return;
      get().patch(q => { if (it.kind === 'toy') q.toys.push(id); else q.inventory[id] = (q.inventory[id] || 0) + 1; });
      get().addStat('purchases'); get().toast(`${it.name} сатып алынды`, 'reward');
    },
    setCompanionSkin(cid, skin) {
      const def = content.companions.find(x => x.id === cid), sk = def?.skins.find(k => k.id === skin), c = get().profile.companions[cid];
      if (!def || !sk || !c) return;
      const owned = skin === 'default' || (c.skins ?? []).includes(skin);
      if (!owned && !get().spend(sk.price, sk.currency)) return;
      get().patch(q => { const cc = q.companions[cid]; cc.skins = [...new Set([...(cc.skins ?? []), skin])]; cc.skin = skin; });
      get().toast(owned ? `${def.name}: «${sk.name}» скині` : `«${sk.name}» скині сатып алынды`, 'reward');
    },
    feedCompanion(cid, food) {
      const it = content.petItems.find(x => x.id === food), p = get().profile, c = p.companions[cid];
      if (!it || it.kind !== 'food' || !c) return false;
      if (!(p.inventory[food] > 0)) { get().toast('Тамақ таусылды — дүкеннен ал', 'warn'); return false; }
      if (c.level >= 5) { get().toast('Серік ең жоғары деңгейде! Бірақ тамақты бәрібір жақсы көреді', 'ok'); }
      get().patch(q => { q.inventory[food]--; if (q.inventory[food] <= 0) delete q.inventory[food]; });
      addCompanionXp(cid, it.xp, it.name);
      get().addStat('petFed');
      return true;
    },
    playWithCompanion(cid, toy) {
      const it = content.petItems.find(x => x.id === toy), p = get().profile;
      if (!it || it.kind !== 'toy' || !p.companions[cid] || !p.toys.includes(toy)) return false;
      const key = today() + ':' + toy, n = p.petPlay[key] || 0;
      get().patch(q => { for (const k of Object.keys(q.petPlay)) if (!k.startsWith(today())) delete q.petPlay[k]; q.petPlay[key] = n + 1; });
      if (n < 3) addCompanionXp(cid, it.xp, it.name); else get().toast('Бүгінге XP жетті — бірақ ойнау әрқашан қызық!', 'ok');
      get().addStat('petPlayed');
      return true;
    },
    playEmote(id) {
      const e = content.emotes.find(x => x.id === id); if (!e) return;
      set(s => ({ emoteRequest: { clip: e.clip, n: (s.emoteRequest?.n ?? 0) + 1 }, emoteWheelOpen: false }));
      get().addStat('emotesPlayed');
    },
    setWheelSlot(slot, id) { get().patch(p => { if (id) { const old = p.emoteWheel.indexOf(id); if (old >= 0) p.emoteWheel[old] = p.emoteWheel[slot]; } p.emoteWheel[slot] = id; }); },
    setEmoteWheel: open => set({ emoteWheelOpen: open }),
    pokeCompanion: () => set(s => ({ companionPoke: s.companionPoke + 1 })),

    claimMission(id) {
      const m = [...content.missions.daily, ...content.missions.weekly, ...content.missions.season].find(x => x.id === id)!, p = get().profile;
      const prog = id.startsWith('s_') ? p.stats[m.stat] || 0 : p.missions.progress[(id.startsWith('d_') ? 'd:' : 'w:') + m.stat] || 0;
      if (prog < m.goal || p.missions.claimed.includes(id)) return;
      get().patch(q => { q.missions.claimed.push(id); });
      // M10: running city events multiply mission rewards
      const b = eventBonus(), r = m.reward;
      get().grant({ ...r, gold: r.gold && Math.round(r.gold * b.missionGold), tokens: r.tokens && Math.round(r.tokens * b.missionTokens), passXp: r.passXp && Math.round(r.passXp * b.missionPassXp) },
        b.missionGold > 1 || b.missionTokens > 1 || b.missionPassXp > 1 ? 'Миссия (оқиға бонусы)' : 'Миссия');
    },
    claimPass(level) {
      const p = get().profile, def = content.pass.levels.find(l => l.level === level)!;
      if (p.pass.claimed.includes(level) || Math.floor(p.pass.xp / content.pass.xpPerLevel) < level) return;
      get().patch(q => { q.pass.claimed.push(level); }); get().grant(def.reward, `Кибер-пас ${level}`);
    },
    spinWheel() {
      const p = get().profile, w = content.wheel;
      if (!get().spend(w.cost, 'tokens')) return null;
      if (p.tier === 1) { // no randomness for the youngest tier: a fixed reward track
        const i = (p.stats.wheelSpins || 0) % w.tier1Track.length;
        get().patch(q => { q.stats.wheelSpins = (q.stats.wheelSpins || 0) + 1; }); get().grant(w.tier1Track[i], 'Сыйлық'); return -1;
      }
      let r = Math.random() * w.slots.reduce((s, x) => s + x.odds, 0), idx = 0;
      for (let i = 0; i < w.slots.length; i++) { r -= w.slots[i].odds; if (r <= 0) { idx = i; break; } }
      get().patch(q => { q.stats.wheelSpins = (q.stats.wheelSpins || 0) + 1; });
      setTimeout(() => get().grant(w.slots[idx].reward, 'Джекпот'), 2600);
      return idx;
    },
    readCodex(id) {
      const p = get().profile, flag = 'd:read:' + id;
      if (!p.codexRead.includes(id)) get().patch(q => { q.codexRead.push(id); });
      // each rule counts once per day towards missions, so re-opening the same card cannot be farmed
      if (!p.missions.progress[flag]) { get().patch(q => { q.missions.progress[flag] = 1; }); get().addStat('codexOpened'); }
    },
    claimMail(id, server) {
      const m = server ?? content.mail.find(x => x.id === id); if (!m || get().profile.mailRead.includes(id)) return;
      get().patch(p => { p.mailRead.push(id); }); get().grant(m.reward, 'Хат');
    },
    setSettings(s) { get().patch(p => { Object.assign(p.settings, s); }); },
  };
});
