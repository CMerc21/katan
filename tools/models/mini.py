"""
The miniature kit: helpers for the second-generation pieces (settlements, cities, roads, ships, the fleet, knights).

The brief is the chunky board-game miniature of the original Meshy figures (docs/art/models): a thick round base, bold
forms with nothing thinner than a few hundredths of a unit, two or three flat colours and one large area in the owner's
colour. Detail is a few big shapes, not many small ones: at play size a piece is some fifty pixels tall.

Everything here builds on kit.py (named materials, PARTS, export). Units as there: Z up, a piece about one unit across.
"""
import math
import random

import bpy  # noqa: I001
import bmesh
from mathutils import Matrix, Vector

import kit
from kit import box, cyl, ico, mat, sphere

TAU = 2 * math.pi


def palette():
    """kit's palette plus the colours only the miniatures use."""
    P = kit.palette()
    P.update(
        {
            "grass": mat("grass", "#86b257", 0.95),
            "grass_dark": mat("grass_dark", "#5f9145", 0.95),
            "earth": mat("earth", "#a98660", 0.95),
            "cobble": mat("cobble", "#c9c2b2", 0.9),
            "thatch": mat("thatch", "#d9b45a", 0.95),
            "thatch_dark": mat("thatch_dark", "#b8903c", 0.95),
            "plank": mat("plank", "#a57a4c", 0.85),
            "plank_dark": mat("plank_dark", "#7c5632", 0.85),
            "hull": mat("neutral_hull", "#8b6a45", 0.8),
            "hull_dark": mat("hull_dark", "#5a4028", 0.8),
            "sailcloth": mat("sailcloth", "#efe6cf", 0.9),
            "tar": mat("tar", "#2a2624", 0.8),
            "blood": mat("blood", "#8e2420", 0.8),
            "bone": mat("bone", "#e9e2cf", 0.8),
            "bronze": mat("bronze", "#b98a3e", 0.45),
            "player_dark": mat("player_dark", "#a12a1e", 0.8),
            "water": mat("water", "#3f7fa6", 0.4),
            "ember": mat("glow_ember", "#ff9a3c", 0.5, 3.0),
            "steel_light": mat("steel_light", "#d3d8de", 0.4),
        }
    )
    return P


# ---------------------------------------------------------------- mesh tools


def _apply(o):
    bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    return o


def mesh(verts, faces, m, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, name="mesh"):
    """A part from raw vertices and faces (index lists)."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    vs = [bm.verts.new(v) for v in verts]
    for f in faces:
        try:
            bm.faces.new([vs[i] for i in f])
        except ValueError:
            pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = rot
    return kit._add(o, m, bevel)


def frustum(w0, d0, w1, d1, h, loc, m, bevel=0.0, rot=(0, 0, 0), shift=(0, 0)):
    """A rectangular frustum: a w0 x d0 rectangle at the bottom, w1 x d1 at height h (its centre moved by `shift`).
    A side of zero closes to a ridge or a point: (w, d, w, 0) is a gable roof, (w, d, w * 0.4, 0) a hipped one, (w, d, 0, 0) a pyramid."""
    sx, sy = shift
    eps = 1e-4
    a, b = max(w1, eps) / 2, max(d1, eps) / 2
    verts = [(-w0 / 2, -d0 / 2, 0), (w0 / 2, -d0 / 2, 0), (w0 / 2, d0 / 2, 0), (-w0 / 2, d0 / 2, 0), (sx - a, sy - b, h), (sx + a, sy - b, h), (sx + a, sy + b, h), (sx - a, sy + b, h)]
    faces = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    o = mesh(verts, faces, m, loc, rot, bevel, "frustum")
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=eps * 4)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=eps * 4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    return o


def ngon(n, r0, r1, h, loc, m, bevel=0.0, rot=(0, 0, 0), turn=0.0):
    """A prism or cone with `n` flat sides, radius r0 at the bottom and r1 at the top (0 for a point), turned by `turn`."""
    verts, faces = [], []
    for r, z in ((r0, 0), (max(r1, 1e-4), h)):
        for i in range(n):
            a = turn + TAU * i / n
            verts.append((r * math.cos(a), r * math.sin(a), z))
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, n + j, n + i))
    faces.append(tuple(reversed(range(n))))
    faces.append(tuple(range(n, 2 * n)))
    o = mesh(verts, faces, m, loc, rot, bevel, "ngon")
    if r1 <= 1e-4:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=5e-4)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(o.data)
        bm.free()
    return o


def jitter(o, amount, seed=1, axes=(1, 1, 1), where=None):
    """Move every vertex by a random offset of up to `amount` (welded first, so faces stay joined). `where(co)` picks the vertices that move."""
    _apply(o)
    rnd = random.Random(seed)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    for v in bm.verts:
        if where is not None and not where(v.co):
            continue
        v.co += Vector(((rnd.random() - 0.5) * 2 * amount * axes[0], (rnd.random() - 0.5) * 2 * amount * axes[1], (rnd.random() - 0.5) * 2 * amount * axes[2]))
    bm.to_mesh(o.data)
    bm.free()
    return o


def subdivide(o, cuts=1):
    _apply(o)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=cuts, use_grid_fill=True)
    bm.to_mesh(o.data)
    bm.free()
    return o


def decimate(o, ratio):
    """Collapse to `ratio` of the faces: the irregular facets of a carved miniature rather than a primitive's rings."""
    _apply(o)
    mod = o.modifiers.new("dec", "DECIMATE")
    mod.ratio = ratio
    return _apply(o)


