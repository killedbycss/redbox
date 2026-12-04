"""Build the Redbox bust from authored cross sections and sculpted volumes."""
import argparse
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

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

clay = material('Warm grey clay', (.355, .296, .274), .76)
lip_tone = material('Lip seam', (.144, .099, .087), .83)

def gaussian(x, center, width):
    return math.exp(-((x - center) / width) ** 2)

def profile_at(profile, y):
    i = next((i for i in range(len(profile) - 1) if y <= profile[i + 1][0]), len(profile) - 2)
    a, b = profile[i:i + 2]
    lo, hi = profile[max(0, i - 1)], profile[min(i + 2, len(profile) - 1)]
    dy = b[0] - a[0]
    t = (y - a[0]) / dy
    return tuple(
        (2*t**3 - 3*t*t + 1)*a[j] + (t**3 - 2*t*t + t)*dy*(b[j] - lo[j])/(b[0] - lo[0])
        + (-2*t**3 + 3*t*t)*b[j] + (t**3 - t*t)*dy*(hi[j] - a[j])/(hi[0] - a[0])
        for j in range(1, len(a))
    )

def loft(name, profile, sculpt, rings=132, sides=144, axis_x=lambda y: 0):
    verts = []
    for ring in range(rings + 1):
        y = profile[0][0] + (profile[-1][0] - profile[0][0]) * ring / rings
        width, depth, offset = profile_at(profile, y)
        for i in range(sides):
            angle = math.tau * i / sides
            x = width * math.cos(angle)
            front = math.sin(angle)
            z = offset + depth * front
            verts.append(xyz(x + axis_x(y), y, z + sculpt(x, y, front)))
    faces = [tuple(range(sides))]
    for ring in range(rings):
        for i in range(sides):
            a = ring * sides + i
            b = ring * sides + (i + 1) % sides
            faces.append((a, a + sides, b + sides, b))
    faces.append(tuple(reversed(range(rings * sides, (rings + 1) * sides))))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj

def weld(name, parts, voxel, iterations):
    bpy.ops.object.select_all(action='DESELECT')
    for part in parts:
        part.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    obj = bpy.context.object
    obj.name = name
    obj.data.remesh_voxel_size = voxel
    bpy.ops.object.voxel_remesh()
    smooth = obj.modifiers.new('Smooth sculpt surface', 'SMOOTH')
    smooth.factor = .9
    smooth.iterations = iterations
    bpy.ops.object.modifier_apply(modifier=smooth.name)
    decimate = obj.modifiers.new('Reduce triangles for the browser', 'DECIMATE')
    decimate.ratio = .55
    bpy.ops.object.modifier_apply(modifier=decimate.name)
    for face in obj.data.polygons:
        face.use_smooth = True
    obj.data.materials.clear()
    obj.data.materials.append(clay)
    return obj

torso_profile = [
    (-1.85,.13,.16,-.02),(-1.69,.54,.34,-.045),(-1.44,.78,.435,-.065),(-1.12,.79,.40,-.04),(-.76,.74,.34,-.014),(-.39,.72,.33,0),(.00,.70,.33,0),
    (.36,.73,.36,-.005),(.72,.79,.389,-.008),(1.04,.91,.416,-.017),
    (1.31,1.02,.429,-.030),(1.55,1.055,.395,-.048),(1.68,.978,.358,-.055),
    (1.81,.80,.312,-.063),(1.94,.52,.255,-.069),(2.055,.302,.239,-.077),
    (2.25,.253,.216,-.072),(2.42,.260,.224,-.054),(2.58,.24,.218,-.052),(2.68,.18,.16,-.040),
]

def torso_relief(x, y, facing):
    side = abs(x)
    pec_base = .114 * gaussian(side,.44,.42) * gaussian(y,1.43+.12*side,.32)
    lower_pec = .078 * gaussian(side,.49,.27) * gaussian(y,1.14+.62*(side-.46)**2,.16)
    pec_edge = -.045 * gaussian(side,.49,.35) * gaussian(y,1.00+.84*(side-.44)**2,.058)
    sternum = -.030 * gaussian(x,0,.085) * gaussian(y,1.33,.31)
    clavicle = .028 * gaussian(side,.41,.36) * gaussian(y,1.81-.07*side+.14*(side-.52)**2,.047)
    collar_notch = -.039 * gaussian(x,0,.10) * gaussian(y,1.88,.095)
    abs_shape = .026 * gaussian(side,.199,.193) * sum(gaussian(y, yy,.16) for yy in (.76,.46,.19))
    oblique = .038 * gaussian(side,.456+.30*(y-.5),.139) * gaussian(y,.70,.32)
    navel = -.034 * gaussian(x,0,.040) * gaussian(y,.055,.048)
    tendon_x = .105 + .39 * max(0, y-1.91)
    tendon = .052 * gaussian(side,tendon_x,.053) * gaussian(y,2.09,.25)
    throat = .018 * gaussian(x,0,.082) * gaussian(y,2.22,.12)
    pec_fold = -.055 * gaussian(side,.83,.123) * gaussian(y,1.28,.18)
    back = .041 * gaussian(side,.42,.22) * gaussian(y,1.43,.30)
    return max(0,facing)**1.5 * (
        pec_base + lower_pec + pec_edge + sternum + clavicle + collar_notch + abs_shape
        + oblique + navel + tendon + throat + pec_fold
    ) - max(0,-facing)**2 * back

