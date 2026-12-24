# Shared builder for four-legged companions (FROST the snow-leopard mech, SHADOW the cyber-fox).
# Rigid hard-surface parts parented to bones; a trot gait and a set of emotion clips with the same names for every
# companion: idle, move, run, happy, angry, sad, special, sleep, surprised, sit.
import bpy, math
from common import *

def leg_parts(P, keep, x, y, side, front, mats):
    """one leg: hip → knee → paw; returns bone names"""
    H, s = P['H'], P['leg']
    tag = ('F' if front else 'B') + side
    hip, knee, paw = (x, y, H - 0.04 * s), (x, y + (0.03 if front else -0.05) * s, H * 0.5), (x, y, 0.06 * s)
    up = finish(tube('Thigh' + tag, [hip, ((hip[0] + knee[0]) / 2, (hip[1] + knee[1]) / 2 + (-0.02 if front else 0.03) * s, (hip[2] + knee[2]) / 2), knee], P['thigh']), mats['shell'], subdiv=0)
    keep('thigh' + tag, up, 'leg' + tag + '_up')
    if P.get('armor'):
        plate = cube('Plate' + tag, 1, ((hip[0] + knee[0]) / 2 + 0.012 * (1 if x > 0 else -1), (hip[1] + knee[1]) / 2, (hip[2] + knee[2]) / 2 + 0.02 * s), (P['thigh'] * 1.2, P['thigh'] * 3.2, (hip[2] - knee[2]) * 0.62))
        keep('plate' + tag, finish(plate, mats['plate'], bevel=0.012 * s), 'leg' + tag + '_up')
    keep('knee' + tag, finish(sphere('Knee' + tag, P['thigh'] * 1.15, knee, seg=24, rings=12), mats['joint']), 'leg' + tag + '_low')
    low = finish(tube('Shin' + tag, [knee, (knee[0], knee[1] + 0.015 * s, knee[2] * 0.5), (paw[0], paw[1], paw[2] + 0.02 * s)], P['thigh'] * 0.8), mats['shell'], subdiv=0)
    keep('shin' + tag, low, 'leg' + tag + '_low')
    pw = sphere('Paw' + tag, P['paw'], (paw[0], paw[1] - P['paw'] * 0.4, paw[2]), (1, 1.4, 0.6), seg=24, rings=12)
    keep('paw' + tag, finish(pw, mats['paw']), 'leg' + tag + '_low')
    if mats.get('glow'):
        keep('pawglow' + tag, finish(cyl('PawGlow' + tag, P['paw'] * 0.75, 0.01, (paw[0], paw[1] - P['paw'] * 0.4, paw[2] - P['paw'] * 0.55), verts=20), mats['glow']), 'leg' + tag + '_low')
    return [(f'leg{tag}_up', hip, knee, 'body'), (f'leg{tag}_low', knee, paw, f'leg{tag}_up')]

def rig_bones(P, legs):
    H, L = P['H'], P['L']
    b = [('root', (0, 0, 0), (0, 0, 0.1), None), ('body', (0, L * 0.45, H), (0, -L * 0.45, H), 'root'),
         ('neck', (0, -L * 0.42, H + 0.02), (0, -L * 0.55, H + P['neck']), 'body'),
         ('head', (0, -L * 0.55, H + P['neck']), (0, -L * 0.55 - P['head'] * 1.4, H + P['neck']), 'neck'),
         ('jaw', (0, -L * 0.55 - P['head'] * 0.2, H + P['neck'] - P['head'] * 0.35), (0, -L * 0.55 - P['head'] * 1.3, H + P['neck'] - P['head'] * 0.5), 'head'),
         ('ear.L', (P['head'] * 0.45, -L * 0.55, H + P['neck'] + P['head'] * 0.5), (P['head'] * 0.55, -L * 0.55, H + P['neck'] + P['head'] * 1.1), 'head'),
         ('ear.R', (-P['head'] * 0.45, -L * 0.55, H + P['neck'] + P['head'] * 0.5), (-P['head'] * 0.55, -L * 0.55, H + P['neck'] + P['head'] * 1.1), 'head')]
    tl = P['tailLen']; prev = 'body'; y0 = L * 0.5
    for i in range(3):
        a, c = (0, y0 + tl * i / 3, H + 0.02 + P['tailRise'] * i / 3), (0, y0 + tl * (i + 1) / 3, H + 0.02 + P['tailRise'] * (i + 1) / 3)
        b.append((f'tail{i + 1}', a, c, prev)); prev = f'tail{i + 1}'
    return b + legs

