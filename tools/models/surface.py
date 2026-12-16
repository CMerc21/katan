"""
Baked surface detail for the Blender-built models (imported by kit.py).

Every named material has a *surface kind* (masonry, roof tiles, wood, cloth, metal, foliage...). At export
the joined piece is unwrapped into one atlas, Cycles bakes what each texel needs to know (position, facing,
wood grain direction, material, ambient occlusion), and the surface patterns are then painted in numpy:

* a **detail map** (base colour texture): the pattern's light and dark, per-block and per-plank tints and the
  baked ambient occlusion, all hovering around white. The material keeps its flat colour as the glTF
  base colour *factor*, so the game can still swap in the owner's colour and the texture multiplies over it.
* a **normal map** from the pattern's height (mortar lines, tile lips, plank gaps, leaf clumps).

`scale` shrinks the pattern sizes for the scenery, which is built several times smaller than the pieces.
"""
import math

import bpy
import os

import numpy as np

# ---------------------------------------------------------------- noise


def _hash(ix, iy, iz, seed=0):
    n = (ix.astype(np.int64) * 374761393 + iy.astype(np.int64) * 668265263 + iz.astype(np.int64) * 2147483647 + seed * 1274126177) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    n = n ^ (n >> 16)
    return (n & 0xFFFFFF) / float(0xFFFFFF)


def vnoise(p, seed=0):
    """Value noise in [0, 1] at points p (N, 3)."""
    i = np.floor(p).astype(np.int64)
    f = p - i
    f = f * f * (3 - 2 * f)
    out = 0.0
    for dx in (0, 1):
        wx = f[:, 0] if dx else 1 - f[:, 0]
        for dy in (0, 1):
            wy = f[:, 1] if dy else 1 - f[:, 1]
            for dz in (0, 1):
                wz = f[:, 2] if dz else 1 - f[:, 2]
                out = out + wx * wy * wz * _hash(i[:, 0] + dx, i[:, 1] + dy, i[:, 2] + dz, seed)
    return out


def fbm(p, freq, octaves=3, seed=0):
    freq = np.asarray(freq, dtype=np.float64) * np.ones(3)
    out, amp, total = 0.0, 1.0, 0.0
    for o in range(octaves):
        out = out + amp * vnoise(p * freq * (2 ** o), seed + o * 17)
        total += amp
        amp *= 0.5
    return out / total


def worley(p, freq, seed=0):
    """Cell noise: distance to the nearest and second nearest feature point (in cells) and a random value per nearest cell."""
    q = p * freq
    i = np.floor(q).astype(np.int64)
    f1 = np.full(len(p), 9.0)
    f2 = np.full(len(p), 9.0)
    cell = np.zeros(len(p))
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1):
                cx, cy, cz = i[:, 0] + dx, i[:, 1] + dy, i[:, 2] + dz
                px = cx + _hash(cx, cy, cz, seed)
                py = cy + _hash(cx, cy, cz, seed + 1)
                pz = cz + _hash(cx, cy, cz, seed + 2)
                d = np.sqrt((q[:, 0] - px) ** 2 + (q[:, 1] - py) ** 2 + (q[:, 2] - pz) ** 2)
                closer = d < f1
                f2 = np.where(closer, f1, np.minimum(f2, d))
                cell = np.where(closer, _hash(cx, cy, cz, seed + 3), cell)
                f1 = np.where(closer, d, f1)
    return f1, f2, cell


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def grey(v):
    return np.repeat(np.asarray(v)[:, None], 3, axis=1)


def warm(v, amount):
    """Shift a grey tint warm (amount > 0) or cool (< 0), per texel."""
    return np.stack([v * (1 + amount), v, v * (1 - amount)], axis=1)


# ---------------------------------------------------------------- surfaces
# Each takes a dict of per-texel arrays: P (position), u/v (the face's own plane, v up on walls), g/c (along and
# across the wood grain), rnd (one random number per part), and the pattern scale s. Returns (tint RGB, height).


