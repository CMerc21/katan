"""Standing figurines shared by the knights, the robber and the merchant (imported, not a piece script).

Chunky toy proportions (a big head on a short body) so a figure still reads at board size. A figure
faces Blender -Y, which is glTF +Z, the side the table camera sees. `s` scales the whole body.
"""
import math

from kit import PARTS, box, cyl, lathe, limb, poly, pose, sheet, sphere, torus

# Heights on a scale-1 body, measured from the top of the plinth.
HIP = 0.27
WAIST = 0.34
SHOULDER = 0.54
HEAD = 0.71
FLAT = 0.8  # bodies are a little deeper than a circle is wide


def plinth(r, P, m="player", rim=None, top="grass"):
    """A round base in the owner's colour with a turf top; returns the height figures stand at."""
    lathe([(r, 0), (r, 0.05), (r * 0.94, 0.078)], (0, 0, 0), P[m], 32)
    lathe([(r * 0.88, 0.07), (r * 0.88, 0.09), (r * 0.82, 0.1)], (0, 0, 0), P[top], 32)
    if rim:
        torus(r * 0.985, 0.014, (0, 0, 0.052), P[rim])
    return 0.1


def legs(P, z0, s=1.0, m="steel", boot="steel_dark", stance=0.068):
    for x in (-stance * s, stance * s):
        limb((x * 0.9, 0, z0 + (HIP + 0.02) * s), (x * 1.05, 0, z0 + 0.07 * s), 0.06 * s, 0.05 * s, P[m])
        sphere(0.058 * s, (x * 1.05, -0.028 * s, z0 + 0.036 * s), P[boot], 10, 7, (0.9, 1.45, 0.62))
        if m == "steel":
            sphere(0.036 * s, (x * 0.98, -0.045 * s, z0 + 0.165 * s), P["steel_dark"], 8, 5, (1, 0.7, 1))


def torso(P, z0, s=1.0, m="player", belt="leather", buckle="gold", belly=0.0):
    """A surcoat: a skirt flaring over the hips, a waist and a broad chest. `belly` rounds it out (the merchant)."""
    prof = [(0.155, 0.17), (0.15, 0.22), (0.118 + belly, 0.33), (0.125 + belly * 0.6, 0.4), (0.145, 0.47), (0.14, 0.53), (0.09, 0.575), (0.055, 0.6)]
    lathe([(r * s, z0 + z * s) for r, z in prof], (0, 0, 0), P[m], 28, (1, FLAT, 1))
    if belt:
        torus((0.118 + belly) * s, 0.017 * s, (0, 0, z0 + WAIST * s), P[belt], scale=(1, FLAT, 1))
        if buckle:
            box(0.04 * s, 0.02 * s, 0.04 * s, (0, -(0.118 + belly) * FLAT * s - 0.012 * s, z0 + WAIST * s), P[buckle], 0.006)


def arm(P, z0, s, side, elbow, hand, m="steel", hand_m="steel_dark", pauldron="steel", r=0.043):
    """One arm from the shoulder through an elbow to a hand; `side` is -1 (the figure's left as seen) or 1. Returns the hand's position."""
    sh = (side * 0.158 * s, 0, z0 + (SHOULDER - 0.02) * s)
    el = (side * elbow[0] * s, elbow[1] * s, z0 + elbow[2] * s)
    ha = (side * hand[0] * s, hand[1] * s, z0 + hand[2] * s)
    limb(sh, el, r * s, r * 0.92 * s, P[m])
    limb(el, ha, r * 0.92 * s, r * 0.82 * s, P[m])
    sphere(0.045 * s, ha, P[hand_m], 10, 7)
    if pauldron:
        sphere(0.072 * s, (side * 0.16 * s, 0, z0 + (SHOULDER + 0.005) * s), P[pauldron], 12, 8, (1.05, 1, 0.8))
    return ha


def head(P, z0, s=1.0, m="skin", eyes=True, nose=True):
    """A bare head with dot eyes; returns the z of its centre."""
    hz = z0 + HEAD * s
    sphere(0.108 * s, (0, 0, hz), P[m], 14, 10)
    if eyes:
        for x in (-0.04 * s, 0.04 * s):
            sphere(0.015 * s, (x, -0.097 * s, hz + 0.012 * s), P["black"], 8, 6)
    if nose:
        sphere(0.02 * s, (0, -0.107 * s, hz - 0.015 * s), P[m], 8, 6)
    return hz


def cape(P, z0, s=1.0, m="player", hem=0.1, spread=1.35, flare=0.24):
    """A cloak hanging from the shoulders round the back (+Y), rippling at the hem."""
    rows = []
    n, k = 14, 5
    for j in range(k + 1):
        t = j / k
        z = z0 + (SHOULDER + 0.03 - (SHOULDER + 0.03 - hem) * t) * s
        r = (0.15 + (flare - 0.15) * t ** 0.8) * s
        row = []
        for i in range(n + 1):
            a = (i / n - 0.5) * 2 * spread
            ripple = 1 + 0.07 * t * math.sin(a * 5)
            row.append((r * ripple * math.sin(a), (r * ripple * math.cos(a)) * FLAT + 0.012 * s, z))
        rows.append(row)
    return sheet(rows, P[m], 0.016 * s)


