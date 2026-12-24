// Game content: loaded from /content/game.json and validated once at startup.
// Story text, prices and rewards are data: editing the JSON changes the game without touching code.
import { z } from 'zod';
import raw from '@content/game.json';
import defaults from '@content/profile-default.json';

const Reward = z.object({
  gold: z.number().optional(), diamonds: z.number().optional(), tokens: z.number().optional(), passXp: z.number().optional(),
  item: z.string().optional(), count: z.number().optional(), emote: z.string().optional(),
});
export type Reward = z.infer<typeof Reward>;
const Currency = z.enum(['gold', 'diamonds', 'tokens']);
const Skill = z.object({ name: z.string(), desc: z.string(), cooldown: z.number().optional() });

const Schema = z.object({
  version: z.number(),
  tiers: z.array(z.object({ id: z.number(), name: z.string(), ages: z.string(), desc: z.string(), combat: z.boolean() })),
  heroes: z.array(z.object({
    id: z.enum(['kai', 'aiko', 'ren', 'yuna']), name: z.string(), role: z.string(), bio: z.string(),
    stats: z.object({ hp: z.number(), armor: z.number(), speed: z.number(), power: z.number() }), active: Skill, passive: Skill,
  })),
  companions: z.array(z.object({
    id: z.string(), name: z.string(), kind: z.string(), trait: z.string(), price: z.number(), currency: Currency, desc: z.string(),
    stats: z.object({ hp: z.number(), speed: z.number(), power: z.number(), intellect: z.number() }), skill: Skill,
    emotions: z.array(z.string()), color: z.string(), ready: z.boolean(),
    skins: z.array(z.object({ id: z.string(), name: z.string(), tint: z.string(), glow: z.string(), price: z.number(), currency: Currency })),
  })),
  petItems: z.array(z.object({ id: z.string(), kind: z.enum(['food', 'toy']), name: z.string(), desc: z.string(), xp: z.number(), price: z.number(), currency: Currency, icon: z.string() })),
  emotes: z.array(z.object({ id: z.string(), name: z.string(), clip: z.string(), category: z.string(), price: z.number(), currency: Currency, icon: z.string() })),
  items: z.array(z.object({ id: z.string(), name: z.string(), type: z.enum(['consumable', 'tool', 'upgrade', 'armor']), desc: z.string(), price: z.number(), currency: Currency, icon: z.string(), tier: z.number().optional(), armor: z.number().optional() })),
  weapons: z.array(z.object({ id: z.string(), name: z.string(), class: z.string(), stats: z.record(z.string(), z.number()),
    skins: z.array(z.object({ id: z.string(), name: z.string(), glow: z.string(), accent: z.string(), price: z.number(), currency: Currency })).default([]) })),
  missions: z.object({
    daily: z.array(z.object({ id: z.string(), name: z.string(), stat: z.string(), goal: z.number(), reward: Reward })),
    weekly: z.array(z.object({ id: z.string(), name: z.string(), stat: z.string(), goal: z.number(), reward: Reward })),
    /** M10: season 1 goals on the cumulative profile stats (never reset) */
    season: z.array(z.object({ id: z.string(), name: z.string(), stat: z.string(), goal: z.number(), reward: Reward })).default([]),
  }),
  pass: z.object({ name: z.string(), xpPerLevel: z.number(), levels: z.array(z.object({ level: z.number(), reward: Reward })) }),
  wheel: z.object({ name: z.string(), cost: z.number(), note: z.string(), slots: z.array(z.object({ label: z.string(), reward: Reward, odds: z.number() })), tier1Track: z.array(Reward) }),
  /** M10: scheduled city events (date range, weekdays 0=Sun…6=Sat, or days of the month) with a reward bonus */
  events: z.array(z.object({ id: z.string(), name: z.string(), desc: z.string(), tag: z.string(), color: z.string().default('#fb923c'),
    schedule: z.object({ from: z.string().optional(), until: z.string().optional(), weekdays: z.array(z.number()).optional(), monthDays: z.tuple([z.number(), z.number()]).optional() }),
    bonus: z.object({ missionGold: z.number().optional(), missionTokens: z.number().optional(), missionPassXp: z.number().optional(), chapterGold: z.number().optional() }) })),
  mail: z.array(z.object({ id: z.string(), title: z.string(), body: z.string(), reward: Reward })),
  chapters: z.array(z.object({ id: z.number(), title: z.string(), place: z.string(), topic: z.string(), evidence: z.string() })),
  codex: z.array(z.object({ id: z.string(), chapter: z.number(), title: z.string(), steps: z.array(z.string()) })),
});

