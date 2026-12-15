"""
Shared helpers for the Blender-built pieces (run with Blender's Python, `bpy`).

Every piece is assembled from bevelled primitives, joined into one mesh and
exported as GLB. Each part keeps a *named* material; the game reads the
names (`apps/web/src/board3d/loadPiece.ts`, `parts`):

* `player*`  -> drawn in the owner's colour (roofs, plinths, flags)
* `glow*`    -> lit windows and lanterns, drawn unlit and bloomed
* anything else keeps the colour baked here (plaster, timber, stone...)

Units: Blender Z up, 1 unit = whatever the piece's `fit` rescales to; build
at a comfortable ~1 unit tall. glTF export turns Z up into Y up.
"""

import math
import sys

import bpy  # noqa: I001  (bpy must load before bmesh)
import bmesh


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    PARTS.clear()


def _lin(hex_):
    h = hex_.lstrip("#")
    return [(int(h[i : i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)]


def mat(name, hex_, rough=0.85, emit=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    c = _lin(hex_)
    b.inputs["Base Color"].default_value = (*c, 1)
    b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = (*c, 1)
        b.inputs["Emission Strength"].default_value = emit
    return m


PARTS = []


def _add(obj, m, bevel):
    obj.data.materials.append(m)
    if bevel:
        mod = obj.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 1
        mod.limit_method = "ANGLE"
    PARTS.append(obj)
    return obj


def box(sx, sy, sz, loc, m, bevel=0.012, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(scale=True)
    return _add(o, m, bevel)


def cyl(r, d, loc, m, verts=8, bevel=0.01, r2=None, rot=(0, 0, 0)):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=d, location=loc, rotation=rot)
    return _add(bpy.context.object, m, bevel)


def sphere(r, loc, m, seg=8, rings=6, scale=(1, 1, 1), bevel=0.0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=r, location=loc)
    o = bpy.context.object
    o.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    return _add(o, m, bevel)


def ico(r, loc, m, sub=1, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=r, location=loc)
    o = bpy.context.object
    o.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    return _add(o, m, 0.0)


def poly(points, height, loc, m, bevel=0.0, rot=(0, 0, 0)):
    """Extrude a 2D outline (XY points) by `height` along Z."""
    mesh = bpy.data.meshes.new("poly")
    bm = bmesh.new()
    bottom = [bm.verts.new((x, y, 0)) for x, y in points]
    top = [bm.verts.new((x, y, height)) for x, y in points]
    bm.faces.new(list(reversed(bottom)))
    bm.faces.new(top)
    n = len(points)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([bottom[i], bottom[j], top[j], top[i]])
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    o = bpy.data.objects.new("poly", mesh)
    bpy.context.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = rot
    return _add(o, m, bevel)


def hull(length, width, depth, loc, m, sections=7, sheer=0.12):
    """A boat hull along Y: pointed bow (+Y) and stern (-Y), a raised sheer line at both ends, an open deck closed by a flat top."""
    mesh = bpy.data.meshes.new("hull")
    bm = bmesh.new()
    rings = []
    for i in range(sections):
        t = i / (sections - 1)
        y = (t - 0.5) * length
        k = math.sin(math.pi * t) ** 0.6
        w = max(width / 2 * k, 0.004)
        lift = sheer * (2 * t - 1) ** 2
        top = depth + lift
        rings.append([bm.verts.new(v) for v in [(-w, y, top), (-w * 0.75, y, depth * 0.35), (0, y, 0.02 * (1 - k)), (w * 0.75, y, depth * 0.35), (w, y, top)]])
    for a, b in zip(rings, rings[1:]):
        for j in range(4):
            bm.faces.new([a[j], b[j], b[j + 1], a[j + 1]])
        bm.faces.new([a[4], b[4], b[0], a[0]])
    bm.faces.new(rings[0])
    bm.faces.new(list(reversed(rings[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    o = bpy.data.objects.new("hull", mesh)
    bpy.context.collection.objects.link(o)
    o.location = loc
    return _add(o, m, 0.0)


def clip_below(o, z=0.0):
    """Cut a mesh flat at height z (world), dropping everything under it and capping the hole."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.transform(bm, matrix=o.matrix_world, verts=bm.verts)
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    res = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, z), plane_no=(0, 0, 1), clear_inner=True)
    edges = [e for e in res["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
    if edges:
        bmesh.ops.holes_fill(bm, edges=edges)
    bmesh.ops.transform(bm, matrix=o.matrix_world.inverted(), verts=bm.verts)
    bm.to_mesh(o.data)
    bm.free()
    return o


def prism(width, depth, height, loc, m, bevel=0.0, rot=(0, 0, 0)):
    """A gable: triangle of `width` x `height` in XZ, extruded `depth` along Y."""
    mesh = bpy.data.meshes.new("prism")
    bm = bmesh.new()
    w, d = width / 2, depth / 2
    vs = [bm.verts.new(v) for v in [(-w, -d, 0), (w, -d, 0), (0, -d, height), (-w, d, 0), (w, d, 0), (0, d, height)]]
    for f in [(0, 1, 2), (5, 4, 3), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)]:
        bm.faces.new([vs[i] for i in f])
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    o = bpy.data.objects.new("prism", mesh)
    bpy.context.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = rot
    return _add(o, m, bevel)


def gable_house(cx, cy, z0, W, D, H, RH, wall, roof, timber, glow=None, door=None, beams=True, overhang=0.08, thick=0.05):
    """A box house with its ridge along X: walls, gable ends, two roof slabs and a ridge beam."""
    box(W, D, H, (cx, cy, z0 + H / 2), wall, 0.01)
    if beams:
        for x in (-W / 2, W / 2):
            for y in (-D / 2, D / 2):
                box(0.045, 0.045, H + 0.01, (cx + x, cy + y, z0 + H / 2), timber, 0.005)
        for y in (-D / 2, D / 2):
            box(W + 0.03, 0.04, 0.04, (cx, cy + y, z0 + H), timber, 0.005)
    prism(D, W, RH, (cx, cy, z0 + H), wall, 0.0, (0, 0, math.pi / 2))
    slope = math.atan2(RH, D / 2)
    L = math.hypot(RH, D / 2) + overhang
    for s in (-1, 1):
        box(W + 2 * overhang, L, thick, (cx, cy + s * (D / 4 + overhang * 0.35), z0 + H + RH / 2 + thick * 0.2), roof, 0.012, (-s * slope, 0, 0))
    box(W + 2 * overhang + 0.03, 0.055, 0.055, (cx, cy, z0 + H + RH + thick * 0.4), timber, 0.008)
    if door is not None:
        box(0.11, 0.03, 0.18, (cx - W * 0.2, cy - D / 2 - 0.01, z0 + 0.09), door, 0.006)
    if glow is not None:
        box(0.09, 0.02, 0.08, (cx + W * 0.22, cy - D / 2 - 0.012, z0 + H * 0.58), glow, 0.004)


def export(name, pivot="centre", out=None):
    """Join, centre the footprint and export. pivot="centre" matches the Meshy pieces; "foot" (props) keeps z = 0 at the base."""
    for o in PARTS:
        bpy.context.view_layer.objects.active = o
        for m in list(o.modifiers):
            bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.select_all(action="DESELECT")
    for o in PARTS:
        o.select_set(True)
    bpy.context.view_layer.objects.active = PARTS[0]
    bpy.ops.object.join()
    piece = bpy.context.object
    piece.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for p in piece.data.polygons:
        p.use_smooth = False
    # Centre-pivoted like the Meshy exports; the game lifts every piece by its own min Y.
    xs = [v.co.x for v in piece.data.vertices]
    ys = [v.co.y for v in piece.data.vertices]
    zs = [v.co.z for v in piece.data.vertices]
    dx, dy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    dz = (min(zs) + max(zs)) / 2 if pivot == "centre" else min(zs)
    for v in piece.data.vertices:
        v.co.x -= dx
        v.co.y -= dy
        v.co.z -= dz
    out = out or sys.argv[sys.argv.index("--") + 1]
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=True, export_apply=True, export_normals=False, export_texcoords=False)
    tris = sum(len(p.vertices) - 2 for p in piece.data.polygons)
    print(f"[models] {name}: {tris} triangles -> {out}")


# The neutral palette shared by every piece (docs/art-direction.md).
def palette():
    return {
        "player": mat("player", "#a12a1e", 0.7),
        "plaster": mat("plaster", "#efe3c8"),
        "timber": mat("timber", "#5e3f27"),
        "wood": mat("wood", "#8b6a45"),
        "stone": mat("stone", "#a19d93"),
        "stone_dark": mat("stone_dark", "#7c7870"),
        "door": mat("door", "#4a2f1c"),
        "glow": mat("glow", "#ffc96b", 0.5, 3.0),
        "pole": mat("pole", "#3b2a1e"),
        "steel": mat("steel", "#b9bec6", 0.45),
        "cloth": mat("cloth", "#e8e0cc", 0.9),
        "rope": mat("rope", "#c8a46a"),
        "skin": mat("skin", "#d9a77c"),
        "black": mat("black", "#1d1b1a", 0.8),
        "gold": mat("gold", "#e0b43a", 0.4),
    }
