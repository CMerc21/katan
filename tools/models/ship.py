"""Ships, three designs (`-- <out.glb> a|b|c`). Length along Y, bow at +Y. The sail and pennant take the player's colour;
the hull is a `neutral` part, which the game draws in wood, or in black for a pirate.

a  The cog: a tubby trader with a castle at the stern and one broad striped square sail.
b  The dhow: a slim hull with a raked mast and one great three-cornered sail, an awning aft.
c  The galley: long and low under oars, a small square sail and a tall banner at the stern.
"""
import math, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, box, cyl, sphere, sail, limb, flag, export  # noqa: E402
from mini import palette, frustum, ngon, hull, wale, tri_sail, oar, barrel, pennant, group, move, bend_tip, TAU  # noqa: E402

design = sys.argv[sys.argv.index("--") + 2] if len(sys.argv) > sys.argv.index("--") + 2 else "a"
reset()
P = palette()


def striped_sail(width, height, loc, colours, belly=0.09, thick=0.03):
    n = len(colours)
    for i, c in enumerate(colours):
        sail(width, height, loc, P[c], belly=belly, u0=i / n, u1=(i + 1) / n, thick=thick)


def cog():
    at = hull(1.0, 0.46, 0.24, (0, 0, 0), P["hull"], deck=P["plank"], bow=0.15, stern=0.13, fore=0.7, aft=0.42, transom=0.55, rail=0.045, well=0.08)
    # Stern castle and a small forecastle
    w, zd, top = at(0.1)
    box(2 * w + 0.11, 0.27, 0.09, (0, -0.37, top + 0.03), P["hull_dark"], 0.014)
    for sx in (-1, 1):
        for y in (-0.48, -0.37, -0.26):
            box(0.04, 0.04, 0.07, (sx * (w + 0.03), y, top + 0.105), P["plank"], 0.008)
    box(2 * w + 0.11, 0.035, 0.035, (0, -0.495, top + 0.12), P["plank"], 0.008)
    wale(at, P["player"], drop=0.02, height=0.045)
    box(0.03, 0.035, 0.2, (0, -0.515, 0.17), P["hull_dark"], 0.006)  # rudder
    box(0.03, 0.08, 0.14, (0, -0.55, 0.11), P["hull_dark"], 0.008)
    w, zd, top = at(0.88)
    box(2 * w + 0.07, 0.16, 0.05, (0, 0.4, top + 0.005), P["hull_dark"], 0.012)
    limb((0, 0.44, top), (0, 0.66, top + 0.13), 0.018, 0.012, P["plank_dark"], 6)
    # Mast, yard and the sail
    _w, zd, _t = at(0.55)
    cyl(0.03, 0.7, (0, 0.06, zd + 0.35), P["plank_dark"], 8, 0.006)
    cyl(0.02, 0.66, (0, 0.085, zd + 0.6), P["plank_dark"], 6, 0.004, rot=(0, math.pi / 2, 0))
    striped_sail(0.6, 0.42, (0, 0.095, zd + 0.17), ["player", "player_dark", "player", "player_dark", "player"])
    ngon(8, 0.05, 0.065, 0.05, (0, 0.06, zd + 0.66), P["plank"], 0.006)
    pennant(P, (0, 0.06, zd + 0.7), pole=0.14, length=0.2, height=0.09, r=0.01, turn=math.radians(-90))
    barrel(P, (0.09, -0.12, zd), 0.045, 0.09)
    barrel(P, (-0.08, -0.16, zd), 0.04, 0.08)
    box(0.1, 0.1, 0.08, (-0.06, 0.26, zd + 0.04), P["plank"], 0.01, (0, 0, 0.3))


