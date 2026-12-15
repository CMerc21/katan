"""Standing figurines shared by the knights, the robber and the merchant (imported, not a piece script).

Chunky toy proportions (a big head on a short body) so a figure still reads at board size, built up in layers the
way a miniature is sculpted: mail under plate under cloth, straps, rivets, folds. A figure faces Blender -Y, which
is glTF +Z, the side the table camera sees. `s` scales the whole body.
"""
import math
import random

from kit import PARTS, box, cut, cyl, ico, lathe, limb, poly, pose, sheet, sphere, torus

# Heights on a scale-1 body, measured from the top of the plinth.
HIP = 0.27
WAIST = 0.34
SHOULDER = 0.54
HEAD = 0.71
FLAT = 0.8  # bodies are a little deeper than a circle is wide


def plinth(r, P, m="player", rim=None, top="grass", seed=1):
    """A round base in the owner's colour with a turf top strewn with stones and tufts; returns the height figures stand at."""
    lathe([(r, 0), (r * 1.01, 0.012), (r, 0.024), (r, 0.05), (r * 0.94, 0.078)], (0, 0, 0), P[m], 32)
    lathe([(r * 0.88, 0.07), (r * 0.88, 0.09), (r * 0.82, 0.1)], (0, 0, 0), P[top], 32)
    if rim:
        torus(r * 0.985, 0.014, (0, 0, 0.052), P[rim])
    rnd = random.Random(seed)
    for i in range(9):
        a = rnd.uniform(0, 2 * math.pi)
        d = r * rnd.uniform(0.5, 0.76)
        x, y = d * math.cos(a), d * math.sin(a)
        if abs(x) < 0.13 and -0.12 < y < 0.07:
            continue  # where the feet stand
        if i % 3 == 0:
            ico(rnd.uniform(0.016, 0.028), (x, y, 0.1), P["pebble"], 0, (1, 0.8, 0.6))
        else:
            for k in range(3):
                cyl(0.007, rnd.uniform(0.03, 0.05), (x + 0.012 * math.cos(k * 2.1), y + 0.012 * math.sin(k * 2.1), 0.115), P["tuft"], 4, 0.0, r2=0.0, rot=(0.25 * math.cos(k * 2.1), 0.25 * math.sin(k * 2.1), 0))
    return 0.1


def legs(P, z0, s=1.0, m="steel", boot="steel_dark", stance=0.068, under="mail"):
    """Armoured legs: mail thighs, knee cops, plate greaves and sabatons. With m other than steel, plain breeches and boots."""
    for sx in (-1, 1):
        x = sx * stance * s
        hip, knee, ankle = (x * 0.9, 0, z0 + (HIP + 0.02) * s), (x * 1.0, -0.012 * s, z0 + 0.165 * s), (x * 1.05, 0, z0 + 0.065 * s)
        if m == "steel":
            limb(hip, knee, 0.06 * s, 0.054 * s, P[under])
            limb(knee, ankle, 0.058 * s, 0.05 * s, P[m])
            sphere(0.04 * s, (knee[0], knee[1] - 0.036 * s, knee[2]), P[m], 10, 7, (1.05, 0.7, 1.05))
            sphere(0.014 * s, (knee[0], knee[1] - 0.064 * s, knee[2]), P["steel_dark"], 6, 4)
            box(0.012 * s, 0.02 * s, 0.085 * s, (ankle[0], -0.05 * s, z0 + 0.115 * s), P["steel_dark"], 0.004)
            # Sabaton: instep and toe cap over a dark sole
            sphere(0.056 * s, (ankle[0], -0.022 * s, z0 + 0.04 * s), P[m], 10, 7, (0.92, 1.25, 0.66))
            sphere(0.042 * s, (ankle[0], -0.075 * s, z0 + 0.03 * s), P[boot], 10, 6, (0.95, 1.1, 0.62))
        else:
            limb(hip, ankle, 0.06 * s, 0.05 * s, P[m])
            # A boot with a turned-down cuff
            limb((ankle[0], 0, z0 + 0.15 * s), ankle, 0.058 * s, 0.054 * s, P[boot])
            torus(0.058 * s, 0.014 * s, (ankle[0], 0, z0 + 0.155 * s), P[boot], seg=16, ring=6)
            sphere(0.058 * s, (ankle[0], -0.03 * s, z0 + 0.036 * s), P[boot], 10, 7, (0.9, 1.45, 0.62))
        sphere(0.05 * s, (ankle[0], -0.03 * s, z0 + 0.012 * s), P["black"], 8, 5, (1.0, 1.6, 0.3))


