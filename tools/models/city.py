"""Cities, three designs, each plain, walled, as a metropolis and as a walled metropolis (`-- <out.glb> a|b|c [walled] [metropolis]`).
Roofs, banners and the base take the player's colour; a metropolis is taller and wears gold.

a  The keep: a square fortress in two tiers of chunky battlements, banners on the walls and a flag on its roof.
b  The cathedral town: a nave under a steep roof, a bell tower with a spire, an apse and a town house against it.
c  The great tower: a fat round donjon in a wooden hoarding under a witch's-hat roof, a stair turret at its side.
"""
import math, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, box, cyl, sphere, arch, export  # noqa: E402
from mini import palette, base, frustum, ngon, door, lit_window, slit, banner, pennant, crenels_box, crenels_ring, barrel, bush, rock, group, move, mesh, bend_tip, TAU  # noqa: E402

args = sys.argv[sys.argv.index("--") + 2 :]
design = args[0] if args else "a"
walled = "walled" in args
metro = "metropolis" in args
reset()
P = palette()
# A walled city stands on a wider base: the wall ring is the same size round every design.
BASE_R = 0.64 if walled else 0.5
WALL_R = 0.555


def wall_ring(g, sides=8, h=0.17, t=0.075, towers="round", caps=True):
    """The city wall: `sides` straight runs with merlons, a gate in the run that faces the front, a tower on every other corner."""
    turn = -math.pi / 2 - math.pi / sides
    corners = [(WALL_R * math.cos(turn + TAU * i / sides), WALL_R * math.sin(turn + TAU * i / sides)) for i in range(sides)]
    for i in range(sides):
        (x0, y0), (x1, y1) = corners[i], corners[(i + 1) % sides]
        mx, my = (x0 + x1) / 2, (y0 + y1) / 2
        length = math.hypot(x1 - x0, y1 - y0)
        a = math.atan2(y1 - y0, x1 - x0)
        front = i == 0
        box(length + t * 0.5, t, h * (1.25 if front else 1), (mx, my, g + h * (1.25 if front else 1) / 2), P["stone"], 0.012, (0, 0, a))
        n = max(2, round(length / 0.15))
        for k in range(n):
            u = (k + 0.5) / n - 0.5
            box(length / n * 0.55, t, 0.06, (mx + u * length * math.cos(a), my + u * length * math.sin(a), g + h * (1.25 if front else 1) + 0.03), P["stone_light"], 0.008, (0, 0, a))
        if front:
            arch(0.15, 0.17, t + 0.03, (mx, my, g), P["timber"], bevel=0.006)
            arch(0.11, 0.145, t + 0.05, (mx, my, g), P["door"], bevel=0.004)
    for i in range(sides):
        if sides > 4 and i % 2:
            continue
        x, y = corners[i]
        if towers == "round":
            ngon(8, 0.085, 0.078, h + 0.1, (x, y, g), P["stone"], 0.01)
            if caps:
                ngon(8, 0.11, 0.0, 0.16, (x, y, g + h + 0.09), P["player"], 0.0)
            else:
                crenels_ring(0.09, g + h + 0.1, P["stone_light"], 5, 0.05, 0.045, 0.04, (x, y))
        else:
            box(0.16, 0.16, h + 0.1, (x, y, g + (h + 0.1) / 2), P["stone"], 0.012, (0, 0, turn + TAU * i / sides + math.pi / 4))
            with group() as c:
                crenels_box(0.17, 0.17, g + h + 0.1, P["stone_light"], 0.055, 0.05, 2, 0.055)
            move(c.parts, by=(x, y, 0), rot_z=turn + TAU * i / sides + math.pi / 4, about=(0, 0, 0))


