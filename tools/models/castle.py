"""Castle building blocks shared by the city upgrades (imported, not a piece script)."""
import math
from kit import box, cyl


def crenels(cx, cy, z, size, P, m="stone"):
    """A crenellated cap round a square tower of side `size` whose top is at z."""
    box(size + 0.05, size + 0.05, 0.05, (cx, cy, z + 0.025), P["stone_dark"], 0.008)
    n = 4
    for i in range(n):
        off = -size / 2 + 0.03 + i * (size - 0.06) / (n - 1)
        for s in (-1, 1):
            box(0.06, 0.05, 0.07, (cx + off, cy + s * (size / 2 + 0.005), z + 0.085), P[m], 0.006)
            box(0.05, 0.06, 0.07, (cx + s * (size / 2 + 0.005), cy + off, z + 0.085), P[m], 0.006)


def keep(cx, cy, z0, size, height, P, slits=2):
    box(size, size, height, (cx, cy, z0 + height / 2), P["stone"], 0.012)
    crenels(cx, cy, z0 + height, size, P)
    for k in range(slits):
        z = z0 + height * (0.45 + 0.3 * k)
        box(0.035, 0.02, 0.08, (cx, cy - size / 2 - 0.008, z), P["glow"], 0.003)
        box(0.02, 0.035, 0.08, (cx + size / 2 + 0.008, cy, z), P["glow"], 0.003)
    box(0.1, 0.03, 0.16, (cx, cy - size / 2 - 0.01, z0 + 0.08), P["door"], 0.006)


def turret(cx, cy, z0, r, height, P, roof=0.26):
    cyl(r, height, (cx, cy, z0 + height / 2), P["stone"], 10, 0.008)
    cyl(r * 1.15, 0.04, (cx, cy, z0 + height), P["stone_dark"], 10, 0.006)
    cyl(r * 1.35, roof, (cx, cy, z0 + height + roof / 2), P["player"], 10, 0.01, r2=0.0)


def banner(cx, cy, ztop, P, pole=0.34):
    box(0.02, 0.02, pole, (cx, cy, ztop + pole / 2), P["pole"], 0.0)
    box(0.16, 0.012, 0.1, (cx + 0.09, cy, ztop + pole - 0.06), P["player"], 0.004)


def wall_ring(r, height, P, z0=0.1, sides=8, gate=True):
    """A ring of curtain wall with merlons and squat corner towers."""
    for i in range(sides):
        a0 = 2 * math.pi * i / sides
        a1 = 2 * math.pi * (i + 1) / sides
        x0, y0, x1, y1 = r * math.cos(a0), r * math.sin(a0), r * math.cos(a1), r * math.sin(a1)
        mx, my = (x0 + x1) / 2, (y0 + y1) / 2
        length = math.hypot(x1 - x0, y1 - y0)
        ang = math.atan2(y1 - y0, x1 - x0)
        front = gate and abs(math.atan2(my, mx) + math.pi / 2) < 0.4
        if front:
            # Gatehouse in the front segment
            box(length * 0.3, 0.1, height * 0.55, (mx + math.cos(ang) * length * 0.33, my + math.sin(ang) * length * 0.33, z0 + height * 0.275), P["stone"], 0.006, (0, 0, ang))
            box(length * 0.3, 0.1, height * 0.55, (mx - math.cos(ang) * length * 0.33, my - math.sin(ang) * length * 0.33, z0 + height * 0.275), P["stone"], 0.006, (0, 0, ang))
            box(length, 0.1, height * 0.3, (mx, my, z0 + height * 0.7), P["stone"], 0.006, (0, 0, ang))
            box(length * 0.36, 0.11, height * 0.5, (mx, my, z0 + height * 0.25), P["door"], 0.004, (0, 0, ang))
        else:
            box(length, 0.08, height, (mx, my, z0 + height / 2), P["stone"], 0.006, (0, 0, ang))
        for k in (-1, 0, 1):
            box(0.05, 0.09, 0.05, (mx + math.cos(ang) * k * length * 0.32, my + math.sin(ang) * k * length * 0.32, z0 + height + 0.025), P["stone"], 0.004, (0, 0, ang))
        cyl(0.07, height + 0.08, (x0, y0, z0 + (height + 0.08) / 2), P["stone_dark"], 8, 0.006)
        cyl(0.085, 0.07, (x0, y0, z0 + height + 0.08 + 0.035), P["player"], 8, 0.006, r2=0.0)