def torso(P, z0, s=1.0, m="player_cloth", belt="leather", buckle="gold", belly=0.0, folds=9, under="mail", collar="mail"):
    """A surcoat: a pleated skirt flaring over the hips, a waist and a broad chest, over a longer coat of mail. `belly` rounds it out (the merchant)."""
    prof = [(0.16, 0.17), (0.153, 0.22), (0.118 + belly, 0.33), (0.125 + belly * 0.6, 0.4), (0.145, 0.47), (0.14, 0.53), (0.09, 0.575), (0.055, 0.6)]
    lathe([(r * s, z0 + z * s) for r, z in prof], (0, 0, 0), P[m], 36, (1, FLAT, 1), ripple=(folds, 0.07, 0.0))
    if under:
        lathe([(0.146 * s, z0 + 0.135 * s), (0.142 * s, z0 + 0.2 * s), (0.12 * s, z0 + 0.3 * s)], (0, 0, 0), P[under], 28, (1, FLAT, 1), ripple=(7, 0.04, 0.0))
    if collar:
        lathe([(0.1 * s, z0 + 0.555 * s), (0.085 * s, z0 + 0.59 * s), (0.066 * s, z0 + 0.615 * s)], (0, 0, 0), P[collar], 24, (1, FLAT, 1))
    if belt:
        R = (0.12 + belly) * s
        torus(R, 0.018 * s, (0, 0, z0 + WAIST * s), P[belt], scale=(1, FLAT, 1))
        if buckle:
            box(0.05 * s, 0.018 * s, 0.05 * s, (0, -R * FLAT - 0.012 * s, z0 + WAIST * s), P[buckle], 0.008)
            box(0.026 * s, 0.022 * s, 0.026 * s, (0, -R * FLAT - 0.014 * s, z0 + WAIST * s), P[belt], 0.004)
            # The belt's tail hanging from the buckle
            box(0.026 * s, 0.012 * s, 0.09 * s, (0.035 * s, -R * FLAT - 0.014 * s, z0 + (WAIST - 0.05) * s), P[belt], 0.004, (0, 0.12, 0))


def pouch(P, z0, s, x, m="leather"):
    """A belt pouch with a flap and a stud, on the hip at x (in body widths)."""
    y = -math.sqrt(max(0.0, 1 - (x / 0.13) ** 2)) * 0.125 * FLAT * s - 0.02 * s
    box(0.06 * s, 0.04 * s, 0.065 * s, (x * s, y, z0 + (WAIST - 0.055) * s), P[m], 0.014)
    box(0.066 * s, 0.045 * s, 0.03 * s, (x * s, y - 0.002, z0 + (WAIST - 0.03) * s), P[m], 0.01)
    sphere(0.009 * s, (x * s, y - 0.026 * s, z0 + (WAIST - 0.045) * s), P["gold"], 6, 4)


def chest_cross(P, z0, s=1.0, m="cloth"):
    """A pale cross sewn on the breast of the surcoat."""
    band(0.149 * s, z0 + 0.375 * s, z0 + 0.54 * s, -0.13, 0.13, P[m], r_lo=0.131 * s, flat=FLAT, n=3, thick=0.006)
    band(0.151 * s, z0 + 0.45 * s, z0 + 0.495 * s, -0.42, 0.42, P[m], flat=FLAT, n=8, thick=0.006)


