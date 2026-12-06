"""Build the posed clay figure for Redbox. Run in Blender's background Python.

figure-cage.npz contains the HM08 body quads, shaped joint centers and normalized
skin weights from MakeHuman Community. Source assets (CC0, including the rig):
https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data
3dobjs/base.obj, rigs/default{.mhskel,_weights.mhw}, and macrodetails targets
caucasian-male-young (1.0), universal-male-young-maxmuscle-averageweight (0.42).
Only the skin is kept. Modeling helpers are excluded from the control cage.
"""
import argparse
import math
import sys
from pathlib import Path

import bpy
import bmesh
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree

PROJECT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--preview')
parser.add_argument('--bare', action='store_true')
args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
bpy.ops.wm.read_factory_settings(use_empty=True)


def xyz(x, y, z):
    return (x, -z, y)


def material(name, color, roughness):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = roughness
    return mat


def unit(v):
    return v / np.linalg.norm(v)


def frame(direction, across):
    axis = unit(direction)
    tangent = unit(across - axis * np.dot(across, axis))
    return np.column_stack((axis, tangent, np.cross(axis, tangent)))


def rotation(axis, degrees):
    return np.array(Quaternion(Vector(axis), math.radians(degrees)).to_matrix())


def aim(source, destination):
    return np.array(Vector(source).rotation_difference(Vector(destination)).to_matrix())


with np.load(PROJECT / 'tools' / 'figure-cage.npz', allow_pickle=False) as cage:
    points, quads = cage['points'], cage['quads']
    names = list(cage['bones'])
    joints = dict(zip(names, cage['joints']))
    parents = {n: names[i] if i >= 0 else None for n, i in zip(names, cage['parents'])}
    weights = cage['weights']

# Relax the nipple tips into the chest surface symmetrically before posing.
# This preserves the pectoral volume while removing small pointed protrusions.
neighbors = [set() for _ in points]
for face in quads:
    for a,b in zip(face,np.roll(face,-1)):
        neighbors[a].add(int(b))
        neighbors[b].add(int(a))
chest_mask = np.exp(-((np.abs(points[:,0])-.86)/.40)**4
                    -((points[:,1]-5.08)/.51)**4)
chest_mask *= np.clip((points[:,2]-.30)/.57,0,1)
region = np.flatnonzero(chest_mask > .002)
for iteration in range(14):
    depth = points[:,2].copy()
    for vertex in region:
        adjacent = list(neighbors[vertex])
        if adjacent:
            points[vertex,2] += .36*chest_mask[vertex]*(depth[adjacent].mean()-depth[vertex])

# Fit the pectoral surface across each areola so the tip follows its chest plane.
for side_sign in (-1,1):
    u=(points[:,0]*side_sign-1.40)/.38
    v=(points[:,1]-4.78)/.38
    radius=np.sqrt(u*u+v*v)
    front_region=points[:,2]>.85
    rim=(radius>1.0)&(radius<1.65)&front_region
    basis=np.column_stack((np.ones(len(points)),u,v,u*u,u*v,v*v))
    fit=np.linalg.lstsq(basis[rim],points[rim,2],rcond=None)[0]
    blend=np.clip((1-radius)/.38,0,1)
    blend=blend*blend*(3-2*blend)*front_region
    subtle_tip=.012*np.exp(-(radius/.16)**2)
    points[:,2]+=blend*(basis@fit+subtle_tip-points[:,2])

# Work in the rest pose so each volume follows the skin when the arms come down.
# The clavicle and scapula turn into the shoulder on opposite sides of the chest.
x, y, z = points.T.copy()
side = np.abs(x)
def bell(value, center, width):
    return np.exp(-((value-center)/width)**2)

