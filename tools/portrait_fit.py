"""Apply the measured landmark corrections to the sculpt in the portrait camera plane."""
import bpy
import numpy as np

# Pixel coordinates in the 780 × 1130 portrait, from the rough sculpt to the reference.
# Each pair moves a 3D landmark along the camera's right/up axes at its own depth.
HEAD = [
    (420,247,418,253), (315,289,318,291), (500,274,490,275),
    (285,350,285,350), (544,350,540,350), (279,400,278,400),
    (276,423,275,417), (291,441,295,437), (332,455,339,444),
    (360,455,366,447), (385,453,391,446), (538,425,538,425),
    (280,470,281,471), (275,508,294,498), (317,517,334,508),
    (294,528,297,529), (312,540,323,539), (351,540,366,546),
    (302,570,309,573), (348,594,344,598), (406,589,401,590),
    (516,416,520,418), (490,485,486,487), (505,502,502,503),
]
BODY = [
    # Neck and trapezius into the acromion on each side.
    (413,451,393,462), (504,469,488,469), (518,559,500,559),
    (377,600,338,600), (518,603,514,605), (368,624,319,624),
    (280,661,232,646), (219,685,191,669), (179,737,162,725),
    (541,647,550,642), (602,701,629,695), (651,762,696,743),
    (708,786,722,777), (742,840,748,848),
    # Deltoid insertions, axillae, pectoral folds and upper abdomen.
    (167,798,152,797), (238,811,200,822), (243,865,205,895),
    (271,902,221,945), (328,911,294,950), (352,919,325,955),
    (442,959,418,987), (505,964,489,974), (568,928,548,928),
    (576,814,566,841), (595,953,621,975), (608,1059,641,1024),
    (158,900,138,900), (151,963,119,977), (135,1000,112,998),
    (115,1100,74,1100), (112,1130,68,1130), (221,1129,204,1129),
    (286,1100,237,1100), (742,999,776,999), (737,1110,803,1110),
    # The lower bust continues below the frame.
    (210,1600,165,1600), (730,1600,804,1600), (420,1650,420,1650),
]

YAW, ELEVATION = .6252, .19137
CAMERA_DISTANCE, FOCAL_PIXELS = 12.995, 3156.506
PRINCIPAL_POINT = np.array([403.15, 416.763])
RIGHT = np.array([np.cos(YAW), np.sin(YAW), 0.])
BACK = np.array([np.sin(YAW)*np.cos(ELEVATION), -np.cos(YAW)*np.cos(ELEVATION), np.sin(ELEVATION)])
UP = np.cross(BACK, RIGHT)
PIVOT = np.array([-.15, .028, 2.706])


def project(points):
    relative = points - PIVOT
    depth = CAMERA_DISTANCE - relative @ BACK
    pixels = np.column_stack((relative @ RIGHT, -relative @ UP))
    return PRINCIPAL_POINT + pixels * (FOCAL_PIXELS/depth[:, None]), depth


def radial_basis(samples, centers):
    squared = ((samples[:, None, :] - centers[None, :, :])**2).sum(axis=2)
    return squared * np.log(np.maximum(squared, 1e-12))


def fit_inside_acrylic(points):
    # Adjust only depth along the calibrated rays. The crown sits toward the back
    # of the box and the chin toward the front, with clearance from both faces.
    eye = PIVOT + CAMERA_DISTANCE*BACK
    rays = points - eye
    extent = np.array([.580, .580, .620])
    lower = (PIVOT - extent - eye)/rays
    upper = (PIVOT + extent - eye)/rays
    entry = np.minimum(lower, upper).max(axis=1)
    exit = np.maximum(lower, upper).min(axis=1)
    softness = .007
    preferred = 1 + .018*(points[:, 2] - PIVOT[2])
    depth = entry + softness*(np.logaddexp(0, (preferred-entry)/softness)
                              - np.logaddexp(0, (preferred-exit)/softness))
    points[:] = eye + rays*depth[:, None]
    # At the chin the measured silhouette grazes the rounded lower edge.
    np.clip(points, PIVOT - extent, PIVOT + extent, out=points)