def warp(o, fn):
    """Move every vertex through fn(Vector) -> Vector, in the part's local space."""
    _apply(o)
    for v in o.data.vertices:
        v.co = fn(v.co.copy())
    return o


def bend_tip(o, z0, lean):
    """Lean everything above z0 by `lean` (x, y) per unit of height, squared: a hat's droop, a sagging ridge."""
    return warp(o, lambda p: p + Vector((lean[0], lean[1], 0)) * max(0.0, p.z - z0) ** 2)


def rock(r, loc, m, seed=1, scale=(1, 1, 0.7), rough=0.22, sub=1):
    """A boulder: a jittered icosphere."""
    o = ico(r, loc, m, sub, scale)
    return jitter(o, r * rough, seed)


def move(objs, by=(0, 0, 0), rot_z=0.0, about=(0, 0, 0), scale=1.0):
    """Shift, turn about Z and scale a group of parts already made."""
    t = Matrix.Translation(Vector(about) + Vector(by)) @ Matrix.Rotation(rot_z, 4, "Z") @ Matrix.Scale(scale, 4) @ Matrix.Translation(-Vector(about))
    bpy.context.view_layer.update()
    for o in objs:
        o.matrix_world = t @ o.matrix_world
    bpy.context.view_layer.update()
    return objs


class group:
    """`with group() as g:` collects the parts made inside it in g.parts, to pose or move them together."""

    def __enter__(self):
        self.start = len(kit.PARTS)
        self.parts = []
        return self

    def __exit__(self, *exc):
        self.parts = kit.PARTS[self.start :]
        return False


# ---------------------------------------------------------------- shared fittings


def base(P, r=0.5, h=0.1, top="grass", rim="player", sides=16, lip=0.045):
    """The miniature's base: a thick bevelled disc in the owner's colour with the ground set into its top. Returns the ground's height."""
    ngon(sides, r, r * 0.93, h, (0, 0, 0), P[rim], 0.018)
    ngon(sides, r - lip, r - lip - 0.012, 0.022, (0, 0, h - 0.004), P[top] if isinstance(top, str) else top, 0.006)
    return h + 0.018


def crenels_box(w, d, z, P_m, size=0.08, h=0.08, per_side=3, t=None, inset=0.0):
    """Merlons round the top of a rectangular wall: `per_side` on each face, the corner ones shared."""
    t = t or size * 0.75
    xs = [(-w / 2 + size / 2 + inset) + i * (w - size - 2 * inset) / (per_side - 1) for i in range(per_side)]
    ys = [(-d / 2 + size / 2 + inset) + i * (d - size - 2 * inset) / (per_side - 1) for i in range(per_side)]
    for x in xs:
        for y in (-d / 2 + t / 2 + inset, d / 2 - t / 2 - inset):
            box(size, t, h, (x, y, z + h / 2), P_m, 0.008)
    for y in ys[1:-1]:
        for x in (-w / 2 + t / 2 + inset, w / 2 - t / 2 - inset):
            box(t, size, h, (x, y, z + h / 2), P_m, 0.008)


def crenels_ring(r, z, P_m, n=8, size=0.08, h=0.08, t=0.06, centre=(0, 0), turn=0.0):
    """Merlons round the top of a round tower."""
    for i in range(n):
        a = turn + TAU * (i + 0.5) / n
        box(t, size, h, (centre[0] + (r - t / 2) * math.cos(a), centre[1] + (r - t / 2) * math.sin(a), z + h / 2), P_m, 0.008, (0, 0, a))