chest = bell(y, 5.1, 1.32)
front = np.clip((z-.25)/.8, 0, 1)
back = np.clip((.12-z)/.64, 0, 1)
pectoral = .12*bell(side,.89,.76)*bell(y,5.20+.08*side,.59)
lower_edge = -.052*bell(side,.86,.75)*bell(y,4.63+.18*(side-.65)**2,.19)
clavicle = .074*bell(side,.89,.75)*bell(y,6.09+.18*side,.13)
sternum = .035*bell(x,0,.21)*bell(y,5.22,.81)
rectus = .084*bell(side,.36,.33)*sum(bell(y,level,.31) for level in (4.11,3.54,2.95))
scapula = .16*bell(side,.97+.13*(y-5.3),.47)*bell(y,5.46,.65)
lats = .12*bell(side,1.22+.19*(y-4.3),.53)*bell(y,4.52,.96)
lumbar = .085*bell(side,.35,.23)*bell(y,3.35,1.24)
spine = .066*bell(x,0,.16)*bell(y,4.61,1.36)
points[:,2] += front*(pectoral + lower_edge + clavicle + rectus - sternum) - back*(scapula+lats+lumbar-spine)
points[:,0] += .025*x*chest
# Taper the flank into the waist, retaining the breadth of the pelvis.
points[:,0] *= 1 - .043*bell(y,3.05,.86)*bell(side,1.30,.58)
points[:,2] += front*(.050*bell(side,.28,.46)*bell(y,2.52,.62)
                      -.046*bell(x,0,.13)*bell(y,2.85,.13))
points[:,2] -= .075*back*bell(side,.71,.47)*bell(y,.60,.77)
# Give the brow and malar planes enough depth to read through the coloured glass.
brow = .034*bell(side,.31,.25)*bell(y,8.39-.10*side,.084)
cheek = .026*bell(side,.43,.28)*bell(y,7.99+.12*side,.13)
points[:,2] += np.clip((z-.82)/.45,0,1)*(brow+cheek)
# Narrow the lid opening under the supraorbital ridge. Keep the globe at
# its anatomical centre and shape the surrounding upper lid and cheek.
socket = bell(side,.29,.205)*bell(y,8.22,.19)*np.clip((z-1.19)/.23,0,1)
points[:,1] -= .27*socket*(y-8.22)
points[:,2] += front*(.040*bell(side,.31,.25)*bell(y,8.39-.08*side,.105)
                      -.018*bell(side,.31,.25)*bell(y,8.22,.09)
                      +.045*bell(side,.49,.30)*bell(y,7.99,.18))
# Softer anonymous face: ease the nasal tip and fill the transition around the mouth.
face_front=np.clip((z-.82)/.45,0,1)
points[:,2] += face_front*(-.075*bell(x,0,.19)*bell(y,8.10,.23)
                          +.035*bell(x,0,.31)*bell(y,7.77,.16))
points[:,1] += .080*face_front*bell(x,0,.40)*bell(y,7.43,.17)
# Shape the alae, philtrum and mental fold without sharpening the mouth seam.
lip_zone = bell(y,7.61,.21)*face_front
points[:,0] -= .082*x*bell(x,0,.49)*lip_zone
points[:,1] += (.030*bell(side,.37,.13)-.035*bell(x,0,.24))*lip_zone
points[:,2] += face_front*(.062*bell(x,0,.30)*bell(y,7.65,.095)
                         +.054*bell(x,0,.30)*bell(y,7.49,.082)
                         -.050*bell(x,0,.30)*bell(y,7.37,.074)
                         +.043*bell(side,.15,.13)*bell(y,7.99,.105)
                         -.032*bell(side,.24+.26*(7.95-y),.068)*bell(y,7.78,.23))
for suffix in ('L','R'):
    for start,end,prefix,factor in [('upperarm01','lowerarm01','upperarm',.14),
                                     ('lowerarm01','wrist','lowerarm',.13)]:
        origin = joints[start+'.'+suffix]
        axis = joints[end+'.'+suffix]-origin
        distance = np.clip(((points-origin)@axis)/np.dot(axis,axis),0,1)
        radial = points-origin-distance[:,None]*axis
        influence = weights[:,[i for i,n in enumerate(names) if n.startswith(prefix) and n.endswith(suffix)]].sum(axis=1)
        points += radial*(factor*bell(distance,.34,.47)*influence)[:,None]

for pivot in joints.values():
    pivot[0] *= 1 + .025*bell(pivot[1],5.1,1.32)