body_parts = [loft('Torso profile', torso_profile, torso_relief)]
for side in (-1, 1):
    # A continuous section through the arm keeps the deltoid insertion and elbow tapered.
    arm_sections = [
        (-1.93,.035,.045,.12), (-1.75,.13,.14,.12), (-1.12,.16,.16,.14),
        (-.50,.195,.18,.15), (-.13,.217,.202,.14), (.17,.234,.210,.125),
        (.42,.210,.184,.102), (.55,.184,.174,.065), (.72,.202,.185,.043),
        (1.01,.226,.218,.014), (1.23,.257,.249,-.015), (1.42,.276,.283,-.042),
        (1.56,.253,.263,-.060), (1.67,.185,.212,-.068), (1.75,.045,.060,-.075),
    ]
    def arm_axis(y):
        return side * (1.34 - .18*y - .35*max(0, y-1.29)**1.25)

    def arm_relief(x, y, facing):
        biceps = .060*gaussian(y,.94,.36)*gaussian(side*x,-.02,.16)
        elbow = .035*gaussian(y,.51,.12)*gaussian(side*x,.06,.10)
        return max(0,facing)**1.4*biceps - max(0,-facing)**2*elbow

    arm = loft('Upper arm and forearm', arm_sections, arm_relief, 130, 72, axis_x=arm_axis)
    body_parts.append(arm)
    wrist_x = arm_axis(-1.74)
    def hand_volume(name, start, end, width, depth):
        a, b = (Vector(xyz(wrist_x+side*x,y,z)) for x,y,z in (start,end))
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, location=(a+b)/2)
        part = bpy.context.object
        part.name = name
        part.rotation_euler = (b-a).to_track_quat('Z','Y').to_euler()
        part.scale = (width,depth,(b-a).length/2+.024)
        body_parts.append(part)

    hand_volume('Palm', (0,-1.69,.12), (.035,-2.08,.14), .115,.162)
    for finger, length in enumerate((.24,.28,.26,.205)):
        z = .025 + finger*.071
        hand_volume('Finger', (.028,-2.012,z), (.004,-2.012-length,z+.008), .044,.044)
    hand_volume('Thumb', (-.032,-1.84,.21), (-.09,-2.06,.277), .054,.057)
    leg_sections = [
        (-5.96,.115,.165,.15),(-5.91,.163,.34,.19),(-5.80,.164,.36,.19),
        (-5.68,.140,.267,.095),(-5.51,.111,.14,-.045),(-5.30,.117,.134,-.048),
        (-4.96,.157,.174,-.072),(-4.62,.225,.236,-.095),(-4.36,.225,.212,-.063),
        (-4.12,.182,.165,-.022),(-3.91,.198,.213,.025),(-3.70,.209,.214,.027),
        (-3.39,.254,.274,.022),(-2.97,.319,.342,.015),(-2.45,.367,.394,-.012),
        (-1.97,.386,.40,-.044),(-1.59,.357,.355,-.070),(-1.35,.235,.229,-.068),
    ]
    def leg_axis(y):
        return side*(.411 + .031*max(0,-y-1.6))

    def leg_relief(x,y,front):
        patella = .032*gaussian(y,-3.91,.16)*gaussian(x,0,.12)
        quadriceps = .036*gaussian(y,-2.79,.54)*gaussian(side*x,.095,.16)
        return max(front,0)**2*(patella+quadriceps)

    body_parts.append(loft('Thigh, knee, calf and foot', leg_sections, leg_relief, 170, 80, axis_x=leg_axis))
body = weld('Bust • continuous shoulders and neck', body_parts, .014, 24)
body.rotation_euler.z = math.radians(-10)
body.scale = (1.16, 1.21, 1.20)
body.location = xyz(.015, -.64, -.03)