def sword(P, at, length=0.42, s=1.0, rot=(0, 0, 0), blade="steel", guard="gold", wide=0.03):
    """A sword with its grip centred on `at`, the blade rising along +Z before `rot` turns it about the grip."""
    x, y, z = at
    start = len(PARTS)
    cyl(0.014 * s, 0.09 * s, (x, y, z), P["leather"], 8, 0.0)
    sphere(0.024 * s, (x, y, z - 0.055 * s), P[guard], 8, 6)
    box(0.15 * s, 0.028 * s, 0.026 * s, (x, y, z + 0.05 * s), P[guard], 0.008)
    w, L = wide * s, length * s
    poly([(-w, 0), (w, 0), (w * 0.8, L * 0.84), (0, L), (-w * 0.8, L * 0.84)], 0.016 * s, (x, y + 0.008 * s, z + 0.06 * s), P[blade], 0.005, (math.pi / 2, 0, 0))
    return pose(PARTS[start:], at, rot)


HEATER = [(-0.105, 0.11), (0.105, 0.11), (0.105, 0.0), (0.09, -0.07), (0.055, -0.125), (0, -0.16), (-0.055, -0.125), (-0.09, -0.07), (-0.105, 0.0)]


def shield(P, at, s=1.0, rot=(0, 0, 0), kind="heater", rim="steel", emblem=None, size=1.0):
    """A shield facing -Y centred on `at`: the face in the owner's colour, a metal rim, a gilt boss and an optional pale cross."""
    x, y, z = at
    k = s * size
    start = len(PARTS)
    if kind == "round":
        cyl(0.125 * k, 0.028 * k, (x, y, z), P[rim], 16, 0.006, rot=(math.pi / 2, 0, 0))
        cyl(0.105 * k, 0.03 * k, (x, y - 0.006 * k, z), P["player"], 16, 0.006, rot=(math.pi / 2, 0, 0))
    else:
        poly([(px * 1.1 * k, pz * 1.1 * k - 0.003 * k) for px, pz in HEATER], 0.026 * k, (x, y + 0.016 * k, z), P[rim], 0.006, (math.pi / 2, 0, 0))
        poly([(px * k, pz * k) for px, pz in HEATER], 0.03 * k, (x, y + 0.01 * k, z), P["player"], 0.008, (math.pi / 2, 0, 0))
        if emblem:
            box(0.03 * k, 0.012 * k, 0.21 * k, (x, y - 0.022 * k, z - 0.015 * k), P[emblem], 0.003)
            box(0.17 * k, 0.012 * k, 0.03 * k, (x, y - 0.022 * k, z + 0.035 * k), P[emblem], 0.003)
    sphere(0.03 * k, (x, y - 0.026 * k, z + (0.035 * k if emblem else 0)), P["gold"], 10, 6, (1, 0.6, 1))
    return pose(PARTS[start:], at, rot)


def plume(P, hz, s=1.0, m="player", size=1.0, n=6):
    """A horsehair crest flowing back from the crown of a helm."""
    for i in range(n):
        t = i / (n - 1)
        r = (0.05 - 0.022 * t) * s * size
        sphere(r, (0, (0.01 + 0.19 * t * size) * s, hz + (0.135 + 0.075 * math.sin(t * math.pi * 0.85) * size - 0.05 * t) * s), P[m], 10, 7, (0.75, 1.1, 1))


def band(r, z_lo, z_hi, a0, a1, m, r_lo=None, thick=0.008, n=10):
    """A strip wrapped round the Z axis at radius r between two heights, from angle a0 to a1 measured from the front (-Y): visor slits, trims."""
    r_lo = r if r_lo is None else r_lo
    rows = []
    for rr, z in ((r_lo, z_lo), (r, z_hi)):
        rows.append([(rr * math.sin(a0 + (a1 - a0) * i / n), -rr * math.cos(a0 + (a1 - a0) * i / n), z) for i in range(n + 1)])
    return sheet(rows, m, thick)


HELM = [(0.1, -0.125), (0.116, -0.06), (0.12, 0.02), (0.105, 0.08), (0.065, 0.118), (0, 0.132)]


def helm(P, z0, s=1.0, m="steel", slit="black"):
    """A closed great helm with a T-shaped sight; returns the z of the head's centre."""
    hz = z0 + HEAD * s
    lathe([(0.06 * s, z0 + 0.585 * s), (0.075 * s, hz - 0.12 * s)], (0, 0, 0), P["steel_dark"], 20)
    lathe([(r * s, hz + z * s) for r, z in HELM], (0, 0, 0), P[m], 28)
    band(0.1215 * s, hz + 0.0 * s, hz + 0.034 * s, -0.95, 0.95, P[slit])
    band(0.1215 * s, hz - 0.1 * s, hz + 0.005 * s, -0.1, 0.1, P[slit], r_lo=0.111 * s, n=3)
    return hz


def crown(P, hz, s=1.0, r=0.103, z=0.075, m="gold", points=7):
    torus(r * s, 0.016 * s, (0, 0, hz + z * s), P[m])
    for i in range(points):
        a = 2 * math.pi * i / points + math.pi / 2
        cyl(0.02 * s, 0.065 * s, (r * s * math.cos(a), r * s * math.sin(a), hz + (z + 0.04) * s), P[m], 6, 0.0, r2=0.0)