# Rotations in the figure's rest coordinate system. Descendants inherit the
# posed parent pivot, so the wrist, finger and ankle landmarks stay attached.
rotations = {}
for suffix, side in [('L', 1), ('R', -1)]:
    def bone(name):
        return name + '.' + suffix

    def joint(name):
        return joints[bone(name)]

    shoulder = joint('upperarm01')
    elbow = joint('lowerarm01')
    wrist = joint('wrist')
    # Bind in the opening pose. The slight forward bend keeps an elbow plane
    # even with the arm nearly extended.
    arm = unit(np.array([side*.71, -.70, -.055]))
    forearm = unit(np.array([side*.83, -.54, .15]))
    upper = aim(elbow-shoulder, arm)
    rotations[bone('upperarm01')] = upper
    knuckles = (joint('finger2-1') + joint('finger5-1')) / 2
    across = joint('finger2-1')-joint('finger5-1')
    palm = frame(knuckles-wrist, across)
    open_hand = frame(np.array([side*.79, -.61, .075]), np.array([side*.61, .79, .08]))
    hand = open_hand @ palm.T
    # Spread the change of roll down the forearm while keeping its endpoints.
    lower = aim(upper @ (wrist-elbow), forearm) @ upper
    distal = frame(forearm, hand @ across) @ frame(wrist-elbow, across).T
    rotations[bone('lowerarm01')] = np.array(Matrix(lower).to_quaternion().slerp(Matrix(distal).to_quaternion(), .23).to_matrix())
    rotations[bone('lowerarm02')] = np.array(Matrix(lower).to_quaternion().slerp(Matrix(distal).to_quaternion(), .74).to_matrix())
    rotations[bone('wrist')] = hand

    for finger, spread in zip(range(2, 6), (.15,.035,-.095,-.23)):
        for segment in range(1,4):
            previous = joint(f'finger{finger}-{min(segment,2)}')
            following = joint(f'finger{finger}-{min(segment+1,3)}')
            direction = open_hand[:,0] + spread*open_hand[:,1]
            direction += np.array([0,0,.045*(segment-1)])
            rotation_to_finger = aim(hand @ (following-previous), direction)
            rotations[bone(f'finger{finger}-{segment}')] = rotation_to_finger @ hand

    rotations[bone('upperleg01')] = rotation((0,0,1), -side*4.5)
    rotations[bone('lowerleg01')] = rotation((1,0,0), 2 if side == 1 else 0) @ rotation((0,0,1), -side*7)
    rotations[bone('foot')] = rotation((0,1,0), side*6)


transforms = {}


def pose_bone(name):
    if name not in transforms:
        parent = parents[name]
        r, t = pose_bone(parent) if parent else (np.eye(3), np.zeros(3))
        pivot = joints[name]
        orientation = rotations.get(name, r)
        transforms[name] = orientation, r @ pivot + t - orientation @ pivot
    return transforms[name]


# Blend rigid transforms on the cage before subdivision. Linear matrix blending
# pinches the deltoid and collapses the forearm when the palm turns forward.
def product(a, b):
    vector = a[..., :3]*b[..., 3:] + b[..., :3]*a[..., 3:] + np.cross(a[..., :3], b[..., :3])
    scalar = a[..., 3]*b[..., 3] - np.sum(a[..., :3]*b[..., :3], axis=-1)
    return np.concatenate((vector, scalar[..., None]), axis=-1)

real, dual = [], []
for name in names:
    r,t = pose_bone(name)
    q = np.roll(np.array(Matrix(r).to_quaternion()), -1)
    real.append(q)
    dual.append(.5*product(np.r_[t,0], q))
real, dual = np.array(real), np.array(dual)
signed = weights*np.where(real[weights.argmax(axis=1)]@real.T < 0,-1,1)
q, d = signed@real, signed@dual
length = np.linalg.norm(q,axis=1,keepdims=True)
q, d = q/length, d/length
posed = points + 2*np.cross(q[:,:3],np.cross(q[:,:3],points)+q[:,3:]*points)
posed += 2*product(d,q*np.array([-1,-1,-1,1]))[:,:3]

