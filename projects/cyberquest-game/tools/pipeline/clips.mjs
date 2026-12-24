// Clip table for the retargeter: which mocap frames become which game clip.
// set: dataset folder under assets-src/mocap; window: frames to search (loops) or use (one-shots).
// kind: 'loop' (cyclic locomotion, a seamless cycle is searched inside the window, cycle seconds bounded by `cycle`)
// arms: optional second take whose arm motion replaces the main take's arms (time-normalised)
//       'idle' (non-cyclic loop, long seam blend) · 'once' (one-shot, grounded) · 'air' (one-shot/pose, hips not lifted)
const B = 'bandai-1', L = 'lafan1';
export const SETS = {
  [B]: { reference: ['dataset-1_bow_normal_001.bvh', 0], license: 'Bandai Namco Research Motiondataset-1 (CC BY-NC 4.0)' },
  [L]: { reference: ['sprint1_subject4.bvh', 1750], license: 'Ubisoft LaFAN1 (CC BY-NC-ND 4.0)' },
};
const CROUCH = {
  Hips: [0, 0.56, 0], Spine: [0, 0.66, 0.03], Chest: [0, 0.80, 0.10], Neck: [0, 0.98, 0.20], Head: [0, 1.07, 0.23],
  UpperLeg_L: [0.09, 0.54, 0], LowerLeg_L: [0.14, 0.45, 0.40], Foot_L: [0.13, 0.08, 0.30], Toes_L: [0.13, 0.0, 0.43],
  UpperLeg_R: [-0.09, 0.54, 0], LowerLeg_R: [-0.14, 0.24, 0.26], Foot_R: [-0.13, 0.12, -0.14], Toes_R: [-0.13, 0.02, -0.03],
  UpperArm_L: [0.19, 0.93, 0.17], LowerArm_L: [0.25, 0.68, 0.21], Hand_L: [0.21, 0.50, 0.41],
  UpperArm_R: [-0.19, 0.93, 0.17], LowerArm_R: [-0.27, 0.69, 0.15], Hand_R: [-0.23, 0.50, 0.35],
};
/** Crouch-walk frame at phase u∈[0,1): left foot touches down at u=0. Returns source-space joint positions. */
function crouchWalk(u) {
  const TH = 0.43, SH = 0.43, step = 0.6, hipH = 0.60, lift = 0.11, TAU = Math.PI * 2;
  const foot = ph => { // ph 0..0.5 stance (moves back), 0.5..1 swing (moves forward, lifted)
    if (ph < 0.5) { const t = ph / 0.5; return [step / 2 - step * t, 0.08]; }
    const t = (ph - 0.5) / 0.5, e = t * t * (3 - 2 * t); return [-step / 2 + step * e, 0.08 + lift * Math.sin(Math.PI * t)];
  };
  const bob = 0.018 * Math.cos(TAU * 2 * u), sway = 0.025 * Math.sin(TAU * u);
  const hips = [sway, hipH + bob, 0];
  const leg = (side, ph) => {
    const [fz, fy] = foot(ph), hip = [0.09 * side + sway, hips[1] - 0.02, 0], ankle = [0.12 * side, fy, fz + 0.02];
    // two-bone IK in the sagittal plane, knee forward
    const dz = ankle[2] - hip[2], dy = ankle[1] - hip[1], d = Math.min(TH + SH - 0.01, Math.hypot(dz, dy));
    const a0 = Math.atan2(dz, -dy), a1 = Math.acos((TH * TH + d * d - SH * SH) / (2 * TH * d));
    const ka = a0 + a1, knee = [0.11 * side + sway * 0.5, hip[1] - TH * Math.cos(ka), hip[2] + TH * Math.sin(ka)];
    const pitch = ph >= 0.5 ? -0.5 + 0.9 * Math.sin(Math.PI * (ph - 0.5) / 0.5) : -0.52; // toes drop while the foot swings
    return { hip, knee, ankle, toes: [ankle[0], ankle[1] + 0.15 * Math.sin(pitch), ankle[2] + 0.15 * Math.cos(pitch)] };
  };
  const L = leg(1, u), R = leg(-1, (u + 0.5) % 1);
  const tw = 0.05 * Math.sin(TAU * u); // shoulders counter-rotate a little
  const arm = (side, sw) => ({ sh: [0.19 * side + sway, 0.96 + bob, 0.17 - tw * side], el: [0.25 * side, 0.72 + bob, 0.20 + sw * 0.10], ha: [0.21 * side, 0.55 + bob, 0.40 + sw * 0.16] });
  const AL = arm(1, -Math.cos(TAU * u)), AR = arm(-1, Math.cos(TAU * u));
  return {
    Hips: hips, Spine: [sway, hips[1] + 0.10, 0.03], Chest: [sway, hips[1] + 0.24, 0.10], Neck: [sway * 0.6, hips[1] + 0.42, 0.20], Head: [sway * 0.5, hips[1] + 0.51, 0.23],
    UpperLeg_L: L.hip, LowerLeg_L: L.knee, Foot_L: L.ankle, Toes_L: L.toes, UpperLeg_R: R.hip, LowerLeg_R: R.knee, Foot_R: R.ankle, Toes_R: R.toes,
    UpperArm_L: AL.sh, LowerArm_L: AL.el, Hand_L: AL.ha, UpperArm_R: AR.sh, LowerArm_R: AR.el, Hand_R: AR.ha,
  };
}
// two-handed weapon grip (M7): right hand on the grip at chest height, left hand forward on the fore-grip, elbows down.
// Only the arm directions are used (the rest of the pose is a neutral stand); arms are world-oriented, so the weapon
// stays level and forward while the legs walk, jog or strafe underneath.
const AIM = {
  Hips: [0, 0.95, 0], Spine: [0, 1.07, 0], Chest: [0, 1.25, 0.01], Neck: [0, 1.45, 0], Head: [0, 1.57, 0.02],
  UpperLeg_L: [0.09, 0.93, 0], LowerLeg_L: [0.1, 0.5, 0.02], Foot_L: [0.1, 0.08, 0], Toes_L: [0.1, 0, 0.14],
  UpperLeg_R: [-0.09, 0.93, 0], LowerLeg_R: [-0.1, 0.5, 0.02], Foot_R: [-0.1, 0.08, 0], Toes_R: [-0.1, 0, 0.14],
  UpperArm_R: [-0.18, 1.40, 0], LowerArm_R: [-0.25, 1.16, 0.10], Hand_R: [-0.13, 1.21, 0.33],
  UpperArm_L: [0.18, 1.40, 0], LowerArm_L: [0.15, 1.15, 0.21], Hand_L: [-0.02, 1.24, 0.49],
};
const armed = (base, extra = {}) => ({ ...base, ...extra, arms: { synth: AIM } });
// owner report (fix pass 3): in the jump the arms «bent backwards as if broken» — the arm take (jumps1) flings them
// behind the back. Hand-placed arm poses instead (left side given, right mirrored; x left, y up, z forward, metres).
const armsPose = (elbow, hand) => ({ ...AIM,
  UpperArm_L: [0.18, 1.40, 0], LowerArm_L: elbow, Hand_L: hand,
  UpperArm_R: [-0.18, 1.40, 0], LowerArm_R: [-elbow[0], elbow[1], elbow[2]], Hand_R: [-hand[0], hand[1], hand[2]] });
