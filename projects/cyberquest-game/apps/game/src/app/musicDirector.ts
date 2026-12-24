// Music director (M11): picks the music state from what is on screen, so chapter scripts never manage music.
// Story: boss bar → boss, fight → combat, results / certificate → victory, otherwise the scene's base track.
// City walk: day or night score from the sky. Films choose their own score (story.film, or musicHold()).
import { useStory } from '../story/storyStore';
import { setMusic, type Track } from './audio';

let base: Track = 'investigation', hold = false, night: (() => number) | null = null;
function pick() {
  const s = useStory.getState();
  if (hold || s.film) return;
  if (!s.active) { if (night) setMusic(night() > 0.5 ? 'cityNight' : 'cityDay'); return; }
  const won = s.overlay && (s.overlay.kind === 'results' || s.overlay.kind === 'certificate');
  setMusic(s.boss ? 'boss' : s.combat ? 'combat' : won ? 'victory' : base);
}
useStory.subscribe(pick);
setInterval(() => { if (night) pick(); }, 4000); // dusk and dawn in the free city

/** the calm track of the current scene (chapters: investigation) */
export function musicBase(t: Track) { base = t; pick(); }
/** a film plays its own score until released */
export function musicHold(on: boolean) { hold = on; if (!on) pick(); }
/** free city: follow the sky's night factor 0–1 (null stops) */
export function musicFollowDayNight(get: (() => number) | null) { night = get; pick(); }
