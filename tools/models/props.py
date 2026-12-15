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
from kit import reset, mat, box, cyl, sphere, ico, prism, poly, lathe, limb, export, clip_below, set_detail, PARTS  # noqa: E402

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
        cyl(0.028, 0.1, (0, 0, 0.05), P["trunk"], 6, 0.0, r2=0.022)
        tiers = [(0.15, 0.17, "pine_dark"), (0.125, 0.15, "pine_mid"), (0.095, 0.13, "pine_mid"), (0.06, 0.12, "pine_light")]
        z = 0.07
        for r, h, m in tiers:
            # Each tier droops to a soft skirt and tucks in under itself
            lathe([(r * 0.55, z + 0.012), (r, z), (r * 0.97, z + 0.02), (r * 0.5, z + h * 0.55), (0, z + h)], (0, 0, 0), P[m], 16)
            z += h * 0.6
    elif kind == "oak":
        cyl(0.035, 0.22, (0, 0, 0.11), P["trunk"], 6, 0.0, r2=0.025)
        cyl(0.015, 0.12, (0.05, 0, 0.2), P["trunk"], 5, 0.0, rot=(0, 0.7, 0))
        blobs = [(0, 0, 0.33, 0.15, "oak"), (0.1, 0.05, 0.28, 0.1, "oak_dark"), (-0.09, -0.04, 0.29, 0.1, "oak_dark"), (0.02, -0.1, 0.27, 0.09, "oak_dark"), (-0.02, 0.09, 0.31, 0.09, "oak"), (0.03, 0.02, 0.43, 0.09, "oak_light")]
        for x, y, z, r, m in blobs:
            ico(r, (x, y, z), P[m], 1)
    elif kind == "cabin":
        W, D, H = 0.26, 0.2, 0.13
        for i in range(5):
            z = 0.015 + i * 0.026
            m = P["log"] if i % 2 == 0 else P["log_dark"]
            for y in (-D / 2, D / 2):
                cyl(0.014, W + 0.03, (0, y, z), m, 6, 0.0, rot=(0, math.pi / 2, 0))
            for x in (-W / 2, W / 2):
                cyl(0.014, D + 0.03, (x, 0, z + 0.013), m, 6, 0.0, rot=(math.pi / 2, 0, 0))
        box(W - 0.02, D - 0.02, H, (0, 0, H / 2), P["log_dark"], 0.0)
        prism(D + 0.01, W, 0.09, (0, 0, H), P["log"], 0.0, (0, 0, math.pi / 2))
        slope = math.atan2(0.09, D / 2)
        for s in (-1, 1):
            box(W + 0.06, math.hypot(0.09, D / 2) + 0.04, 0.02, (0, s * (D / 4 + 0.012), H + 0.045 + 0.008), P["roof"], 0.004, (-s * slope, 0, 0))
        box(0.045, 0.045, 0.12, (0.07, 0.04, H + 0.07), P["stone"], 0.004)
        box(0.05, 0.02, 0.08, (-0.05, -D / 2 - 0.012, 0.04), P["dark"], 0.0)
        box(0.045, 0.02, 0.04, (0.06, -D / 2 - 0.014, 0.075), P["glow"], 0.0)
        cyl(0.018, 0.05, (0.15, -0.07, 0.025), P["log_end"], 6, 0.0)
    elif kind == "shepherdHut":
        cyl(0.11, 0.13, (0, 0, 0.065), P["stone"], 9, 0.006)
        for z in (0.03, 0.075, 0.11):
            cyl(0.112, 0.012, (0, 0, z), P["stone_dark"], 9, 0.0)
        cyl(0.15, 0.04, (0, 0, 0.145), P["thatch_dark"], 9, 0.006)
        cyl(0.145, 0.15, (0, 0, 0.165 + 0.075), P["thatch"], 9, 0.006, r2=0.015)
        box(0.05, 0.02, 0.08, (0, -0.105, 0.04), P["dark"], 0.0)
        box(0.04, 0.02, 0.035, (0.06, -0.09, 0.085), P["glow"], 0.0, (0, 0, 0.5))
    elif kind == "sheep":
        sphere(0.062, (0, 0, 0.09), P["wool"], 8, 5, (1.25, 0.95, 0.9))
        tufts = [(0.045, 0.025, 0.105, 0.04), (-0.045, -0.02, 0.1, 0.042), (0.0, -0.035, 0.11, 0.036), (-0.02, 0.035, 0.112, 0.036), (0.0, 0.0, 0.132, 0.034), (-0.075, 0.0, 0.095, 0.026)]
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
            for k, (dx, dy) in enumerate([(-0.012, -0.014), (0.012, 0.012), (0, 0)]):
                h = 0.1 + 0.015 * ((i + k) % 3)
                cyl(0.004, h, (x + dx, dy, 0.02 + h / 2), P["wheat_dark"], 4, 0.0)
                sphere(0.016, (x + dx, dy, 0.02 + h + 0.01), P["wheat"], 6, 4, (0.8, 0.8, 1.9))
            cyl(0.02, 0.012, (x, 0, 0.06), P["twine"], 6, 0.0)
    elif kind == "mound":
        cyl(0.2, 0.05, (0, 0, 0.025), P["terrace_low"], 8, 0.008, r2=0.18)
        cyl(0.15, 0.045, (0.02, 0.01, 0.07), P["terrace_mid"], 8, 0.008, r2=0.13)
        cyl(0.09, 0.04, (0.03, 0.01, 0.11), P["terrace_high"], 8, 0.008, r2=0.07)
        cyl(0.006, 0.14, (0.12, -0.08, 0.1), P["timber"], 4, 0.0, rot=(0.3, -0.4, 0))
        box(0.035, 0.005, 0.04, (0.14, -0.1, 0.035), P["iron"], 0.0, (0.3, -0.4, 0))
    elif kind == "kiln":
        clip_below(sphere(0.14, (0, 0, 0.0), P["kiln"], 10, 8, (1, 1, 0.95)))
        for a in [0.4, 1.3, 2.4, 3.6, 4.6, 5.4]:
            box(0.04, 0.006, 0.022, (math.cos(a) * 0.125, math.sin(a) * 0.125, 0.06), P["brick"], 0.0, (0, 0, a + math.pi / 2))
        box(0.075, 0.04, 0.08, (0, -0.13, 0.04), P["brick_dark"], 0.004)
        box(0.055, 0.02, 0.06, (0, -0.152, 0.035), P["glow_fire"], 0.0)
        box(0.05, 0.05, 0.28, (0.08, 0.06, 0.14), P["brick"], 0.004)
        box(0.065, 0.065, 0.02, (0.08, 0.06, 0.285), P["brick_dark"], 0.003)
        for i in range(3):
            box(0.06, 0.04, 0.02, (-0.15, 0.06 + i * 0.0, 0.01 + i * 0.022), P["brick" if i % 2 else "brick_dark"], 0.003)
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
        box(0.022, 0.022, 0.03, (0.055, -0.168, 0.13), P["glow_lantern"], 0.0)
    elif kind in ("goldNugget", "silverNugget"):
        o = ico(0.06, (0, 0, 0.03), P["gold" if kind == "goldNugget" else "silver"], 0, (1, 0.9, 0.75))
        jitter_obj(o, 0.02, 2)
        clip_below(o)
    elif kind == "cactus":
        cyl(0.035, 0.26, (0, 0, 0.13), P["cactus"], 8, 0.004)
        sphere(0.035, (0, 0, 0.26), P["cactus"], 8, 4)
        for s, h in ((1, 0.12), (-1, 0.16)):
            cyl(0.022, 0.06, (s * 0.05, 0, h), P["cactus_light"], 6, 0.0, rot=(0, s * math.pi / 2, 0))
            cyl(0.022, 0.08, (s * 0.075, 0, h + 0.04), P["cactus_light"], 6, 0.0)
            sphere(0.022, (s * 0.075, 0, h + 0.08), P["cactus_light"], 6, 4)
        sphere(0.015, (0, 0, 0.3), P["flower"], 6, 4)
    elif kind == "rock":
        o = ico(0.05, (0, 0, 0.012), P["sand_rock"], 1, (1.2, 1, 0.7))
        jitter_obj(o, 0.02, 9)
        clip_below(o)
        clip_below(ico(0.03, (0.04, 0.02, 0.006), P["sand_rock_dark"], 0, (1, 1, 0.8)))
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


KINDS = ["pine", "oak", "cabin", "shepherdHut", "sheep", "wheat", "mound", "kiln", "brickStack", "cart", "peak", "mine", "goldNugget", "silverNugget", "cactus", "rock", "bonePile", "logPile", "stump", "fallenLog", "fence", "rope", "crook", "coin", "reed"]
os.makedirs(OUT, exist_ok=True)
for kind in KINDS:
    if ONLY and kind not in ONLY:
        continue
    reset()
    set_detail(1 if kind in LOW_DETAIL else 2)
    P = M()
    build(kind, P)
    export(kind, pivot="foot", out=os.path.join(OUT, f"{kind}.glb"))
