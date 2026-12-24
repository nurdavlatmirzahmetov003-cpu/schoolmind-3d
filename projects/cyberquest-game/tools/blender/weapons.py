# Tier-3 weapons (M5): impulse pistol, pulse SMG, arc rifle, scatter gun, rail sniper, EMP launcher, stun baton.
# blender -b -P tools/blender/weapons.py -- <models_dir> <icons_dir>
# Hard-surface parts with bevels + weighted normals, chamfered panel seams and vents, hollow barrels, glowing energy
# cells/coils (material "WPN_Glow", recoloured per skin at runtime) and an accent material ("WPN_Accent").
# Sockets (empties): "Grip" at the hand (origin), "Muzzle" at the barrel end. Weapons point along -Y in Blender
# (= +Z forward in glTF / the game).
import bpy, math, os, sys
sys.path.append(os.path.dirname(__file__))
from common import args, mat, hexc
from hardsurface import block, tube, ring, groove, cutter, join, empty, icon_render, shade

models_dir, icons_dir = (args() + [None, None])[:2]

def materials():
    return dict(metal=mat('WPN_Metal', hexc('#2c3038'), rough=0.32, metal=0.92), poly=mat('WPN_Polymer', hexc('#1b1e24'), rough=0.62),
                accent=mat('WPN_Accent', hexc('#e9edf2'), rough=0.3, clearcoat=0.7), rubber=mat('WPN_Rubber', hexc('#101115'), rough=0.9),
                glow=mat('WPN_Glow', hexc('#22d3ee'), rough=0.3, emit=hexc('#22d3ee'), emit_strength=7), lens=mat('WPN_Lens', hexc('#0a2a3a'), rough=0.02, metal=0.5, clearcoat=1))

def grip(M, y=0.0, z=0.0, h=0.11, angle=16):
    g = block('Grip', (0.032, 0.048, h), (0, y + 0.012, z - h / 2 + 0.02), M['rubber'], bevel=0.008, rot=(math.radians(angle), 0, 0))
    groove(g, [cutter((0.04, 0.05, 0.003), (0, y + 0.012 - 0.004 * k, z - 0.02 - k * 0.018), (math.radians(angle), 0, 0)) for k in range(4)])
    tg = ring('TriggerGuard', 0.026, 0.004, (0, y - 0.035, z - 0.02), M['metal'], axis='X'); tg.scale = (1, 1.3, 0.8)
    tr = block('Trigger', (0.006, 0.008, 0.022), (0, y - 0.03, z - 0.014), M['metal'], bevel=0.002, rot=(math.radians(-15), 0, 0))
    return [g, tg, tr]