def banner(P, loc, w=0.1, h=0.2, m="player", face=-1, tip="gold", axis="y"):
    """A banner hung flat on a wall: a swallow-tailed cloth under a short rod. `face` is the side of the wall it hangs on (-1 = -Y or -X)."""
    x, y, z = loc
    pts = [(-w / 2, 0), (w / 2, 0), (w / 2, -h), (0, -h * 0.78), (-w / 2, -h)]
    verts = [(px, 0, pz) for px, pz in pts] + [(px, 0.016, pz) for px, pz in pts]
    n = len(pts)
    faces = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    rot = (0, 0, 0) if axis == "y" else (0, 0, math.pi / 2)
    off = 0.008 * face
    at = (x, y + off - (0.008 if axis == "y" else 0), z) if axis == "y" else (x + off, y, z)
    mesh(verts, faces, P[m], at, rot, 0.0, "banner")
    if axis == "y":
        box(w + 0.03, 0.022, 0.022, (x, y + off, z + 0.005), P[tip], 0.004)
    else:
        box(0.022, w + 0.03, 0.022, (x + off, y, z + 0.005), P[tip], 0.004)


def pennant(P, loc, pole=0.3, length=0.2, height=0.12, m="player", r=0.012, knob="gold", tails=True, turn=0.0):
    """A flagpole standing at `loc` with a thick pennant flying toward +X (turned by `turn` about the pole)."""
    x, y, z = loc
    with group() as g:
        cyl(r, pole, (x, y, z + pole / 2), P["pole"], 6, 0.0)
        sphere(r * 1.9, (x, y, z + pole + r), P[knob], 6, 4)
        kit.flag(length, height, (x + r, y, z + pole - 0.01), P[m], tails=tails, waves=1.0, amp=0.03, thick=0.02, cols=6)
    if turn:
        move(g.parts, rot_z=turn, about=(x, y, 0))
    return g.parts


def door(P, loc, w=0.12, h=0.2, face="front", m="door", frame="timber", depth=0.03, knob=True):
    """An arched plank door in a frame, on a wall facing -Y ("front") or +X ("side"); `loc` is the middle of its sill."""
    x, y, z = loc
    rot = (0, 0, 0) if face == "front" else (0, 0, math.pi / 2)
    out = (0, -1) if face == "front" else (1, 0)
    kit.arch(w + 0.045, h + 0.025, depth, (x, y, z), P[frame], rot, 0.006)
    kit.arch(w, h, depth, (x + out[0] * 0.012, y + out[1] * 0.012, z), P[m], rot, 0.004)
    if knob:
        side = (w * 0.26, 0) if face == "front" else (0, w * 0.26)
        sphere(0.014, (x + side[0] + out[0] * (depth / 2 + 0.014), y + side[1] + out[1] * (depth / 2 + 0.014), z + h * 0.45), P["gold"], 6, 4)


def lit_window(P, loc, w=0.08, h=0.1, face="front", frame="timber", depth=0.03, arched=True):
    """A lit window in a thick frame, on a wall facing -Y ("front"), +Y ("back"), +X ("side") or -X ("left"); `loc` is the middle of its sill."""
    x, y, z = loc
    rot = (0, 0, 0) if face in ("front", "back") else (0, 0, math.pi / 2)
    out = {"front": (0, -1), "back": (0, 1), "side": (1, 0), "left": (-1, 0)}[face]
    if arched:
        kit.arch(w + 0.04, h + 0.022, depth, (x, y, z - 0.012), P[frame], rot, 0.005)
        kit.arch(w, h, depth, (x + out[0] * 0.01, y + out[1] * 0.01, z), P["glow"], rot, 0.0)
    else:
        sx, sy = (w, depth) if face in ("front", "back") else (depth, w)
        box(sx + (0.04 if face in ("front", "back") else 0), sy + (0 if face in ("front", "back") else 0.04), h + 0.04, (x, y, z + h / 2), P[frame], 0.005)
        box(sx, sy, h, (x + out[0] * 0.01, y + out[1] * 0.01, z + h / 2), P["glow"], 0.0)


def slit(P, loc, h=0.1, w=0.022, face="front", m="black"):
    """An arrow slit: a dark slot sunk a hair proud of the wall so it shows without a boolean."""
    x, y, z = loc
    if face in ("front", "back"):
        box(w, 0.012, h, (x, y, z), P[m], 0.0)
    else:
        box(0.012, w, h, (x, y, z), P[m], 0.0)