def _blocks(t, W, H, mortar, seed):
    u, v = t["u"], t["v"]
    row = np.floor(v / H)
    off = 0.5 * (row % 2) + 0.35 * _hash(row, row * 0, row * 0, seed)
    col = np.floor(u / W + off)
    fu = u / W + off - col
    fv = v / H - row
    rnd = _hash(col, row, t["axis"], seed + 5)
    rnd2 = _hash(col, row, t["axis"], seed + 9)
    edge = np.minimum(np.minimum(fu, 1 - fu) * W, np.minimum(fv, 1 - fv) * H)
    face = smooth(mortar * 0.35, mortar, edge)
    return face, rnd, rnd2


def masonry(t):
    s = t["s"]
    face, rnd, rnd2 = _blocks(t, 0.1 * s, 0.05 * s, 0.007 * s, 3)
    mottle = fbm(t["P"], 34 / s, 3, 1)
    tone = (0.84 + 0.26 * rnd) * (0.9 + 0.2 * mottle)
    tint = warm(tone, 0.07 * (rnd2 - 0.5) * 2)
    # A few stones gone mossy
    moss = smooth(0.62, 0.8, fbm(t["P"], 5 / s, 2, 8)) * (rnd2 > 0.55)
    tint = tint * (1 - moss[:, None] * np.array([0.22, 0.04, 0.3]))
    tint = tint * face[:, None] + (1 - face[:, None]) * 0.6
    height = face * (0.006 + 0.004 * rnd) * s + 0.0018 * s * mottle
    return tint, height


def brick(t):
    s = t["s"]
    face, rnd, rnd2 = _blocks(t, 0.055 * s, 0.024 * s, 0.004 * s, 13)
    mottle = fbm(t["P"], 60 / s, 2, 2)
    tint = warm((0.8 + 0.3 * rnd) * (0.92 + 0.16 * mottle), 0.1 * (rnd2 - 0.5))
    tint = tint * face[:, None] + (1 - face[:, None]) * np.array([0.95, 0.9, 0.82]) * 0.8
    return tint, face * 0.004 * s + 0.001 * s * mottle


def roof(t):
    s = t["s"]
    R, W = 0.055 * s, 0.05 * s
    u, v = t["u"], t["v"]
    row = np.floor(v / R)
    fv = v / R - row
    off = 0.5 * (row % 2)
    col = np.floor(u / W + off)
    fu = u / W + off - col
    rnd = _hash(col, row, t["axis"], 21)
    # The lip of each tile is rounded: its corners belong to the row below
    lip = 0.32 * (1 - np.sqrt(np.clip(1 - (2 * fu - 1) ** 2, 0, 1)))
    under = fv < lip
    gap = (np.abs(fu - 0.5) > 0.455) & ~under
    shade = np.where(under, 0.62, 0.74 + 0.26 * smooth(0.0, 0.5, 1 - fv))
    streak = fbm(np.stack([u * 90 / s, v * 9 / s, t["P"][:, 2] * 0], axis=1) + rnd[:, None] * 40, 1, 2, 4)
    tone = shade * (0.86 + 0.22 * rnd) * (0.93 + 0.14 * streak)
    tone = np.where(gap, tone * 0.6, tone)
    height = np.where(under, 0.0, (1 - fv) * 0.011 * s + 0.002 * s) - gap * 0.004 * s
    return warm(tone, 0.05 * (rnd - 0.5)), height


def wood(t, planks=True):
    s = t["s"]
    g, c = t["g"], t["c"]
    part = t["rnd"]
    PW = 0.05 * s
    k = c / PW + part * 7.3
    plank = np.floor(k)
    fc = k - plank
    rnd = _hash(plank, np.floor(part * 997), plank * 0, 31)
    grain = fbm(np.stack([g * 7 / s, c * 110 / s, part * 50 + plank * 3.7], axis=1), 1, 3, 6)
    ring = fbm(np.stack([g * 2 / s, c * 30 / s, part * 20], axis=1), 1, 2, 7)
    tone = (0.86 + 0.2 * (part - 0.5)) * (0.9 + 0.18 * (rnd - 0.5) * 2 * planks) * (0.82 + 0.3 * grain) * (0.94 + 0.12 * ring)
    gap = (np.minimum(fc, 1 - fc) < 0.05) & planks
    tone = np.where(gap, tone * 0.55, tone)
    # Knots here and there
    f1, _, cell = worley(np.stack([g / s, c * 3 / s, part * 13 + plank], axis=1), 9, 3)
    knot = (cell > 0.8) * smooth(0.22, 0.05, f1)
    tone = tone * (1 - 0.35 * knot)
    height = (grain - 0.5) * 0.0025 * s - gap * 0.005 * s - knot * 0.002 * s
    return warm(tone, 0.04 * (rnd - 0.5)), height