def keep():
    g = base(P, BASE_R, top="cobble")
    # Lower tier, battered, with a gate
    W, H = 0.64, 0.34
    frustum(W + 0.05, W + 0.05, W, W, H, (0, 0, g - 0.01), P["stone"], 0.014)
    box(W - 0.14, W - 0.14, 0.03, (0, 0, g + H - 0.01), P["stone_dark"], 0.0)
    crenels_box(W, W, g + H - 0.012, P["stone_light"], 0.105, 0.1, 4, 0.085)
    y = -W / 2 - 0.012
    arch(0.21, 0.25, 0.05, (0, y, g - 0.004), P["stone_dark"], bevel=0.008)
    arch(0.15, 0.21, 0.06, (0, y - 0.006, g - 0.004), P["door"], bevel=0.004)
    for dx in (-0.045, 0, 0.045):
        box(0.014, 0.014, 0.19, (dx, y - 0.04, g + 0.09), P["iron"], 0.0)
    for sx in (-1, 1):
        banner(P, (sx * 0.21, y - 0.006, g + 0.27), 0.1, 0.19)
        slit(P, (sx * (W / 2 + 0.014), 0.12, g + 0.18), 0.11, face="side")
        banner(P, (sx * (W / 2 + 0.012), -0.08, g + 0.27), 0.1, 0.19, face=sx, axis="x")
    # The keep
    K, KH = 0.4, 0.4 if not metro else 0.44
    z = g + H - 0.01
    frustum(K + 0.03, K + 0.03, K, K, KH, (0, 0, z), P["stone"], 0.012)
    box(K + 0.05, K + 0.05, 0.035, (0, 0, z + KH - 0.07), P["gold" if metro else "stone_dark"], 0.008)
    crenels_box(K + 0.03, K + 0.03, z + KH - 0.012, P["stone_light"], 0.095, 0.09, 3, 0.075)
    lit_window(P, (0, -K / 2 - 0.012, z + 0.1), 0.085, 0.13)
    lit_window(P, (K / 2 + 0.012, 0, z + 0.1), 0.085, 0.13, face="side")
    lit_window(P, (-K / 2 - 0.012, 0, z + 0.1), 0.085, 0.13, face="left")
    top = z + KH
    if metro:
        # A third tier with a gilt crown of merlons under the roof
        T, TH = 0.25, 0.26
        frustum(T + 0.02, T + 0.02, T, T, TH, (0, 0, top - 0.01), P["stone"], 0.01)
        crenels_box(T + 0.04, T + 0.04, top + TH - 0.02, P["gold"], 0.07, 0.075, 3, 0.055)
        lit_window(P, (0, -T / 2 - 0.01, top + 0.06), 0.07, 0.11)
        lit_window(P, (T / 2 + 0.01, 0, top + 0.06), 0.07, 0.11, face="side")
        frustum(T - 0.02, T - 0.02, 0, 0, 0.3, (0, 0, top + TH - 0.01), P["player"], 0.0)
        pennant(P, (0, 0, top + TH + 0.26), pole=0.3, length=0.26, height=0.16, r=0.014)
        for sx in (-1, 1):
            for sy in (-1, 1):
                sphere(0.03, (sx * (K / 2 - 0.03), sy * (K / 2 - 0.03), top + 0.11), P["gold"], 8, 6)
    else:
        frustum(K - 0.1, K - 0.1, 0, 0, 0.2, (0, 0, top - 0.02), P["player"], 0.0)
        pennant(P, (0, 0, top + 0.14), pole=0.34, length=0.28, height=0.17, r=0.014)
    if walled:
        wall_ring(g, 4, 0.14, 0.085, towers="square", caps=False)
        # The owner's banners on the outside of the wall, either side of the gate and on both flanks
        w = WALL_R * math.cos(math.pi / 4) + 0.0425
        for sx in (-1, 1):
            banner(P, (sx * 0.19, -w, g + 0.16), 0.09, 0.12, face=-1)
            banner(P, (sx * w, 0.0, g + 0.13), 0.12, 0.1, face=sx, axis="x")
    else:
        barrel(P, (0.4, -0.2, g), 0.045, 0.1)
        bush(P, (-0.4, 0.14, g), 0.06, 2)