def loop(n, kind, a, b, phase=0.0, steps=8):
    out = []
    for i in range(steps + 1):
        f = 1 + i * (n - 1) / steps; k = 0.5 - 0.5 * math.cos(2 * math.pi * (i / steps + phase))
        out.append((round(f), kind, tuple(a[j] + (b[j] - a[j]) * k for j in range(3))))
    return out

def sine(n, kind, amp, phase=0.0, axis=0, base=(0, 0, 0), steps=8):
    out = []
    for i in range(steps + 1):
        f = 1 + i * (n - 1) / steps; v = list(base); v[axis] += amp * math.sin(2 * math.pi * (i / steps + phase))
        out.append((round(f), kind, tuple(v)))
    return out

def hold(n, kind, v): return [(1, kind, v), (n, kind, v)]

def gait(n, swing, bend, bob, speedup=1.0):
    """trot: diagonal pairs move together"""
    k = {}
    for tag, ph in [('FL', 0), ('BR', 0), ('FR', 0.5), ('BL', 0.5)]:
        k[f'leg{tag}_up'] = sine(n, 'rot', swing, ph)
        k[f'leg{tag}_low'] = [(round(1 + i * (n - 1) / 8), 'rot', (bend * max(0, math.sin(2 * math.pi * (i / 8 + ph + 0.25))) * (1 if tag[0] == 'F' else -1), 0, 0)) for i in range(9)]
    k['root'] = sine(n, 'loc', bob, 0, 2, steps=8)
    k['root'] = [(f, 'loc', (0, 0, abs(v[2]))) for f, _, v in sine(n, 'loc', bob, 0, 2, steps=16)]
    k['tail1'] = sine(n, 'rot', 8, 0.25, 2); k['tail2'] = sine(n, 'rot', 12, 0.4, 2)
    k['head'] = sine(n, 'rot', 3, 0.1)
    return k