export const content = Schema.parse(raw);
export type Content = z.infer<typeof Schema>;
export type HeroDef = Content['heroes'][number];
export type CompanionDef = Content['companions'][number];
export type MissionDef = Content['missions']['daily'][number];

export interface Settings {
  quality: 'auto' | 'low' | 'medium' | 'high'; musicVolume: number; sfxVolume: number; voiceVolume: number; language: string;
  subtitles: boolean; largeText: boolean; highContrast: boolean; reducedMotion: boolean;
  sensitivity: number; invertY: boolean; defaultView: 'tpp' | 'fpp'; dayNight: 'real' | 'fast' | 'night'; playReminder: boolean;
  /** M12: performance overlay (also F3) */ showFps: boolean;
  /** M12 fix: soft aim assist (wider on gamepad / touch) */ aimAssist: boolean;
}
export interface Profile {
  nickname: string; tier: number; level: number; xp: number; gold: number; diamonds: number; tokens: number;
  hero: HeroDef['id']; companion: string;
  heroLevels: Record<string, number>;
  companions: Record<string, { level: number; xp: number; skin: string; skins?: string[] }>;
  /** weapon skins: owned ids and the one worn, per weapon (M5) */
  weaponSkins?: Record<string, { own: string[]; on: string }>;
  /** M7: weapons owned, the one in the hands and upgrade levels (1–5) */
  weapons?: string[]; weapon?: string; weaponLevels?: Record<string, number>;
  emotes: string[]; emoteWheel: (string | null)[];
  inventory: Record<string, number>; backpackSlots: number; evidence: string[];
  /** companion toys owned; petPlay counts today's play sessions per toy ("date:toy" → n) */
  toys: string[]; petPlay: Record<string, number>;
  chapters: Record<string, { unlocked: number; stars: Record<string, number> }>;
  missions: { day: string; week: string; progress: Record<string, number>; claimed: string[] };
  pass: { xp: number; claimed: number[] };
  codexRead: string[]; achievements: string[];
  loginStreak: { last: string; count: number };
  stats: Record<string, number>;
  mailRead: string[];
  settings: Settings;
  createdAt?: number;
}
export const defaultProfile = (): Profile => structuredClone(defaults) as unknown as Profile;

/** Sandbox profile for reviewers: everything unlocked, owned and maxed. Never saved or ranked. */
export function demoProfile(): Profile {
  const p = defaultProfile();
  Object.assign(p, { nickname: 'Демо', tier: 3, level: 50, xp: 0, gold: 999999, diamonds: 99999, tokens: 999 });
  p.heroLevels = { kai: 20, aiko: 20, ren: 20, yuna: 20 };
  p.companions = Object.fromEntries(content.companions.map(c => [c.id, { level: 5, xp: 0, skin: 'default', skins: c.skins.map(k => k.id) }]));
  p.emotes = content.emotes.map(e => e.id);
  p.emoteWheel = content.emotes.slice(0, 8).map(e => e.id);
  p.inventory = Object.fromEntries(content.items.filter(i => i.type !== 'upgrade').map(i => [i.id, i.type === 'consumable' ? 99 : 1]));
  p.backpackSlots = 32;
  p.toys = content.petItems.filter(i => i.kind === 'toy').map(i => i.id);
  for (const f of content.petItems.filter(i => i.kind === 'food')) p.inventory[f.id] = 99;
  p.evidence = content.chapters.map(c => c.evidence);
  p.chapters = { 1: { unlocked: 10, stars: {} }, 2: { unlocked: 10, stars: {} }, 3: { unlocked: 10, stars: {} } };
  p.codexRead = content.codex.map(c => c.id);
  p.weapons = content.weapons.map(w => w.id); p.weapon = 'rifle'; p.weaponLevels = Object.fromEntries(content.weapons.map(w => [w.id, 5]));
  return p;
}

/** the newest chapter with a script (story/chapters.ts); СТАРТ never goes past it */
export const LAST_PLAYABLE = 10;

export const levelXp = (level: number) => 100 + level * 60;
/** XP a companion needs to go from `level` to the next one (max level 5) */
export const companionXp = (level: number) => 120 * level;
export const today = () => new Date().toISOString().slice(0, 10);
export const weekKey = () => { const d = new Date(); const onejan = new Date(d.getFullYear(), 0, 1); return d.getFullYear() + '-w' + Math.ceil(((+d - +onejan) / 864e5 + onejan.getDay() + 1) / 7); };
