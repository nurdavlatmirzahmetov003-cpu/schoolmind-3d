// PIXEL (internal id "ayu"), the robot-cat guide companion. The shared logic lives in companion.ts; chapters always
// bring PIXEL as the guide (V hints, story lines), the lobby shows whichever companion is equipped.
import type { Scene } from '@babylonjs/core/scene';
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import type { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Companion, type Mood } from './companion';
import { mouth } from '../app/voice';

export type AyuMood = Mood;
export class Ayu extends Companion {
  constructor(scene: Scene, shadows?: ShadowGenerator) { super(scene, 'ayu', shadows); }
  /** M11 lip sync: while a PIXEL line plays, the visor mouth follows the line's frames */
  override update(dt: number, lookAt?: Vector3) { const m = mouth(); this.setTalk(m && m.who === 'PIXEL' ? m.open : 0, m?.shape ?? '-'); super.update(dt, lookAt); }
}