def cathedral():
    g = base(P, BASE_R, top="cobble")
    with group() as town:
        # Nave along X, west tower at -X
        L, W, H, RH = 0.56, 0.3, 0.32, 0.26
        box(L + 0.04, W + 0.04, 0.06, (0.08, 0.04, g + 0.02), P["stone_dark"], 0.012)
        z = g + 0.04
        box(L, W, H, (0.08, 0.04, z + H / 2), P["stone_light"], 0.012)
        frustum(W + 0.1, L + 0.06, 0, L + 0.06, RH, (0.08, 0.04, z + H - 0.02), P["player"], 0.012, rot=(0, 0, math.pi / 2))
        box(L + 0.08, 0.04, 0.04, (0.08, 0.04, z + H + RH - 0.02), P["timber"], 0.008)
        for i in range(3):
            x = -0.08 + i * 0.17
            frustum(0.06, 0.1, 0.06, 0.03, 0.3, (x, 0.04 - W / 2 - 0.03, z), P["stone"], 0.008)
            if i < 2:
                lit_window(P, (x + 0.085, 0.04 - W / 2 - 0.006, z + 0.1), 0.06, 0.14)
        # East end: a round apse under a half cone, a rose window above it
        ngon(8, 0.14, 0.13, H * 0.8, (0.08 + L / 2 + 0.02, 0.04, z), P["stone_light"], 0.01)
        ngon(8, 0.17, 0.0, 0.2, (0.08 + L / 2 + 0.02, 0.04, z + H * 0.8 - 0.02), P["player_dark"], 0.0)
        # The bell tower
        T, TH = 0.25, 0.74 if not metro else 0.86
        tx, ty = -0.27, 0.04
        frustum(T + 0.04, T + 0.04, T, T, TH, (tx, ty, g), P["stone"], 0.012)
        box(T + 0.05, T + 0.05, 0.04, (tx, ty, g + TH - 0.2), P["gold" if metro else "stone_dark"], 0.008)
        for face, dx, dy in (("front", 0, -1), ("back", 0, 1), ("left", -1, 0), ("side", 1, 0)):
            arch(0.085, 0.13, 0.03, (tx + dx * (T / 2 + 0.002), ty + dy * (T / 2 + 0.002), g + TH - 0.165), P["black"], (0, 0, 0 if dy else math.pi / 2), 0.0)
        door(P, (tx, ty - T / 2 - 0.02, g), 0.12, 0.2)
        sphere(0.05, (tx, ty - T / 2 - 0.018, g + 0.38), P["glow"], 10, 6, (1, 0.25, 1))
        box(T + 0.07, T + 0.07, 0.04, (tx, ty, g + TH), P["stone_dark"], 0.01)
        spire = frustum(T + 0.04, T + 0.04, 0, 0, 0.44 if not metro else 0.5, (tx, ty, g + TH + 0.015), P["player"], 0.0)
        top = g + TH + (0.44 if not metro else 0.5)
        sphere(0.032, (tx, ty, top + 0.02), P["gold"], 8, 6)
        box(0.02, 0.02, 0.12, (tx, ty, top + 0.09), P["gold"], 0.0)
        box(0.075, 0.02, 0.02, (tx, ty, top + 0.105), P["gold"], 0.0)
        if metro:
            for sx in (-1, 1):
                for sy in (-1, 1):
                    ngon(4, 0.04, 0.0, 0.16, (tx + sx * (T / 2 - 0.01), ty + sy * (T / 2 - 0.01), g + TH + 0.02), P["gold"], 0.0, turn=math.pi / 4)
            # A gilt lantern on the crossing
            ngon(8, 0.075, 0.07, 0.12, (0.1, 0.04, z + H + RH - 0.06), P["stone_light"], 0.008)
            ngon(8, 0.1, 0.0, 0.2, (0.1, 0.04, z + H + RH + 0.05), P["gold"], 0.0)
        # A town house against the nave, gable to the front
        hx, hy, hw, hd, hh = 0.2, -0.24, 0.26, 0.24, 0.22
        box(hw, hd, hh, (hx, hy, g + hh / 2), P["plaster"], 0.012)
        for sx in (-1, 1):
            box(0.04, 0.04, hh, (hx + sx * (hw / 2 - 0.008), hy - hd / 2 + 0.008, g + hh / 2), P["timber"], 0.006)
        frustum(hw + 0.07, hd + 0.08, 0, hd + 0.08, 0.2, (hx, hy, g + hh - 0.015), P["player_dark"], 0.01)
        door(P, (hx - 0.05, hy - hd / 2 - 0.004, g), 0.09, 0.15, knob=False)
        lit_window(P, (hx + 0.065, hy - hd / 2 - 0.004, g + 0.07), 0.06, 0.08, arched=False)
        # And a second, smaller, behind
        box(0.2, 0.2, 0.18, (-0.02, 0.3, g + 0.09), P["plaster"], 0.012)
        frustum(0.26, 0.26, 0.26, 0, 0.17, (-0.02, 0.3, g + 0.165), P["player_dark"], 0.01)
    move(town.parts, rot_z=math.radians(-18), scale=0.94 if not walled else 0.9)
    if walled:
        wall_ring(g, 8, 0.15, 0.07, towers="round", caps=True)