def bark(t):
    return wood(t, planks=False)


def plaster(t):
    s = t["s"]
    big = fbm(t["P"], 7 / s, 3, 11)
    fine = fbm(t["P"], 70 / s, 2, 12)
    f1, f2, _ = worley(t["P"], 9 / s, 14)
    crack = smooth(0.025, 0.0, f2 - f1) * smooth(0.5, 0.7, fbm(t["P"], 3 / s, 2, 15))
    tone = (0.88 + 0.16 * big) * (0.95 + 0.1 * fine) * (1 - 0.3 * crack)
    return warm(tone, 0.03 * (big - 0.5)), 0.003 * s * fine - 0.004 * s * crack


def cloth(t):
    s = t["s"]
    u, v = t["u"], t["v"]
    weave = 0.5 + 0.5 * np.sin(u * 2 * math.pi / (0.011 * s)) * np.sin(v * 2 * math.pi / (0.011 * s))
    wander = fbm(t["P"], 6 / s, 2, 41)
    fold = 0.5 + 0.5 * np.sin(u * 2 * math.pi / (0.085 * s) + wander * 9 + v * 6 / s)
    tone = (0.9 + 0.07 * weave) * (0.84 + 0.2 * fold) * (0.94 + 0.1 * wander)
    return grey(tone), 0.0012 * s * weave + 0.006 * s * fold


def metal(t):
    s = t["s"]
    P = t["P"]
    brushed = fbm(np.stack([t["u"] * 14 / s, t["v"] * 160 / s, P[:, 0] * 9 / s], axis=1), 1, 2, 51)
    f1, _, _ = worley(P, 26 / s, 52)
    scratch = smooth(0.74, 0.8, fbm(np.stack([t["u"] * 240 / s, t["v"] * 12 / s, P[:, 1] * 30 / s], axis=1), 1, 2, 53))
    tone = (0.86 + 0.18 * brushed) * (0.93 + 0.1 * smooth(0.0, 0.6, f1)) * (1 - 0.22 * scratch)
    return warm(tone, -0.02 + 0.03 * (brushed - 0.5)), 0.0014 * s * smooth(0.1, 0.6, f1) - 0.001 * s * scratch


def gold(t):
    s = t["s"]
    f1, _, cell = worley(t["P"], 30 / s, 57)
    big = fbm(t["P"], 12 / s, 2, 58)
    tone = (0.84 + 0.2 * smooth(0.0, 0.55, f1)) * (0.92 + 0.14 * big)
    return warm(tone, 0.05 * (cell - 0.5)), 0.0016 * s * smooth(0.0, 0.6, f1)


def leather(t):
    s = t["s"]
    f1, _, cell = worley(t["P"], 70 / s, 61)
    big = fbm(t["P"], 9 / s, 2, 62)
    tone = (0.8 + 0.24 * smooth(0.05, 0.6, f1)) * (0.88 + 0.2 * big)
    return warm(tone, 0.04 * (cell - 0.5)), 0.0014 * s * smooth(0.05, 0.6, f1)


def skin(t):
    s = t["s"]
    return warm(0.95 + 0.07 * fbm(t["P"], 14 / s, 2, 65), 0.03), np.zeros(len(t["u"]))


def foliage(t):
    s = t["s"]
    f1, f2, cell = worley(t["P"], 15 / s, 71)
    fine = fbm(t["P"], 90 / s, 2, 72)
    leaf = smooth(0.75, 0.1, f1)
    tone = (0.7 + 0.38 * leaf) * (0.92 + 0.14 * fine)
    tint = np.stack([tone * (1 + 0.16 * (cell - 0.5)), tone * (1 + 0.04 * (cell - 0.5)), tone * (1 - 0.2 * (cell - 0.5))], axis=1)
    return tint, 0.012 * s * leaf