def arm(P, z0, s, side, elbow, hand, m="steel", hand_m="steel_dark", pauldron="steel", r=0.043, upper=None, cuff=None):
    """One arm from the shoulder through an elbow to a hand; `side` is -1 (the viewer's left) or 1. Armoured arms get a mail
    upper sleeve, an elbow cop, a plate forearm and a layered pauldron. Returns the hand's position."""
    sh = (side * 0.158 * s, 0, z0 + (SHOULDER - 0.02) * s)
    el = (side * elbow[0] * s, elbow[1] * s, z0 + elbow[2] * s)
    ha = (side * hand[0] * s, hand[1] * s, z0 + hand[2] * s)
    armoured = m == "steel"
    limb(sh, el, r * s, r * 0.92 * s, P[upper or ("mail" if armoured else m)])
    limb(el, ha, r * (1.02 if armoured else 0.92) * s, r * 0.9 * s, P[m])
    if armoured:
        sphere(r * 1.18 * s, el, P[m], 10, 7)
        sphere(0.012 * s, (el[0] + side * r * 1.1 * s, el[1], el[2]), P["steel_dark"], 6, 4)
    # A fist with a cuff where the glove or sleeve ends
    sphere(0.046 * s, ha, P[hand_m], 10, 7)
    mid = tuple(ha[i] + (el[i] - ha[i]) * 0.3 for i in range(3))
    sphere(r * 1.16 * s, mid, P[cuff or m], 10, 6, (1, 1, 0.75))
    if pauldron:
        px, pz = side * 0.165 * s, z0 + (SHOULDER + 0.005) * s
        sphere(0.074 * s, (px, 0, pz), P[pauldron], 12, 8, (1.05, 1, 0.8))
        sphere(0.066 * s, (px + side * 0.022 * s, 0, pz - 0.035 * s), P[pauldron], 12, 8, (1.0, 1, 0.62))
        sphere(0.056 * s, (px + side * 0.036 * s, 0, pz - 0.065 * s), P["steel_dark" if pauldron == "steel" else pauldron], 12, 8, (1.0, 1, 0.55))
        sphere(0.013 * s, (px - side * 0.01 * s, -0.064 * s, pz + 0.012 * s), P["gold"], 6, 4)
    return ha


def head(P, z0, s=1.0, m="skin", eyes=True, nose=True, brows="hair", ears=True):
    """A bare head with dot eyes, brows, a nose and ears; returns the z of its centre."""
    hz = z0 + HEAD * s
    sphere(0.108 * s, (0, 0, hz), P[m], 14, 10)
    if eyes:
        for x in (-0.04 * s, 0.04 * s):
            sphere(0.016 * s, (x, -0.096 * s, hz + 0.012 * s), P["black"], 8, 6)
            sphere(0.005 * s, (x + 0.004 * s, -0.111 * s, hz + 0.017 * s), P["cloth"], 5, 3)
            if brows:
                limb((x - 0.022 * s, -0.098 * s, hz + 0.04 * s + 0.006 * s * (1 if x < 0 else -1) * 0), (x + 0.022 * s, -0.098 * s, hz + 0.04 * s), 0.008 * s, 0.006 * s, P[brows], 6)
    if nose:
        sphere(0.022 * s, (0, -0.108 * s, hz - 0.012 * s), P[m], 8, 6, (0.9, 1, 1.15))
    if ears:
        for x in (-0.105 * s, 0.105 * s):
            sphere(0.024 * s, (x, 0, hz - 0.005 * s), P[m], 8, 5, (0.5, 0.9, 1.1))
    return hz


def moustache(P, hz, s=1.0, m="hair", droop=0.035):
    for sx in (-1, 1):
        limb((sx * 0.006 * s, -0.108 * s, hz - 0.038 * s), (sx * 0.052 * s, -0.094 * s, hz - (0.038 + droop) * s), 0.014 * s, 0.006 * s, P[m], 8)


def cape(P, z0, s=1.0, m="player_cloth", hem=0.1, spread=1.35, flare=0.24, clasp="gold"):
    """A cloak hanging from the shoulders round the back (+Y), in deep folds, with a clasp at each collarbone."""
    rows = []
    n, k = 28, 7
    for j in range(k + 1):
        t = j / k
        z = z0 + (SHOULDER + 0.035 - (SHOULDER + 0.035 - hem) * t) * s
        r = (0.15 + (flare - 0.15) * t ** 0.8) * s
        row = []
        for i in range(n + 1):
            a = (i / n - 0.5) * 2 * spread
            ripple = 1 + (0.02 + 0.09 * t) * math.sin(a * 7 + 0.8 * math.sin(a * 3))
            row.append((r * ripple * math.sin(a), (r * ripple * math.cos(a)) * FLAT + 0.012 * s, z))
        rows.append(row)
    sheet(rows, P[m], 0.018 * s)
    if clasp:
        for sx in (-1, 1):
            sphere(0.02 * s, (sx * 0.1 * s, -0.085 * s, z0 + 0.555 * s), P[clasp], 8, 6, (1, 0.6, 1))
        band(0.118 * s, z0 + 0.545 * s, z0 + 0.562 * s, -0.75, 0.75, P[clasp], flat=FLAT, n=8, thick=0.008)