head_profile = [
    (-.484,.032,.060,.165),(-.459,.131,.129,.133),(-.408,.200,.198,.104),
    (-.340,.259,.253,.060),(-.25,.287,.287,.025),(-.16,.312,.304,.014),
    (-.05,.332,.321,-.006),(.05,.343,.336,-.023),(.16,.350,.331,-.031),
    (.235,.342,.317,-.041),(.325,.316,.294,-.041),(.407,.265,.250,-.050),
    (.466,.173,.173,-.063),(.499,.100,.102,-.069),(.512,.008,.008,-.072),
]

def face_relief(x, y, facing):
    xabs = abs(x)
    brow = .048 * gaussian(xabs,.138,.103) * gaussian(y,.053-.104*xabs,.043)
    socket = -.040 * gaussian(xabs,.139,.075) * gaussian(y,-.004-.095*xabs,.044)
    eyelid = .016 * gaussian(xabs,.142,.073) * gaussian(y,-.047,.021)
    cheek = .037 * gaussian(xabs,.218,.085) * gaussian(y,-.113+.24*(xabs-.18),.054)
    hollow = -.019 * gaussian(xabs,.222,.083) * gaussian(y,-.225,.070)
    bridge = .094 * gaussian(x,0,.053) * gaussian(y,-.101,.141)
    tip = .064 * gaussian(x,0,.051) * gaussian(y,-.174,.043)
    alae = .054 * gaussian(xabs,.055,.029) * gaussian(y,-.188,.025)
    nostril = -.035 * gaussian(xabs,.044,.026) * gaussian(y,-.203,.014)
    philtrum = -.013 * gaussian(x,0,.024) * gaussian(y,-.228,.031)
    mouth = -.013 * gaussian(x,0,.128) * gaussian(y,-.289 + .23*xabs,.011)
    upper_lip = .025 * gaussian(x,0,.108) * gaussian(y,-.265 + .13*xabs,.024)
    lower_lip = .025 * gaussian(x,0,.105) * gaussian(y,-.307 + .12*xabs,.024)
    chin = .052 * gaussian(x,0,.149) * gaussian(y,-.396,.063)
    jaw = .017 * gaussian(xabs,.187,.064) * gaussian(y,-.337,.049)
    return max(0,facing)**2 * (
        brow + socket + eyelid + cheek + hollow + bridge + tip + alae + nostril
        + philtrum + mouth + upper_lip + lower_lip + chin + jaw
    )

def front_z(x, y):
    width, depth, offset = profile_at(head_profile, y)
    facing = math.sqrt(1 - (x / width)**2)
    return offset + depth*facing + face_relief(x,y,facing)

head = loft('Head • cheekbones, jaw and facial planes', head_profile, face_relief, 186, 192)
head.data.materials.append(clay)
for face in head.data.polygons:
    face.use_smooth = True

def line(name, coords, thickness, tone):
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions = '3D'
    curve.bevel_depth = thickness
    curve.bevel_resolution = 2
    spline = curve.splines.new('POLY')
    spline.points.add(len(coords)-1)
    for p, (x,y,z) in zip(spline.points,coords):
        p.co = (*xyz(x,y,z),1)
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(tone)
    obj.parent = head