def fit(objects, landmarks, enclosed=False):
    pairs = np.asarray(landmarks, dtype=float)
    anchors = (pairs[:, :2] - PRINCIPAL_POINT) / 400
    affine = np.column_stack((np.ones(len(anchors)), anchors))
    system = np.block([[radial_basis(anchors, anchors) + np.eye(len(anchors))*(.0005 if enclosed else .0025), affine],
                       [affine.T, np.zeros((3, 3))]])
    weights = np.linalg.solve(system, np.vstack((pairs[:, 2:] - pairs[:, :2], np.zeros((3, 2)))))
    for obj in objects:
        transform = np.array(obj.matrix_world)
        inverse = np.linalg.inv(transform[:3, :3])
        vertices = obj.data.vertices
        coords = np.empty(len(vertices)*3, dtype=np.float32)
        vertices.foreach_get('co', coords)
        points = coords.reshape(-1, 3) @ transform[:3, :3].T + transform[:3, 3]
        local_x = coords.reshape(-1, 3)[:, 0].copy()
        for start in range(0, len(points), 4096):
            section = points[start:start+4096]
            pixels, depth = project(section)
            q = (pixels - PRINCIPAL_POINT)/400
            correction = radial_basis(q, anchors) @ weights[:-3] + weights[-3] + q @ weights[-2:]
            if not enclosed:
                # Relax the shoulder crest and taper portrait corrections below the crop.
                x, y = pixels.T
                correction[:, 1] += 8*np.exp(-((x-692)/30)**2-((y-780)/34)**2)
                correction *= np.clip((1820-y)/500, 0, 1)[:, None]
            section += (correction[:, :1]*RIGHT - correction[:, 1:]*UP) * (depth[:, None]/FOCAL_PIXELS)
        if enclosed:
            fit_inside_acrylic(points)
        else:
            # Bring the far arm against the ribcage. They overlap in projection
            # above the elbow but separate again at the bottom of the portrait.
            pixels, depth = project(points)
            x, y = pixels.T
            inner_arm = np.clip((-local_x-.96)/.16, 0, 1)
            torso = np.clip((local_x+1.02)/.14, 0, 1)
            far_side = np.exp(-((x-223)/59)**2)
            inset = np.interp(y,[925,975,1025,1050,1100,1130,1320],[0,12,25,25,11,0,0])
            flank = np.interp(y,[925,975,1025,1050,1100,1130,1320],[0,6,13,13,16,23,7])
            points += RIGHT*(far_side*(inner_arm*inset - torso*flank)*depth/FOCAL_PIXELS)[:, None]
        coords = (points - transform[:3, 3]) @ inverse.T
        vertices.foreach_set('co', np.asarray(coords, dtype=np.float32).ravel())
        obj.data.update()


def fit_portrait(body, head):
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.convert(target='MESH')
    bpy.context.view_layer.update()
    fit([body], BODY)
    fit([head, *head.children], HEAD, enclosed=True)


def paint_clay(material, pigment_path):
    """Transfer the de-lit clay study to visible vertices; retain clay on the reverse."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree

    meshes = [obj for obj in bpy.context.scene.objects if obj.type == 'MESH']
    vertices, polygons = [], []
    for obj in meshes:
        offset = len(vertices)
        vertices.extend(obj.matrix_world @ v.co for v in obj.data.vertices)
        polygons.extend(tuple(offset+i for i in face.vertices) for face in obj.data.polygons)
    tree = BVHTree.FromPolygons(vertices, polygons)
    image = bpy.data.images.load(str(pigment_path))
    image.colorspace_settings.name = 'Non-Color'
    width, height = image.size
    rgba = np.empty(width*height*4, dtype=np.float32)
    image.pixels.foreach_get(rgba)
    pigment = rgba.reshape(height, width, 4)[::-1, :, :3]
    pigment = np.where(pigment <= .04045, pigment/12.92, ((pigment+.055)/1.055)**2.4)
    base = np.array(material.diffuse_color[:3])
    eye = Vector(PIVOT + CAMERA_DISTANCE*BACK)

    for obj in meshes:
        if obj.active_material != material:
            continue
        transform = obj.matrix_world
        points = np.array([tuple(transform @ v.co) for v in obj.data.vertices])
        pixels, _ = project(points)
        colors = np.ones((len(points), 4), dtype=np.float32)
        colors[:, :3] = base
        coverage = np.zeros(len(points), dtype=np.float32)
        for i, (x, y) in enumerate(pixels):
            u = int(np.clip(x*width/780, 0, width-1))
            v = int(np.clip(y*height/1130, 0, height-1))
            border = max(0., -x, x-780, -y, y-1130)
            if border > 100:
                continue
            colors[i, :3] = pigment[v,u]
            delta = Vector(points[i]) - eye
            ray = delta.normalized()
            hit, normal, _, distance = tree.ray_cast(eye, ray)
            if hit is None:
                continue
            occlusion = np.clip((delta.length - distance - .025)/.115, 0, 1)
            coverage[i] = (1-occlusion)*(1-border/100)
        # A ray through a shared triangle corner can miss both adjacent faces.
        # Interpolate coverage over one ring to eliminate isolated unpainted vertices.
        edges = np.empty(len(obj.data.edges)*2, dtype=np.int32)
        obj.data.edges.foreach_get('vertices', edges)
        a, b = edges.reshape(-1, 2).T
        neighbors = np.bincount(a, coverage[b], len(points)) + np.bincount(b, coverage[a], len(points))
        counts = np.bincount(edges, minlength=len(points)).clip(1)
        coverage = np.maximum(coverage, neighbors/counts)
        colors[:, :3] = base + .91*coverage[:, None]*(colors[:, :3]-base)
        layer = obj.data.color_attributes.new('Clay pigment', 'BYTE_COLOR', 'POINT')
        layer.data.foreach_set('color', colors.ravel())
    node = material.node_tree.nodes.new('ShaderNodeVertexColor')
    node.layer_name = 'Clay pigment'
    material.node_tree.links.new(node.outputs['Color'],
                                 material.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    bpy.data.images.remove(image)