def tower():
    g = base(P, BASE_R, top="grass")
    # A rocky mound to stand on
    m = ngon(10, 0.42, 0.34, 0.1, (0, 0.02, g - 0.01), P["stone_dark"], 0.02)
    R, H = 0.27, 0.6 if not metro else 0.62
    z = g + 0.07
    ngon(12, R + 0.06, R, 0.14, (0, 0.03, z), P["stone_dark"], 0.012)
    ngon(12, R, R - 0.03, H, (0, 0.03, z), P["stone"], 0.01)
    for i, (a, dz) in enumerate(((-1.2, 0.2), (-2.2, 0.34), (0.2, 0.3), (-0.6, 0.42), (2.6, 0.24), (1.3, 0.38))):
        rr = R - 0.03 * (dz / H) - 0.004
        lit_window(P, (rr * math.cos(a), 0.03 + rr * math.sin(a), z + dz), 0.06, 0.1, face="front" if abs(math.sin(a)) > 0.7 and math.sin(a) < 0 else ("back" if math.sin(a) > 0.7 else ("side" if math.cos(a) > 0 else "left")))
    for i, (a, dz, w) in enumerate(((0.9, 0.12, 0.09), (-0.3, 0.16, 0.08), (2.0, 0.44, 0.09), (-1.7, 0.14, 0.1), (3.3, 0.4, 0.08), (-2.7, 0.2, 0.09))):
        rr = R - 0.03 * (dz / H) + 0.004
        box(0.03, w, 0.055, (rr * math.cos(a), 0.03 + rr * math.sin(a), z + dz), P["stone_light" if i % 2 else "stone_dark"], 0.008, (0, 0, a))
    # The wooden hoarding and the hat
    hz = z + H - 0.1
    ngon(12, R + 0.01, R + 0.075, 0.05, (0, 0.03, hz - 0.045), P["timber"], 0.006)
    ngon(12, R + 0.075, R + 0.075, 0.12, (0, 0.03, hz), P["plank"], 0.008)
    for i in range(12):
        a = TAU * (i + 0.5) / 12
        box(0.02, 0.05, 0.05, ((R + 0.074) * math.cos(a), 0.03 + (R + 0.074) * math.sin(a), hz + 0.07), P["black"], 0.0, (0, 0, a))
    rz = hz + 0.11
    if metro:
        # A second drum with a gilt crown before the roof
        ngon(12, R + 0.11, R - 0.04, 0.1, (0, 0.03, rz), P["player_dark"], 0.008)
        ngon(12, R - 0.07, R - 0.08, 0.2, (0, 0.03, rz + 0.08), P["stone_light"], 0.008)
        ngon(12, R - 0.05, R - 0.03, 0.045, (0, 0.03, rz + 0.25), P["gold"], 0.006)
        crenels_ring(R - 0.03, rz + 0.285, P["gold"], 8, 0.06, 0.06, 0.04, (0, 0.03))
        for a in (-1.57, 0.5, 2.6):
            lit_window(P, ((R - 0.078) * math.cos(a), 0.03 + (R - 0.078) * math.sin(a), rz + 0.12), 0.055, 0.09, face="front" if math.sin(a) < -0.7 else ("side" if math.cos(a) > 0 else "left"))
        rz += 0.27
        ngon(12, R - 0.02, 0.1, 0.12, (0, 0.03, rz), P["player"], 0.008)
        hat = ngon(12, 0.13, 0.0, 0.42, (0, 0.03, rz + 0.11), P["player"], 0.0)
        bend_tip(hat, 0.15, (0.45, 0.2))
        pennant(P, (0.035, 0.045, rz + 0.5), pole=0.2, length=0.2, height=0.12, r=0.012)
    else:
        ngon(12, R + 0.13, 0.17, 0.2, (0, 0.03, rz), P["player"], 0.008)
        hat = ngon(12, 0.2, 0.0, 0.46, (0, 0.03, rz + 0.185), P["player"], 0.0)
        bend_tip(hat, 0.15, (0.45, 0.2))
        pennant(P, (0.045, 0.05, rz + 0.61), pole=0.2, length=0.2, height=0.12, r=0.012)
    # Stair turret at the front right, the door in a gatehouse at the front left
    tx, ty = 0.26, -0.17
    ngon(10, 0.125, 0.11, 0.56, (tx, ty, g), P["stone_light"], 0.01)
    ngon(10, 0.14, 0.14, 0.04, (tx, ty, g + 0.54), P["timber"], 0.006)
    ngon(10, 0.17, 0.0, 0.3, (tx, ty, g + 0.575), P["player_dark"], 0.0)
    sphere(0.025, (tx, ty, g + 0.88), P["gold"], 8, 6)
    lit_window(P, (tx, ty - 0.118, g + 0.3), 0.05, 0.09)
    gx, gy = -0.17, -0.27
    box(0.26, 0.2, 0.24, (gx, gy, g + 0.12), P["stone_light"], 0.012)
    frustum(0.32, 0.28, 0.32, 0.0, 0.14, (gx, gy + 0.02, g + 0.225), P["player_dark"], 0.01, shift=(0, 0.12))
    door(P, (gx, gy - 0.106, g), 0.12, 0.18)
    if walled:
        wall_ring(g, 12, 0.15, 0.065, towers="round", caps=True)
    else:
        bush(P, (-0.38, 0.12, g), 0.06, 4)
        rock(0.06, (0.4, 0.14, g + 0.02), P["stone"], 3)


{"a": keep, "b": cathedral, "c": tower}[design]()
name = ("metropolis" if metro else "city") + ("_walled" if walled else "")
export(f"{name}_{design}")
