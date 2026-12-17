"""The barbarian fleet's ship, three designs (`-- <out.glb> a|b|c`). Length along Y, bow at +Y.
The sail is a `player` part (the game draws it dark red) and the hull a `neutral` one (near black).

a  The dragon ship: a long low hull under a striped sail, shields along the rails, a horned dragon's head at the prow.
b  The ram: a war galley with a bronze beak, a fighting tower forward and a skull on its sail.
c  The corsair: a high-sterned raider under two ragged battened sails, lanterns burning aft.
"""
import math, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, box, cyl, sphere, sail, limb, flag, export  # noqa: E402
from mini import palette, frustum, ngon, hull, wale, oar, round_shield, crenels_box, group, move, rock, TAU  # noqa: E402

design = sys.argv[sys.argv.index("--") + 2] if len(sys.argv) > sys.argv.index("--") + 2 else "a"
reset()
P = palette()
SAIL = P["player"]


def dragon_ship():
    at = hull(1.1, 0.34, 0.15, (0, 0, 0), P["hull"], deck=P["plank_dark"], bow=0.2, stern=0.2, fore=1.1, aft=1.1, rail=0.035, well=0.05)
    wale(at, P["bone"], drop=0.008, height=0.03)
    # The prow: a neck that rears up and forward, a wedge of a head with horns and a burning eye
    for (p, q, r) in (((0, 0.48, 0.24), (0, 0.6, 0.4), 0.055), ((0, 0.6, 0.4), (0, 0.61, 0.53), 0.05), ((0, 0.61, 0.53), (0, 0.68, 0.6), 0.048)):
        limb(p, q, r, r * 0.92, P["hull_dark"], 7)
    frustum(0.15, 0.24, 0.09, 0.13, 0.11, (0, 0.74, 0.57), P["hull_dark"], 0.016)
    box(0.1, 0.18, 0.035, (0, 0.77, 0.545), P["blood"], 0.008)
    for sx in (-1, 1):
        ngon(5, 0.026, 0.0, 0.13, (sx * 0.052, 0.67, 0.65), P["bone"], 0.0, rot=(-0.5, sx * 0.4, 0))
        sphere(0.022, (sx * 0.066, 0.78, 0.635), P["ember"], 6, 4)
        for k in range(3):
            ngon(4, 0.014, 0.0, 0.035, (sx * 0.04, 0.79 + k * 0.026, 0.55), P["bone"], 0.0, rot=(math.pi, 0, 0))
    # The stern: a tail that curls back over the deck
    for (p, q, r) in (((0, -0.5, 0.26), (0, -0.6, 0.46), 0.036), ((0, -0.6, 0.46), (0, -0.58, 0.6), 0.03), ((0, -0.58, 0.6), (0, -0.5, 0.64), 0.024)):
        limb(p, q, r, r * 0.85, P["hull_dark"], 7)
    # Shields and oars
    for i in range(5):
        y = -0.3 + i * 0.15
        w = at.outer(0.5 + y / 1.1)
        top = at(0.5 + y / 1.1)[2]
        for sx in (-1, 1):
            round_shield(P, (sx * (w + 0.012), y, top - 0.02), 0.055, (sx, 0, 0), m=("blood", "bone", "iron")[i % 3], rim="iron", boss="bronze")
            if i % 2 == 0:
                oar(P, (sx * (w + 0.0), y + 0.07, top - 0.01), (sx * (w + 0.25), y + 0.0, 0.03), 0.01, 0.08, "plank_dark")
    # Mast and the striped sail
    _w, zd, _t = at(0.55)
    cyl(0.026, 0.62, (0, 0.05, zd + 0.31), P["plank_dark"], 8, 0.006)
    cyl(0.018, 0.64, (0, 0.072, zd + 0.57), P["plank_dark"], 6, 0.004, rot=(0, math.pi / 2, 0))
    for i in range(5):
        sail(0.58, 0.38, (0, 0.08, zd + 0.17), SAIL if i % 2 == 0 else P["bone"], belly=0.09, u0=i / 5, u1=(i + 1) / 5, thick=0.03)


def skull(x, y, z, s=1.0, face=1):
    """A bone skull standing proud of a sail, looking along +Y (face 1) or -Y."""
    sphere(0.075 * s, (x, y, z + 0.02 * s), P["bone"], 8, 6, (1, 0.35, 1))
    box(0.085 * s, 0.03, 0.06 * s, (x, y, z - 0.055 * s), P["bone"], 0.008)
    for sx in (-1, 1):
        sphere(0.022 * s, (x + sx * 0.03 * s, y + face * 0.022, z + 0.02 * s), P["black"], 6, 4, (1, 0.5, 1))
    for k in (-1, 0, 1):
        box(0.012 * s, 0.03, 0.035 * s, (x + k * 0.025 * s, y + face * 0.006, z - 0.062 * s), P["black"], 0.0)


