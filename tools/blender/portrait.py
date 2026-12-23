# Renders the photo used on the missing-person notice from the in-game child model.
import bpy, sys, math
from mathutils import Vector
a = sys.argv[sys.argv.index('--')+1:]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=a[0]); sc = bpy.context.scene
arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]; b = [x for x in arm.pose.bones if x.name.endswith('Head')][0]; bpy.context.view_layer.update(); h = arm.matrix_world @ b.head; print('head', h, [x.name for x in arm.pose.bones][:6])
def add(n, d, loc, tgt): o = bpy.data.objects.new(n, d); o.location = loc; o.rotation_euler = (Vector(tgt)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o); return o
c = bpy.data.cameras.new('c'); c.lens = 62; c.dof.use_dof = True; c.dof.focus_distance = 1.25; c.dof.aperture_fstop = 2.8; t = h+Vector((0, 0, .03)); sc.camera = add('c', c, t+Vector((.22, -1.25, .05)), t)
k = bpy.data.lights.new('k', 'AREA'); k.energy = 42; k.size = 1.6; add('k', k, h+Vector((1.1, -1.6, .9)), h); f = bpy.data.lights.new('f', 'AREA'); f.energy = 14; f.size = 2.5; add('f', f, h+Vector((-1.8, -1.0, .2)), h)
bpy.ops.mesh.primitive_plane_add(size=12, location=h+Vector((0, 3.5, 0)), rotation=(math.pi/2, 0, 0)); m = bpy.data.materials.new('bg'); m.use_nodes = True; [n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'][0].inputs[0].default_value = (.13, .19, .16, 1); bpy.context.object.data.materials.append(m)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.35, .4, .45, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .5
sc.render.engine = 'CYCLES'; sc.cycles.samples = 64; sc.cycles.use_denoising = True; p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices(); [setattr(d, 'use', d.type == 'OPTIX') for d in p.devices]; sc.cycles.device = 'GPU'; sc.render.resolution_x = sc.render.resolution_y = 768; sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = a[1]; sc.view_settings.look = 'AgX - Medium High Contrast'; bpy.ops.render.render(write_still=True)
