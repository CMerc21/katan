"""Settlements, three designs (`-- <out.glb> a|b|c`). Roof and base take the player's colour.

a  The thatched cottage: low cream walls in a timber frame under a heavy two-tier thatch, a stone chimney.
b  The roundhouse: a round stone wall under a tall two-tier conical roof, a porch over the door.
c  The longhouse: a stave hall, two steep roofs one over the other, crossed gable boards carved into horns.
"""
import math, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, box, cyl, sphere, export  # noqa: E402
from mini import palette, base, frustum, ngon, thatch, door, lit_window, barrel, bush, logs, rock, group, move, mesh, bend_tip, jitter, TAU  # noqa: E402

design = sys.argv[sys.argv.index("--") + 2] if len(sys.argv) > sys.argv.index("--") + 2 else "a"
reset()
P = palette()


def cottage():
    g = base(P)
    W, D, H = 0.62, 0.5, 0.3
    box(W + 0.05, D + 0.05, 0.07, (0, 0, g + 0.03), P["stone_dark"], 0.015)
    z = g + 0.06
    box(W, D, H, (0, 0, z + H / 2), P["plaster"], 0.02)
    for sx in (-1, 1):
        for sy in (-1, 1):
            box(0.065, 0.065, H + 0.01, (sx * (W / 2 - 0.012), sy * (D / 2 - 0.012), z + H / 2), P["timber"], 0.01)
    for sy in (-1, 1):
        box(W + 0.03, 0.05, 0.05, (0, sy * (D / 2 - 0.004), z + H * 0.52), P["timber"], 0.008)
    door(P, (-0.12, -D / 2 - 0.004, z), 0.13, 0.22)
    lit_window(P, (0.15, -D / 2 - 0.004, z + 0.1), 0.1, 0.12)
    lit_window(P, (W / 2 + 0.004, 0.0, z + 0.1), 0.1, 0.12, face="side")
    lit_window(P, (-W / 2 - 0.004, 0.0, z + 0.1), 0.1, 0.12, face="left")
    # The thatch: a wide shaggy skirt, a second tier over it, a bound ridge.
    r = z + H - 0.05
    thatch(0.92, 0.8, 0.5, 0.32, 0.3, (0, 0, r), P["player"], seed=4, shag=0.035, bulge=0.05)
    thatch(0.64, 0.5, 0.36, 0.06, 0.3, (0, 0, r + 0.2), P["player"], seed=9, shag=0.03, bulge=0.045)
    cyl(0.05, 0.46, (0, 0, r + 0.5), P["timber"], 8, 0.012, rot=(0, math.pi / 2, 0))
    for sx in (-1, 1):
        for k in (-1, 1):
            box(0.03, 0.03, 0.2, (sx * 0.2, 0, r + 0.53), P["timber"], 0.006, (k * 0.6, 0, 0))
    # Chimney through the back slope
    frustum(0.15, 0.15, 0.12, 0.12, 0.62, (0.2, 0.16, z + 0.1), P["stone"], 0.014)
    box(0.17, 0.17, 0.05, (0.2, 0.16, z + 0.72), P["stone_dark"], 0.012)
    box(0.09, 0.09, 0.04, (0.2, 0.16, z + 0.76), P["black"], 0.008)
    # A step, a barrel, a bush and the woodpile
    box(0.2, 0.1, 0.035, (-0.12, -D / 2 - 0.06, g + 0.012), P["stone_light"], 0.01)
    barrel(P, (0.33, -D / 2 - 0.08, g))
    bush(P, (-0.37, -0.2, g), 0.075, 3)
    logs(P, (-0.02, D / 2 + 0.1, g), 3, 0.2, 0.034, rot=0.0)


