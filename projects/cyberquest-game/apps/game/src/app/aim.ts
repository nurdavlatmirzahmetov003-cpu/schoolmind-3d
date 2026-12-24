// Aim assist settings (Settings → Басқару → «Автонысана») and what the crosshair is on right now (read by the HUD
// reticle). A tiny module so the lobby bundle does not pull in the combat code.
export const aimAssist = { on: true, wide: false };
export const aimState = { target: false, assisted: false, /** 0..1 spread bloom for the reticle */ spread: 0 };