def barrel(P, loc, r=0.05, h=0.11, m="plank", hoop="iron"):
    x, y, z = loc
    cyl(r, h, (x, y, z + h / 2), P[m], 10, 0.014)
    for k in (0.24, 0.76):
        cyl(r * 1.04, h * 0.1, (x, y, z + h * k), P[hoop], 10, 0.0)


def bush(P, loc, r=0.07, seed=1):
    x, y, z = loc
    rnd = random.Random(seed)
    for i in range(3):
        a = TAU * i / 3 + rnd.random()
        k = 0.45 * r
        rock(r * (0.75 + 0.3 * rnd.random()), (x + k * math.cos(a), y + k * math.sin(a), z + r * 0.45), P["grass_dark" if i else "tuft"], seed + i, (1, 1, 0.85), 0.18)


def logs(P, loc, n=3, length=0.16, r=0.03, rot=0.0, m=("plank", "plank_dark")):
    """A stack of logs lying along X (turned by `rot`): n on the bottom row, n - 1 above..."""
    x, y, z = loc
    with group() as g:
        row, level = n, 0
        k = 0
        while row > 0:
            for i in range(row):
                cx = (i - (row - 1) / 2) * r * 2.05
                cyl(r, length, (x, y + cx, z + r + level * r * 1.75), P[m[k % len(m)]], 7, 0.006, rot=(0, math.pi / 2, 0))
                k += 1
            row -= 1
            level += 1
    if rot:
        move(g.parts, rot_z=rot, about=(x, y, 0))
    return g.parts


def squircle(w, d, n, power=4.0, turn=0.0):
    """`n` points round a rounded rectangle w x d (a superellipse: power 2 is an ellipse, higher is squarer)."""
    out = []
    for i in range(n):
        a = turn + TAU * i / n
        c, s_ = math.cos(a), math.sin(a)
        out.append((w / 2 * math.copysign(abs(c) ** (2 / power), c), d / 2 * math.copysign(abs(s_) ** (2 / power), s_)))
    return out


def loft(rings, m, loc=(0, 0, 0), rot=(0, 0, 0), cap_top=True, cap_bottom=True, bevel=0.0):
    """A skin through closed rings of 3D points, all the same length, bottom to top."""
    n = len(rings[0])
    verts = [p for ring in rings for p in ring]
    faces = []
    for k in range(len(rings) - 1):
        for i in range(n):
            j = (i + 1) % n
            faces.append((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i))
    if cap_bottom:
        faces.append(tuple(reversed(range(n))))
    if cap_top:
        faces.append(tuple(range((len(rings) - 1) * n, len(rings) * n)))
    return mesh(verts, faces, m, loc, rot, bevel, "loft")


def thatch(w0, d0, w1, d1, h, loc, m, seed=1, n=18, shag=0.03, bulge=0.06, power=3.2):
    """One tier of a thatched roof: a rounded hip from a w0 x d0 eave up to w1 x d1, swelling outward on the way and ragged along the eave."""
    rnd = random.Random(seed)
    low = squircle(w0, d0, n, power)
    high = squircle(max(w1, 0.02), max(d1, 0.02), n, power)
    rings = []
    eave = []
    for x, y in low:
        k = 1 + (rnd.random() - 0.5) * 2 * shag / max(w0, d0) * 2
        eave.append((x * k, y * k, (rnd.random() - 0.6) * shag * 1.6))
    under = [(x * 0.9, y * 0.9, shag * 1.2) for x, y in low]
    rings.append(under)
    rings.append(eave)
    for t in (0.35, 0.7):
        ring = []
        for (x0, y0), (x1, y1) in zip(low, high):
            x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            r = math.hypot(x, y) or 1
            swell = bulge * math.sin(math.pi * t) * (1 + (rnd.random() - 0.5) * 0.5)
            ring.append((x + x / r * swell, y + y / r * swell, h * t + (rnd.random() - 0.5) * shag * 0.5))
        rings.append(ring)
    rings.append([(x, y, h) for x, y in high])
    return loft(rings, m, loc)


# ---------------------------------------------------------------- boats