def proportion(v, rest):
    shaped = v.copy()
    # Shorten the neck and tilt the trapezius gently down toward the shoulder.
    neck = np.clip((7.35-rest[...,1])/.92,0,1)
    neck = neck*neck*(3-2*neck)
    shaped[...,1] -= .18*neck
    shaped[...,0] *= 1+.040*bell(rest[...,1],8.96,.45)+.042*bell(rest[...,1],7.64,.28)
    return shaped

posed = proportion(posed, points)
sys.dont_write_bytecode = True
sys.path.insert(0,str(PROJECT/'tools'))
from reference_fit import ReferenceFit
arm_columns = [i for i,n in enumerate(names) if any(k in n for k in ('arm','finger','metacarpal','wrist'))]
reference = ReferenceFit(posed,quads,weights[:,arm_columns].sum(axis=1))
posed = reference.facing(reference.fit(posed))

# Fit the skull as a rigid volume inside the acrylic, including the chin and
# the occiput. Use the rest pose to identify the relevant control vertices.
center = points[quads].mean(axis=1)
head_faces = center[:, 1] > 7.52 - .47 * (center[:, 2] - .4)
head_vertices = np.unique(quads[head_faces])
orientation = np.eye(3)
posed = posed @ orientation.T
head = posed[head_vertices]
lo, hi = head.min(axis=0), head.max(axis=0)
scale = min(np.array([1.13, 1.21, 1.13]) / (hi - lo))
offset = np.array([-.15, 2.706, -.028]) - (lo+hi)*.5*scale


def world(vertices):
    return vertices*scale + offset


def mesh_object(name, coords, faces):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([xyz(*v) for v in coords], [], faces)
    mesh.polygons.foreach_set('use_smooth', np.ones(len(faces), dtype=bool))
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


clay = material('Warm grey clay', (.322, .279, .263), .81)
clay.use_backface_culling = True
portrait = clay.copy()
portrait.name = 'Portrait clay'
body = mesh_object('Bust • continuous clay figure', world(posed), quads.tolist())
body.data.materials.append(clay)
body.data.materials.append(portrait)
# Keep the original cage skin weights through subdivision and decimation.
# Surface-nearest transfer can cross between adjacent fingers.
for column,name in enumerate(names):
    vertex_group = body.vertex_groups.new(name=name)
    for vertex in np.flatnonzero(weights[:,column] > .00001):
        vertex_group.add([int(vertex)],float(weights[vertex,column]),'REPLACE')

surface = body.modifiers.new('Sculpt surface', 'SUBSURF')
surface.levels = surface.render_levels = 2
bpy.context.view_layer.objects.active = body
bpy.ops.object.modifier_apply(modifier=surface.name)
# Keep the subdivided silhouette and retain detail where curvature changes.
reduce = body.modifiers.new('Browser mesh', 'DECIMATE')
reduce.ratio = .34
bpy.ops.object.modifier_apply(modifier=reduce.name)

# Cut an exact shared edge beneath the mandible. Both materials keep the same
# vertex normals. The optical pass can isolate the head without showing the
# rectangular steps of the underlying quad rows around the nape.
r, t = transforms['head']
plane_origin = world(reference.facing(reference.fit(r @ np.array([0, 7.52, .4]) + t)))
plane_point = Vector(xyz(*plane_origin))
plane_normal = Vector(xyz(*(orientation @ r @ unit(np.array([0, 1, .47])))))
bm = bmesh.new()
bm.from_mesh(body.data)
bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces],
                       dist=.000001, plane_co=plane_point, plane_no=plane_normal)
for face in bm.faces:
    face.material_index = int((face.calc_center_median()-plane_point).dot(plane_normal) > 0)
bm.to_mesh(body.data)
bm.free()
body.data.update()

# Bake local occlusion into the clay in object space. Sample a cosine-weighted
# hemisphere at every vertex so cavities keep their definition all around the orbit.
tree = BVHTree.FromObject(body, bpy.context.evaluated_depsgraph_get())
directions = []
for sample in range(24):
    radius = math.sqrt((sample+.5)/24)
    angle = sample*math.pi*(3-math.sqrt(5))
    directions.append((radius*math.cos(angle), radius*math.sin(angle), math.sqrt(1-radius**2)))
