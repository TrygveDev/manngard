# Reduces scanned props to game budgets, recentres them, exports one GLB.
import bpy, sys
from mathutils import Vector
a = sys.argv[sys.argv.index('--')+1:]; RAW, OUT = a[0], a[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
CFG = { 'tree_stump_01': 6000, 'tree_stump_02': 6000, 'dead_tree_trunk': 5000, 'dead_tree_trunk_02': 9000, 'pine_roots': 5000, 'root_cluster_01': 16000, 'dry_branches_medium_01': 1400, 'bark_debris_01': 420, 'rock_moss_set_01': 2600, 'rock_moss_set_02': 2200, 'boulder_01': 5000, 'fern_02': 99999, 'shrub_02': 99999, 'grass_medium_01': 1500, 'grass_medium_02': 1800, 'portable_searchlight': 9000, 'rubber_boots': 5000, 'rubber_duck_toy': 5000, 'small_plastic_torch': 5000, 'dirty_football': 5000, 'vintage_flashlight': 5000, 'outdoor_table_chair_set_01': 4000 }
SKIP = ('grass_medium_01_tiny', 'grass_medium_01_large', 'rubber_boots_dirt_r', 'rubber_boots_r', 'rubber_boots_l')
ALPHA = {'fern_02': 'fern', 'shrub_02': 'shrub', 'grass_medium_01': 'grass1', 'grass_medium_02': 'grass2'}
for name, tris in CFG.items():
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{RAW}/models/{name}/{name}.gltf')
    for o in [o for o in bpy.data.objects if o not in before]:
        if o.type != 'MESH' or o.name.startswith(SKIP): bpy.data.objects.remove(o); continue
        bpy.context.view_layer.objects.active = o; o.select_set(True)
        n = sum(len(p.vertices)-2 for p in o.data.polygons)
        if n > tris:
            w = o.modifiers.new('w', 'WELD'); w.merge_threshold = 1e-5
            m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris/n
            me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me
        me = o.data; me.transform(o.matrix_world); o.parent = None; o.matrix_world.identity()
        lo = Vector([min(v.co[i] for v in me.vertices) for i in range(3)]); hi = Vector([max(v.co[i] for v in me.vertices) for i in range(3)]); c = (lo+hi)/2; me.transform(__import__('mathutils').Matrix.Translation((-c.x, -c.y, -lo.z)))
        o.select_set(False); print(o.name, n, '->', sum(len(p.vertices)-2 for p in me.polygons), [round(x, 2) for x in (hi-lo)])
    if name in ALPHA:
        for m in bpy.data.materials:
            if m.name.startswith(name):
                nt = m.node_tree; b = [n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'][0]; t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{RAW}/{ALPHA[name]}_rgba.png')
                for i in ('Base Color', 'Alpha'):
                    for l in list(b.inputs[i].links): nt.links.remove(l)
                nt.links.new(t.outputs[0], b.inputs['Base Color']); nt.links.new(t.outputs[1], b.inputs['Alpha'])
for o in list(bpy.data.objects):
    if o.type != 'MESH': bpy.data.objects.remove(o)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True)