def dhow():
    at = hull(1.06, 0.36, 0.2, (0, 0, 0), P["hull"], deck=P["plank"], bow=0.24, stern=0.2, fore=1.0, aft=0.7, rail=0.04, well=0.07)
    # A curved stem with a gilt tip, a tall sternpost
    limb((0, 0.5, 0.36), (0, 0.6, 0.52), 0.022, 0.016, P["hull_dark"], 6)
    sphere(0.028, (0, 0.61, 0.54), P["gold"], 8, 6)
    limb((0, -0.5, 0.3), (0, -0.56, 0.5), 0.022, 0.016, P["hull_dark"], 6)
    # Raked mast, the long yard and the lateen sail
    _w, zd, _t = at(0.6)
    limb((0, 0.08, zd), (0, 0.17, zd + 0.6), 0.028, 0.02, P["plank_dark"], 8)
    # The yard runs from low over the bow to high over the stern, swung a little across the hull so the sail shows from every side.
    a, b, c = (0.1, 0.52, 0.38), (-0.12, -0.3, zd + 0.14), (-0.1, -0.36, 0.9)
    limb((0.115, 0.6, 0.33), (-0.11, -0.4, 0.94), 0.017, 0.012, P["plank_dark"], 6)
    tri_sail(a, b, c, P["player"], belly=0.13, thick=0.03, out=(0.97, 0.24, 0), rows=5, cols=5)
    wale(at, P["player_dark"], drop=0.015, height=0.04)
    # An awning over the stern, cargo forward of it
    w, zd, top = at(0.2)
    for sx in (-1, 1):
        for y in (-0.38, -0.2):
            cyl(0.012, 0.16, (sx * (w - 0.01), y, top + 0.06), P["plank_dark"], 5, 0.0)
    frustum(2 * w + 0.08, 0.26, 2 * w - 0.04, 0.26, 0.05, (0, -0.29, top + 0.13), P["player_dark"], 0.008)
    _w, zd, _t = at(0.45)
    barrel(P, (0.05, -0.05, zd), 0.04, 0.085)
    box(0.09, 0.09, 0.07, (-0.05, 0.0, zd + 0.035), P["plank"], 0.01, (0, 0, 0.4))
    pennant(P, (0, -0.56, 0.5), pole=0.16, length=0.16, height=0.08, r=0.009, turn=math.radians(-90))


def galley():
    at = hull(1.1, 0.3, 0.15, (0, 0, 0), P["hull"], deck=P["plank"], bow=0.18, stern=0.2, fore=1.2, aft=0.8, rail=0.035, well=0.05, sections=11)
    # A gilt beak at the bow, a curled sternpost with a great banner
    limb((0, 0.52, 0.2), (0, 0.7, 0.16), 0.03, 0.01, P["gold"], 6)
    limb((0, 0.52, 0.3), (0, 0.58, 0.46), 0.022, 0.015, P["hull_dark"], 6)
    sphere(0.03, (0, 0.585, 0.48), P["gold"], 8, 6)
    for (p, q, r) in (((0, -0.52, 0.3), (0, -0.6, 0.5), 0.024), ((0, -0.6, 0.5), (0, -0.56, 0.64), 0.02), ((0, -0.56, 0.64), (0, -0.48, 0.68), 0.016)):
        limb(p, q, r, r * 0.85, P["hull_dark"], 6)
    with group() as g:
        flag(0.3, 0.2, (0.0, 0.0, 0.0), P["player"], tails=True, waves=1.0, amp=0.03, thick=0.026, cols=6)
    move(g.parts, by=(0, -0.5, 0.67), rot_z=math.radians(90))
    wale(at, P["player"], drop=0.01, height=0.035)
    # Oars
    for i in range(4):
        y = -0.24 + i * 0.16
        w, zd, top = at(0.5 + y / 1.1)
        for sx in (-1, 1):
            oar(P, (sx * (w + 0.01), y, top), (sx * (w + 0.27), y - 0.07, 0.03), 0.011, 0.09)
    # A short mast and a broad low sail, an awning aft
    _w, zd, _t = at(0.58)
    cyl(0.024, 0.5, (0, 0.09, zd + 0.25), P["plank_dark"], 8, 0.006)
    cyl(0.016, 0.52, (0, 0.11, zd + 0.46), P["plank_dark"], 6, 0.004, rot=(0, math.pi / 2, 0))
    for i, m in enumerate(("player", "player_dark", "player")):
        sail(0.48, 0.27, (0, 0.118, zd + 0.18), P[m], belly=0.08, u0=i / 3, u1=(i + 1) / 3, thick=0.028)
    w, zd, top = at(0.2)
    for sx in (-1, 1):
        for y in (-0.42, -0.26):
            cyl(0.011, 0.13, (sx * (w - 0.006), y, top + 0.05), P["plank_dark"], 5, 0.0)
    frustum(2 * w + 0.06, 0.22, 2 * w + 0.06, 0.0, 0.07, (0, -0.34, top + 0.1), P["player_dark"], 0.008, rot=(0, 0, math.pi / 2))


{"a": cog, "b": dhow, "c": galley}[design]()
export(f"ship_{design}")