def build(wid):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    M = materials(); P = []
    if wid == 'pistol':
        body = block('Frame', (0.036, 0.19, 0.045), (0, -0.06, 0.03), M['poly'], bevel=0.006, taper=(0.95, 0.9))
        slide = block('Slide', (0.034, 0.2, 0.032), (0, -0.065, 0.068), M['accent'], bevel=0.005, taper=(0.92, 0.85))
        groove(slide, [cutter((0.05, 0.004, 0.02), (0, 0.0 - k * 0.009, 0.072)) for k in range(5)])
        P += [body, slide, tube('Barrel', 0.009, 0.05, (0, -0.175, 0.066), M['metal'], hollow=0.004)]
        P += [block('Cell', (0.038, 0.06, 0.008), (0, -0.09, 0.05), M['glow'], bevel=0.002), block('Sight', (0.008, 0.012, 0.008), (0, -0.155, 0.088), M['metal'], bevel=0.002)]
        P += grip(M, 0.0, 0.03); muzzle = (0, -0.2, 0.066)
    elif wid == 'smg':
        P += [block('Receiver', (0.05, 0.32, 0.07), (0, -0.1, 0.05), M['poly'], bevel=0.008, taper=(0.9, 0.85)),
              block('TopCover', (0.046, 0.22, 0.022), (0, -0.07, 0.095), M['accent'], bevel=0.006),
              tube('Shroud', 0.02, 0.12, (0, -0.31, 0.06), M['metal'], hollow=0.004), ring('Muzzle', 0.021, 0.004, (0, -0.37, 0.06), M['glow']),
              block('Mag', (0.03, 0.04, 0.12), (0, -0.12, -0.03), M['metal'], bevel=0.006, rot=(math.radians(-8), 0, 0)),
              block('MagCell', (0.032, 0.012, 0.09), (0, -0.142, -0.03), M['glow'], bevel=0.002, rot=(math.radians(-8), 0, 0)),
              block('Stock', (0.03, 0.16, 0.05), (0, 0.13, 0.05), M['poly'], bevel=0.008), block('StockPad', (0.04, 0.02, 0.07), (0, 0.215, 0.045), M['rubber'], bevel=0.008),
              block('Rail', (0.024, 0.18, 0.008), (0, -0.07, 0.11), M['metal'], bevel=0.002), block('SideGlow', (0.052, 0.14, 0.006), (0, -0.16, 0.06), M['glow'], bevel=0.001)]
        P += grip(M, 0.0, 0.02); muzzle = (0, -0.38, 0.06)
    elif wid == 'rifle':
        rec = block('Receiver', (0.06, 0.5, 0.08), (0, -0.15, 0.05), M['poly'], bevel=0.01, taper=(0.85, 0.8))
        groove(rec, [cutter((0.07, 0.01, 0.03), (0, -0.25 - k * 0.025, 0.05)) for k in range(5)])
        P += [rec, block('Upper', (0.05, 0.34, 0.03), (0, -0.1, 0.1), M['accent'], bevel=0.008),
              tube('Barrel', 0.016, 0.36, (0, -0.55, 0.06), M['metal'], hollow=0.006)]
        P += [ring(f'Coil{k}', 0.022, 0.005, (0, -0.44 - k * 0.045, 0.06), M['glow']) for k in range(6)]
        P += [tube('Scope', 0.018, 0.16, (0, -0.12, 0.14), M['metal'], hollow=0.004), tube('ScopeLens', 0.016, 0.004, (0, -0.2, 0.14), M['lens']),
              block('ScopeMount', (0.02, 0.06, 0.03), (0, -0.12, 0.12), M['metal'], bevel=0.003),
              block('Stock', (0.04, 0.24, 0.07), (0, 0.2, 0.04), M['poly'], bevel=0.012, taper=(1.0, 1.2)), block('StockPad', (0.045, 0.02, 0.1), (0, 0.33, 0.035), M['rubber'], bevel=0.008),
              block('Cell', (0.064, 0.09, 0.012), (0, -0.05, 0.05), M['glow'], bevel=0.002)]
        P += grip(M, 0.0, 0.02); muzzle = (0, -0.74, 0.06)
    elif wid == 'scatter':
        P += [block('Receiver', (0.07, 0.36, 0.08), (0, -0.08, 0.05), M['poly'], bevel=0.012, taper=(0.95, 0.9)),
              tube('BarrelA', 0.019, 0.42, (0.021, -0.42, 0.065), M['metal'], hollow=0.006), tube('BarrelB', 0.019, 0.42, (-0.021, -0.42, 0.065), M['metal'], hollow=0.006),
              block('Pump', (0.07, 0.14, 0.05), (0, -0.4, 0.03), M['rubber'], bevel=0.012), ring('MuzzleGlow', 0.05, 0.005, (0, -0.63, 0.065), M['glow']),
              block('Heat', (0.075, 0.12, 0.014), (0, -0.12, 0.096), M['accent'], bevel=0.004), block('Shells', (0.074, 0.08, 0.02), (0, -0.05, 0.03), M['glow'], bevel=0.003),
              block('Stock', (0.045, 0.22, 0.075), (0, 0.18, 0.04), M['poly'], bevel=0.014, taper=(1.0, 1.15)), block('StockPad', (0.05, 0.02, 0.1), (0, 0.3, 0.035), M['rubber'], bevel=0.008)]
        P += grip(M, 0.0, 0.02); muzzle = (0, -0.64, 0.065)
    elif wid == 'rail':
        P += [block('Receiver', (0.06, 0.4, 0.09), (0, -0.05, 0.05), M['poly'], bevel=0.01),
              block('RailTop', (0.016, 0.62, 0.02), (0, -0.55, 0.085), M['metal'], bevel=0.004), block('RailBottom', (0.016, 0.62, 0.02), (0, -0.55, 0.03), M['metal'], bevel=0.004),
              block('RailCore', (0.008, 0.6, 0.04), (0, -0.55, 0.058), M['glow'], bevel=0.002), block('Shroud', (0.05, 0.25, 0.08), (0, -0.33, 0.058), M['accent'], bevel=0.012, taper=(0.8, 0.8)),
              tube('Scope', 0.024, 0.26, (0, -0.06, 0.15), M['metal'], hollow=0.004), tube('ScopeLens', 0.022, 0.004, (0, -0.19, 0.15), M['lens']),
              block('ScopeMount', (0.024, 0.08, 0.035), (0, -0.06, 0.115), M['metal'], bevel=0.003),
              block('Stock', (0.045, 0.3, 0.09), (0, 0.27, 0.04), M['poly'], bevel=0.014), block('Cheek', (0.05, 0.12, 0.02), (0, 0.24, 0.095), M['rubber'], bevel=0.006),
              tube('BipodL', 0.006, 0.22, (0.03, -0.62, -0.05), M['metal'], axis='Z'), tube('BipodR', 0.006, 0.22, (-0.03, -0.62, -0.05), M['metal'], axis='Z')]
        P += grip(M, 0.0, 0.02); muzzle = (0, -0.86, 0.058)
    elif wid == 'emp_launcher':
        P += [tube('Tube', 0.055, 0.62, (0, -0.15, 0.09), M['poly'], hollow=0.01), ring('FrontRing', 0.058, 0.008, (0, -0.46, 0.09), M['accent']),
              ring('BackRing', 0.058, 0.008, (0, 0.16, 0.09), M['accent'])]
        P += [ring(f'Coil{k}', 0.06, 0.006, (0, -0.32 + k * 0.08, 0.09), M['glow']) for k in range(4)]
        P += [block('Sight', (0.03, 0.08, 0.05), (0.06, -0.1, 0.13), M['metal'], bevel=0.006), tube('SightLens', 0.012, 0.004, (0.06, -0.14, 0.14), M['lens']),
              block('Shoulder', (0.05, 0.12, 0.04), (0, 0.06, 0.03), M['rubber'], bevel=0.01), block('FrontGrip', (0.03, 0.04, 0.08), (0, -0.25, 0.0), M['rubber'], bevel=0.008)]
        P += grip(M, 0.0, 0.03); muzzle = (0, -0.47, 0.09)
    else:  # baton
        P += [tube('Handle', 0.016, 0.16, (0, 0.06, 0), M['rubber']), ring('Guard', 0.022, 0.005, (0, -0.025, 0), M['accent']),
              tube('Shaft', 0.011, 0.42, (0, -0.24, 0), M['metal'], r2=0.009), tube('Tip', 0.014, 0.05, (0, -0.47, 0), M['glow'])]
        P += [ring(f'Coil{k}', 0.014, 0.003, (0, -0.1 - k * 0.07, 0), M['glow']) for k in range(5)]
        P += [tube('Pommel', 0.018, 0.02, (0, 0.145, 0), M['accent'])]; muzzle = (0, -0.5, 0)
    w = join(P, wid)
    empty('Grip', (0, 0, 0)); empty('Muzzle', muzzle)
    return w

for wid in ['pistol', 'smg', 'rifle', 'scatter', 'rail', 'emp_launcher', 'baton']:
    w = build(wid)
    dims = w.dimensions; L = max(dims)
    from mathutils import Vector as _V
    bb = [w.matrix_world @ _V(c) for c in w.bound_box]; ctr = sum(bb, _V()) / 8
    if icons_dir: icon_render(os.path.join(icons_dir, f'wpn-{wid}.png'), target=tuple(ctr), dist=L * 1.55 + 0.12, azim=-72, elev=14, lens=55)
    if models_dir:
        bpy.ops.export_scene.gltf(filepath=os.path.abspath(os.path.join(models_dir, f'wpn-{wid}.glb')), export_format='GLB', export_yup=True, export_apply=True)
    print('weapon', wid, [round(d, 3) for d in dims], len(w.data.polygons))
print('WEAPONS done')
