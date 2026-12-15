"""Little standing figures shared by the knights, the robber and the merchant (imported, not a piece script)."""
from kit import box, cyl, sphere


def plinth(r, P, m="player"):
    cyl(r, 0.06, (0, 0, 0.03), P[m], 10, 0.012)
    cyl(r * 0.88, 0.025, (0, 0, 0.072), P["stone_dark"], 10, 0.006)


def body(P, z0, height, torso, legs="black", arms=None, head="skin", scale=1.0):
    """Legs, torso (the tabard or coat) and a head; returns the z of the neck."""
    s = scale
    leg_h = height * 0.38
    for x in (-0.055 * s, 0.055 * s):
        box(0.07 * s, 0.08 * s, leg_h, (x, 0, z0 + leg_h / 2), P[legs], 0.008)
    tz = z0 + leg_h
    th = height * 0.4
    cyl(0.12 * s, th, (0, 0, tz + th / 2), P[torso], 8, 0.01, r2=0.095 * s)
    for x in (-0.135 * s, 0.135 * s):
        cyl(0.035 * s, th * 0.85, (x, 0, tz + th * 0.5), P[arms or torso], 6, 0.006)
    neck = tz + th
    sphere(0.085 * s, (0, 0, neck + 0.075 * s), P[head], 8, 6)
    return neck