def grass(t):
    s = t["s"]
    big = fbm(t["P"], 9 / s, 3, 75)
    blades = fbm(np.stack([t["P"][:, 0] * 160 / s, t["P"][:, 1] * 160 / s, t["P"][:, 2] * 20 / s], axis=1), 1, 2, 76)
    f1, _, cell = worley(t["P"], 22 / s, 77)
    flower = (cell > 0.9) * smooth(0.16, 0.08, f1)
    tone = (0.82 + 0.26 * big) * (0.88 + 0.22 * blades)
    tint = warm(tone, 0.06 * (big - 0.5))
    tint = tint * (1 - flower[:, None]) + flower[:, None] * np.array([1.5, 1.35, 0.9])
    return tint, 0.003 * s * blades


def thatch(t):
    s = t["s"]
    u, v = t["u"], t["v"]
    R = 0.06 * s
    row = np.floor(v / R)
    fv = v / R - row
    straw = fbm(np.stack([u * 170 / s, v * 10 / s, row * 5.1], axis=1), 1, 3, 81)
    tone = (0.72 + 0.28 * smooth(0.0, 0.6, 1 - fv)) * (0.78 + 0.36 * straw)
    return warm(tone, 0.05 * (straw - 0.5)), (1 - fv) * 0.008 * s + 0.003 * s * straw


def wool(t):
    s = t["s"]
    f1, _, cell = worley(t["P"], 36 / s, 85)
    curl = smooth(0.7, 0.05, f1)
    return grey((0.78 + 0.26 * curl) * (0.95 + 0.08 * cell)), 0.006 * s * curl


def rock(t):
    s = t["s"]
    P = t["P"]
    strata = fbm(P * np.array([5, 5, 26]) / s, 1, 3, 91)
    f1, f2, cell = worley(P * np.array([1, 1, 1.6]), 9 / s, 92)
    crack = smooth(0.06, 0.0, f2 - f1)
    fine = fbm(P, 80 / s, 2, 93)
    tone = (0.78 + 0.3 * strata) * (0.9 + 0.12 * cell) * (0.94 + 0.12 * fine) * (1 - 0.4 * crack)
    return warm(tone, 0.05 * (cell - 0.5)), 0.006 * s * strata - 0.008 * s * crack + 0.002 * s * fine


def snow(t):
    s = t["s"]
    big = fbm(t["P"], 10 / s, 2, 95)
    return warm(0.93 + 0.08 * big, -0.03), 0.003 * s * big


def earth(t):
    s = t["s"]
    big = fbm(t["P"], 12 / s, 3, 97)
    f1, _, cell = worley(t["P"], 40 / s, 98)
    pebble = (cell > 0.7) * smooth(0.3, 0.12, f1)
    tone = (0.82 + 0.26 * big) * (1 + 0.25 * pebble)
    return warm(tone, 0.04 * (big - 0.5)), 0.004 * s * big + 0.006 * s * pebble


def paint(t):
    s = t["s"]
    big = fbm(t["P"], 9 / s, 2, 101)
    fine = fbm(t["P"], 120 / s, 2, 102)
    chip = smooth(0.7, 0.78, fine) * smooth(0.5, 0.7, fbm(t["P"], 20 / s, 2, 103))
    tone = (0.92 + 0.1 * big) * (1 - 0.3 * chip)
    return grey(tone), 0.002 * s * fine - 0.002 * s * chip


def mail(t):
    """Chainmail: offset rows of little rings."""
    s = t["s"]
    R = 0.017 * s
    u, v = t["u"], t["v"]
    row = np.floor(v / (R * 0.8))
    fu = (u / R + 0.5 * (row % 2)) % 1 - 0.5
    fv = (v / (R * 0.8)) % 1 - 0.5
    d = np.sqrt(fu * fu + fv * fv)
    ring = smooth(0.14, 0.26, d) * smooth(0.52, 0.4, d)
    wander = fbm(t["P"], 10 / s, 2, 111)
    return grey((0.5 + 0.55 * ring) * (0.9 + 0.16 * wander)), 0.004 * s * ring


