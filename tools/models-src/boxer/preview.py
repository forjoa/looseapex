import bpy,math,sys
from mathutils import Vector
def shoot(path,views,res=(900,560),samples=24):
    sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=samples;sc.cycles.use_denoising=True;sc.render.resolution_x,sc.render.resolution_y=res;sc.view_settings.view_transform='AgX'
    w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;nt=w.node_tree;sky=nt.nodes.new('ShaderNodeTexGradient');tc=nt.nodes.new('ShaderNodeTexCoord');mp=nt.nodes.new('ShaderNodeMapping');r=nt.nodes.new('ShaderNodeValToRGB')
    mp.inputs['Rotation'].default_value=(0,math.radians(90),0);nt.links.new(tc.outputs['Generated'],mp.inputs[0]);nt.links.new(mp.outputs[0],sky.inputs[0]);nt.links.new(sky.outputs[0],r.inputs[0]);nt.links.new(r.outputs[0],nt.nodes['Background'].inputs[0])
    e=r.color_ramp.elements;e[0].position=.40;e[0].color=(.12,.11,.10,1);e[1].position=.75;e[1].color=(.35,.5,.8,1);m=e.new(.50);m.color=(.95,.85,.75,1);m=e.new(.47);m.color=(.2,.19,.18,1)
    l=bpy.data.lights.new('s','SUN');l.energy=3;l.angle=.05;o=bpy.data.objects.new('s',l);o.rotation_euler=(math.radians(50),0,math.radians(140));sc.collection.objects.link(o)
    bpy.ops.mesh.primitive_plane_add(size=60);g=bpy.context.object;g.location.z=GROUND;gm=bpy.data.materials.new('g');gm.use_nodes=True;gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.22,.21,.2,1);g.data.materials.append(gm)
    c=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',c);sc.collection.objects.link(co);sc.camera=co
    for n,(p,t,f) in views.items():
        co.location=p;co.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler();c.lens=f;sc.render.filepath=f'{path}-{n}.png';bpy.ops.render.render(write_still=True)
GROUND=0
