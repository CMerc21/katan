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
import os
import sys

import json
import random
import struct

import bpy  # noqa: I001  (bpy must load before bmesh)
import bmesh
from mathutils import Vector

import surface


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    PARTS.clear()


def _lin(hex_):
    h = hex_.lstrip("#")
    return [(int(h[i : i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)]


def mat(name, hex_, rough=0.85, emit=0.0, surface_kind=None):
    """A named material. `surface_kind` picks its baked pattern (surface.SURFACES); by default the name decides."""
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    m["hex"], m["rough"], m["emit"] = hex_, rough, emit
    m["surface"] = surface_kind or surface.surface_of(name)
    b = m.node_tree.nodes["Principled BSDF"]
    c = _lin(hex_)
    b.inputs["Base Color"].default_value = (*c, 1)
    b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = (*c, 1)
        b.inputs["Emission Strength"].default_value = emit
    return m


PARTS = []

# Roundness: 2 doubles the segments of every round primitive and rounds the bevels; the small
# scenery (wheat heads, coins, fence posts) builds at 1 to keep the instanced triangle count down.
# The look every model is built in. "facet" is the game's: flat colours on crisp facets (the For the King look), chunky rounds, the
# detail modelled rather than painted, and only soft baked shading in the detail map. "clean" keeps the flat colours but shades smooth
# at the higher detail level; "painted" adds surface.py's procedural patterns and a normal map. Set KATAN_STYLE to build another.
STYLE = os.environ.get("KATAN_STYLE", "facet")
DETAIL = 1 if STYLE == "facet" else 2
# Faces meeting at less than this angle shade as one smooth surface; sharper edges stay crisp.
SMOOTH_ANGLE = math.radians(42)


def set_detail(level):
    global DETAIL
    DETAIL = level


def _add(obj, m, bevel):
    obj.data.materials.append(m)
    if bevel:
        mod = obj.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 2 if DETAIL >= 2 and bevel >= 0.011 else 1  # small trim keeps a single chamfer: the normal map rounds it
        mod.limit_method = "ANGLE"
    PARTS.append(obj)
    return obj


def box(sx, sy, sz, loc, m, bevel=0.012, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(scale=True)
    return _add(o, m, bevel)


SMALL = 0.024  # rivets, studs and tufts below this radius keep the segment counts they ask for


def cyl(r, d, loc, m, verts=8, bevel=0.01, r2=None, rot=(0, 0, 0)):
    if verts > 4 and max(r, r2 or 0) >= SMALL:
        verts = max(verts, 10) if DETAIL < 2 else max(verts * 2, 20)
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=d, location=loc, rotation=rot)
    return _add(bpy.context.object, m, bevel)


def sphere(r, loc, m, seg=8, rings=6, scale=(1, 1, 1), bevel=0.0):
    if DETAIL >= 2 and r * max(scale) >= SMALL:
        seg, rings = max(seg * 2, 16), max(rings * 2, 10)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=r, location=loc)
    o = bpy.context.object
    o.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    return _add(o, m, bevel)


def ico(r, loc, m, sub=1, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub + (2 if DETAIL >= 2 else 1), radius=r, location=loc)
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
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    o = bpy.data.objects.new("poly", mesh)
    bpy.context.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = rot
    return _add(o, m, bevel)


def hull(length, width, depth, loc, m, sections=7, sheer=0.12):
    """A boat hull along Y: pointed bow (+Y) and stern (-Y), a round bilge, a raised sheer line at both ends, an open deck closed by a flat top."""
    mesh = bpy.data.meshes.new("hull")
    bm = bmesh.new()
    if DETAIL >= 2:
        sections = sections * 3 - 2
    across = 9 if DETAIL >= 2 else 5
    rings = []
    for i in range(sections):
        t = i / (sections - 1)
        y = (t - 0.5) * length
        k = math.sin(math.pi * t) ** 0.6
        w = max(width / 2 * k, 0.004)
        top = depth + sheer * (2 * t - 1) ** 2
        keel = 0.02 * (1 - k)
        ring = []
        for j in range(across):
            phi = math.pi * (1 - j / (across - 1))
            ring.append(bm.verts.new((w * math.cos(phi) * (0.82 + 0.18 * abs(math.cos(phi))), y, top - (top - keel) * math.sin(phi) ** 0.75)))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for j in range(across - 1):
            bm.faces.new([a[j], b[j], b[j + 1], a[j + 1]])
        bm.faces.new([a[-1], b[-1], b[0], a[0]])
    bm.faces.new(rings[0])
    bm.faces.new(list(reversed(rings[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    o = bpy.data.objects.new("hull", mesh)
    bpy.context.collection.objects.link(o)
    o.location = loc
    return _add(o, m, 0.0)


def sail(width, height, loc, m, belly=0.07, u0=0.0, u1=1.0, taper=0.08, thick=0.014):
    """A square sail hanging in the XZ plane from `loc` (the middle of its foot), bellying toward +Y. `u0`..`u1` cuts a vertical strip of it (stripes)."""
    x0, y0, z0 = loc
    cols, rows_n = 8, 6
    rows = []
    for j in range(rows_n + 1):
        v = j / rows_n
        row = []
        for i in range(cols + 1):
            u = u0 + (u1 - u0) * i / cols
            w = width * (1 + taper * v)
            row.append((x0 + (u - 0.5) * w, y0 + belly * math.sin(math.pi * u) ** 0.8 * math.sin(math.pi * (0.15 + 0.7 * v)), z0 + v * height))
        rows.append(row)
    return sheet(rows, m, thick)


def lathe(profile, loc, m, segs=28, scale=(1, 1, 1), rot=(0, 0, 0), ripple=None):
    """Revolve a profile of (radius, z) points, bottom to top, about Z. A radius of 0 closes that end to a point; otherwise the end is capped flat.
    `ripple` = (folds, amount at the bottom, amount at the top) pleats the surface: cloth folds, a ragged hem, fluting."""
    if DETAIL < 2:
        segs = max(10, segs // 2)
    if ripple:
        segs = max(segs, ripple[0] * 6)
    mesh = bpy.data.meshes.new("lathe")
    bm = bmesh.new()
    rings = []
    for k, (r, z) in enumerate(profile):
        if r <= 1e-6:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            t = k / max(len(profile) - 1, 1)
            amp = (ripple[1] * (1 - t) + ripple[2] * t) if ripple else 0.0
            n = ripple[0] if ripple else 0
            rings.append([bm.verts.new((r * (1 + amp * math.sin(n * 2 * math.pi * i / segs + 1.3 * math.sin(3 * 2 * math.pi * i / segs))) * math.cos(2 * math.pi * i / segs), r * (1 + amp * math.sin(n * 2 * math.pi * i / segs + 1.3 * math.sin(3 * 2 * math.pi * i / segs))) * math.sin(2 * math.pi * i / segs), z)) for i in range(segs)])
    for a, b in zip(rings, rings[1:]):
        for i in range(segs):
            j = (i + 1) % segs
            if len(a) == 1 and len(b) == 1:
                continue
            if len(a) == 1:
                bm.faces.new([a[0], b[j], b[i]])
            elif len(b) == 1:
                bm.faces.new([a[i], a[j], b[0]])
            else:
                bm.faces.new([a[i], a[j], b[j], b[i]])
    if len(rings[0]) > 1:
        bm.faces.new(list(reversed(rings[0])))
    if len(rings[-1]) > 1:
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    o = bpy.data.objects.new("lathe", mesh)
    bpy.context.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = rot
    o.scale = scale
    return _add(o, m, 0.0)


def limb(a, b, ra, rb, m, segs=16):
    """A tapered capsule from point a (radius ra) to point b (radius rb): arms, legs, handles, sausages of all kinds."""
    a, b = Vector(a), Vector(b)
    d = b - a
    length = d.length
    steps = 4 if DETAIL >= 2 else 2
    prof = [(0.0, -ra)]
    for i in range(1, steps + 1):
        t = math.pi / 2 * i / steps
        prof.append((ra * math.sin(t), -ra * math.cos(t)))
    for i in range(steps, -1, -1):
        t = math.pi / 2 * i / steps
        prof.append((rb * math.sin(t), length + rb * math.cos(t)))
    o = lathe(prof, tuple(a), m, segs)
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    return o


def torus(R, r, loc, m, rot=(0, 0, 0), seg=24, ring=8, scale=(1, 1, 1)):
    if DETAIL < 2:
        seg, ring = 12, 5
    elif r < SMALL / 2:
        seg, ring = min(seg, 16), min(ring, 5)
    bpy.ops.mesh.primitive_torus_add(major_segments=seg, minor_segments=ring, major_radius=R, minor_radius=r, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = scale
    return _add(o, m, 0.0)


def arch(width, height, depth, loc, m, rot=(0, 0, 0), bevel=0.004):
    """A round-headed door or window: `width` x `height` in XZ (the top is a half circle), `depth` thick along Y, centred on its base."""
    r = width / 2
    n = 8 if DETAIL >= 2 else 4
    pts = [(-r, 0), (r, 0)] + [(r * math.cos(math.pi * i / n), height - r + r * math.sin(math.pi * i / n)) for i in range(n + 1)]
    mesh = bpy.data.meshes.new("arch")
    bm = bmesh.new()
    front = [bm.verts.new((x, -depth / 2, z)) for x, z in pts]
    back = [bm.verts.new((x, depth / 2, z)) for x, z in pts]
    bm.faces.new(front)
    bm.faces.new(list(reversed(back)))
    k = len(pts)
    for i in range(k):
        j = (i + 1) % k
        bm.faces.new([front[j], front[i], back[i], back[j]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    o = bpy.data.objects.new("arch", mesh)
    bpy.context.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = rot
    return _add(o, m, bevel)


def sheet(rows, m, thick=0.012, closed=False):
    """A thin skin through a grid of 3D points (`rows` of equal length): flags, capes, sails. Thickness is added on both sides."""
    mesh = bpy.data.meshes.new("sheet")
    bm = bmesh.new()
    grid = [[bm.verts.new(p) for p in row] for row in rows]
    for ra, rb in zip(grid, grid[1:]):
        n = len(ra)
        for i in range(n if closed else n - 1):
            j = (i + 1) % n
            bm.faces.new([ra[i], ra[j], rb[j], rb[i]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    o = bpy.data.objects.new("sheet", mesh)
    bpy.context.collection.objects.link(o)
    mod = o.modifiers.new("solid", "SOLIDIFY")
    mod.thickness = thick
    mod.offset = 0
    return _add(o, m, 0.0)


def flag(length, height, loc, m, tails=True, waves=1.3, amp=0.035, thick=0.012, cols=10):
    """A banner flying toward +X from a pole at `loc` (its top hoist corner), rippling in Y; swallow-tailed unless tails=False."""
    x0, y0, z0 = loc
    top, mid, bot = [], [], []
    for i in range(cols + 1):
        t = i / cols
        x = x0 + t * length
        y = y0 + amp * t * math.sin(t * waves * 2 * math.pi)
        droop = 0.12 * height * t * t
        notch = height * 0.28 * max(0.0, (t - 0.72) / 0.28) if tails else 0.0
        top.append((x, y, z0 - droop))
        mid.append((x - notch * 1.6, y, z0 - height / 2 - droop))
        bot.append((x, y, z0 - height - droop))
    return sheet([top, mid, bot], m, thick)


def pose(objs, pivot, rot=(0, 0, 0), move=(0, 0, 0)):
    """Turn a sub-assembly (a sword, a shield) about `pivot` by an XYZ euler, then shift it by `move`."""
    from mathutils import Euler, Matrix

    turn = Matrix.Translation(Vector(pivot) + Vector(move)) @ Euler(rot, "XYZ").to_matrix().to_4x4() @ Matrix.Translation(-Vector(pivot))
    bpy.context.view_layer.update()
    for o in objs:
        o.matrix_world = turn @ o.matrix_world
    bpy.context.view_layer.update()
    return objs


def cut(o, cutter):
    """Boolean difference: carve `cutter` out of `o` (the cutter is consumed)."""
    for part in (o, cutter):
        bpy.context.view_layer.objects.active = part
        for mod in list(part.modifiers):
            bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.context.view_layer.objects.active = o
    mod = o.modifiers.new("cut", "BOOLEAN")
    mod.operation = "DIFFERENCE"
    mod.object = cutter
    bpy.ops.object.modifier_apply(modifier=mod.name)
    PARTS.remove(cutter)
    bpy.data.objects.remove(cutter)
    return o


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
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    o = bpy.data.objects.new("prism", mesh)
    bpy.context.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = rot
    return _add(o, m, bevel)


def window(cx, cy, cz, w, h, glow, frame, face="front", depth=0.02):
    """A lit window with a timber frame and a cross of glazing bars, on a wall facing -Y ("front") or +X ("side")."""
    if face == "front":
        box(w + 0.035, depth, h + 0.035, (cx, cy, cz), frame, 0.004)
        box(w, depth, h, (cx, cy - 0.006, cz), glow, 0.003)
        box(0.012, depth, h, (cx, cy - 0.01, cz), frame, 0.0)
        box(w, depth, 0.012, (cx, cy - 0.01, cz), frame, 0.0)
    else:
        box(depth, w + 0.035, h + 0.035, (cx, cy, cz), frame, 0.004)
        box(depth, w, h, (cx + 0.006, cy, cz), glow, 0.003)
        box(depth, 0.012, h, (cx + 0.01, cy, cz), frame, 0.0)
        box(depth, w, 0.012, (cx + 0.01, cy, cz), frame, 0.0)


def shingles(cx, cy, z_ridge, width, run, slope, m, thick=0.04, courses=5, per_row=None, seed=3):
    """A pitched roof laid shingle by shingle on both slopes of a ridge along X: `run` is the slope length from ridge to eave.
    Each course laps the one below, the joints are staggered, and every shingle is a part of its own so it takes its own shade."""
    rnd = random.Random(seed)
    per_row = per_row or max(4, round(width / 0.085))
    step = run / courses
    for s in (-1, 1):
        for i in range(courses):
            along = step * (i + 0.5)
            lift = thick * 0.3 + 0.01 * (courses - 1 - i) / courses
            n = per_row + (i % 2)
            w = width / n
            for j in range(n):
                x = cx - width / 2 + w * (j + 0.5) + (0 if i % 2 == 0 else 0)
                ww = w * (0.94 if 0 < j < n - 1 else 0.98)
                drop = rnd.uniform(-0.006, 0.006)
                y = cy + s * ((along + drop) * math.cos(slope) + lift * math.sin(slope))
                z = z_ridge - (along + drop) * math.sin(slope) + lift * math.cos(slope)
                box(ww, step * 1.28, thick * rnd.uniform(0.55, 0.75), (x, y, z), m, 0.006, (-s * (slope - 0.07), 0, rnd.uniform(-0.03, 0.03)))


def gable_house(cx, cy, z0, W, D, H, RH, wall, roof, timber, glow=None, door=None, beams=True, overhang=0.08, thick=0.045, courses=3):
    """A box house with its ridge along X: walls, gable ends, a roof of overlapping shingle courses and a ridge beam."""
    box(W, D, H, (cx, cy, z0 + H / 2), wall, 0.01)
    if beams:
        for x in (-W / 2, W / 2):
            for y in (-D / 2, D / 2):
                box(0.045, 0.045, H + 0.01, (cx + x, cy + y, z0 + H / 2), timber, 0.006)
        for y in (-D / 2, D / 2):
            box(W + 0.03, 0.04, 0.04, (cx, cy + y, z0 + H), timber, 0.006)
            box(W + 0.03, 0.035, 0.035, (cx, cy + y, z0 + 0.02), timber, 0.006)
    prism(D, W, RH, (cx, cy, z0 + H), wall, 0.0, (0, 0, math.pi / 2))
    slope = math.atan2(RH, D / 2)
    L = math.hypot(RH, D / 2) + overhang
    shingles(cx, cy, z0 + H + RH, W + 2 * overhang, L, slope, roof, thick=thick, courses=max(courses + 2, 5))
    box(W + 2 * overhang + 0.03, 0.06, 0.06, (cx, cy, z0 + H + RH + thick * 0.55), timber, 0.012)
    if door is not None:
        arch(0.13, 0.21, 0.03, (cx - W * 0.2, cy - D / 2 - 0.006, z0), timber, bevel=0.004)
        arch(0.1, 0.19, 0.03, (cx - W * 0.2, cy - D / 2 - 0.014, z0), door, bevel=0.004)
        sphere(0.009, (cx - W * 0.2 + 0.028, cy - D / 2 - 0.032, z0 + 0.09), mat("gold", "#e0b43a", 0.4), 6, 4)
    if glow is not None:
        window(cx + W * 0.22, cy - D / 2 - 0.008, z0 + H * 0.58, 0.1, 0.09, glow, timber)


def _tag_parts():
    """Give every part what the texture bake needs to know about it: the direction its wood grain runs (its longest side) and one random number."""
    bpy.context.view_layer.update()
    for index, o in enumerate(PARTS):
        me = o.data
        xs = [v.co for v in me.vertices]
        dims = [(max(c[i] for c in xs) - min(c[i] for c in xs)) * abs(o.scale[i]) for i in range(3)]
        longest = max(range(3), key=lambda i: (dims[i], i))
        axis = Vector((0, 0, 0))
        axis[longest] = 1
        d = (o.matrix_world.to_3x3() @ axis).normalized()
        grain = me.attributes.new("grain", "FLOAT_COLOR", "POINT")
        part = me.attributes.new("part", "FLOAT_VECTOR", "POINT")
        rnd = random.Random(index * 7919 + 13).random()
        for i in range(len(me.vertices)):
            grain.data[i].color = (d.x * 0.5 + 0.5, d.y * 0.5 + 0.5, d.z * 0.5 + 0.5, 1)
            part.data[i].vector = (rnd, 0, 0)


def _textured_materials(piece, detail, normal):
    """Rebuild each material for export: its flat colour is left for the factor patch, the detail and normal maps go on top."""
    for slot in piece.material_slots:
        m = slot.material
        nt = m.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        b = nt.nodes.new("ShaderNodeBsdfPrincipled")
        nt.links.new(b.outputs[0], out.inputs["Surface"])
        b.inputs["Roughness"].default_value = m["rough"]
        c = _lin(m["hex"])
        if m["emit"]:
            b.inputs["Base Color"].default_value = (*c, 1)
            b.inputs["Emission Color"].default_value = (*c, 1)
            b.inputs["Emission Strength"].default_value = m["emit"]
            continue
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = detail
        nt.links.new(tex.outputs["Color"], b.inputs["Base Color"])
        if STYLE != "painted":
            continue  # flat colours carry no bump
        ntex = nt.nodes.new("ShaderNodeTexImage")
        ntex.image = normal
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nt.links.new(ntex.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], b.inputs["Normal"])


def _patch_factors(path, colours):
    """Write each material's flat colour into the GLB as its base colour factor (the exporter leaves a textured material at white)."""
    data = open(path, "rb").read()
    length = struct.unpack("<I", data[12:16])[0]
    doc = json.loads(data[20 : 20 + length])
    for m in doc.get("materials", []):
        if m.get("name") in colours and "baseColorTexture" in m.get("pbrMetallicRoughness", {}):
            m["pbrMetallicRoughness"]["baseColorFactor"] = [*colours[m["name"]], 1.0]
    chunk = json.dumps(doc, separators=(",", ":")).encode()
    chunk += b" " * (-len(chunk) % 4)
    rest = data[20 + length :]
    body = struct.pack("<II", len(chunk), 0x4E4F534A) + chunk + rest
    open(path, "wb").write(data[:8] + struct.pack("<I", 12 + len(body)) + body)


def export(name, pivot="centre", out=None, texture=1024, scale=1.0):
    """Join, centre the footprint, bake the surface textures and export. pivot="centre" matches the Meshy pieces; "foot" (props) keeps z = 0 at the base.
    `texture` is the atlas size in pixels and `scale` the pattern scale (surface.py): the scenery is built smaller than the pieces."""
    for o in PARTS:
        bpy.context.view_layer.objects.active = o
        for m in list(o.modifiers):
            bpy.ops.object.modifier_apply(modifier=m.name)
    _tag_parts()
    bpy.ops.object.select_all(action="DESELECT")
    for o in PARTS:
        o.select_set(True)
    bpy.context.view_layer.objects.active = PARTS[0]
    bpy.ops.object.join()
    piece = bpy.context.object
    piece.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    # Smooth shading with crisp edges: faces that meet at more than SMOOTH_ANGLE keep a hard edge.
    bm = bmesh.new()
    bm.from_mesh(piece.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    facet = STYLE == "facet"
    for f in bm.faces:
        f.smooth = not facet
    for e in bm.edges:
        e.smooth = not facet and len(e.link_faces) == 2 and e.calc_face_angle(0.0) < SMOOTH_ANGLE
    bm.to_mesh(piece.data)
    bm.free()
    if not facet:
        # Weighted normals keep the big flat faces flat and let the bevels carry the rounding.
        bpy.context.view_layer.objects.active = piece
        mod = piece.modifiers.new("wn", "WEIGHTED_NORMAL")
        mod.keep_sharp = True
        mod.weight = 100
        bpy.ops.object.modifier_apply(modifier=mod.name)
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
    if texture and STYLE != "painted":
        texture = max(128, texture // 2)  # soft shading needs far fewer texels than a painted pattern
    if texture:
        detail, normal = surface.bake(piece, texture, scale)
        _textured_materials(piece, detail, normal)
    for attr in ("grain", "part"):
        if attr in piece.data.attributes:
            piece.data.attributes.remove(piece.data.attributes[attr])
    bpy.ops.object.select_all(action="DESELECT")
    piece.select_set(True)
    bpy.context.view_layer.objects.active = piece
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=True, export_apply=True, export_normals=STYLE != "facet", export_texcoords=bool(texture), export_image_format="JPEG", export_jpeg_quality=82)
    if texture:
        _patch_factors(out, {s.material.name: _lin(s.material["hex"]) for s in piece.material_slots})
    tris = sum(len(p.vertices) - 2 for p in piece.data.polygons)
    print(f"[models] {name}: {tris} triangles -> {out}")


# The neutral palette shared by every piece (docs/art-direction.md).
def palette():
    # Stone and plaster are pale and warm. At play size a castle in mid grey went near black once its small faces took the
    # baked shading and the low sun's shadow side; pale limestone keeps its shape readable and sets off the player's roofs.
    return {
        "player": mat("player", "#a12a1e", 0.7),
        "plaster": mat("plaster", "#f7efdc"),
        "timber": mat("timber", "#5e3f27"),
        "wood": mat("wood", "#8b6a45"),
        "stone": mat("stone", "#d9d3c5"),
        "stone_dark": mat("stone_dark", "#aea797"),
        "stone_light": mat("stone_light", "#efe9dc"),
        "door": mat("door", "#4a2f1c"),
        "glow": mat("glow", "#ffc96b", 0.5, 3.0),
        "pole": mat("pole", "#3b2a1e"),
        "steel": mat("steel", "#b9bec6", 0.45),
        "cloth": mat("cloth", "#e8e0cc", 0.9),
        "rope": mat("rope", "#c8a46a"),
        "skin": mat("skin", "#d9a77c"),
        "black": mat("black", "#1d1b1a", 0.8),
        "gold": mat("gold", "#e0b43a", 0.4),
        "steel_dark": mat("steel_dark", "#7f858f", 0.5),
        "mail": mat("mail", "#8c9199", 0.55, surface_kind="mail"),
        "iron": mat("iron", "#4a4a4e", 0.55, surface_kind="metal"),
        "hair": mat("hair", "#6b4a2e", 0.9, surface_kind="hair"),
        "fur": mat("fur", "#e9e2d2", 0.95, surface_kind="wool"),
        "tuft": mat("tuft", "#5d8a3b", 0.95, surface_kind="grass"),
        "pebble": mat("pebble", "#8e8f8c", 0.9, surface_kind="rock"),
        "ivy": mat("ivy", "#4c7f3a", 0.9, surface_kind="foliage"),
        "player_cloth": mat("player_cloth", "#a12a1e", 0.85, surface_kind="cloth"),
        "player_roof": mat("player_roof", "#a12a1e", 0.75, surface_kind="roof"),
        "leather": mat("leather", "#6b4a2e", 0.8),
        "grass": mat("grass", "#7da552", 0.95),
        "slate": mat("slate", "#56606e", 0.7),
    }
