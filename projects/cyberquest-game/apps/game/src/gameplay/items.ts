// Usable backpack items (living-city stage): a quick-use bar in the game view. Each item has a real function:
//   H  medkit       +50 health (in a fight)            J  energy drink  +25 health and a 15 s car boost
//   G  EMP grenade  thrown along the view; drones within 8 m shut down (tier 3)
//   L  flashlight   a torch beam in dark streets        X  scanner      points to the current objective (route + distance)
// Consumables are taken from the backpack (profile inventory); tools stay. Works on foot and from the car window.
import type { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { SpotLight } from '@babylonjs/core/Lights/spotLight';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import { useGame } from '../app/store';
import { useStory } from '../story/storyStore';
import { active } from '../story/active';
import { sparks } from '../story/fx';
import { sfx } from '../app/audio';
import type { NavGrid } from '../world/navgrid';
import { PLACES } from './talk';

type Slot = { id: string; key: string; code: string; label: string; icon: string };
const SLOTS: Slot[] = [
  { id: 'medkit', key: 'H', code: 'KeyH', label: 'Аптечка', icon: 'icons/item-medkit.png' },
  { id: 'energy', key: 'J', code: 'KeyJ', label: 'Энергия', icon: 'icons/item-energy.png' },
  { id: 'emp', key: 'G', code: 'KeyG', label: 'ЭМИ', icon: 'icons/item-emp.png' },
  { id: 'flashlight', key: 'L', code: 'KeyL', label: 'Фонарь', icon: 'icons/item-flashlight.png' },
  { id: 'scanner', key: 'X', code: 'KeyX', label: 'Сканер', icon: 'icons/item-scanner.png' },
];

export interface ItemUser { readonly feet: Vector3; readonly camera: Camera; readonly enabled: boolean; boost(seconds: number): void }

export class Items {
  private bar: HTMLDivElement; private torch: SpotLight | null = null; private nades: { m: Mesh; v: Vector3; t: number }[] = []; private until = 0;
  constructor(private scene: Scene, private grid: NavGrid, private user: ItemUser) {
    // owner: the bar must not get in the way — a slim column on the right edge, folded to a small tab with one click
    // (remembered); the H / J / G / L / X keys work folded too, and it hides itself in camera shots and cutscenes
    this.bar = document.createElement('div');
    Object.assign(this.bar.style, { position: 'absolute', right: '10px', top: '34%', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '5px', zIndex: '15' });
    const toggle = document.createElement('button'); toggle.className = 'btn cut-sm pe'; toggle.setAttribute('aria-label', 'Заттар панелі');
    Object.assign(toggle.style, { height: '28px', padding: '0 10px', fontSize: '12px', fontWeight: '800', gap: '6px' });
    const list = document.createElement('div'); Object.assign(list.style, { display: 'flex', flexDirection: 'column', gap: '5px' });
    let folded = false; try { folded = localStorage.getItem('cq.itemsFolded') === '1'; } catch { /* storage blocked */ }
    const paint = () => { list.style.display = folded ? 'none' : 'flex'; toggle.textContent = folded ? '◂ Заттар · 5' : 'Жию ▸'; toggle.title = folded ? 'Заттарды ашу' : 'Заттарды жию'; };
    toggle.onclick = () => { folded = !folded; try { localStorage.setItem('cq.itemsFolded', folded ? '1' : '0'); } catch { /* storage blocked */ } paint(); };
    this.bar.appendChild(toggle); this.bar.appendChild(list); paint();
    for (const s of SLOTS) {
      const b = document.createElement('button'); b.className = 'btn cut-sm pe'; b.dataset.item = s.id; b.title = `${s.label} (${s.key})`;
      Object.assign(b.style, { width: '58px', height: '58px', flexDirection: 'column', padding: '2px', gap: '0', position: 'relative' });
      b.innerHTML = `<img src="${s.icon}" alt="" style="width:32px;height:32px;object-fit:contain" draggable="false"><span style="font-size:10px;font-weight:800">${s.key} · ${s.label}</span><span data-n style="position:absolute;top:1px;right:4px;font-size:11px;font-weight:900;color:#fbbf24"></span>`;
      b.onclick = () => this.use(s.id);
      list.appendChild(b);
    }
    document.body.appendChild(this.bar);
    addEventListener('keydown', e => { if (!this.user.enabled || e.repeat) return; const s = SLOTS.find(x => x.code === e.code); if (s) { e.preventDefault(); this.use(s.id); } });
  }
  private count(id: string) { return useGame.getState().profile.inventory[id] ?? 0; }
  private take(id: string) { useGame.getState().patch(q => { q.inventory[id] = Math.max(0, (q.inventory[id] ?? 0) - 1); if (!q.inventory[id]) delete q.inventory[id]; }); }
  private say(t: string, kind: 'ok' | 'warn' | 'reward' = 'ok') { useGame.getState().toast(t, kind); }

  use(id: string) {
    if (!this.user.enabled || performance.now() < this.until) return; this.until = performance.now() + 350;
    const n = this.count(id), st = useStory.getState();
    if (!n) { this.say('Рюкзакта жоқ — дүкеннен ал', 'warn'); sfx('error'); return; }
    const at = this.user.feet.add(new Vector3(0, 1.1, 0));
    switch (id) {
      case 'medkit': {
        if (st.hp >= st.maxHp) { this.say('Денсаулық толық — аптечканы сақта', 'warn'); return; }
        st.set({ hp: Math.min(st.maxHp, st.hp + 50) }); this.take(id); sparks(this.scene, at, '#4ade80', 50, 3); sfx('reward'); this.say('Аптечка: +50 денсаулық', 'reward'); break;
      }
      case 'energy': {
        st.set({ hp: Math.min(st.maxHp, st.hp + 25) }); this.user.boost(15); this.take(id); sparks(this.scene, at, '#fbbf24', 40, 3); sfx('reward');
        this.say('Энергия: +25 денсаулық, көлік 15 с үдеуде', 'reward'); active.rt?.ayu.setMood('happy', 2); break;
      }
      case 'emp': {
        if (useGame.getState().profile.tier < 3) { this.say('ЭМИ гранатасы — тек «Кибер-операция» деңгейінде', 'warn'); return; }
        const cam = this.user.camera, dir = cam.getForwardRay(1).direction;
        const m = MeshBuilder.CreateSphere('empNade', { diameter: 0.22, segments: 10 }, this.scene); const mt = new StandardMaterial('empNadeMat', this.scene);
        mt.emissiveColor = Color3.FromHexString('#67e8f9'); mt.disableLighting = true; m.material = mt; m.isPickable = false; m.position.copyFrom(at);
        this.nades.push({ m, v: dir.scale(16).add(new Vector3(0, 5, 0)), t: 0 }); this.take(id); sfx('click'); break;
      }
      case 'flashlight': {
        if (this.torch) { this.torch.dispose(); this.torch = null; this.say('Фонарь сөнді'); break; }
        const cam = this.user.camera; this.torch = new SpotLight('torch', new Vector3(0.3, -0.2, 0), new Vector3(0, -0.08, 1), Math.PI / 5, 8, this.scene);
        this.torch.parent = cam; this.torch.diffuse = Color3.FromHexString('#fff4dc'); this.torch.intensity = 14; this.torch.range = 40; this.say('Фонарь жанды (L — сөндіру)'); sfx('click'); break;
      }
      case 'scanner': {
        const rt = active.rt, tgt = st.target ?? (() => { const f = this.user.feet; const p = [...PLACES].sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[0]; return { x: p.x, z: p.z, label: p.name }; })();
        const from = this.user.feet, path = this.grid.route(from, new Vector3(tgt.x, 0, tgt.z));
        const len = Math.round(path.reduce((s, q, i) => i ? s + Vector3.Distance(path[i - 1], q) : 0, 0) || Math.hypot(tgt.x - from.x, tgt.z - from.z));
        if (rt && path.length) rt.route.show(path, 12);
        rt?.combat?.scan(); // in a Clone fight the real one's heart stays lit
        sparks(this.scene, at, '#22d3ee', 30, 2); sfx('reward'); this.say(`Сканер: «${tgt.label}» — ${len} м`, 'reward'); break;
      }
    }
    this.refresh();
  }

  refresh() {
    for (const b of this.bar.querySelectorAll<HTMLButtonElement>('button[data-item]')) { // the fold toggle has no counter
      const id = b.dataset.item!, n = this.count(id), s = SLOTS.find(x => x.id === id)!;
      (b.querySelector('[data-n]') as HTMLElement).textContent = n > 1 ? `×${n > 99 ? '99+' : n}` : '';
      b.style.opacity = n ? '1' : '0.4'; b.style.outline = id === 'flashlight' && this.torch ? '2px solid #fbbf24' : ''; void s;
    }
  }
  update(dt: number) {
    this.bar.style.display = this.user.enabled ? 'flex' : 'none';
    // grenades fly on a ballistic arc and burst on the street (or after 1.6 s)
    for (const g of [...this.nades]) {
      g.t += dt; g.v.y -= 18 * dt; g.m.position.addInPlace(g.v.scale(dt));
      const c = this.grid.nearest(g.m.position.x, g.m.position.z), fl = c ? this.grid.center(c[0], c[1]).y : 0;
      if (g.m.position.y <= fl + 0.12 || g.t > 1.6) {
        const n = active.rt?.combat?.blast(g.m.position, 8) ?? 0; sparks(this.scene, g.m.position, '#67e8f9', 100, 8); sfx('reward');
        this.say(n ? `ЭМИ: ${n} дрон сөнді!` : 'ЭМИ толқыны — маңайда дрон жоқ', n ? 'reward' : 'ok');
        g.m.dispose(); this.nades.splice(this.nades.indexOf(g), 1);
      }
    }
    if (Math.random() < dt * 2) this.refresh();
  }
  hide() { this.bar.style.display = 'none'; this.torch?.dispose(); this.torch = null; }
}