def ram():
    at = hull(1.1, 0.38, 0.18, (0, 0, 0), P["hull"], deck=P["plank_dark"], bow=0.06, stern=0.26, fore=1.25, aft=0.7, rail=0.04, well=0.06)
    wale(at, P["blood"], drop=0.01, height=0.035)
    # The beak at the waterline, bound in bronze
    ngon(6, 0.07, 0.0, 0.3, (0, 0.5, 0.08), P["bronze"], 0.0, rot=(-math.pi / 2, 0, 0))
    ngon(6, 0.08, 0.075, 0.05, (0, 0.47, 0.08), P["iron"], 0.004, rot=(-math.pi / 2, 0, 0))
    # A fighting tower over the bow
    w, zd, top = at(0.78)
    box(0.24, 0.2, 0.2, (0, 0.3, zd + 0.1), P["hull_dark"], 0.012)
    with group() as g:
        crenels_box(0.26, 0.22, 0.0, P["plank_dark"], 0.07, 0.06, 3, 0.05)
    move(g.parts, by=(0, 0.3, zd + 0.2))
    # The stern rears up to a post with a lantern and a black flag
    for (p, q, r) in (((0, -0.5, 0.36), (0, -0.6, 0.62), 0.034), ((0, -0.6, 0.62), (0, -0.55, 0.78), 0.028)):
        limb(p, q, r, r * 0.85, P["hull_dark"], 7)
    box(0.06, 0.06, 0.075, (0, -0.52, 0.8), P["ember"], 0.01)
    box(0.075, 0.075, 0.02, (0, -0.52, 0.845), P["iron"], 0.004)
    # Spikes along the rails, oars in two banks
    for i in range(6):
        y = -0.36 + i * 0.11
        t = 0.5 + y / 1.1
        w, top = at.outer(t), at(t)[2]
        for sx in (-1, 1):
            ngon(4, 0.022, 0.0, 0.08, (sx * (w - 0.018), y, top - 0.005), P["bone"], 0.0)
            if i % 2 == 1:
                oar(P, (sx * w, y, top - 0.04), (sx * (w + 0.24), y - 0.05, 0.03), 0.011, 0.085, "plank_dark")
    # Mast and the sail with its skull
    _w, zd, _t = at(0.48)
    cyl(0.028, 0.66, (0, -0.02, zd + 0.33), P["plank_dark"], 8, 0.006)
    cyl(0.02, 0.6, (0, 0.002, zd + 0.6), P["plank_dark"], 6, 0.004, rot=(0, math.pi / 2, 0))
    sail(0.54, 0.4, (0, 0.012, zd + 0.19), SAIL, belly=0.09, thick=0.03)
    skull(0, 0.118, zd + 0.4, 1.0, 1)
    skull(0, 0.062, zd + 0.4, 1.0, -1)


def batten_sail(x, y, z, width, height, turn, n=4):
    """A junk's sail: cloth in `n` panels between bone battens, each panel a little narrower and more ragged than the one below."""
    with group() as g:
        for i in range(n):
            w = width * (1 - 0.1 * i)
            h = height / n
            frustum(w, 0.03, w * 0.93, 0.03, h - 0.012, (0.03 * i, 0, i * h), SAIL, 0.004)
            box(w + 0.05, 0.04, 0.022, (0.03 * i, 0, i * h - 0.004), P["bone"], 0.004)
        box(width * 0.66, 0.04, 0.022, (0.03 * n, 0, height - 0.004), P["bone"], 0.004)
    move(g.parts, by=(x, y, z), rot_z=turn)


def corsair():
    at = hull(1.0, 0.44, 0.22, (0, 0, 0), P["hull"], deck=P["plank_dark"], bow=0.1, stern=0.2, fore=0.75, aft=0.4, transom=0.6, rail=0.045, well=0.07)
    wale(at, P["blood"], drop=0.015, height=0.04)
    # Two decks of stern castle, spiked, with lanterns
    w, zd, top = at(0.1)
    box(2 * w + 0.1, 0.32, 0.2, (0, -0.36, top + 0.03), P["hull_dark"], 0.014)
    box(2 * w + 0.02, 0.2, 0.12, (0, -0.4, top + 0.18), P["plank_dark"], 0.012)
    frustum(2 * w + 0.06, 0.05, 2 * w + 0.1, 0.05, 0.3, (0, -0.5, 0.1), P["hull_dark"], 0.01)
    box(2 * w - 0.04, 0.02, 0.07, (0, -0.53, top - 0.03), P["blood"], 0.006)
    for sx in (-1, 1):
        for y in (-0.47, -0.33, -0.22):
            ngon(4, 0.022, 0.0, 0.08, (sx * (w + 0.03), y, top + 0.13), P["bone"], 0.0)
        box(0.05, 0.05, 0.065, (sx * (w - 0.01), -0.5, top + 0.275), P["ember"], 0.01)
        box(0.062, 0.062, 0.018, (sx * (w - 0.01), -0.5, top + 0.315), P["iron"], 0.004)
    # A skull under the bowsprit
    limb((0, 0.44, 0.34), (0, 0.68, 0.46), 0.02, 0.012, P["plank_dark"], 6)
    sphere(0.055, (0, 0.5, 0.3), P["bone"], 8, 6, (0.9, 1, 1))
    for sx in (-1, 1):
        sphere(0.016, (sx * 0.022, 0.548, 0.31), P["black"], 6, 4)
    # Two masts under battened sails, the after one smaller
    _w, zd, _t = at(0.6)
    cyl(0.028, 0.72, (0, 0.12, zd + 0.36), P["plank_dark"], 8, 0.006)
    batten_sail(-0.05, 0.14, zd + 0.16, 0.5, 0.5, math.radians(18))
    cyl(0.022, 0.5, (0, -0.2, zd + 0.25), P["plank_dark"], 8, 0.006)
    batten_sail(-0.03, -0.18, zd + 0.26, 0.34, 0.34, math.radians(18), n=3)
    with group() as g:
        flag(0.2, 0.1, (0, 0, 0), P["black"], tails=True, waves=1.0, amp=0.02, thick=0.022, cols=5)
    move(g.parts, by=(0, 0.12, zd + 0.76), rot_z=math.radians(-90))


{"a": dragon_ship, "b": ram, "c": corsair}[design]()
export(f"barbarian_ship_{design}")