tones = np.ones((len(body.data.vertices),4), dtype=np.float32)
for vertex in body.data.vertices:
    normal = vertex.normal
    along = normal.orthogonal().normalized()
    across = normal.cross(along)
    origin = vertex.co + normal*.0015
    shade = 0
    for dx, dy, dz in directions:
        _, _, _, distance = tree.ray_cast(origin, along*dx + across*dy + normal*dz, .46)
        if distance is not None:
            shade += (1-distance/.46)**2
    tones[vertex.index,:3] = np.asarray(clay.diffuse_color[:3]) * (1-.66*shade/len(directions))
coords = np.array([v.co[:] for v in body.data.vertices])
normals = np.array([v.normal[:] for v in body.data.vertices])
canonical = reference.facing((coords[:,[0,2,1]]*[1,1,-1]-offset)/scale,inverse=True)
tones[:,:3] *= reference.pigment(canonical,normals[:,[0,2,1]]*[1,1,-1])[:,None]
pigment = body.data.color_attributes.new('Clay pigment', 'BYTE_COLOR', 'POINT')
pigment.data.foreach_set('color', tones.ravel())
for mat in (clay, portrait):
    color = mat.node_tree.nodes.new('ShaderNodeVertexColor')
    color.layer_name = pigment.name
    mat.node_tree.links.new(color.outputs['Color'], mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'])

# Model the eye as a single clay inlay behind each lid. All bands share rings
# and normals, giving a rounded eye in profile as well as a readable gaze.
sclera = material('Eye stone', (.152,.136,.128), .78)
iris = material('Iris clay', (.082,.069,.061), .79)
pupil = material('Pupil clay', (.031,.026,.023), .8)
for suffix in ('L', 'R'):
    name = 'eye.' + suffix
    r, t = transforms[name]
    eye_center = joints[name]
    angles = np.r_[0, .084, .164, .25, .35, .425, np.linspace(.47, math.pi-.08, 34), math.pi]
    eye_points = []
    eye_faces = []
    bands = []
    count = 64
    for ring, theta in enumerate(angles):
        pole = ring == 0 or ring == len(angles)-1
        for i in range(1 if pole else count):
            a = math.tau*i/count
            eye_points.append([.151*math.sin(theta)*math.cos(a), .144*math.sin(theta)*math.sin(a),
                               .161*math.cos(theta)])
        if ring == 0:
            continue
        for i in range(count):
            j = (i+1) % count
            prev = 1 + (ring-2)*count
            curr = prev+count
            if ring == 1:
                face = (0, curr+i, curr+j)
            elif pole:
                face = (prev+i, curr, prev+j)
            else:
                face = (prev+i, curr+i, curr+j, prev+j)
            eye_faces.append(face)
            bands.append(2 if theta <= .164 else 1 if theta <= .425 else 0)
    coords = ((np.asarray(eye_points)+eye_center) @ r.T + t) @ orientation.T
    eye = mesh_object('Eye aperture ' + suffix, world(reference.facing(reference.fit(proportion(coords, coords)))), eye_faces)
    for tone in (sclera, iris, pupil):
        eye.data.materials.append(tone)
    eye.data.polygons.foreach_set('material_index', np.asarray(bands, dtype=np.int32))


# Bind the posed control cage to a rest skeleton for the browser gestures.
# Interpolate original skin weights in surface space, preserving individual fingers.
rig_points = {}
for name in names:
    r,t = transforms[name]
    position = proportion(r @ joints[name]+t, joints[name])
    rig_points[name] = Vector(xyz(*world(reference.facing(reference.fit(position)))))
armature = bpy.data.armatures.new('Figure gesture skeleton')
rig = bpy.data.objects.new('Figure gestures',armature)
bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
rig.select_set(True)
body.select_set(False)
bpy.ops.object.mode_set(mode='EDIT')
for name in names:
    bone = armature.edit_bones.new(name)
    bone.head = rig_points[name]
    children = [child for child in names if parents[child] == name]
    tail = rig_points[children[0]] if children else bone.head+Vector((0,0,.045))
    bone.tail = tail if (tail-bone.head).length > .001 else bone.head+Vector((0,0,.045))
for name in names:
    if parents[name]:
        armature.edit_bones[name].parent = armature.edit_bones[parents[name]]
bpy.ops.object.mode_set(mode='OBJECT')
modifier = body.modifiers.new('Gesture skin','ARMATURE')
modifier.object = rig
body.parent = rig
rig['joints'] = {name: list(point) for name,point in rig_points.items()}

bpy.ops.export_scene.gltf(filepath=str(PROJECT / 'assets' / 'bust.glb'), export_format='GLB',
                         export_texcoords=False, export_materials='EXPORT')

if args.preview:
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 10
    scene.cycles.use_denoising = True
    scene.world = bpy.data.worlds.new('Studio')
    scene.world.use_nodes = True
    nodes = scene.world.node_tree.nodes
    ambient = nodes.get('Background')
    ambient.inputs['Color'].default_value = (.71,.67,.65,1)
    ambient.inputs['Strength'].default_value = .34
    white = nodes.new('ShaderNodeBackground')
    white.inputs[0].default_value = (1,1,1,1)
    white.inputs[1].default_value = 2
    mix = nodes.new('ShaderNodeMixShader')
    rays = nodes.new('ShaderNodeLightPath')
    links = scene.world.node_tree.links
    links.new(rays.outputs['Is Camera Ray'],mix.inputs[0])
    links.new(ambient.outputs[0],mix.inputs[1])
    links.new(white.outputs[0],mix.inputs[2])
    links.new(mix.outputs[0],nodes.get('World Output').inputs[0])
    def aim(obj, destination):
        obj.rotation_euler = (Vector(xyz(*destination)) - obj.location).to_track_quat('-Z','Y').to_euler()
    for name,position,energy,size in [('Key',(-3,6,4),350,4),('Fill',(3,3,4),100,4),('Rim',(2,4,-3),210,3)]:
        bpy.ops.object.light_add(type='AREA',location=xyz(*position))
        light=bpy.context.object
        light.name=name
        light.data.energy=energy
        light.data.shape='DISK'
        light.data.size=size
        aim(light,(0,1.6,0))
    bpy.ops.mesh.primitive_cube_add(size=1.17, location=xyz(-.15,2.706,-.028))
    box = bpy.context.object
    box.scale.z = 1.25 / 1.17
    bevel = box.modifiers.new('Rounded acrylic edges', 'BEVEL')
    bevel.width = .012
    bevel.segments = 4
    acrylic = material('Ruby acrylic', (.29,.006,.004), .3)
    nodes = acrylic.node_tree.nodes
    links = acrylic.node_tree.links
    mix = nodes.new('ShaderNodeMixShader')
    mix.inputs[0].default_value = .57
    links.new(nodes.new('ShaderNodeBsdfTransparent').outputs[0], mix.inputs[1])
    links.new(nodes.get('Principled BSDF').outputs[0], mix.inputs[2])
    links.new(mix.outputs[0], nodes.get('Material Output').inputs[0])
    box.data.materials.append(acrylic)
    box.hide_render = args.bare
    width, height = 780, 1130
    radius, azimuth, elevation = 13.0, .6252, .1914
    horizontal = radius * math.cos(elevation)
    camera_position = (-.15 + horizontal * math.sin(azimuth), 2.706 + radius * math.sin(elevation),
                       -.028 + horizontal * math.cos(azimuth))
    bpy.ops.object.camera_add(location=xyz(*camera_position))
    scene.camera=bpy.context.object
    aim(scene.camera,(-.15,2.706,-.028))
    scene.camera.data.sensor_fit='VERTICAL'
    scene.camera.data.shift_y = -.1312
    scene.camera.data.lens = scene.camera.data.sensor_height / (2 * math.tan(math.radians(20.3 / 2)))
    scene.render.resolution_x=width
    scene.render.resolution_y=height
    scene.render.resolution_percentage=100
    scene.render.filepath=args.preview
    bpy.ops.render.render(write_still=True)
