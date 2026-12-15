"""Castle building blocks shared by the city and its upgrades (imported, not a piece script)."""
import math
import random

from kit import arch, box, cyl, flag, lathe, limb, sphere, torus


def crenels(cx, cy, z, size, P, m="stone", n=4):
    """A crenellated cap round a square tower of side `size` whose top is at z."""
    box(size + 0.06, size + 0.06, 0.05, (cx, cy, z + 0.025), P["stone_dark"], 0.01)
    for i in range(n):
        off = -size / 2 + 0.03 + i * (size - 0.06) / (n - 1)
        for s in (-1, 1):
            box(0.065, 0.055, 0.075, (cx + off, cy + s * (size / 2 + 0.005), z + 0.087), P[m], 0.01)
            box(0.055, 0.065, 0.075, (cx + s * (size / 2 + 0.005), cy + off, z + 0.087), P[m], 0.01)


def round_crenels(cx, cy, z, r, P, n=8, m="stone"):
    """A corbelled, crenellated parapet round a tower of radius r whose top is at z."""
    lathe([(r, z - 0.05), (r * 1.2, z - 0.01), (r * 1.2, z + 0.03)], (cx, cy, 0), P["stone_dark"], 24)
    for i in range(n):
        a = 2 * math.pi * (i + 0.5) / n
        box(0.055, 0.045, 0.065, (cx + r * 1.08 * math.cos(a), cy + r * 1.08 * math.sin(a), z + 0.06), P[m], 0.008, (0, 0, a + math.pi / 2))


def blocks(cx, cy, z0, w, d, h, P, seed=1, n=7):
    """A scatter of proud stones on the front (-Y) and side (+X) faces of a w x d x h wall, so it reads as masonry."""
    rnd = random.Random(seed)
    for _ in range(n):
        t, z = rnd.uniform(-0.38, 0.38), z0 + rnd.uniform(0.12, 0.9) * h
        bw = rnd.uniform(0.05, 0.085)
        if rnd.random() < 0.6:
            box(bw, 0.016, 0.034, (cx + t * w, cy - d / 2 - 0.003, z), P["stone_dark" if rnd.random() < 0.6 else "stone_light"], 0.005)
        else:
            box(0.016, bw, 0.034, (cx + w / 2 + 0.003, cy + t * d, z), P["stone_dark" if rnd.random() < 0.6 else "stone_light"], 0.005)


def spire(cx, cy, z, r, h, P, m="player", finial=True):
    """A conical roof with a flared eave, in the owner's colour."""
    lathe([(r * 1.3, z), (r * 1.27, z + 0.02), (r * 0.82, z + h * 0.3), (r * 0.38, z + h * 0.68), (0, z + h)], (cx, cy, 0), P[m], 24)
    if finial:
        sphere(0.022, (cx, cy, z + h + 0.01), P["gold"], 8, 6)


def pyramid(cx, cy, z, size, h, P, m="player"):
    """A steep four-sided roof with a flared foot, for a square tower."""
    r = size / 2 * math.sqrt(2)
    lathe([(r * 1.05, z), (r * 1.02, z + 0.02), (r * 0.62, z + h * 0.32), (r * 0.26, z + h * 0.7), (0, z + h)], (cx, cy, 0), P[m], 4, rot=(0, 0, math.pi / 4))


def slits(cx, cy, z, size, P, levels=(0.0,)):
    """Lit round-headed windows on the front and side of a square tower; z is the lowest sill."""
    for dz in levels:
        arch(0.045, 0.1, 0.02, (cx, cy - size / 2 - 0.004, z + dz), P["glow"], bevel=0.002)
        arch(0.045, 0.1, 0.02, (cx + size / 2 + 0.004, cy, z + dz), P["glow"], rot=(0, 0, math.pi / 2), bevel=0.002)


def gate(cx, cy, z0, w, h, P, rot=(0, 0, 0)):
    """An arched gateway facing -Y: a stone surround, a planked door and a keystone."""
    arch(w + 0.05, h + 0.03, 0.04, (cx, cy, z0), P["stone_dark"], rot=rot, bevel=0.006)
    arch(w, h, 0.05, (cx, cy - 0.006 * math.cos(rot[2]), z0), P["door"], rot=rot, bevel=0.004)


