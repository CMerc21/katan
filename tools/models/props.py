"""
Terrain scenery (docs/props.md §3), one GLB per prop kind into
apps/web/public/models/props/<kind>.glb. Built at prop scale (hex radius 1)
with the base at z = 0: the board scales them by PROP_SCALE and the seeded
instance scale. Every part keeps a named material whose colour the board
bakes into the instanced geometry's vertex colours; `glow*` parts are lit
openings drawn unlit.

Usage: python props.py -- <out_dir> [kind ...]
"""
import math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import bmesh  # noqa: E402
from kit import reset, mat, box, cyl, sphere, ico, prism, poly, lathe, limb, export, clip_below, set_detail, PARTS, STYLE  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1:]
OUT = args[0]
ONLY = set(args[1:])


def M():
    return {
        "pine_dark": mat("pine_dark", "#2C5230"), "pine_mid": mat("pine_mid", "#4E8A3E"), "pine_light": mat("pine_light", "#7FB84E"),
        "trunk": mat("trunk", "#5E3F27"), "oak": mat("oak", "#6BA84A"), "oak_dark": mat("oak_dark", "#3F6F37"), "oak_light": mat("oak_light", "#8CC25A"),
        "log": mat("log", "#CC8552"), "log_dark": mat("log_dark", "#9E6238"), "log_end": mat("log_end", "#E3B98A"), "roof": mat("roof", "#8E3A28"), "roof_dark": mat("roof_dark", "#6F2B1E"),
        "wool": mat("wool", "#F4EFE6"), "wool_shade": mat("wool_shade", "#DCD5C8"), "face": mat("face", "#2B2118"),
        "stone": mat("stone", "#9A9A94"), "stone_dark": mat("stone_dark", "#77776F"), "thatch": mat("thatch", "#D9B25C"), "thatch_dark": mat("thatch_dark", "#B8913F"),
        "timber": mat("timber", "#A67C4F"), "wheat": mat("wheat", "#E0B44A"), "wheat_dark": mat("wheat_dark", "#B8822C"), "twine": mat("twine", "#8E6A3A"),
        "terrace_low": mat("terrace_low", "#E09A5E"), "terrace_mid": mat("terrace_mid", "#E08A55"), "terrace_high": mat("terrace_high", "#E9B27E"),
        "kiln": mat("kiln", "#9E3F2E"), "brick": mat("brick", "#C8553D"), "brick_dark": mat("brick_dark", "#A9432E"),
        "rock": mat("rock", "#5E6874"), "rock_light": mat("rock_light", "#7A8592"), "snow": mat("snow", "#F4EFE6"), "frame": mat("frame", "#C9976A"),
        "gold": mat("gold", "#E8B84A", 0.45), "silver": mat("silver", "#C9CFD6", 0.45), "iron": mat("iron", "#4A4A4E", 0.5),
        "cactus": mat("cactus", "#3F7A45"), "cactus_light": mat("cactus_light", "#5C9A5A"), "flower": mat("flower", "#E86A8A"),
        "sand_rock": mat("sand_rock", "#A8906E"), "sand_rock_dark": mat("sand_rock_dark", "#8C7556"), "bone": mat("bone", "#F4EFE6"),
        "dark": mat("dark", "#2B2118"), "soot": mat("soot", "#3A3532"), "grass": mat("grass", "#5E9A48"),
        "glow": mat("glow", "#FFC96B", 0.5, 3.0), "glow_fire": mat("glow_fire", "#FF7A33", 0.5, 3.0), "glow_lantern": mat("glow_lantern", "#FFD79A", 0.5, 3.0),
    }


def jitter_obj(o, amount, seed):
    """Deterministic vertex jitter for rocks and peaks."""
    rnd = random.Random(seed)
    for v in o.data.vertices:
        v.co.x += (rnd.random() - 0.5) * amount
        v.co.y += (rnd.random() - 0.5) * amount
        v.co.z += (rnd.random() - 0.5) * amount * 0.6