def sword(P, at, length=0.42, s=1.0, rot=(0, 0, 0), blade="steel", guard="gold", wide=0.03):
    """A sword with its grip centred on `at`, the blade rising along +Z before `rot` turns it about the grip: a fullered blade, a guard with ball ends, a bound grip and a pommel."""
    x, y, z = at
    start = len(PARTS)
    cyl(0.014 * s, 0.09 * s, (x, y, z), P["leather"], 8, 0.0)
    for dz in (-0.022, 0.0, 0.022):
        torus(0.015 * s, 0.004 * s, (x, y, z + dz * s), P["black"], seg=10, ring=4)
    sphere(0.026 * s, (x, y, z - 0.058 * s), P[guard], 8, 6)
    box(0.15 * s, 0.03 * s, 0.026 * s, (x, y, z + 0.05 * s), P[guard], 0.009)
    for sx in (-1, 1):
        sphere(0.02 * s, (x + sx * 0.078 * s, y, z + 0.05 * s), P[guard], 8, 6)
    w, L = wide * s, length * s
    poly([(-w, 0), (w, 0), (w * 0.8, L * 0.84), (0, L), (-w * 0.8, L * 0.84)], 0.016 * s, (x, y + 0.008 * s, z + 0.06 * s), P[blade], 0.005, (math.pi / 2, 0, 0))
    box(w * 0.5, 0.02 * s, L * 0.7, (x, y, z + 0.06 * s + L * 0.38), P["steel_dark"], 0.003)
    return pose(PARTS[start:], at, rot)


HEATER = [(-0.105, 0.11), (0.105, 0.11), (0.105, 0.0), (0.09, -0.07), (0.055, -0.125), (0, -0.16), (-0.055, -0.125), (-0.09, -0.07), (-0.105, 0.0)]


def shield(P, at, s=1.0, rot=(0, 0, 0), kind="heater", rim="steel", emblem=None, size=1.0):
    """A shield facing -Y centred on `at`: the face in the owner's colour, a riveted metal rim, a gilt boss on a plate, and an optional
    pale device ("cross" or "pale", a single upright stripe)."""
    x, y, z = at
    k = s * size
    start = len(PARTS)
    if kind == "round":
        cyl(0.125 * k, 0.028 * k, (x, y, z), P[rim], 16, 0.006, rot=(math.pi / 2, 0, 0))
        cyl(0.105 * k, 0.03 * k, (x, y - 0.006 * k, z), P["player"], 16, 0.006, rot=(math.pi / 2, 0, 0))
        for i in range(8):
            a = i * math.pi / 4
            sphere(0.009 * k, (x + 0.115 * k * math.cos(a), y - 0.015 * k, z + 0.115 * k * math.sin(a)), P["gold"], 6, 4)
            # Planks of the board showing as shallow grooves
        for i in (-1, 1):
            box(0.006 * k, 0.012 * k, 0.19 * k, (x + i * 0.04 * k, y - 0.018 * k, z), P["black"], 0.0)
    else:
        poly([(px * 1.1 * k, pz * 1.1 * k - 0.003 * k) for px, pz in HEATER], 0.026 * k, (x, y + 0.016 * k, z), P[rim], 0.006, (math.pi / 2, 0, 0))
        poly([(px * k, pz * k) for px, pz in HEATER], 0.03 * k, (x, y + 0.01 * k, z), P["player"], 0.008, (math.pi / 2, 0, 0))
        for px, pz in HEATER:
            sphere(0.009 * k, (x + px * 1.04 * k, y - 0.012 * k, z + pz * 1.04 * k), P["gold"], 6, 4)
        if emblem == "cross":
            box(0.034 * k, 0.012 * k, 0.21 * k, (x, y - 0.022 * k, z - 0.015 * k), P["cloth"], 0.003)
            box(0.17 * k, 0.012 * k, 0.034 * k, (x, y - 0.022 * k, z + 0.035 * k), P["cloth"], 0.003)
        elif emblem == "pale":
            box(0.06 * k, 0.012 * k, 0.225 * k, (x, y - 0.022 * k, z - 0.02 * k), P["cloth"], 0.003)
    cz = z + (0.035 * k if emblem == "cross" else 0)
    cyl(0.04 * k, 0.012 * k, (x, y - 0.024 * k, cz), P[rim], 12, 0.003, rot=(math.pi / 2, 0, 0))
    sphere(0.03 * k, (x, y - 0.03 * k, cz), P["gold"], 10, 6, (1, 0.7, 1))
    return pose(PARTS[start:], at, rot)


