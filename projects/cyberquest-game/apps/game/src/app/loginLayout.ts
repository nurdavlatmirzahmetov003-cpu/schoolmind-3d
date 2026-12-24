// S5: the login screen tells the 3D stage which part of the screen its form leaves free, so the camera frames the team
// and the logo hologram there (normalized x0, y0, x1, y1; y down). Written by ui/Auth.tsx, read by scenes/loginShow.
export const loginLayout: { region: [number, number, number, number] } = { region: [0.02, 0.03, 0.56, 0.97] };