def hair(t):
    s = t["s"]
    strand = fbm(np.stack([t["u"] * 200 / s, t["v"] * 14 / s, t["P"][:, 1] * 30 / s], axis=1), 1, 3, 115)
    return warm(0.74 + 0.4 * strand, 0.05 * (strand - 0.5)), 0.004 * s * strand


def plain(t):
    n = len(t["u"])
    return np.ones((n, 3)), np.zeros(n)


SURFACES = {f.__name__: f for f in (mail, hair, masonry, brick, roof, wood, bark, plaster, cloth, metal, gold, leather, skin, foliage, grass, thatch, wool, rock, snow, earth, paint, plain)}

# The surface a material gets when `mat()` was not told: the first keyword its name contains.
KEYWORDS = [
    ("glow", "plain"), ("roof", "roof"), ("cloth", "cloth"), ("sail", "cloth"), ("cloak", "cloth"), ("mantle", "cloth"), ("coat", "cloth"), ("burlap", "cloth"), ("twine", "cloth"), ("rope", "cloth"),
    ("player", "paint"), ("thatch", "thatch"), ("wheat", "thatch"), ("sand_rock", "rock"), ("rock", "rock"), ("stone", "masonry"), ("kiln", "brick"), ("brick", "brick"), ("plaster", "plaster"),
    ("timber", "wood"), ("wood", "wood"), ("door", "wood"), ("hull", "wood"), ("frame", "wood"), ("log", "wood"), ("pole", "bark"), ("trunk", "bark"),
    ("steel", "metal"), ("iron", "metal"), ("silver", "metal"), ("gold", "gold"), ("leather", "leather"), ("skin", "skin"), ("pine", "foliage"), ("oak", "foliage"), ("bush", "foliage"), ("cactus", "foliage"),
    ("grass", "grass"), ("wool", "wool"), ("snow", "snow"), ("earth", "earth"), ("terrace", "earth"),
]


def surface_of(name):
    for key, kind in KEYWORDS:
        if key in name:
            return kind
    return "plain"


# ---------------------------------------------------------------- baking


def _bake_emit(piece, source, size):
    """Bake one per-texel quantity through an emission shader into a float image; returns (size, size, 3)."""
    img = bpy.data.images.new(f"bake_{source}", size, size, float_buffer=True, is_data=True)
    for index, slot in enumerate(piece.material_slots):
        m = slot.material
        nt = m.node_tree
        for n in list(nt.nodes):
            if n.name.startswith("bk_"):
                nt.nodes.remove(n)
        out = next((n for n in nt.nodes if n.type == "OUTPUT_MATERIAL"), None) or nt.nodes.new("ShaderNodeOutputMaterial")
        em = nt.nodes.new("ShaderNodeEmission")
        em.name = "bk_em"
        if source == "pos":
            src = nt.nodes.new("ShaderNodeNewGeometry")
            sock = src.outputs["Position"]
        elif source == "nor":
            src = nt.nodes.new("ShaderNodeNewGeometry")
            sock = src.outputs["True Normal"]
        elif source == "grain":
            src = nt.nodes.new("ShaderNodeAttribute")
            src.attribute_name = "grain"
            sock = src.outputs["Color"]
        else:  # "id": the part's random number and the material slot
            src = nt.nodes.new("ShaderNodeAttribute")
            src.attribute_name = "part"
            comb = nt.nodes.new("ShaderNodeCombineXYZ")
            comb.name = "bk_comb"
            sep = nt.nodes.new("ShaderNodeSeparateXYZ")
            sep.name = "bk_sep"
            nt.links.new(src.outputs["Vector"], sep.inputs[0])
            nt.links.new(sep.outputs["X"], comb.inputs["X"])
            comb.inputs["Y"].default_value = index
            sock = comb.outputs[0]
        src.name = "bk_src"
        nt.links.new(sock, em.inputs["Color"])
        nt.links.new(em.outputs[0], out.inputs["Surface"])
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.name = "bk_tex"
        tex.image = img
        nt.nodes.active = tex
    bpy.ops.object.bake(type="EMIT", margin=6, use_clear=True)
    px = np.array(img.pixels[:], dtype=np.float32).reshape(size, size, 4)
    bpy.data.images.remove(img)
    return px