def plume(P, hz, s=1.0, m="player_cloth", size=1.0, n=7):
    """A horsehair crest flowing back from the crown of a helm, from a little gilt socket."""
    cyl(0.022 * s, 0.03 * s, (0, 0.012 * s, hz + 0.135 * s), P["gold"], 8, 0.004)
    for i in range(n):
        t = i / (n - 1)
        r = (0.046 - 0.022 * t) * s * size
        for dx in (-0.016, 0.016):
            sphere(r, (dx * s * (1 - t), (0.01 + 0.2 * t * size) * s, hz + (0.15 + 0.08 * math.sin(t * math.pi * 0.85) * size - 0.055 * t) * s), P[m], 8, 6, (0.7, 1.15, 1))


def band(r, z_lo, z_hi, a0, a1, m, r_lo=None, thick=0.008, n=10, flat=1.0):
    """A strip wrapped round the Z axis at radius r between two heights, from angle a0 to a1 measured from the front (-Y): visor slits, trims, sewn devices."""
    r_lo = r if r_lo is None else r_lo
    rows = []
    for rr, z in ((r_lo, z_lo), (r, z_hi)):
        rows.append([(rr * math.sin(a0 + (a1 - a0) * i / n), -rr * math.cos(a0 + (a1 - a0) * i / n) * flat, z) for i in range(n + 1)])
    return sheet(rows, m, thick)


HELM = [(0.1, -0.125), (0.116, -0.06), (0.12, 0.02), (0.105, 0.08), (0.065, 0.118), (0, 0.132)]


def helm(P, z0, s=1.0, m="steel", slit="black", trim="steel_dark"):
    """A closed great helm with a T-shaped sight, a brow band studded with rivets, a comb over the crown and breathing holes; returns the z of the head's centre."""
    hz = z0 + HEAD * s
    lathe([(r * s, hz + z * s) for r, z in HELM], (0, 0, 0), P[m], 28)
    lathe([(0.104 * s, hz - 0.125 * s), (0.11 * s, hz - 0.112 * s), (0.104 * s, hz - 0.1 * s)], (0, 0, 0), P[trim], 28)
    band(0.1215 * s, hz + 0.0 * s, hz + 0.034 * s, -0.95, 0.95, P[slit])
    band(0.1215 * s, hz - 0.1 * s, hz + 0.005 * s, -0.1, 0.1, P[slit], r_lo=0.111 * s, n=3)
    # Brow band and its rivets
    torus(0.118 * s, 0.01 * s, (0, 0, hz + 0.048 * s), P[trim])
    for i in range(10):
        a = 2 * math.pi * (i + 0.5) / 10
        sphere(0.009 * s, (0.124 * s * math.cos(a), 0.124 * s * math.sin(a), hz + 0.048 * s), P["gold" if trim == "gold" else m], 6, 4)
    # The comb from brow to nape
    rows = [[(0, 0.118 * s * math.sin(a) * w, hz + 0.132 * s * math.cos(a) * w * (1.0 if abs(a) < 1.5 else 1.0)) for a in [(-1.25 + 2.5 * i / 12) for i in range(13)]] for w in (1.0, 1.13)]
    rows = [[(x, -y, z) for x, y, z in row] for row in rows]
    sheet(rows, P[trim], 0.014 * s)
    # Breathing holes either side of the sight
    for sx in (-1, 1):
        for i in range(3):
            for j in range(2):
                a = sx * (0.28 + 0.16 * i)
                rr = (0.1175 - 0.004 * j) * s
                sphere(0.0075 * s, (rr * math.sin(a), -rr * math.cos(a), hz - (0.04 + 0.03 * j) * s), P[slit], 5, 3)
    return hz


def coif(P, hz, s=1.0, m="mail"):
    """A mail hood framing a bare face."""
    hood = sphere(0.119 * s, (0, 0.006 * s, hz + 0.002 * s), P[m], 14, 10)
    cut(hood, sphere(0.094 * s, (0, -0.075 * s, hz + 0.0 * s), P[m], 12, 8, (0.95, 1, 1.0)))


def crown(P, hz, s=1.0, r=0.103, z=0.075, m="gold", points=7, jewels="glow"):
    torus(r * s, 0.016 * s, (0, 0, hz + z * s), P[m])
    for i in range(points):
        a = 2 * math.pi * i / points + math.pi / 2
        cyl(0.02 * s, 0.065 * s, (r * s * math.cos(a), r * s * math.sin(a), hz + (z + 0.04) * s), P[m], 6, 0.0, r2=0.0)
        sphere(0.008 * s, (r * s * math.cos(a), r * s * math.sin(a), hz + (z + 0.075) * s), P[m], 5, 3)