def clips(arm, P):
    Z = (0, 0, 0)
    legsDown = {f'leg{t}_up': hold(2, 'rot', Z) for t in ('FL', 'FR', 'BL', 'BR')}
    action(arm, 'idle', 90, {'body': loop(90, 'loc', (0, 0, 0), (0, 0, 0.012)), 'neck': sine(90, 'rot', 4, 0, 2), 'head': sine(90, 'rot', 5, 0.3, 0),
                             'ear.L': sine(90, 'rot', 8, 0.1, 1), 'ear.R': sine(90, 'rot', 8, 0.6, 1), 'tail1': sine(90, 'rot', 12, 0, 2), 'tail2': sine(90, 'rot', 18, 0.2, 2), 'tail3': sine(90, 'rot', 22, 0.35, 2)})
    action(arm, 'move', 24, gait(24, 22, 40, 0.02))
    action(arm, 'run', 16, gait(16, 38, 60, 0.05) | {'body': sine(16, 'rot', 4, 0, 0)})
    action(arm, 'happy', 40, {'root': [(1, 'loc', Z), (10, 'loc', (0, 0, P['H'] * 0.35)), (20, 'loc', Z), (30, 'loc', (0, 0, P['H'] * 0.2)), (40, 'loc', Z)],
                              'tail1': sine(40, 'rot', 30, 0, 2, steps=16), 'tail2': sine(40, 'rot', 35, 0.2, 2, steps=16), 'neck': hold(40, 'rot', (-15, 0, 0)),
                              'ear.L': hold(40, 'rot', (-15, 0, 0)), 'ear.R': hold(40, 'rot', (-15, 0, 0)), 'jaw': hold(40, 'rot', (12, 0, 0))}, loop=False)
    action(arm, 'angry', 30, {'body': hold(30, 'loc', (0, 0, -P['H'] * 0.12)), 'neck': hold(30, 'rot', (18, 0, 0)), 'head': hold(30, 'rot', (-10, 0, 0)),
                              'jaw': loop(30, 'rot', (14, 0, 0), (26, 0, 0), steps=6), 'ear.L': hold(30, 'rot', (50, 0, 30)), 'ear.R': hold(30, 'rot', (50, 0, -30)),
                              'tail1': hold(30, 'rot', (-25, 0, 0)), 'tail2': sine(30, 'rot', 6, 0, 2, base=(-10, 0, 0)), 'legFL_up': hold(30, 'rot', (-12, 0, 0)), 'legFR_up': hold(30, 'rot', (-12, 0, 0)),
                              'legBL_up': hold(30, 'rot', (14, 0, 0)), 'legBR_up': hold(30, 'rot', (14, 0, 0))})
    action(arm, 'sad', 60, {'neck': hold(60, 'rot', (28, 0, 0)), 'head': hold(60, 'rot', (14, 0, 0)), 'ear.L': hold(60, 'rot', (45, 0, 45)), 'ear.R': hold(60, 'rot', (45, 0, -45)),
                            'tail1': hold(60, 'rot', (35, 0, 0)), 'tail2': hold(60, 'rot', (20, 0, 0)), 'body': loop(60, 'loc', (0, 0, -0.01), (0, 0, -0.02))})
    action(arm, 'sleep', 90, {'body': hold(90, 'loc', (0, 0, -P['H'] * 0.55)),
                              **{f'leg{t}_up': hold(90, 'rot', ((-70 if t[0] == 'F' else 70), 0, 0)) for t in ('FL', 'FR', 'BL', 'BR')},
                              **{f'leg{t}_low': hold(90, 'rot', ((110 if t[0] == 'F' else -110), 0, 0)) for t in ('FL', 'FR', 'BL', 'BR')},
                              'neck': loop(90, 'rot', (30, 0, 25), (33, 0, 25)), 'ear.L': hold(90, 'rot', (30, 0, 30)), 'ear.R': hold(90, 'rot', (30, 0, -30)),
                              'tail1': hold(90, 'rot', (20, 0, 60)), 'tail2': hold(90, 'rot', (0, 0, 60)), 'tail3': hold(90, 'rot', (0, 0, 40))})
    action(arm, 'sit', 60, {'body': hold(60, 'rot', (-25, 0, 0)), 'root': hold(60, 'loc', (0, 0, -P['H'] * 0.12)),
                            'legBL_up': hold(60, 'rot', (60, 0, 0)), 'legBR_up': hold(60, 'rot', (60, 0, 0)), 'legBL_low': hold(60, 'rot', (-90, 0, 0)), 'legBR_low': hold(60, 'rot', (-90, 0, 0)),
                            'legFL_up': hold(60, 'rot', (25, 0, 0)), 'legFR_up': hold(60, 'rot', (25, 0, 0)), 'neck': sine(60, 'rot', 4, 0, 2, base=(-18, 0, 0)), 'tail1': sine(60, 'rot', 10, 0, 2)})
    action(arm, 'surprised', 24, {'root': [(1, 'loc', Z), (6, 'loc', (0, 0.1, P['H'] * 0.25)), (24, 'loc', Z)], 'ear.L': [(1, 'rot', Z), (5, 'rot', (-25, 0, 0)), (24, 'rot', Z)],
                                  'ear.R': [(1, 'rot', Z), (5, 'rot', (-25, 0, 0)), (24, 'rot', Z)], 'tail1': [(1, 'rot', Z), (5, 'rot', (-40, 0, 0)), (24, 'rot', Z)], 'neck': [(1, 'rot', Z), (5, 'rot', (-20, 0, 0)), (24, 'rot', Z)]}, loop=False)