def _bake_ao(piece, size, samples):
    img = bpy.data.images.new("bake_ao", size, size, float_buffer=True, is_data=True)
    for slot in piece.material_slots:
        nt = slot.material.node_tree
        for n in list(nt.nodes):
            if n.name.startswith("bk_"):
                nt.nodes.remove(n)
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.name = "bk_tex"
        tex.image = img
        nt.nodes.active = tex
    bpy.context.scene.cycles.samples = samples
    bpy.ops.object.bake(type="AO", margin=6, use_clear=True)
    px = np.array(img.pixels[:], dtype=np.float32).reshape(size, size, 4)[:, :, 0]
    bpy.data.images.remove(img)
    for slot in piece.material_slots:
        nt = slot.material.node_tree
        for n in list(nt.nodes):
            if n.name.startswith("bk_"):
                nt.nodes.remove(n)
    return px


def _dilate(img, mask, rounds=8):
    """Spread covered texels outward so filtering never samples an empty one."""
    img = img.copy()
    mask = mask.copy()
    for _ in range(rounds):
        acc = np.zeros_like(img)
        cnt = np.zeros(mask.shape, dtype=np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            sm = np.roll(mask, (dy, dx), axis=(0, 1))
            acc += np.roll(img, (dy, dx), axis=(0, 1)) * sm[..., None]
            cnt += sm
        grow = (~mask) & (cnt > 0)
        img[grow] = acc[grow] / cnt[grow][:, None]
        mask = mask | grow
    return img


# The occlusion is kept soft (0.5, it was 0.75): at play size a piece is some 50 px tall, and deep baked shade in every
# crease added up to a dark, dirty model on the board, however good it looked close up.
def bake(piece, size=1024, scale=1.0, ao_samples=24, ao_strength=0.5, bump=1.0):
    """Unwrap `piece`, paint its detail and normal maps, and return them as Blender images (detail sRGB, normal non-colour)."""
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 1
    sc.render.bake.use_selected_to_active = False
    # Ambient occlusion only from nearby geometry: creases and overlaps darken, open faces stay clean.
    if sc.world is None:
        sc.world = bpy.data.worlds.new("bake")
    sc.world.light_settings.distance = 0.22 * scale
    bpy.ops.object.select_all(action="DESELECT")
    piece.select_set(True)
    bpy.context.view_layer.objects.active = piece
    # One atlas for the whole piece
    uv = piece.data.uv_layers.new(name="atlas") if "atlas" not in piece.data.uv_layers else piece.data.uv_layers["atlas"]
    for layer in [l for l in piece.data.uv_layers if l.name != "atlas"]:
        piece.data.uv_layers.remove(layer)
    piece.data.uv_layers["atlas"].active = True
    piece.data.uv_layers["atlas"].active_render = True
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0.006, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")

    pos = _bake_emit(piece, "pos", size)
    nor = _bake_emit(piece, "nor", size)
    grain = _bake_emit(piece, "grain", size)
    ident = _bake_emit(piece, "id", size)
    ao = _bake_ao(piece, size, ao_samples)
    mask = pos[:, :, 3] > 0.5
    # Emission bakes carry no alpha on the margin texels; cover is where the normal has length.
    mask = np.linalg.norm(nor[:, :, :3], axis=2) > 0.5
    # Soften the occlusion inside each island: a few samples per texel are grainy, and grain reads as a painted texture.
    w = mask.astype(np.float32)
    for _ in range(4 if STYLE != "painted" else 1):
        acc, cnt = ao * w, w.copy()
        for ax in (0, 1):
            for sh in (-1, 1):
                acc = acc + np.roll(ao * w, sh, axis=ax)
                cnt = cnt + np.roll(w, sh, axis=ax)
        ao = np.where(mask, acc / np.maximum(cnt, 1e-6), ao)

    import os
    if os.environ.get("SURFACE_DEBUG"):
        print("[surface] cover", mask.mean(), "pos", np.abs(pos[:, :, :3]).max(), "alpha", pos[:, :, 3].max(), "nor", np.abs(nor[:, :, :3]).max(), "grain", grain[:, :, :3].max(), "id", ident[:, :, :2].max(axis=(0, 1)), "ao", ao.min(), ao.max())
    P = pos[:, :, :3][mask].astype(np.float64)
    N = nor[:, :, :3][mask].astype(np.float64)
    G = grain[:, :, :3][mask].astype(np.float64) * 2 - 1
    G /= np.maximum(np.linalg.norm(G, axis=1, keepdims=True), 1e-6)
    rnd = ident[:, :, 0][mask].astype(np.float64)
    slot = np.rint(ident[:, :, 1][mask]).astype(int)

    axis = np.argmax(np.abs(N), axis=1)
    u = np.where(axis == 0, P[:, 1], P[:, 0])
    v = np.where(axis == 2, P[:, 1], P[:, 2])
    g = np.einsum("ij,ij->i", P, G)
    side = np.cross(N, G)
    side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-6)
    c = np.einsum("ij,ij->i", P, side)

    tint = np.ones((len(P), 3))
    height = np.zeros(len(P))
    for index, s_ in enumerate(piece.material_slots):
        sel = slot == index
        if not sel.any():
            continue
        kind = s_.material.get("surface") or surface_of(s_.material.name)
        t = {"P": P[sel], "u": u[sel], "v": v[sel], "g": g[sel], "c": c[sel], "rnd": rnd[sel], "axis": axis[sel], "s": scale}
        if STYLE == "painted":
            tint[sel], height[sel] = SURFACES[kind](t)
        else:
            # Flat colour: no painted pattern, only a slight shift of value from one part to the next (stone to stone, plank to plank).
            tint[sel] = (1 + (t["rnd"] - 0.5) * PART_JITTER)[:, None]

    occl = 1 - ao_strength * (1 - np.clip(ao[mask], 0, 1)) ** 0.8
    tint = np.clip(tint * occl[:, None], 0, 1.6) / 1.15  # headroom: the game multiplies the factor back up
    detail = np.zeros((size, size, 3), dtype=np.float32)
    detail[mask] = tint
    detail = _dilate(detail, mask)

    # Height to a tangent-space normal: slopes measured in model units per texel, inside each island only.
    H = np.zeros((size, size), dtype=np.float32)
    H[mask] = height
    Pimg = pos[:, :, :3]
    normal = np.zeros((size, size, 3), dtype=np.float32)
    normal[:, :, 2] = 1
    grads = []
    for ax in (1, 0):
        hp, hm = np.roll(H, -1, axis=ax), np.roll(H, 1, axis=ax)
        pp, pm = np.roll(Pimg, -1, axis=ax), np.roll(Pimg, 1, axis=ax)
        mp, mm = np.roll(mask, -1, axis=ax), np.roll(mask, 1, axis=ax)
        dist = np.linalg.norm(pp - pm, axis=2)
        ok = mask & mp & mm & (dist > 1e-7) & (dist < 0.02 * max(scale, 0.3) * (1024 / size) * 3)
        grads.append(np.where(ok, (hp - hm) / np.maximum(dist, 1e-7), 0.0))
    gx, gy = grads
    k = bump
    nx, ny = -gx * k, -gy * k
    ln = np.sqrt(nx * nx + ny * ny + 1)
    normal[:, :, 0] = nx / ln
    normal[:, :, 1] = ny / ln
    normal[:, :, 2] = 1 / ln
    normal = normal * 0.5 + 0.5

    def image(name, rgb, colour):
        img = bpy.data.images.new(name, size, size, alpha=False)
        if not colour:
            img.colorspace_settings.name = "Non-Color"
        rgba = np.ones((size, size, 4), dtype=np.float32)
        rgba[:, :, :3] = rgb
        img.pixels.foreach_set(rgba.ravel())
        img.pack()
        return img

    # The detail map is authored as display values, so store it as sRGB without converting.
    return image("detail", np.clip(detail, 0, 1), True), image("normal", np.clip(normal, 0, 1), False)


HEADROOM = 1.15
# "painted" draws the procedural surfaces; "clean" and "facet" keep flat colours with baked shading only (kit.py shades "facet" flat).
STYLE = os.environ.get("KATAN_STYLE", "facet")
PART_JITTER = 0.16