def roundhouse():
    g = base(P)
    R, H = 0.34, 0.3
    ngon(12, R + 0.035, R + 0.025, 0.07, (0, 0, g - 0.005), P["stone_dark"], 0.014)
    z = g + 0.05
    ngon(12, R, R - 0.02, H, (0, 0, z), P["stone_light"], 0.012)
    # A few proud stones break the wall up
    for i, (a, dz, w) in enumerate(((0.5, 0.06, 0.09), (1.3, 0.17, 0.08), (2.3, 0.08, 0.1), (3.4, 0.19, 0.08), (4.0, 0.07, 0.09), (5.6, 0.18, 0.08), (0.1, 0.2, 0.07))):
        box(0.03, w, 0.06, ((R - 0.008) * math.cos(a), (R - 0.008) * math.sin(a), z + dz), P["stone" if i % 2 else "stone_dark"], 0.008, (0, 0, a))
    # The conical roof in two tiers with a timber band between, the tip a little bent
    r = z + H - 0.04
    ngon(12, 0.5, 0.25, 0.26, (0, 0, r), P["player"], 0.014)
    ngon(12, 0.27, 0.24, 0.05, (0, 0, r + 0.25), P["timber"], 0.008)
    tip = ngon(12, 0.31, 0.0, 0.5, (0, 0, r + 0.28), P["player"], 0.0)
    bend_tip(tip, 0.2, (0.5, 0.25))
    sphere(0.035, (0.045, 0.022, r + 0.775), P["gold"], 8, 6)
    # Porch: two posts and a little gable over the door
    y = -R + 0.02
    door(P, (0, y - 0.02, z), 0.14, 0.22)
    for sx in (-1, 1):
        cyl(0.025, 0.27, (sx * 0.13, y - 0.14, g + 0.13), P["timber"], 6, 0.006)
    frustum(0.36, 0.3, 0.36, 0.0, 0.12, (0, y - 0.07, g + 0.26), P["player_dark"], 0.01, rot=(0, 0, math.pi / 2))
    box(0.04, 0.32, 0.04, (0, y - 0.07, g + 0.385), P["timber"], 0.008)
    for a in (-0.55, math.pi + 0.55):
        lit_window(P, ((R - 0.005) * math.cos(a), (R - 0.005) * math.sin(a), z + 0.1), 0.085, 0.11, face="side" if math.cos(a) > 0 else "left")
    # A wattle fence round the back, a hay pile, a stump
    prev = None
    for i in range(5):
        a = math.radians(40 + i * 25)
        x, yy = 0.43 * math.cos(a), 0.43 * math.sin(a)
        cyl(0.018, 0.16, (x, yy, g + 0.07), P["timber"], 6, 0.004)
        if prev:
            for dz in (0.05, 0.11):
                mx, my = (x + prev[0]) / 2, (yy + prev[1]) / 2
                box(math.hypot(x - prev[0], yy - prev[1]) + 0.02, 0.016, 0.024, (mx, my, g + dz), P["plank"], 0.004, (0, 0, math.atan2(yy - prev[1], x - prev[0])))
        prev = (x, yy)
    ngon(8, 0.085, 0.03, 0.17, (0.37, -0.2, g), P["thatch"], 0.01)
    ngon(8, 0.06, 0.055, 0.03, (0.37, -0.2, g + 0.09), P["thatch_dark"], 0.004)
    barrel(P, (-0.37, -0.17, g), 0.048, 0.1)


def longhouse():
    g = base(P)
    with group() as hall:
        L = 0.78
        box(0.62, L + 0.02, 0.08, (0, 0, g + 0.03), P["stone_dark"], 0.015)
        z = g + 0.06
        # Low plank walls show under the eaves
        box(0.5, L - 0.06, 0.16, (0, 0, z + 0.08), P["plank"], 0.012)
        # Lower roof, then the steep upper one
        frustum(0.74, L, 0.34, L, 0.3, (0, 0, z + 0.1), P["player_dark"], 0.014)
        frustum(0.44, L - 0.1, 0.0, L - 0.1, 0.44, (0, 0, z + 0.36), P["player"], 0.012)
        for dz, w in ((0.1, 0.76), (0.36, 0.46)):
            for sx in (-1, 1):
                box(0.035, L + 0.03, 0.035, (sx * w / 2, 0, z + dz + 0.012), P["timber"], 0.008)
        box(0.05, L + 0.02, 0.05, (0, 0, z + 0.8), P["timber"], 0.01)
        # Gable ends: planks, then the crossed boards that run on past the ridge as horns
        for sy in (-1, 1):
            y = sy * (L / 2 - 0.05)
            mesh([(-0.2, 0, 0), (0.2, 0, 0), (0, 0, 0.4), (-0.2, sy * 0.03, 0), (0.2, sy * 0.03, 0), (0, sy * 0.03, 0.4)], [(0, 1, 2), (5, 4, 3), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)], P["plank"], (0, y, z + 0.38))
            ye = sy * (L / 2 + 0.004)
            mesh([(-0.33, 0, 0), (0.33, 0, 0), (0.15, 0, 0.28), (-0.15, 0, 0.28), (-0.33, sy * 0.03, 0), (0.33, sy * 0.03, 0), (0.15, sy * 0.03, 0.28), (-0.15, sy * 0.03, 0.28)], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], P["plank"], (0, ye - sy * 0.02, z + 0.1))
            slope = math.atan2(0.44, 0.22)
            for sx in (-1, 1):
                box(0.64, 0.045, 0.06, (sx * 0.077, sy * (L / 2 - 0.035), z + 0.646), P["timber"], 0.01, (0, sx * slope, 0))
                sphere(0.04, (-sx * 0.072, sy * (L / 2 - 0.035), z + 0.945), P["gold"], 8, 6)
        y = -L / 2 - 0.006
        door(P, (0, y, z), 0.15, 0.23)
        sphere(0.045, (0, y - 0.012, z + 0.5), P["glow"], 8, 6, (1, 0.3, 1))
        for sx in (-1, 1):
            lit_window(P, (sx * 0.252, 0.12, z + 0.02), 0.09, 0.09, face="side" if sx > 0 else "left", arched=False)
    move(hall.parts, rot_z=math.radians(-24))
    logs(P, (0.36, 0.12, g), 3, 0.18, 0.032, rot=math.radians(66))
    o = rock(0.07, (-0.4, 0.08, g + 0.09), P["stone"], 7, (0.55, 0.9, 1.9), 0.12)
    o.rotation_euler = (0.1, 0.12, 0.5)
    barrel(P, (0.3, -0.3, g), 0.048, 0.1)
    bush(P, (-0.3, 0.3, g), 0.065, 5)


{"a": cottage, "b": roundhouse, "c": longhouse}[design]()
export(f"settlement_{design}")