def keep(cx, cy, z0, size, height, P, slits_=2, roof=None, seed=1, door=True):
    """A square stone tower with battlements; `roof` adds a pyramid roof of that height behind them."""
    box(size, size, height, (cx, cy, z0 + height / 2), P["stone"], 0.014)
    box(size + 0.03, size + 0.03, 0.05, (cx, cy, z0 + 0.025), P["stone_dark"], 0.012)
    blocks(cx, cy, z0, size, size, height, P, seed)
    crenels(cx, cy, z0 + height, size, P)
    slits(cx, cy, z0 + height * 0.45, size, P, tuple(height * 0.3 * k for k in range(slits_)))
    if door:
        gate(cx, cy - size / 2 - 0.006, z0, 0.1, 0.17, P)
    if roof:
        pyramid(cx, cy, z0 + height + 0.04, size * 0.86, roof, P)


def turret(cx, cy, z0, r, height, P, roof=0.26, window=True, battlements=False):
    """A round tower: a corbelled head under a conical roof (or open battlements), with a lit window."""
    cyl(r, height, (cx, cy, z0 + height / 2), P["stone"], 12, 0.008)
    cyl(r * 1.1, 0.045, (cx, cy, z0 + 0.0225), P["stone_dark"], 12, 0.01)
    if battlements:
        round_crenels(cx, cy, z0 + height, r, P)
    else:
        lathe([(r, z0 + height - 0.06), (r * 1.16, z0 + height - 0.02), (r * 1.16, z0 + height + 0.01)], (cx, cy, 0), P["stone_dark"], 24)
    if roof:
        spire(cx, cy, z0 + height + (0.02 if battlements else 0.005), r * (0.8 if battlements else 1.0), roof, P)
    if window:
        arch(0.04, 0.085, 0.03, (cx, cy - r - 0.002, z0 + height * 0.62), P["glow"], bevel=0.002)


def banner(cx, cy, ztop, P, pole=0.34, length=0.2, height=0.12):
    limb((cx, cy, ztop - 0.02), (cx, cy, ztop + pole), 0.011, 0.009, P["pole"], 8)
    sphere(0.018, (cx, cy, ztop + pole + 0.012), P["gold"], 8, 6)
    flag(length, height, (cx + 0.008, cy, ztop + pole - 0.01), P["player"], amp=0.025)


def wall_ring(r, height, P, z0=0.1, sides=8, gate_=True):
    """A ring of curtain wall with merlons, a gatehouse at the front and a squat round tower with a little roof at every corner."""
    for i in range(sides):
        a0 = 2 * math.pi * (i + 0.5) / sides - math.pi / 2 - math.pi / sides
        a1 = a0 + 2 * math.pi / sides
        x0, y0, x1, y1 = r * math.cos(a0), r * math.sin(a0), r * math.cos(a1), r * math.sin(a1)
        mx, my = (x0 + x1) / 2, (y0 + y1) / 2
        length = math.hypot(x1 - x0, y1 - y0)
        ang = math.atan2(y1 - y0, x1 - x0)
        front = gate_ and i == 0
        if front:
            box(length, 0.13, height * 1.35, (mx, my, z0 + height * 0.675), P["stone"], 0.008, (0, 0, ang))
            gate(mx, my - 0.068, z0, length * 0.34, height * 0.85, P)
            for k in (-1, 1):
                box(0.06, 0.14, 0.055, (mx + k * length * 0.3, my, z0 + height * 1.35 + 0.027), P["stone"], 0.008, (0, 0, ang))
            box(0.06, 0.14, 0.055, (mx, my, z0 + height * 1.35 + 0.027), P["stone"], 0.008, (0, 0, ang))
        else:
            box(length, 0.085, height, (mx, my, z0 + height / 2), P["stone"], 0.008, (0, 0, ang))
            for k in (-1, 0, 1):
                box(0.055, 0.095, 0.05, (mx + math.cos(ang) * k * length * 0.3, my + math.sin(ang) * k * length * 0.3, z0 + height + 0.025), P["stone"], 0.007, (0, 0, ang))
        cyl(0.075, height + 0.1, (x0, y0, z0 + (height + 0.1) / 2), P["stone_dark"], 10, 0.008)
        spire(x0, y0, z0 + height + 0.1, 0.07, 0.11, P, finial=False)


