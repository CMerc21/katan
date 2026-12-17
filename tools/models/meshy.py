"""
The original Meshy figures, coloured (docs/art/models). Each export is one untextured mesh, but it is made of separate
shells (a helmet, a shield, a cape...), so the shells can be told apart by where they are and given the kit's named
materials. Nothing is remodelled: the shapes are the originals, split only where one shell needs two colours.
"""
import os

import bpy  # noqa: I001
import bmesh
from mathutils import Vector

import kit

SOURCES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "docs", "art", "models")


class Shell:
    """One loose shell of a Meshy mesh, with its bounds."""

    def __init__(self, obj):
        self.obj = obj
        cos = [v.co for v in obj.data.vertices]
        self.lo = Vector((min(c.x for c in cos), min(c.y for c in cos), min(c.z for c in cos)))
        self.hi = Vector((max(c.x for c in cos), max(c.y for c in cos), max(c.z for c in cos)))
        self.c = (self.lo + self.hi) / 2
        self.size = self.hi - self.lo
        self.n = len(cos)


def load(name):
    """Import a Meshy export and return its shells, largest first. Z is up and the figure faces -Y."""
    path = os.path.join(SOURCES, name)
    before = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    o = [x for x in bpy.context.scene.objects if x not in before and x.type == "MESH"][0]
    for x in [x for x in bpy.context.scene.objects if x not in before and x is not o]:
        bpy.data.objects.remove(x)
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=1e-5)
    bpy.ops.mesh.separate(type="LOOSE")
    bpy.ops.object.mode_set(mode="OBJECT")
    shells = [Shell(x) for x in bpy.context.scene.objects if x not in before and x.type == "MESH"]
    shells.sort(key=lambda s: (-s.n, round(s.lo.z, 3), round(s.lo.x, 3), round(s.lo.y, 3)))
    for s in shells:
        s.obj.data.materials.clear()
    return shells


def paint(shell, m):
    """The whole shell in one material."""
    shell.obj.data.materials.clear()
    shell.obj.data.materials.append(m)
    for p in shell.obj.data.polygons:
        p.material_index = 0
    if shell.obj not in kit.PARTS:
        kit.PARTS.append(shell.obj)
    return shell


def paint_by(shell, mats, pick, cuts=()):
    """Several materials on one shell: `pick(centre, normal)` returns the index into `mats` for each face.
    `cuts` are (point, normal) planes the mesh is first sliced along, so a colour change follows a clean line."""
    me = shell.obj.data
    # Slots first: clearing them afterwards would reset every face to the first one.
    me.materials.clear()
    for m in mats:
        me.materials.append(m)
    bm = bmesh.new()
    bm.from_mesh(me)
    for co, no in cuts:
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no, dist=1e-5)
    bm.normal_update()
    picks = [pick(f.calc_center_median(), f.normal.copy()) for f in bm.faces]
    for f, i in zip(bm.faces, picks):
        f.material_index = i
    bm.to_mesh(me)
    bm.free()
    if shell.obj not in kit.PARTS:
        kit.PARTS.append(shell.obj)
    return shell


def facing(shell):
    """The outward normal of a flat shell (a shield): the direction of its thinnest extent, pointing away from the figure's axis."""
    me = shell.obj.data
    acc = Vector((0, 0, 0))
    ref = Vector((shell.c.x, shell.c.y, 0)).normalized()
    for p in me.polygons:
        n = p.normal
        acc += n * p.area * (1 if n.dot(ref) > 0 else -1)
    return acc.normalized()