def detail_mesh(name, vertices, faces, tone, colors=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([xyz(*point) for point in vertices], [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = head
    mesh.materials.append(tone)
    for face in mesh.polygons:
        face.use_smooth = True
    if colors:
        color_layer = mesh.color_attributes.new('Eye colors', 'FLOAT_COLOR', 'POINT')
        for sample, color in zip(color_layer.data, colors):
            sample.color = (*color, 1)

def strip_faces(columns, rows, reverse=False):
    faces = []
    for column in range(columns - 1):
        for row in range(rows - 1):
            a = column * rows + row
            face = (a, a + rows, a + rows + 1, a + 1)
            faces.append(face[::-1] if reverse else face)
    return faces

def sculpt_eye(side):
    vertices, colors, upper, lower = [], [], [], []
    columns, rows = 53, 17
    white = (.142, .123, .112)
    iris_color = (.066, .052, .043)
    pupil_color = (.026, .020, .018)
    for column in range(columns):
        t = .001 + .998*column/(columns - 1)
        x = side * (.067 + .127 * t)
        contour = math.sin(math.pi*t)**.78
        corner_y = -.026 + .011*t
        bottom = corner_y - .016*contour
        top = corner_y + .019*contour
        for row in range(rows):
            v = row/(rows - 1)
            y = bottom + (top-bottom)*v
            z = front_z(x, y) + .0018 + .0065*contour*math.sin(math.pi*v)
            vertices.append((x,y,z))
            radius = math.hypot(abs(x)-(.125 if side == 1 else .132), y-(-.024))
            shadow = .58 + .42*math.sin(math.pi*(.12+.58*v))
            if radius < .010:
                color = pupil_color
            elif radius < .024:
                color = tuple(c*(.86 + .14*math.sin(radius*230)) for c in iris_color)
            else:
                color = white
            colors.append(tuple(c*shadow for c in color))
        upper.append((x,top+.0007,front_z(x,top)+.0035))
        lower.append((x,bottom-.0004,front_z(x,bottom)+.003))
    detail_mesh('Eye aperture', vertices, strip_faces(columns, rows, reverse=side < 0), eye_material, colors)
    # Roll the upper lid into the orbital rim with a thin convex band of clay.
    lid = []
    for column, (x, y, z) in enumerate(upper):
        span = math.sin(math.pi*column/(columns-1))
        for row in range(7):
            t = row/6
            lid_y = y + .021*span*t
            lid_z = front_z(x, lid_y) + .0035*(1-t) + .005*math.sin(math.pi*t)*span
            lid.append((x, lid_y, lid_z))
    detail_mesh('Upper lid fold', lid, strip_faces(columns, 7, reverse=side < 0), clay)
    lower_lid = []
    for column, (x, y, z) in enumerate(lower):
        span = math.sin(math.pi*column/(columns-1))
        for row in range(5):
            t = 1 - row/4
            lid_y = y - .014*span*t
            lid_z = front_z(x, lid_y) + .0018*(1-t) + .002*math.sin(math.pi*t)*span
            lower_lid.append((x, lid_y, lid_z))
    detail_mesh('Lower lid fold', lower_lid, strip_faces(columns, 5, reverse=side < 0), clay)

def sculpt_ear(side):
    vertices, faces = [], []
    rings, samples = 24, 64
    for i in range(rings + 1):
        r = .001 + .999*i/rings
        for j in range(samples):
            angle = math.tau*j/samples
            vertical = r*math.cos(angle)
            forward = r*math.sin(angle)
            y = -.079 + .125*vertical
            z = -.040 + .075*forward - .028*vertical
            helix = .053*gaussian(r,.80,.175) * (.82+.18*vertical)
            concha = -.023*gaussian(forward,.16,.36)*gaussian(vertical,-.15,.49)
            ridge = .027*gaussian(forward,-.41,.17)*gaussian(vertical,.12,.57)
            tragus = .022*gaussian(forward,.68,.21)*gaussian(vertical,-.19,.22)
            lobe = .029*gaussian(forward,.08,.46)*gaussian(vertical,-.73,.26)
            x = side*(.346 - .029*r*r + helix + concha + ridge + tragus + lobe)
            vertices.append((x,y,z))
    faces.append(tuple(reversed(range(samples))) if side < 0 else tuple(range(samples)))
    for i in range(rings):
        for j in range(samples):
            a = i*samples+j
            b = i*samples+(j+1)%samples
            face = (a, a+samples, b+samples, b)
            faces.append(face[::-1] if side < 0 else face)
    detail_mesh('Ear • helix and concha', vertices, faces, clay)

eye_material = material('Eyes with vertex color', (1, 1, 1), .83)
eye_color_node = eye_material.node_tree.nodes.new('ShaderNodeVertexColor')
eye_color_node.layer_name = 'Eye colors'
eye_material.node_tree.links.new(
    eye_color_node.outputs['Color'], eye_material.node_tree.nodes.get('Principled BSDF').inputs['Base Color']
)
for side in (-1,1):
    sculpt_eye(side)
    sculpt_ear(side)
    nostril = []
    for i in range(25):
        t = i/24
        x = side*(.025 + .044*t)
        y = -.202 + .006*math.sin(math.pi*t) + .005*t
        nostril.append((x, y, front_z(x,y)+.0006))
    line('Nostril recess', nostril, .0025, lip_tone)
points=[]
for i in range(19):
    x=.104*(i/9-1)
    y=-.290+.073*abs(x)+.003*math.cos(x*27)
    points.append((x,y,front_z(x,y)+.001))
line('Closed mouth',points,.0011, lip_tone)

head.location = xyz(-.151,2.688,-.053)
head.rotation_euler = (math.radians(4), math.radians(-1), math.radians(-12))
head.scale = (1.60, 1.60, 1.36)

sys.dont_write_bytecode = True
sys.path.insert(0, str(PROJECT / 'tools'))
from portrait_fit import fit_portrait, paint_clay
fit_portrait(body, head)
paint_clay(clay, PROJECT / 'tools' / 'clay-pigment.png')

bpy.ops.object.select_all(action='SELECT')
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
