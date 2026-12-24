# Story props for chapters 2–5 (M6), hard-surface like the M5 items: an info kiosk / office terminal (password audit,
# account logs), a security camera on a pole with a turning head (stealth in chapter 3) and an A-frame street stand
# with a «free diamonds» QR poster (chapter 5). Front faces -Y in Blender (= +Z in the game).
# Runtime-replaceable materials: KIOSK_Screen, QR_Poster (DynamicTexture), CAM_Led (alarm colour).
# blender -b -P tools/blender/props.py -- <models_dir> <preview_dir>
import bpy, math, os, sys
sys.path.append(os.path.dirname(__file__))
from common import args, mat, hexc, preview
from hardsurface import block, tube, ring, groove, cutter, join, empty

a = args() + [None, None]
models_dir, prev_dir = a[0], a[1]

def M():
    return dict(body=mat('PROP_Body', hexc('#d9dee7'), rough=0.35, clearcoat=0.5), dark=mat('PROP_Dark', hexc('#232832'), rough=0.45, metal=0.7),
                metal=mat('PROP_Metal', hexc('#9aa3ad'), rough=0.3, metal=0.95), glow=mat('PROP_Glow', hexc('#22d3ee'), rough=0.3, emit=hexc('#22d3ee'), emit_strength=6),
                screen=mat('KIOSK_Screen', hexc('#0b1a2a'), rough=0.05, emit=hexc('#38bdf8'), emit_strength=2.0), glass=mat('PROP_Glass', hexc('#0a1220'), rough=0.02, metal=0.6, clearcoat=1),
                led=mat('CAM_Led', hexc('#ff2d55'), rough=0.3, emit=hexc('#ff2d55'), emit_strength=8), poster=mat('QR_Poster', hexc('#ffffff'), rough=0.6),
                pink=mat('PROP_Pink', hexc('#f472b6'), rough=0.3, emit=hexc('#f472b6'), emit_strength=4), concrete=mat('PROP_Concrete', hexc('#6b7280'), rough=0.9))

def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)

def full_uv(o):
    """every face maps the whole texture (screens and posters get their DynamicTexture at runtime)"""
    bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.reset(); bpy.ops.object.mode_set(mode='OBJECT')
    return o

def kiosk():
    reset(); m = M(); P = []
    P += [block('Plinth', (0.62, 0.48, 0.08), (0, 0, 0.04), m['dark'], bevel=0.02)]
    body = block('Body', (0.56, 0.36, 1.3), (0, 0.02, 0.73), m['body'], bevel=0.05, taper=(0.92, 1.0))
    groove(body, [cutter((0.6, 0.012, 0.012), (0, -0.165, z)) for z in (0.3, 0.55)] + [cutter((0.012, 0.4, 1.2), (sx * 0.24, 0.02, 0.75)) for sx in (-1, 1)])
    P.append(body)
    head = block('Head', (0.6, 0.12, 0.55), (0, -0.16, 1.42), m['dark'], bevel=0.03, rot=(math.radians(-14), 0, 0)); P.append(head)
    P += [full_uv(block('Screen', (0.5, 0.01, 0.42), (0, -0.226, 1.43), m['screen'], bevel=0, rot=(math.radians(-14), 0, 0)))]
    P += [block('Shelf', (0.46, 0.18, 0.04), (0, -0.25, 1.05), m['dark'], bevel=0.012, rot=(math.radians(10), 0, 0))]
    for i in range(3):
        for j in range(4): P.append(block('Key', (0.05, 0.045, 0.012), (-0.09 + j * 0.06, -0.27 + i * 0.05, 1.075 - i * 0.008), m['metal'], bevel=0.004, rot=(math.radians(10), 0, 0)))
    P += [block('Reader', (0.1, 0.06, 0.12), (0.17, -0.24, 1.12), m['dark'], bevel=0.01), block('ReaderLed', (0.06, 0.008, 0.012), (0.17, -0.272, 1.16), m['glow'], bevel=0.002)]
    P += [block(f'Strip{sx}', (0.012, 0.012, 1.15), (sx * 0.272, -0.15, 0.72), m['glow'], bevel=0.004) for sx in (-1, 1)]
    P += [block('Top', (0.62, 0.2, 0.06), (0, -0.12, 1.72), m['body'], bevel=0.02), block('TopGlow', (0.5, 0.012, 0.02), (0, -0.222, 1.71), m['glow'], bevel=0.004)]
    return join(P, 'kiosk')

