/**
 * Shared scene dimensions (1 unit = 100 mm). Published outer size of the
 * X1C is 389 × 389 × 457 mm; internal positions are schematic.
 */
export const DIM = {
  W: 3.89,
  D: 3.89,
  H: 4.57,
  baseH: 0.42,
  doorTop: 3.58,
  bandTop: 4.42,
  pillar: 0.34,
  gantryY: 3.42,
  nozzleY: 2.92, // nozzle tip height
  bedLow: 0.62,
  plate: 2.56,
  park: { x: 1.05, z: -1.12 },
  purge: { x: -1.3, z: -1.28 },
  xLimit: 1.28,
  zFront: 1.28,
  zBack: -1.3,
} as const;
