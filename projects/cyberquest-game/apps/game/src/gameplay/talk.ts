// Talking to city people and robots (living-city stage). Walk up to a pedestrian and press E: they stop, turn to you
// and answer. Ask the way to any place in the district — they point (guide gesture), say the direction and distance,
// and a glowing route plus a beacon lead you there — or ask for a cyber-safety tip. Robots answer in their own voice.
// Chapter interactions keep priority: the talk prompt only appears when no story prompt is showing.
import type { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { InputFrame } from './input';
import type { NavGrid } from '../world/navgrid';
import type { Ped } from '../world/life';
import { RouteDots, Beacon } from '../story/fx';
import { useStory } from '../story/storyStore';
import { sfx } from '../app/audio';

export const PLACES: { name: string; x: number; z: number }[] = [
  { name: 'Kira Mall', x: -56.5, z: 9.5 }, { name: 'Цифрлық орталық', x: 54.5, z: 9.5 }, { name: 'Алтын Банк', x: 0.5, z: -17.5 },
  { name: 'Ойын залы', x: 34.5, z: 4.5 }, { name: 'Хат мұнарасы', x: -56.5, z: -31.5 }, { name: 'Кілт мұнарасы', x: 57, z: 27.5 },
  { name: 'Орталық қиылыс', x: -2, z: 6 }, { name: 'Гараж', x: 1, z: 112 },
];
const TIPS = [
  'Бейтаныс сілтемені баспа — алдымен жіберушіні ресми жолмен тексер.',
  'SMS-кодты ешкімге айтпа, тіпті «банк қызметкеріне» де.',
  'Әр сайтқа бөлек, ұзын құпиясөз-фраза қой.',
  '«Тегін алмаз» деген — тұзақ. Ойынға тек ресми қосымша арқылы кір.',
  'Таныс дауыс та жалған болуы мүмкін — сол адамға өзің қайта қоңырау шал.',
  'Қоғамдық Wi-Fi арқылы банкке кірме.',
];
const NAMES = ['Айгерім', 'Нұрлан', 'Дана', 'Ерасыл', 'Сәуле', 'Тимур', 'Әлия', 'Бекзат', 'Мадина', 'Арман'];

/** compass words for a direction (−Z north, +X east) */
function where(dx: number, dz: number) {
  const ns = dz < -0.38 * Math.hypot(dx, dz) ? 'солтүстікке' : dz > 0.38 * Math.hypot(dx, dz) ? 'оңтүстікке' : '';
  const ew = dx > 0.38 * Math.hypot(dx, dz) ? 'шығысқа' : dx < -0.38 * Math.hypot(dx, dz) ? 'батысқа' : '';
  return ns && ew ? `${ns.replace('ке', '')}-${ew}` : ns || ew || 'осы жерде';
}

export interface Talker { readonly feet: Vector3; yaw: number; freeze(on: boolean): void }

export class Talk {
  private ui: HTMLDivElement; private prompt: HTMLDivElement; private open: Ped | null = null;
  private route: RouteDots; private beacon: Beacon | null = null; private beaconT = 0;
  constructor(private scene: Scene, private grid: NavGrid, private peds: () => Ped[], private me: Talker, private play: (p: Ped, clip: string) => void) {
    this.route = new RouteDots(scene);
    this.prompt = document.createElement('div'); this.prompt.className = 'glass cut-sm';
    Object.assign(this.prompt.style, { position: 'absolute', left: '50%', bottom: '22%', transform: 'translateX(-50%)', padding: '8px 18px', fontWeight: '700', fontSize: '18px', color: '#67e8f9', pointerEvents: 'none', display: 'none', zIndex: '20' });
    this.ui = document.createElement('div'); this.ui.className = 'glass cut scan';
    Object.assign(this.ui.style, { position: 'absolute', left: '50%', bottom: '4%', transform: 'translateX(-50%)', width: 'min(760px, 94vw)', padding: '16px 20px', display: 'none', zIndex: '30', color: '#fff' });
    document.body.append(this.prompt, this.ui);
  }
  private nameOf(p: Ped) { return p.id.startsWith('robot') ? (p.id === 'robot-police' ? 'Патруль-робот П-7' : 'Сервис-робот') : NAMES[Math.abs(Math.round(p.root.position.x * 7 + p.root.position.z * 3)) % NAMES.length]; }

  update(dt: number, f: InputFrame, blocked: boolean) {
    this.route.update(dt); if (this.beacon) { this.beacon.update(dt); this.beaconT -= dt; if (this.beaconT <= 0 || Math.hypot(this.beacon.root.position.x - this.me.feet.x, this.beacon.root.position.z - this.me.feet.z) < 3) { this.beacon.dispose(); this.beacon = null; } }
    if (this.open) { this.open.state = 'talk'; this.open.timer = 2; const d = this.me.feet.subtract(this.open.root.position); this.open.yaw = Math.atan2(d.x, d.z); return; }
    const storyPrompt = useStory.getState().prompt;
    let near: Ped | null = null, best = 2.4;
    if (!blocked && !storyPrompt) for (const p of this.peds()) { if (!p.visible) continue; const d = Math.hypot(p.root.position.x - this.me.feet.x, p.root.position.z - this.me.feet.z); if (d < best) { best = d; near = p; } }
    this.prompt.textContent = near ? `E — ${this.nameOf(near)}: сөйлесу` : ''; this.prompt.style.display = near ? '' : 'none';
    if (near && f.interact) this.start(near);
  }

  private start(p: Ped) {
    this.open = p; this.prompt.style.display = 'none'; this.me.freeze(true); sfx('open');
    p.state = 'talk'; p.timer = 2; this.play(p, 'respond');
    const robot = p.id.startsWith('robot');
    this.menu(p, robot ? 'БІП-БІП. Сәлеметсіз бе, азамат! Мен қалалық көмекші роботпын. Қалай көмектесейін?' : 'Сәлем! Көмек керек пе?', [
      ['📍 Жол сұрау', () => this.places(p)], ['🛡 Кибер-кеңес', () => this.tip(p)], ['👋 Сау болыңыз', () => this.close()],
    ]);
  }
  private places(p: Ped) {
    this.menu(p, p.id.startsWith('robot') ? 'Бағытты таңдаңыз. Маршрут құрамын.' : 'Қайда барасың?', PLACES.map(pl => [pl.name, () => this.guide(p, pl)] as [string, () => void]).concat([['← Артқа', () => this.start(p)]]));
  }
  private guide(p: Ped, pl: { name: string; x: number; z: number }) {
    const from = this.me.feet, to = new Vector3(pl.x, 0, pl.z), path = this.grid.route(from, to);
    const len = path.reduce((s, q, i) => i ? s + Vector3.Distance(path[i - 1], q) : 0, 0) || Vector3.Distance(from, to);
    const first = path[Math.min(path.length - 1, 3)] ?? to, dir = where(first.x - from.x, first.z - from.z), dirAll = where(pl.x - from.x, pl.z - from.z);
    this.play(p, 'guide');
    const meters = Math.max(10, Math.round(len / 10) * 10), mins = Math.max(1, Math.round(len / 1.4 / 60));
    const say = p.id.startsWith('robot')
      ? `МАРШРУТ ҚҰРЫЛДЫ: «${pl.name}» — ${dirAll}, ${meters} метр (~${mins} мин жаяу). Алдымен ${dir} жүріңіз. Жарқыраған нүктелерге еріңіз.`
      : `«${pl.name}»? Ол ${dirAll} қарай, шамамен ${meters} метр — жаяу ${mins} минуттай. Алдымен ${dir} жүр. Мен жолды белгілеп берейін!`;
    if (path.length) this.route.show(path, 25);
    this.beacon?.dispose(); const c = this.grid.nearest(pl.x, pl.z); this.beacon = new Beacon(this.scene, c ? this.grid.center(c[0], c[1]) : to, '#f472b6'); this.beaconT = 60;
    sfx('reward');
    this.menu(p, say, [['Рахмет!', () => this.close()], ['Басқа жер', () => this.places(p)]]);
  }
  private tip(p: Ped) {
    const t = TIPS[Math.floor(Math.random() * TIPS.length)];
    this.play(p, 'respond');
    this.menu(p, p.id.startsWith('robot') ? `КИБЕР-ЕРЕЖЕ: ${t}` : `Бір кеңес айтайын: ${t}`, [['Тағы бір кеңес', () => this.tip(p)], ['Рахмет!', () => this.close()]]);
  }
  private menu(p: Ped, text: string, options: [string, () => void][]) {
    this.ui.innerHTML = '';
    const who = document.createElement('div'); who.textContent = this.nameOf(p); Object.assign(who.style, { fontWeight: '900', letterSpacing: '0.12em', color: p.id.startsWith('robot') ? '#fbbf24' : '#c4b5fd', marginBottom: '6px' });
    const say = document.createElement('p'); say.textContent = text; Object.assign(say.style, { margin: '0 0 12px', fontSize: '18px', lineHeight: '1.5' });
    const row = document.createElement('div'); Object.assign(row.style, { display: 'flex', flexWrap: 'wrap', gap: '8px' });
    options.forEach(([label, fn], k) => { const b = document.createElement('button'); b.className = 'btn cut-sm pe'; b.style.padding = '8px 14px'; b.textContent = `${k + 1}. ${label}`; b.onclick = () => { sfx('click'); fn(); }; row.appendChild(b); });
    this.ui.append(who, say, row); this.ui.style.display = '';
    this.keys = options.map(o => o[1]);
  }
  private keys: (() => void)[] = [];
  /** number keys pick an answer (keyboard players do not need the mouse) */
  key(code: string) { if (!this.open) return false; const n = Number(code.replace('Digit', '')) - 1; if (n >= 0 && n < this.keys.length) { this.keys[n](); return true; } if (code === 'Escape') { this.close(); return true; } return false; }
  close() { if (this.open) { this.open.state = 'walk'; this.open.timer = 10; } this.open = null; this.ui.style.display = 'none'; this.me.freeze(false); sfx('close'); }
  get talking() { return !!this.open; }
}