def castle_core(P, z0=0.1, k=1.0, ox=0.0, oy=0.0, flagpole=True):
    """The city's heart: a square keep under a steep roof, a tall round tower and a short one with pointed roofs, and a gatehouse. `k` scales it."""
    KX, KY, KS, KH = ox + 0.05 * k, oy + 0.08 * k, 0.36 * k, 0.46 * k
    keep(KX, KY, z0, KS, KH, P, slits_=1, roof=0.3 * k, door=False)
    # Gatehouse on the keep's front
    gx, gy = KX - 0.03 * k, KY - KS / 2 - 0.07 * k
    box(0.2 * k, 0.16 * k, 0.24 * k, (gx, gy, z0 + 0.12 * k), P["stone"], 0.01)
    box(0.23 * k, 0.19 * k, 0.035, (gx, gy, z0 + 0.24 * k + 0.017), P["stone_dark"], 0.008)
    for dx in (-1, 0, 1):
        box(0.05 * k, 0.05 * k, 0.05, (gx + dx * 0.085 * k, gy - 0.065 * k, z0 + 0.24 * k + 0.06), P["stone"], 0.007)
    gate(gx, gy - 0.085 * k, z0, 0.09 * k, 0.16 * k, P)
    # Tall tower behind on the left, short one in front on the right
    tall = (KX - KS / 2 - 0.02 * k, KY + KS / 2 - 0.02 * k)
    turret(tall[0], tall[1], z0, 0.105 * k, 0.74 * k, P, roof=0.3 * k)
    turret(KX + KS / 2 + 0.02 * k, KY - KS / 2 + 0.03 * k, z0, 0.09 * k, 0.4 * k, P, roof=0.24 * k)
    if flagpole:
        banner(tall[0], tall[1], z0 + 1.04 * k, P, pole=0.2 * k, length=0.2 * k, height=0.11 * k)


def metropolis_core(P, z0=0.1, k=1.0, oy=0.0, rise=0.0, banners=2):
    """The metropolis: a great keep with twin gate towers, a rear tower, and a great tower under a spire with a gilt crown round its foot. `rise` lifts the great tower."""
    KY = oy + 0.04 * k
    keep(0, KY, z0, 0.44 * k, 0.6 * k, P, slits_=2)
    for i, x in enumerate((-0.29 * k, 0.29 * k)):
        turret(x, oy - 0.19 * k, z0, 0.105 * k, 0.68 * k, P, 0.3 * k)
        if i < banners:
            banner(x, oy - 0.19 * k, z0 + 0.97 * k, P, pole=0.16 * k, length=0.16 * k, height=0.09 * k)
    turret(0.02 * k, oy + 0.3 * k, z0, 0.09 * k, 0.5 * k, P, 0.22 * k)
    top = z0 + (0.6 + 0.32) * k + rise
    turret(0, KY, z0 + 0.6 * k, 0.13 * k, 0.32 * k + rise, P, 0.42 * k, battlements=True)
    torus(0.125 * k, 0.02 * k, (0, KY, top + 0.06 * k), P["gold"])
    for i in range(8):
        a = i * math.pi / 4
        cyl(0.022 * k, 0.075 * k, (0.125 * k * math.cos(a), KY + 0.125 * k * math.sin(a), top + 0.105 * k), P["gold"], 6, 0.0, r2=0.0)


def motte(r, P, z0=0.1, h=0.06):
    """A low mound inside a wall ring for the castle to stand on; returns its top."""
    lathe([(r, z0), (r * 0.92, z0 + h * 0.7), (r * 0.8, z0 + h)], (0, 0, 0), P["grass"], 28)
    return z0 + h
