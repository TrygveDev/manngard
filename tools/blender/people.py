# Rocketbox (MIT) people + walk/run/idle clips -> one GLB per person.
import bpy, sys, glob, os
a = sys.argv[sys.argv.index('--')+1:]; RAW, OUT, NAME, PREV = a[0], a[1], a[2], (a[3] if len(a) > 3 else None)
bpy.ops.wm.read_factory_settings(use_empty=True)
def fbx(p):
    b = set(bpy.data.objects); act = set(bpy.data.actions); bpy.ops.import_scene.fbx(filepath=p); return [o for o in bpy.data.objects if o not in b], [x for x in bpy.data.actions if x not in act]
objs, _ = fbx(f'{RAW}/avatars/{NAME}/{NAME}.fbx'); arm = [o for o in objs if o.type == 'ARMATURE'][0]; arm.name = 'Rig'
for x in list(bpy.data.actions): bpy.data.actions.remove(x)
for o in objs: print(NAME, o.type, o.name, [m.name for m in getattr(o.data, 'materials', []) if m] if o.type == 'MESH' else len(o.data.bones) if o.type == 'ARMATURE' else '', [round(x, 3) for x in o.scale])
print([b.name for b in arm.data.bones][:70])
D = f'{RAW}/avatars/{NAME}/'
for m in {m for o in objs if o.type == 'MESH' for m in o.data.materials if m}:
    part = 'head' if 'head' in m.name.lower() else 'opacity' if 'opacity' in m.name.lower() else 'body'
    f = glob.glob(D+f'*_{part}_color.tga'); nt = m.node_tree; nt.nodes.clear(); out = nt.nodes.new('ShaderNodeOutputMaterial'); b = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(b.outputs[0], out.inputs[0]); b.inputs['Roughness'].default_value = .62 if part == 'head' else .88; m.name = part
    if f:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f[0]); nt.links.new(t.outputs[0], b.inputs['Base Color'])
        if part == 'opacity': nt.links.new(t.outputs[1], b.inputs['Alpha'])
    n = glob.glob(D+f'*_{part}_normal.tga')
    if n: t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(n[0]); t.image.colorspace_settings.name = 'Non-Color'; k = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(t.outputs[0], k.inputs[1]); nt.links.new(k.outputs[0], b.inputs['Normal'])
# The clips and the people have different neutral poses, so copy each joint's real direction per frame instead of raw curves.
from mathutils import Matrix, Vector, Quaternion
CL = {'idle': ('m_idle_breathe_01', 2), 'walk': ('m_walk_neutral_01', 1), 'run': ('m_run_neutral_01', 1), 'crouch': ('m_crouch_idle', 4)}
if 'Child' in NAME: CL.pop('run')
bpy.context.view_layer.update(); rename = [b for b in arm.data.bones if b.name.startswith('Bip02')]
for b in rename: b.name = b.name.replace('Bip02', 'Bip01')
AW = arm.matrix_world.copy(); AR = AW.to_quaternion(); AI = AW.inverted(); bones = [b for b in arm.data.bones]; order = sorted(bones, key=lambda b: len(b.parent_recursive)); rest = {b.name: b.matrix_local.copy() for b in bones}
hip0 = (AW @ rest['Bip01 Pelvis']).translation.z; arm.animation_data_create(); fps = bpy.context.scene.render.fps
for pb in arm.pose.bones: pb.rotation_mode = 'QUATERNION'
for k, (f, step) in CL.items():
    o, acts = fbx(f'{RAW}/anims/{f}.fbx'); src = [x for x in o if x.type == 'ARMATURE'][0]; A = src.animation_data.action; f0, f1 = [round(x) for x in A.frame_range]; sc = bpy.context.scene; frames = []
    for fr in range(f0, f1 + 1, step):
        sc.frame_set(fr); bpy.context.view_layer.update(); W = src.matrix_world; frames.append((fr, {pb.name: (W @ pb.matrix).to_quaternion() for pb in src.pose.bones}, (W @ src.pose.bones['Bip01 Pelvis'].matrix).translation.copy()))
    if k == 'idle': ratio = hip0 / frames[0][2].z
    a, z = frames[0][2], frames[-1][2]; act = bpy.data.actions.new('T_' + k); arm.animation_data.action = act; n = len(frames)
    print(NAME, k, 'frames', n, 'hip', round(a.z, 3), 'ratio', round(ratio, 3), 'drift', [round(x, 2) for x in (z - a)])
    for i, (fr, rot, hip) in enumerate(frames):
        P = {}; d = a.lerp(z, i / (n - 1)); t = 1 + (fr - f0)
        for b in order:
            base = P[b.parent.name] @ rest[b.parent.name].inverted() @ rest[b.name] if b.parent else rest[b.name]; loc = base.translation.copy(); q = (AR.inverted() @ rot[b.name]) if b.name in rot else base.to_quaternion()
            if b.name == 'Bip01 Pelvis': r0 = (AW @ rest[b.name]).translation; loc = AI @ Vector((r0.x + (hip.x - d.x) * ratio, r0.y + (hip.y - d.y) * ratio, hip.z * ratio))
            M = Matrix.Translation(loc) @ q.to_matrix().to_4x4(); P[b.name] = M; B = base.inverted() @ M; pb = arm.pose.bones[b.name]; qn = B.to_quaternion()
            if i and pb.rotation_quaternion.dot(qn) < 0: qn.negate()
            pb.rotation_quaternion = qn; pb.keyframe_insert('rotation_quaternion', frame=t)
            if b.name == 'Bip01 Pelvis': pb.location = B.translation; pb.keyframe_insert('location', frame=t)
    arm.animation_data.action = None; sl = act.slots[0]
    for x in o: bpy.data.objects.remove(x)
    bpy.data.actions.remove(A); tr = arm.animation_data.nla_tracks.new(); tr.name = k; s = tr.strips.new(k, 1, act); s.action_slot = sl; tr.mute = True
if PREV:
    from math import radians
    sc = bpy.context.scene; cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; h = hip0 * 1.05; cam.location = (h * 1.6, -h * 3.6, h * 1.1); cam.rotation_euler = (Vector((0, 0, h)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); sun.data.energy = 4; sun.rotation_euler = (.8, .3, .4); sc.collection.objects.link(sun)
    sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.color_type = 'TEXTURE'; sc.render.resolution_x = 300; sc.render.resolution_y = 420
    for tr in arm.animation_data.nla_tracks:
        for u in arm.animation_data.nla_tracks: u.mute = u != tr
        sc.frame_set(9); sc.render.filepath = f'{PREV}/{NAME}_{tr.name}.png'; bpy.ops.render.render(write_still=True)
    for u in arm.animation_data.nla_tracks: u.mute = True
    bpy.data.objects.remove(cam); bpy.data.objects.remove(sun)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=True, export_animation_mode='NLA_TRACKS', export_yup=True, export_morph=False, export_optimize_animation_size=True)
