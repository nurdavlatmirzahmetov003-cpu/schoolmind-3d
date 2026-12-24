# Probe the long game emotes (kick / punch / dance / dance2): where in each clip the action happens.
# Prints, every 0.2 s of clip time: foot lift (m above the lower foot), hand heights, hips drift and height.
# blender -b -P emote_probe.py -- <hero> [clips]
import bpy, sys
from mathutils import Vector as V, Quaternion as Q
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
NAME = argv[0] if argv else 'kai'
CL = argv[1].split(',') if len(argv) > 1 else ['kick', 'punch', 'dance', 'dance2']
FEET = {'kai': ('Left ankle_014', 'Right ankle_010'), 'ren': ('CQLeftFoot', 'CQRightFoot'),
        'yuna': ('Bip001_L_Foot_0137', 'Bip001_R_Foot_0155'),
        'aiko': ('ValveBiped.Bip01_L_Foot_0119', 'ValveBiped.Bip01_R_Foot_0124')}[NAME]
HANDS = {'kai': ('Left wrist_043', 'Right wrist_0100'), 'ren': ('CQLeftHand', 'CQRightHand'),
         'yuna': ('Bip001_L_Hand_073', 'Bip001_R_Hand_042'),
         'aiko': ('ValveBiped.Bip01_L_Hand_071', 'ValveBiped.Bip01_R_Hand_0100')}[NAME]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps = 120
bpy.ops.import_scene.gltf(filepath=f'D:/CyberQuest-Game/public/models-rig/{NAME}.glb', guess_original_bind_pose=False)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
if arm.animation_data: arm.animation_data.action = None
def fcs(act):
    try: return list(act.fcurves)
    except Exception:
        out = []
        for l in act.layers:
            for s in l.strips:
                for b in s.channelbags: out += list(b.fcurves)
        return out
acts = {a.name.split('.')[0]: a for a in bpy.data.actions}
for pb in arm.pose.bones: pb.rotation_mode = 'QUATERNION'
for key in CL:
    act = acts[key]; lo, hi = act.frame_range
    bones = {}
    for fc in fcs(act):
        dp = fc.data_path
        if not dp.startswith('pose.bones["'): continue
        bn = dp[12:dp.index('"]')]; attr = dp[dp.rindex('.') + 1:]
        if bn in arm.pose.bones: bones.setdefault(bn, {}).setdefault(attr, {})[fc.array_index] = fc
    print(f'== {key} {(hi - lo) / 120:.1f}s   t | footL footR | handL handR | hipdx hipdy hipz')
    t = 0.0; h0 = None
    while t <= (hi - lo) / 120 + 1e-6:
        f = lo + t * 120
        for bn, comps in bones.items():
            pb = arm.pose.bones[bn]
            if 'rotation_quaternion' in comps:
                q = Q([comps['rotation_quaternion'][i].evaluate(f) if i in comps['rotation_quaternion'] else (1 if i == 0 else 0) for i in range(4)]); q.normalize()
                pb.rotation_quaternion = q
            if 'location' in comps:
                pb.location = [comps['location'][i].evaluate(f) if i in comps['location'] else 0 for i in range(3)]
        bpy.context.view_layer.update()
        fp = [arm.matrix_world @ arm.pose.bones[b].head for b in FEET]
        hp = [arm.matrix_world @ arm.pose.bones[b].head for b in HANDS]
        hip = (fp[0] + fp[1]) / 2
        hipb = arm.matrix_world @ arm.pose.bones[arm.pose.bones[FEET[0]].parent.parent.parent.name].head
        if h0 is None: h0 = hipb.copy()
        lo_z = min(p.z for p in fp)
        print(f'{t:5.1f} | {fp[0].z - lo_z:5.2f} {fp[1].z - lo_z:5.2f} | {hp[0].z:5.2f} {hp[1].z:5.2f} | {hipb.x - h0.x:5.2f} {hipb.y - h0.y:5.2f} {hipb.z:5.2f}')
        t += 0.2