const JUMP_ARMS = armsPose([0.27, 1.18, 0.10], [0.31, 1.15, 0.34]); // take-off: arms swing forward and up
const FALL_ARMS = armsPose([0.37, 1.23, 0.04], [0.53, 1.21, 0.15]); // in the air: out to the sides for balance
const LAND_ARMS = armsPose([0.25, 1.14, 0.12], [0.27, 0.98, 0.32]); // landing: forward and down, absorbing
// S3 (owner: «қолға алуды басса лоббида қаруды өзіне сай стилде ұстап тұрсын»): lobby stances per weapon type.
// x left, y up, z forward (metres); the idle body breathes underneath, only the arms are posed.
const holdPose = (rE, rH, lE, lH) => ({ ...AIM, LowerArm_R: rE, Hand_R: rH, LowerArm_L: lE, Hand_L: lH });
const RELAXED_L = [[0.21, 1.12, -0.03], [0.23, 0.86, 0.03]];
const HOLD_2H = holdPose([-0.25, 1.14, 0.03], [-0.15, 1.04, 0.27], [0.19, 1.13, 0.19], [0.01, 1.0, 0.45]);  // low ready, both hands
const HOLD_1H = holdPose([-0.23, 1.13, -0.01], [-0.23, 0.96, 0.19], ...RELAXED_L);                           // pistol at the side
const HOLD_BLADE = holdPose([-0.31, 1.22, 0.10], [-0.19, 1.37, 0.16], ...RELAXED_L);                         // katana-style on the shoulder
export const CLIPS = {
  // ---- core locomotion ----
  idle:          { set: L, file: 'sprint1_subject4.bvh', window: [1700, 1880], kind: 'idle' },
  walk:          { set: B, file: 'dataset-1_walk_normal_001.bvh', kind: 'loop', cycle: [0.8, 1.4] },
  walk_back:     { set: L, file: 'walk2_subject1.bvh', window: [6995, 7070], kind: 'loop', cycle: [0.8, 1.6] },
  strafe_left:   { set: B, file: 'dataset-1_walk-left_normal_001.bvh', kind: 'loop', cycle: [0.8, 1.6] },
  strafe_right:  { set: B, file: 'dataset-1_walk-right_normal_001.bvh', kind: 'loop', cycle: [0.8, 1.6] },
  jog:           { set: L, file: 'run2_subject4.bvh', window: [5340, 5440], kind: 'loop', cycle: [0.55, 0.95] },
  run:           { set: L, file: 'run2_subject4.bvh', window: [1220, 1290], kind: 'loop', cycle: [0.5, 0.9] },
  sprint:        { set: L, file: 'sprint1_subject4.bvh', window: [3785, 3835], kind: 'loop', cycle: [0.4, 0.7] },
  // ---- jump (athletic two-foot jump, air frames 2766–2784, apex +0.58 m) ----
  jump:          { set: L, file: 'fightAndSports1_subject4.bvh', window: [2761, 2775], kind: 'air', arms: { synth: JUMP_ARMS } },
  fall:          { set: L, file: 'fightAndSports1_subject4.bvh', window: [2777, 2782], kind: 'air', pingpong: true, arms: { synth: FALL_ARMS } },
  land:          { set: L, file: 'fightAndSports1_subject4.bvh', window: [2785, 2806], kind: 'once', arms: { synth: LAND_ARMS } },
  // ---- crouch / slide ----
  // hand-built tactical crouch (x left, y up, z forward, metres): left foot forward, right heel raised, torso leaning in
  // A22 (owner: «the crouch looks wrong»): real crouch mocap instead of the hand-built pose / procedural walk
  // (tools/pipeline/mocap-scan.mjs crouch: steady low hips, little turning)
  crouch_idle:   { set: L, file: 'ground2_subject2.bvh', window: [741, 813], kind: 'idle' },
  // procedural crouch walk built in source space (feet on ground paths, knees by two-bone IK)
  crouch_walk:   { set: L, file: 'obstacles6_subject5.bvh', window: [2422, 2500], kind: 'loop', cycle: [0.7, 1.5] }, // sneaking: hips 0.63–0.74 m, head up, 0.8–1.9 m/s
  // hand-built pose in source space (x left, y up, z forward, metres): hips low, torso back, left leg leading
  slide:         { set: L, kind: 'pose', synth: {
    Hips: [0, 0.25, 0], Spine: [0, 0.37, -0.05], Chest: [0, 0.53, -0.13], Neck: [0, 0.73, -0.22], Head: [0, 0.82, -0.20],
    UpperLeg_L: [0.09, 0.23, 0.02], LowerLeg_L: [0.12, 0.25, 0.46], Foot_L: [0.12, 0.09, 0.86], Toes_L: [0.12, 0.06, 1.01],
    UpperLeg_R: [-0.09, 0.23, 0.02], LowerLeg_R: [-0.17, 0.42, 0.33], Foot_R: [-0.14, 0.09, 0.10], Toes_R: [-0.14, 0.01, 0.23],
    UpperArm_L: [0.19, 0.67, -0.20], LowerArm_L: [0.31, 0.43, -0.33], Hand_L: [0.37, 0.18, -0.40],
    UpperArm_R: [-0.19, 0.67, -0.20], LowerArm_R: [-0.33, 0.52, -0.03], Hand_R: [-0.36, 0.57, 0.22] } },
  // ---- emotion walks ----
  walk_happy:    { set: B, file: 'dataset-1_walk_happy_001.bvh', kind: 'loop', cycle: [0.7, 1.4] },
  walk_sad:      { set: B, file: 'dataset-1_walk_sad_001.bvh', kind: 'loop', cycle: [1.0, 2.0] },
  walk_proud:    { set: B, file: 'dataset-1_walk_proud_001.bvh', kind: 'loop', cycle: [0.9, 1.8] },
  walk_tired:    { set: B, file: 'dataset-1_walk_tired_001.bvh', kind: 'loop', cycle: [0.9, 1.8] },
  walk_angry:    { set: B, file: 'dataset-1_walk_angry_001.bvh', kind: 'loop', cycle: [0.7, 1.4] },
  // ---- emotes ----
  wave:          { set: B, file: 'dataset-1_bye_active_001.bvh', kind: 'once' }, // S2 E1: a real wave (44 cm side-to-side, ~2 Hz); bye_happy only raised the arm
  bow:           { set: B, file: 'dataset-1_bow_normal_001.bvh', kind: 'once' },
  bow_proud:     { set: B, file: 'dataset-1_bow_proud_001.bvh', kind: 'once' },
  byebye:        { set: B, file: 'dataset-1_byebye_masculinity_001.bvh', kind: 'once' }, // S2 E2: both hands wave above the shoulders
  call:          { set: B, file: 'dataset-1_call_normal_001.bvh', window: [70, 165], kind: 'once' }, // the take opens with a deep forward bend: keep only the calling-out part (hands cupped at the mouth)
  respond:       { set: B, file: 'dataset-1_respond_normal_001.bvh', kind: 'once' },
  guide:         { set: B, file: 'dataset-1_guide_happy_001.bvh', kind: 'once' },
  // the dance takes are 63 s and 158 s long: keep ~13 s windows where the dancer really dances (motion energy per
  // second measured over all joints; the short take only starts at 9 s — the old [90, 390] window was mostly standing)
  dance:         { set: B, file: 'dataset-1_dance-short_normal_001.bvh', window: [290, 700], kind: 'once' },
  dance2:        { set: B, file: 'dataset-1_dance-long_normal_001.bvh', window: [1490, 1880], kind: 'once' },
  punch:         { set: B, file: 'dataset-1_punch_normal_001.bvh', kind: 'once' },
  kick:          { set: B, file: 'dataset-1_kick_normal_001.bvh', kind: 'once' },
  // ---- armed locomotion (M7): the same takes with the weapon grip ----
  aim_idle:      armed({ set: L, file: 'sprint1_subject4.bvh', window: [1700, 1880], kind: 'idle' }),
  hold_2h:       { set: L, file: 'sprint1_subject4.bvh', window: [1700, 1880], kind: 'idle', arms: { synth: HOLD_2H } },
  hold_1h:       { set: L, file: 'sprint1_subject4.bvh', window: [1700, 1880], kind: 'idle', arms: { synth: HOLD_1H } },
  hold_blade:    { set: L, file: 'sprint1_subject4.bvh', window: [1700, 1880], kind: 'idle', arms: { synth: HOLD_BLADE } },
  aim_walk:      armed({ set: B, file: 'dataset-1_walk_normal_001.bvh', kind: 'loop', cycle: [0.8, 1.4] }),
  aim_jog:       armed({ set: L, file: 'run2_subject4.bvh', window: [5340, 5440], kind: 'loop', cycle: [0.55, 0.95] }),
  aim_run:       armed({ set: L, file: 'run2_subject4.bvh', window: [1220, 1290], kind: 'loop', cycle: [0.5, 0.9] }),
  aim_back:      armed({ set: L, file: 'walk2_subject1.bvh', window: [6995, 7070], kind: 'loop', cycle: [0.8, 1.6] }),
  aim_left:      armed({ set: B, file: 'dataset-1_walk-left_normal_001.bvh', kind: 'loop', cycle: [0.8, 1.6] }),
  aim_right:     armed({ set: B, file: 'dataset-1_walk-right_normal_001.bvh', kind: 'loop', cycle: [0.8, 1.6] }),
};