def crag(r, h, loc, m, seed, ridges=5, rough=0.2, t0=0.0, grow=1.0, segs=20, rings=7):
    """A mountain: a cone whose outline is pinched into ridges that twist as they climb. `t0` starts it part-way up (the snow cap)."""
    rnd = random.Random(seed)
    phase = [rnd.uniform(0, 6.28) for _ in range(3)]
    mesh = bpy.data.meshes.new("crag")
    bm = bmesh.new()
    loops = []
    for j in range(rings):
        t = t0 + (1 - t0) * j / rings
        ring = []
        for i in range(segs):
            a = 2 * math.pi * i / segs
            ridge = abs(math.sin(ridges / 2 * a + phase[0] + t * 1.4)) * rough + 0.08 * math.sin(2 * a + phase[1]) + 0.05 * math.sin(7 * a + phase[2] + t * 3)
            rr = r * (1 - t) ** 0.8 * (1 - rough * 0.5 + ridge) * grow
            edge = 0.03 * h * math.sin(3 * a + phase[1]) if (j == 0 and t0 > 0) else 0.0
            ring.append(bm.verts.new((rr * math.cos(a), rr * math.sin(a), h * t + edge)))
        loops.append(ring)
    tip = bm.verts.new((0.012 * math.cos(phase[0]), 0.012 * math.sin(phase[0]), h))
    for a_, b_ in zip(loops, loops[1:]):
        for i in range(segs):
            k = (i + 1) % segs
            bm.faces.new([a_[i], a_[k], b_[k], b_[i]])
    for i in range(segs):
        bm.faces.new([loops[-1][i], loops[-1][(i + 1) % segs], tip])
    bm.faces.new(list(reversed(loops[0])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    o = bpy.data.objects.new("crag", mesh)
    bpy.context.collection.objects.link(o)
    o.location = loc
    o.data.materials.append(m)
    PARTS.append(o)
    return o


# Small props drawn in large numbers build at the lower detail level to keep the instanced triangle count down.
LOW_DETAIL = {"wheat", "fence", "brickStack", "rope", "coin", "crook", "reed", "bonePile"}


def build(kind, P):
    if kind == "pine":
        # A flared, rooted trunk under six ragged tiers of boughs
        lathe([(0.04, 0), (0.028, 0.03), (0.022, 0.12)], (0, 0, 0), P["trunk"], 10, ripple=(5, 0.18, 0.0))
        tiers = [(0.15, 0.13, "pine_dark"), (0.135, 0.125, "pine_dark"), (0.115, 0.12, "pine_mid"), (0.095, 0.115, "pine_mid"), (0.072, 0.11, "pine_light"), (0.048, 0.11, "pine_light")]
        z = 0.07
        for i, (r, h, m) in enumerate(tiers):
            # Each tier droops to a soft skirt cut into boughs and tucks in under itself
            lathe([(r * 0.5, z + 0.016), (r, z), (r * 0.95, z + 0.018), (r * 0.5, z + h * 0.55), (0, z + h)], (0, 0, 0), P[m], 22, rot=(0, 0, i * 0.7), ripple=(7 if i < 4 else 5, 0.16, 0.0))
            z += h * 0.48
    elif kind == "oak":
        lathe([(0.055, 0), (0.036, 0.04), (0.03, 0.14), (0.026, 0.24)], (0, 0, 0), P["trunk"], 10, ripple=(5, 0.2, 0.0))
        limb((0.01, 0, 0.16), (0.09, 0.02, 0.27), 0.016, 0.01, P["trunk"], 6)
        limb((-0.01, 0, 0.18), (-0.08, -0.03, 0.27), 0.014, 0.009, P["trunk"], 6)
        blobs = [(0, 0, 0.33, 0.15, "oak"), (0.1, 0.05, 0.28, 0.1, "oak_dark"), (-0.09, -0.04, 0.29, 0.1, "oak_dark"), (0.02, -0.1, 0.27, 0.09, "oak_dark"), (-0.02, 0.09, 0.31, 0.09, "oak"), (0.03, 0.02, 0.43, 0.09, "oak_light"),
                 (0.09, -0.05, 0.37, 0.07, "oak"), (-0.08, 0.06, 0.38, 0.07, "oak_light"), (-0.05, -0.08, 0.39, 0.06, "oak_light"), (0.12, 0.0, 0.33, 0.06, "oak"), (-0.12, 0.02, 0.33, 0.055, "oak"), (0.0, 0.13, 0.26, 0.05, "oak_dark")]
        for i, (x, y, z, r, m) in enumerate(blobs):
            jitter_obj(ico(r, (x, y, z), P[m], 1), r * 0.16, 30 + i)
    elif kind == "cabin":
        W, D, H = 0.26, 0.2, 0.13
        for i in range(5):
            z = 0.015 + i * 0.026
            m = P["log"] if i % 2 == 0 else P["log_dark"]
            for y in (-D / 2, D / 2):
                cyl(0.014, W + 0.03, (0, y, z), m, 6, 0.0, rot=(0, math.pi / 2, 0))
                for x in (-(W + 0.03) / 2, (W + 0.03) / 2):
                    cyl(0.011, 0.003, (x, y, z), P["log_end"], 6, 0.0, rot=(0, math.pi / 2, 0))
            for x in (-W / 2, W / 2):
                cyl(0.014, D + 0.03, (x, 0, z + 0.013), m, 6, 0.0, rot=(math.pi / 2, 0, 0))
        box(W - 0.02, D - 0.02, H, (0, 0, H / 2), P["log_dark"], 0.0)
        prism(D + 0.01, W, 0.09, (0, 0, H), P["log"], 0.0, (0, 0, math.pi / 2))
        slope = math.atan2(0.09, D / 2)
        L = math.hypot(0.09, D / 2) + 0.04
        for s in (-1, 1):
            # Two courses of shingles a side, the upper lapping the lower
            for k in range(2):
                along = L * (0.27 + 0.48 * k)
                y = s * (along * math.cos(slope))
                z = H + 0.09 - along * math.sin(slope) + 0.012 + 0.006 * (1 - k)
                box(W + 0.06 - 0.01 * k, L * 0.56, 0.016, (0, y, z), P["roof" if k else "roof_dark"], 0.004, (-s * slope, 0, 0))
        box(W + 0.07, 0.022, 0.022, (0, 0, H + 0.105), P["log_dark"], 0.004)
        box(0.045, 0.045, 0.12, (0.07, 0.04, H + 0.07), P["stone"], 0.004)
        box(0.055, 0.055, 0.014, (0.07, 0.04, H + 0.135), P["stone_dark"], 0.003)
        # Door in a frame, a shuttered window, a porch step and firewood
        box(0.062, 0.016, 0.092, (-0.05, -D / 2 - 0.008, 0.046), P["timber"], 0.002)
        box(0.05, 0.02, 0.08, (-0.05, -D / 2 - 0.012, 0.04), P["dark"], 0.0)
        box(0.006, 0.006, 0.006, (-0.034, -D / 2 - 0.024, 0.042), P["gold"], 0.0)
        box(0.058, 0.016, 0.052, (0.06, -D / 2 - 0.01, 0.075), P["timber"], 0.002)
        box(0.045, 0.02, 0.04, (0.06, -D / 2 - 0.014, 0.075), P["glow"], 0.0)
        for sx in (-1, 1):
            box(0.016, 0.01, 0.046, (0.06 + sx * 0.036, -D / 2 - 0.02, 0.075), P["roof_dark"], 0.002)
        box(0.09, 0.03, 0.012, (-0.05, -D / 2 - 0.03, 0.006), P["stone"], 0.003)
        for i, (dx, dz) in enumerate(((0, 0), (0.034, 0), (0.017, 0.028))):
            cyl(0.016, 0.06, (0.13 + dx, -0.085, 0.016 + dz), P["log" if i % 2 else "log_dark"], 6, 0.0, rot=(math.pi / 2, 0, 0))
            cyl(0.013, 0.003, (0.13 + dx, -0.116, 0.016 + dz), P["log_end"], 6, 0.0, rot=(math.pi / 2, 0, 0))
    elif kind == "shepherdHut":
        cyl(0.11, 0.13, (0, 0, 0.065), P["stone"], 9, 0.006)
        lathe([(0.122, 0), (0.122, 0.02), (0.112, 0.035)], (0, 0, 0), P["stone_dark"], 18)
        # A thatch cone in three shaggy layers with a bound top-knot
        cyl(0.15, 0.04, (0, 0, 0.145), P["thatch_dark"], 9, 0.006)
        lathe([(0.155, 0.15), (0.15, 0.165), (0.08, 0.24)], (0, 0, 0), P["thatch"], 22, ripple=(11, 0.07, 0.0))
        lathe([(0.105, 0.2), (0.1, 0.215), (0.04, 0.285)], (0, 0, 0), P["thatch_dark"], 20, ripple=(9, 0.08, 0.0))
        lathe([(0.058, 0.255), (0.052, 0.27), (0.0, 0.33)], (0, 0, 0), P["thatch"], 16, ripple=(7, 0.1, 0.0))
        cyl(0.018, 0.012, (0, 0, 0.305), P["twine"], 8, 0.0)
        box(0.064, 0.018, 0.094, (0, -0.103, 0.047), P["timber"], 0.002)
        box(0.05, 0.02, 0.08, (0, -0.108, 0.04), P["dark"], 0.0)
        box(0.05, 0.016, 0.046, (0.062, -0.088, 0.085), P["timber"], 0.002, (0, 0, 0.5))
        box(0.04, 0.02, 0.035, (0.063, -0.091, 0.085), P["glow"], 0.0, (0, 0, 0.5))
        cyl(0.02, 0.04, (-0.1, -0.08, 0.02), P["timber"], 8, 0.004)
    elif kind == "sheep":
        sphere(0.062, (0, 0, 0.09), P["wool"], 8, 5, (1.25, 0.95, 0.9))
        tufts = [(0.045, 0.025, 0.105, 0.04), (-0.045, -0.02, 0.1, 0.042), (0.0, -0.035, 0.11, 0.036), (-0.02, 0.035, 0.112, 0.036), (0.0, 0.0, 0.132, 0.034), (-0.075, 0.0, 0.095, 0.026),
                 (0.04, -0.03, 0.09, 0.034), (-0.05, 0.03, 0.088, 0.034), (0.02, 0.04, 0.095, 0.03), (-0.03, -0.045, 0.085, 0.03), (0.035, 0.0, 0.128, 0.03), (-0.04, 0.005, 0.128, 0.03), (-0.088, 0.0, 0.11, 0.016)]
        for i, (x, y, z, r) in enumerate(tufts):
            ico(r, (x, y, z), P["wool" if i != 1 else "wool_shade"], 0)
        sphere(0.034, (0.082, 0, 0.105), P["face"], 7, 5, (1.25, 0.9, 1))
        ico(0.026, (0.06, 0, 0.135), P["wool"], 0)
        for s in (-1, 1):
            sphere(0.014, (0.07, s * 0.034, 0.118), P["face"], 5, 3, (0.7, 1.5, 0.6))
            sphere(0.006, (0.108, s * 0.016, 0.112), P["bone"], 4, 3)
        for x in (-0.035, 0.035):
            for y in (-0.025, 0.025):
                cyl(0.011, 0.06, (x, y, 0.03), P["face"], 4, 0.0)
    elif kind == "wheat":
        box(0.42, 0.09, 0.02, (0, 0, 0.01), P["wheat_dark"], 0.004)
        for i in range(7):
            x = -0.18 + i * 0.06
            # A sheaf: five stalks splaying from a twine band, each with a heavy ear
            for k, (dx, dy) in enumerate([(-0.014, -0.014), (0.014, 0.012), (0, 0), (-0.012, 0.016), (0.013, -0.015)]):
                h = 0.1 + 0.015 * ((i + k) % 3)
                top = (x + dx * 1.7, dy * 1.7, 0.02 + h)
                limb((x + dx * 0.4, dy * 0.4, 0.02), top, 0.004, 0.003, P["wheat_dark"], 4)
                sphere(0.014, (top[0], top[1], top[2] + 0.012), P["wheat" if (i + k) % 4 else "wheat_dark"], 6, 4, (0.8, 0.8, 2.0))
            cyl(0.02, 0.012, (x, 0, 0.055), P["twine"], 6, 0.0)
    elif kind == "stook":
        # Sheaves stood on end and leaned into each other to dry, ears up
        n = 6
        for i in range(n):
            a = 2 * math.pi * i / n + 0.3
            foot = (0.062 * math.cos(a), 0.062 * math.sin(a), 0.0)
            top = (0.012 * math.cos(a), 0.012 * math.sin(a), 0.13)
            limb(foot, top, 0.026, 0.014, P["wheat" if i % 2 else "wheat_dark"], 5)
            sphere(0.024, (top[0] * 1.6, top[1] * 1.6, 0.15), P["wheat"], 6, 4, (0.9, 0.9, 1.5))
            mid = tuple(f + (t - f) * 0.55 for f, t in zip(foot, top))
            sphere(0.021, mid, P["twine"], 6, 3, (1, 1, 0.45))
        sphere(0.03, (0, 0, 0.165), P["wheat_dark"], 6, 4, (1, 1, 1.3))
    elif kind == "haystack":
        # A rick: hay heaped round a pole, combed down in tiers, a ladder against it and a pitchfork stuck in
        lathe([(0.1, 0), (0.135, 0.03), (0.125, 0.085), (0.1, 0.09), (0.11, 0.1), (0.09, 0.16), (0.066, 0.165), (0.075, 0.175), (0.04, 0.225), (0, 0.25)], (0, 0, 0), P["wheat"], 14, ripple=(9, 0.07, 0.0))
        lathe([(0.138, 0.0), (0.142, 0.012), (0.12, 0.03)], (0, 0, 0), P["wheat_dark"], 14, ripple=(9, 0.07, 0.4))
        cyl(0.008, 0.09, (0, 0, 0.275), P["timber"], 5, 0.0)
        for s in (-1, 1):
            limb((0.15, s * 0.03, 0.0), (0.085, s * 0.03, 0.17), 0.007, 0.007, P["timber"], 4)
        for k in range(4):
            t = 0.2 + 0.2 * k
            limb((0.15 - 0.065 * t, -0.03, 0.17 * t), (0.15 - 0.065 * t, 0.03, 0.17 * t), 0.005, 0.005, P["timber"], 4)
        limb((-0.1, -0.09, 0.0), (-0.07, -0.05, 0.2), 0.006, 0.005, P["timber"], 4)
        for k in (-1, 0, 1):
            limb((-0.07 + k * 0.014, -0.05, 0.2), (-0.066 + k * 0.016, -0.044, 0.245), 0.003, 0.002, P["iron"], 4)
    elif kind == "hayBale":
        # Round bales off the field: two lying side by side and a third rolled up on top of them
        for i, (x, y, z, rz) in enumerate(((-0.06, 0.0, 0.055, 0.0), (0.06, 0.012, 0.055, 0.12), (0.0, 0.004, 0.148, -0.08))):
            cyl(0.055, 0.1, (x, y, z), P["wheat" if i != 1 else "wheat_dark"], 10, 0.008, rot=(math.pi / 2, 0, rz))
            for dy in (-0.028, 0.028):
                cyl(0.0565, 0.012, (x - dy * math.sin(rz), y + dy * math.cos(rz), z), P["twine"], 10, 0.0, rot=(math.pi / 2, 0, rz))
            for sy in (-1, 1):
                cyl(0.03, 0.006, (x - sy * 0.05 * math.sin(rz), y + sy * 0.05 * math.cos(rz), z), P["wheat_dark" if i != 1 else "wheat"], 8, 0.0, rot=(math.pi / 2, 0, rz))
    elif kind == "mound":
        cyl(0.2, 0.05, (0, 0, 0.025), P["terrace_low"], 8, 0.008, r2=0.18)
        cyl(0.15, 0.045, (0.02, 0.01, 0.07), P["terrace_mid"], 8, 0.008, r2=0.13)
        cyl(0.09, 0.04, (0.03, 0.01, 0.11), P["terrace_high"], 8, 0.008, r2=0.07)
        cyl(0.006, 0.14, (0.12, -0.08, 0.1), P["timber"], 4, 0.0, rot=(0.3, -0.4, 0))
        box(0.035, 0.005, 0.04, (0.14, -0.1, 0.035), P["iron"], 0.0, (0.3, -0.4, 0))
        for i, (x, y, z, r) in enumerate(((-0.13, 0.08, 0.05, 0.022), (0.1, 0.11, 0.05, 0.018), (-0.06, -0.1, 0.092, 0.016), (0.08, -0.03, 0.13, 0.014), (-0.15, -0.06, 0.05, 0.016))):
            ico(r, (x, y, z), P["terrace_high" if i % 2 else "terrace_mid"], 0, (1, 1, 0.7))
        for i, (x, y, z) in enumerate(((-0.1, 0.12, 0.05), (0.13, 0.05, 0.05), (-0.02, 0.11, 0.092), (0.0, -0.13, 0.05))):
            for k in range(3):
                cyl(0.005, 0.035, (x + 0.008 * k, y + 0.005 * (k % 2), z + 0.016), P["grass"], 4, 0.0, r2=0.0, rot=(0.2 * (k - 1), 0.15, 0))
    elif kind == "brickStack":
        for layer in range(3):
            for i in range(3):
                rot = layer % 2
                dx, dy = ((i - 1) * 0.032, 0) if not rot else (0, (i - 1) * 0.032)
                box(0.1 if not rot else 0.03, 0.03 if not rot else 0.1, 0.026, (dx * (0 if rot else 1), dy, 0.013 + layer * 0.027), P["brick" if (i + layer) % 2 else "brick_dark"], 0.003)
    elif kind == "cart":
        box(0.16, 0.1, 0.05, (0, 0, 0.07), P["timber"], 0.004)
        box(0.15, 0.09, 0.03, (0, 0, 0.1), P["brick"], 0.003)
        for y in (-0.06, 0.06):
            cyl(0.04, 0.015, (0, y, 0.04), P["log_dark"], 8, 0.0, rot=(math.pi / 2, 0, 0))
        for y in (-0.035, 0.035):
            cyl(0.006, 0.14, (0.14, y, 0.06), P["timber"], 4, 0.0, rot=(0, math.pi / 2 - 0.25, 0))
    elif kind == "peak":
        crag(0.2, 0.5, (-0.02, 0, 0), P["rock"], 7)
        crag(0.2, 0.5, (-0.02, 0, 0), P["snow"], 7, t0=0.6, grow=1.06)
        crag(0.115, 0.27, (0.12, 0.06, 0), P["rock_light"], 3, ridges=4)
        crag(0.115, 0.27, (0.12, 0.06, 0), P["snow"], 3, ridges=4, t0=0.68, grow=1.08)
        crag(0.07, 0.15, (-0.13, -0.1, 0), P["rock_light"], 11, ridges=3)
        for i, (x, y, r) in enumerate(((0.02, -0.17, 0.035), (-0.17, 0.05, 0.03), (0.17, -0.06, 0.028), (0.05, 0.17, 0.03), (-0.06, -0.19, 0.02))):
            o2 = ico(r, (x, y, r * 0.35), P["rock" if i % 2 else "rock_light"], 0, (1, 1, 0.8))
            jitter_obj(o2, r * 0.3, 70 + i)
            clip_below(o2)
    elif kind == "mine":
        o = ico(0.18, (0, 0.04, 0.03), P["rock"], 1, (1.1, 0.95, 0.85))
        jitter_obj(o, 0.04, 5)
        clip_below(o)
        for x in (-0.055, 0.055):
            box(0.028, 0.028, 0.15, (x, -0.15, 0.075), P["frame"], 0.003)
        box(0.16, 0.03, 0.03, (0, -0.15, 0.15), P["frame"], 0.003)
        box(0.085, 0.03, 0.12, (0, -0.14, 0.06), P["dark"], 0.0)
        for x in (-0.03, 0.03):
            box(0.008, 0.1, 0.006, (x, -0.2, 0.003), P["iron"], 0.0)
        box(0.06, 0.05, 0.035, (0, -0.21, 0.03), P["iron"], 0.003)
        ico(0.018, (0.01, -0.21, 0.055), P["gold"], 0)
        ico(0.014, (-0.012, -0.2, 0.052), P["silver"], 0)
        for x in (-0.022, 0.022):
            cyl(0.012, 0.008, (x * 1.5, -0.21, 0.012), P["dark"], 8, 0.0, rot=(0, math.pi / 2, 0))
        for y in (-0.165, -0.2, -0.235):
            box(0.08, 0.012, 0.005, (0, y, 0.002), P["frame"], 0.0)
        for x in (-0.07, 0.07):
            box(0.02, 0.02, 0.1, (x * 1.05, -0.165, 0.11), P["frame"], 0.002, (0, x * 9, 0))
        for i, (x, y, r) in enumerate(((0.13, -0.14, 0.035), (-0.14, -0.1, 0.04), (0.16, -0.06, 0.028), (-0.1, -0.17, 0.022))):
            o2 = ico(r, (x, y, r * 0.4), P["rock_light" if i % 2 else "rock"], 0, (1, 1, 0.8))
            jitter_obj(o2, r * 0.3, 40 + i)
            clip_below(o2)
        o3 = ico(0.1, (0.07, 0.09, 0.12), P["rock_light"], 1, (1, 0.9, 0.9))
        jitter_obj(o3, 0.03, 8)
        box(0.022, 0.022, 0.03, (0.055, -0.168, 0.13), P["glow_lantern"], 0.0)
    elif kind in ("goldNugget", "silverNugget"):
        o = ico(0.06, (0, 0, 0.03), P["gold" if kind == "goldNugget" else "silver"], 0, (1, 0.9, 0.75))
        jitter_obj(o, 0.02, 2)
        clip_below(o)
    elif kind == "cactus":
        lathe([(0.03, 0), (0.037, 0.03), (0.036, 0.24), (0.02, 0.275)], (0, 0, 0), P["cactus"], 16, ripple=(8, 0.12, 0.12))
        sphere(0.035, (0, 0, 0.26), P["cactus"], 8, 4)
        for s, h in ((1, 0.12), (-1, 0.16)):
            cyl(0.022, 0.06, (s * 0.05, 0, h), P["cactus_light"], 6, 0.0, rot=(0, s * math.pi / 2, 0))
            cyl(0.022, 0.08, (s * 0.075, 0, h + 0.04), P["cactus_light"], 6, 0.0)
            sphere(0.022, (s * 0.075, 0, h + 0.08), P["cactus_light"], 6, 4)
        sphere(0.015, (0, 0, 0.3), P["flower"], 6, 4)
    elif kind == "rock":
        o = ico(0.05, (0, 0, 0.012), P["sand_rock"], 1, (1.2, 1, 0.75))
        jitter_obj(o, 0.02, 9)
        clip_below(o)
        for i, (x, y, r, m) in enumerate(((0.045, 0.02, 0.03, "sand_rock_dark"), (-0.04, 0.03, 0.024, "sand_rock_dark"), (0.01, -0.045, 0.02, "sand_rock"), (-0.05, -0.02, 0.015, "sand_rock_dark"), (0.012, 0.004, 0.028, "sand_rock"))):
            o2 = ico(r, (x, y, r * 0.35 + (0.04 if i == 4 else 0)), P[m], 0, (1, 1, 0.8))
            jitter_obj(o2, r * 0.3, 60 + i)
            clip_below(o2)
        for k in range(3):
            cyl(0.005, 0.035, (0.055 + 0.008 * k, -0.03 + 0.006 * k, 0.017), P["grass"], 4, 0.0, r2=0.0, rot=(0.2 * (k - 1), 0.15, 0))
    elif kind == "bonePile":
        for i, a in enumerate((0.3, 1.5, 2.6)):
            cyl(0.008, 0.11, (0.02 * math.cos(a), 0.02 * math.sin(a), 0.01 + i * 0.008), P["bone"], 5, 0.0, rot=(0, math.pi / 2, a))
        sphere(0.03, (-0.04, 0.03, 0.025), P["bone"], 7, 5, (1.2, 1, 0.9))
        box(0.012, 0.004, 0.01, (-0.04, 0.0, 0.03), P["dark"], 0.0)
    elif kind == "logPile":
        for (y, z) in ((-0.032, 0.03), (0.032, 0.03), (0, 0.082)):
            cyl(0.03, 0.2, (0, y, z), P["log"], 7, 0.0, rot=(0, math.pi / 2, 0))
            for x in (-0.101, 0.101):
                cyl(0.027, 0.004, (x, y, z), P["log_end"], 7, 0.0, rot=(0, math.pi / 2, 0))
    elif kind == "stump":
        cyl(0.05, 0.06, (0, 0, 0.03), P["trunk"], 7, 0.0, r2=0.042)
        cyl(0.04, 0.004, (0, 0, 0.061), P["log_end"], 7, 0.0)
        box(0.03, 0.004, 0.05, (0.06, 0, 0.04), P["iron"], 0.0, (0, 0.6, 0))
    elif kind == "fallenLog":
        cyl(0.03, 0.26, (0, 0, 0.03), P["log"], 7, 0.0, rot=(0, math.pi / 2, 0))
        for x in (-0.131, 0.131):
            cyl(0.027, 0.004, (x, 0, 0.03), P["log_end"], 7, 0.0, rot=(0, math.pi / 2, 0))
        cyl(0.012, 0.08, (0.04, 0.04, 0.035), P["log"], 5, 0.0, rot=(0.9, 0, 0))
    elif kind == "fence":
        for i in range(5):
            x = -0.14 + i * 0.07
            box(0.016, 0.016, 0.09, (x, 0, 0.045), P["timber"], 0.002)
        for z in (0.035, 0.07):
            box(0.3, 0.008, 0.014, (0, 0, z), P["log_dark"], 0.002)
    elif kind == "rope":
        cyl(0.04, 0.02, (0, 0, 0.01), P["twine"], 10, 0.004)
        cyl(0.025, 0.022, (0, 0, 0.011), P["thatch_dark"], 10, 0.0)
    elif kind == "crook":
        cyl(0.005, 0.2, (0, 0, 0.1), P["timber"], 4, 0.0)
        cyl(0.004, 0.04, (0.015, 0, 0.21), P["timber"], 4, 0.0, rot=(0, 1.2, 0))
    elif kind == "coin":
        cyl(0.025, 0.008, (0, 0, 0.004), P["gold"], 10, 0.0)
    elif kind == "reed":
        for i, (x, y, h) in enumerate(((0, 0, 0.16), (0.015, 0.01, 0.12), (-0.012, 0.008, 0.14))):
            cyl(0.005, h, (x, y, h / 2), P["grass"], 4, 0.0)
            cyl(0.008, 0.03, (x, y, h + 0.01), P["trunk"], 5, 0.0)
    else:
        return False
    return True


KINDS = ["pine", "oak", "cabin", "shepherdHut", "sheep", "wheat", "stook", "haystack", "hayBale", "mound", "brickStack", "cart", "peak", "mine", "goldNugget", "silverNugget", "cactus", "rock", "bonePile", "logPile", "stump", "fallenLog", "fence", "rope", "crook", "coin", "reed"]
os.makedirs(OUT, exist_ok=True)
for kind in KINDS:
    if ONLY and kind not in ONLY:
        continue
    reset()
    set_detail(1 if kind in LOW_DETAIL or STYLE == "facet" else 2)
    P = M()
    build(kind, P)
    # The scenery is built at board size, about half the scale of a piece, so its surface patterns are drawn that much finer.
    export(kind, pivot="foot", out=os.path.join(OUT, f"{kind}.glb"), texture=128 if kind in LOW_DETAIL else 512, scale=0.45)