def camera():
    reset(); m = M(); P = []
    P += [block('Base', (0.4, 0.4, 0.12), (0, 0, 0.06), m['concrete'], bevel=0.03), tube('Pole', 0.06, 3.0, (0, 0, 1.6), m['dark'], axis='Z'),
          ring('Collar', 0.07, 0.015, (0, 0, 0.2), m['metal'], axis='Z'), ring('Collar2', 0.07, 0.015, (0, 0, 3.0), m['metal'], axis='Z'),
          block('Arm', (0.08, 0.4, 0.08), (0, -0.18, 3.05), m['dark'], bevel=0.02), block('JBox', (0.18, 0.12, 0.24), (0, 0.08, 2.4), m['body'], bevel=0.02)]
    pole = join(P, 'CamPole')
    piv = empty('CamPivot', (0, -0.38, 3.0))
    H = [block('Housing', (0.16, 0.42, 0.16), (0, -0.55, 2.95), m['body'], bevel=0.04), block('Shield', (0.22, 0.48, 0.03), (0, -0.56, 3.05), m['dark'], bevel=0.01),
         block('Mount', (0.06, 0.08, 0.12), (0, -0.36, 3.0), m['metal'], bevel=0.015),
         tube('Lens', 0.05, 0.03, (0, -0.765, 2.95), m['glass'], axis='Y'), ring('LensRing', 0.055, 0.008, (0, -0.775, 2.95), m['metal'], axis='Y'),
         block('Led', (0.025, 0.01, 0.025), (0.05, -0.765, 3.0), m['led'], bevel=0.005)]
    head = join(H, 'CamHead'); head.parent = piv; head.matrix_parent_inverse = piv.matrix_world.inverted()
    return pole

def qrstand():
    reset(); m = M(); P = []
    for sy in (-1, 1):  # A-frame legs
        for sx in (-1, 1):
            leg = block('Leg', (0.04, 0.04, 1.2), (sx * 0.3, sy * 0.16, 0.6), m['metal'], bevel=0.01, rot=(math.radians(-sy * 9), 0, 0)); P.append(leg)
    P += [block('Frame', (0.66, 0.05, 0.92), (0, -0.2, 0.75), m['dark'], bevel=0.015, rot=(math.radians(9), 0, 0)),
          full_uv(block('Poster', (0.6, 0.012, 0.84), (0, -0.228, 0.75), m['poster'], bevel=0, rot=(math.radians(9), 0, 0))),
          block('BackPanel', (0.66, 0.05, 0.92), (0, 0.2, 0.75), m['dark'], bevel=0.015, rot=(math.radians(-9), 0, 0)),
          block('TopBar', (0.7, 0.42, 0.04), (0, 0, 1.22), m['metal'], bevel=0.01), block('GlowBar', (0.6, 0.02, 0.02), (0, -0.24, 1.2), m['pink'], bevel=0.005)]
    return join(P, 'qrstand')

for name, fn, tgt, dist in [('prop-kiosk', kiosk, (0, 0, 0.9), 3.2), ('prop-camera', camera, (0, -0.2, 1.7), 6.0), ('prop-qrstand', qrstand, (0, 0, 0.7), 2.8)]:
    o = fn()
    if prev_dir: preview(os.path.join(prev_dir, f'{name}.png'), target=tgt, dist=dist, azim=-30, elev=12, size=512, lens=50)
    if models_dir: bpy.ops.export_scene.gltf(filepath=os.path.abspath(os.path.join(models_dir, f'{name}.glb')), export_format='GLB', export_yup=True, export_apply=True)
    print('prop', name)
print('PROPS done')