def hull(length, beam, depth, loc, m, deck=None, bow=0.16, stern=0.1, fore=0.9, aft=0.5, transom=0.0, sections=11, rail=0.04, well=0.07, keel=0.5):
    """A boat hull along Y, bow at +Y, with bulwarks round a sunken deck (`deck` is the deck planking's material).
    `bow` and `stern` are how far the sheer rises at each end, `fore` and `aft` how sharp each end is (smaller is blunter),
    `transom` the stern's width as a share of the beam (0 for a double-ender), `keel` how far the bottom rises toward the ends.
    Returns a function giving (half breadth inside the rail, deck height, rail height) at a position t along the hull (0 stern, 1 bow)."""
    J = 6

    def station(t):
        s = math.sin(math.pi * t)
        k = s ** (aft if t < 0.5 else fore)
        if t < 0.5:
            k = max(k, transom)
        w = max(beam / 2 * k, 0.012)
        top = depth + bow * max(0.0, 2 * t - 1) ** 2 + stern * max(0.0, 1 - 2 * t) ** 2
        low = keel * depth * abs(2 * t - 1) ** 3
        return w, top, low

    rings, rows = [], []
    for i in range(sections):
        t = i / (sections - 1)
        y = (t - 0.5) * length
        w, top, low = station(t)
        wi = max(w - rail, w * 0.45)
        zd = top - well
        ring = []
        for j in range(J + 1):
            phi = math.pi * j / J
            ring.append((-w * math.cos(phi) * (0.86 + 0.14 * abs(math.cos(phi))), y, top - (top - low) * math.sin(phi) ** 0.7))
        ring += [(wi, y, top), (wi, y, zd), (-wi, y, zd), (-wi, y, top)]
        rings.append(ring)
        rows.append([(-wi, y, zd + 0.006), (wi, y, zd + 0.006)])
    loft(rings, m, loc)
    if deck is not None:
        o = kit.sheet(rows[1:-1] if transom == 0 else rows[:-1], deck, 0.012)
        o.location = loc

    def at(t):
        w, top, _low = station(t)
        return max(w - rail, w * 0.45), loc[2] + top - well, loc[2] + top

    at.outer = lambda t: station(t)[0]
    at.length = length
    at.y0 = loc[1]
    return at


def wale(at, m, drop=0.03, height=0.04, out=0.01, t0=0.04, t1=0.96, n=12, thick=0.016):
    """A strake along both sides of a hull made by `hull`, following its sheer: `drop` below the rail, `height` tall."""
    for sx in (-1, 1):
        rows = []
        for i in range(n + 1):
            t = t0 + (t1 - t0) * i / n
            w = at.outer(t) + out
            top = at(t)[2]
            y = at.y0 + (t - 0.5) * at.length
            rows.append([(sx * w, y, top - drop - height), (sx * w, y, top - drop)])
        kit.sheet(rows, m, thick)


def tri_sail(a, b, c, m, belly=0.06, thick=0.022, rows=5, cols=5, out=(0, 1, 0)):
    """A three-cornered sail: foot from a to b, peak at c, bellying along `out`."""
    a, b, c, out = Vector(a), Vector(b), Vector(c), Vector(out)
    grid = []
    for r in range(rows + 1):
        v = r / rows * 0.96
        p0, p1 = a.lerp(c, v), b.lerp(c, v)
        row = []
        for i in range(cols + 1):
            u = i / cols
            p = p0.lerp(p1, u) + out * belly * math.sin(math.pi * u) * math.sin(math.pi * (0.1 + 0.8 * v))
            row.append(tuple(p))
        grid.append(row)
    return kit.sheet(grid, m, thick)


def round_shield(P, loc, r=0.05, face=(1, 0, 0), m="player", rim="iron", boss="gold"):
    """A round shield hung flat against something, its face along `face` (an axis)."""
    x, y, z = loc
    rot = (0, math.pi / 2, 0) if abs(face[0]) > 0.5 else (math.pi / 2, 0, 0)
    k = 1 if (face[0] + face[1]) > 0 else -1
    d = Vector(face).normalized()
    cyl(r, 0.02, loc, P[rim] if isinstance(rim, str) else rim, 10, 0.0, rot=rot)
    cyl(r * 0.8, 0.02, tuple(Vector(loc) + d * 0.008), P[m] if isinstance(m, str) else m, 10, 0.0, rot=rot)
    sphere(r * 0.32, tuple(Vector(loc) + d * 0.02), P[boss], 6, 4)
    return k


def oar(P, a, b, r=0.012, blade=0.09, m="plank", width=0.05):
    """An oar from the rail at `a` to the water at `b`, a flat blade on its end."""
    kit.limb(a, b, r, r, P[m], 6)
    a, b = Vector(a), Vector(b)
    d = (b - a).normalized()
    u = d.cross(Vector((0, 0, 1))).normalized() * width / 2
    n = d.cross(u).normalized() * 0.008
    e0, e1 = b - d * blade * 0.6, b + d * blade * 0.4
    verts = [tuple(e + su * u + sn * n) for e in (e0, e1) for su in (-1, 1) for sn in (-1, 1)]
    return mesh(verts, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], P[m])
