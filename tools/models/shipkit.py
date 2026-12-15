"""Fittings shared by the ships (imported, not a piece script): rigging, rail shields, deck cargo, oars, a stern lantern."""
import math

from kit import box, cyl, limb, sphere, torus


def rig(P, top, feet, r=0.004, m="rope"):
    """Stays and shrouds: a taut line from the masthead to each foot."""
    for f in feet:
        limb(top, f, r, r, P[m], 5)


def ratlines(P, top, foot, n=4, half=0.03):
    """A rope ladder between a pair of shrouds running from `top` to `foot`."""
    for k in (-1, 1):
        limb((top[0], top[1] + k * 0.004, top[2]), (foot[0], foot[1] + k * half, foot[2]), 0.004, 0.004, P["rope"], 5)
    for i in range(1, n + 1):
        t = i / (n + 1)
        x, z = top[0] + (foot[0] - top[0]) * t, top[2] + (foot[2] - top[2]) * t
        w = 0.004 + (half - 0.004) * t
        limb((x, foot[1] - w, z), (x, foot[1] + w, z), 0.003, 0.003, P["rope"], 4)


def shields(P, x, ys, z, m="player", r=0.042, boss="gold", rim="iron"):
    """Round shields hung outboard along both rails."""
    for i, y in enumerate(ys):
        for sx in (-1, 1):
            cyl(r, 0.012, (sx * x, y, z), P[rim] if isinstance(rim, str) else rim, 10, 0.0, rot=(0, math.pi / 2, 0))
            cyl(r * 0.84, 0.016, (sx * (x + 0.002), y, z), (m[i % len(m)] if isinstance(m, (list, tuple)) else P[m]), 10, 0.0, rot=(0, math.pi / 2, 0))
            sphere(r * 0.3, (sx * (x + 0.01), y, z), P[boss], 6, 4)


def barrel(P, x, y, z, r=0.035, h=0.075, m="wood"):
    cyl(r, h, (x, y, z + h / 2), P[m], 10, 0.01)
    for dz in (0.25, 0.75):
        torus(r * 1.03, 0.005, (x, y, z + h * dz), P["iron"], seg=12, ring=4)


def crate(P, x, y, z, s=0.07, rot=0.0):
    box(s, s, s * 0.8, (x, y, z + s * 0.4), P["wood"], 0.005, (0, 0, rot))
    for k in (-1, 1):
        box(s * 1.05, 0.012, 0.012, (x, y, z + s * 0.4 + k * s * 0.28), P["timber"], 0.0, (0, 0, rot))


def oars(P, x, ys, z, length=0.3, m="wood"):
    """Oars run out through both rails, blades dipping toward the water."""
    for y in ys:
        for sx in (-1, 1):
            tip = (sx * (x + length * 0.9), y + 0.04, z - length * 0.42)
            limb((sx * (x - 0.03), y, z + 0.015), tip, 0.007, 0.007, P[m], 6)
            box(0.022, 0.012, 0.075, tip, P[m], 0.003, (0, sx * 1.1, 0))


def lantern(P, x, y, z, s=1.0):
    """A stern lantern on a short iron post."""
    limb((x, y, z), (x, y, z + 0.08 * s), 0.006, 0.006, P["iron"], 6)
    box(0.034 * s, 0.034 * s, 0.045 * s, (x, y, z + 0.1 * s), P["glow"], 0.005)
    box(0.042 * s, 0.042 * s, 0.01 * s, (x, y, z + 0.127 * s), P["iron"], 0.002)
    box(0.042 * s, 0.042 * s, 0.008 * s, (x, y, z + 0.075 * s), P["iron"], 0.002)


def wales(P, half_width, length, z, m="timber", n=2, drop=0.035):
    """Rubbing strakes along both sides of the hull."""
    for i in range(n):
        for sx in (-1, 1):
            box(0.014, length * (0.72 - 0.1 * i), 0.016, (sx * (half_width - 0.012 * i), 0, z - drop * i), P[m] if isinstance(m, str) else m, 0.003)
