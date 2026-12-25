/**
 * Asset manifest — documents every asset the app can use and its provenance.
 * The procedural React Three Fiber model is always available; a Blender GLB
 * produced by `blender/generate_x1c.py` can be dropped into /public/models.
 */
export const ASSET_MANIFEST = {
  referencePhotos: [
    { file: 'images/x1c-front.jpg', source: 'Supplied by project owner (reference only)', view: 'front perspective' },
    { file: 'images/x1c-side.jpg', source: 'Supplied by project owner (reference only)', view: 'side / rear perspective' },
  ],
  glb: {
    url: 'models/x1c.glb',
    generator: 'blender/generate_x1c.py',
    semanticNodes: [
      'body_shell', 'glass_front_door', 'glass_top', 'touchscreen', 'build_plate', 'print_head', 'nozzle',
      'spool', 'ptfe_tube', 'x_rail', 'y_motion', 'frame', 'fan_left', 'control_panel', 'z_axis', 'chamber_fan',
    ],
  },
  limits:
    'Exterior proportions follow the supplied photographs and the published 389 × 389 × 457 mm dimensions. ' +
    'Internal mechanisms (gantry, toolhead internals, Z screws, fans) are schematic approximations and must not be ' +
    'treated as official CAD or as mechanically exact.',
} as const;

/** Maps GLB node names to catalog part ids. */
export const GLB_NODE_TO_PART: Record<string, string> = {
  body_shell: 'body_shell',
  glass_front_door: 'glass_front_door',
  glass_top: 'glass_top',
  touchscreen: 'touchscreen',
  control_panel: 'touchscreen',
  build_plate: 'build_plate',
  print_head: 'print_head',
  nozzle: 'nozzle',
  spool: 'spool',
  ptfe_tube: 'ptfe_tube',
  x_rail: 'motion_system',
  y_motion: 'motion_system',
  frame: 'frame',
  fan_left: 'fan_left',
  chamber_fan: 'chamber_fan',
  z_axis: 'z_axis',
};
