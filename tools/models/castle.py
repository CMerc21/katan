"""Castle building blocks shared by the city and its upgrades (imported, not a piece script)."""
import math
import random

from kit import arch, box, cyl, flag, ico, lathe, limb, sphere, torus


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


STONES = ("stone_dark", "stone_light", "stone")


def blocks(cx, cy, z0, w, d, h, P, seed=1, n=7):
    """Dressed stones standing proud of all four faces of a w x d x h wall, laid in rough courses, each its own part and shade."""
    rnd = random.Random(seed)
    rows = max(3, int(h / 0.075))
    for face in range(4):
        along, depth = (w, d) if face % 2 == 0 else (d, w)
        for r_ in range(rows):
            z = z0 + 0.09 + (h - 0.17) * (r_ + 0.5) / rows
            for _ in range(max(1, n // 3)):
                t = rnd.uniform(-0.36, 0.36)
                bw = rnd.uniform(0.05, 0.1)
                bh = rnd.uniform(0.03, 0.045)
                out = depth / 2 + 0.002
                m = P[STONES[rnd.randrange(3)]]
                if face == 0:
                    box(bw, 0.018, bh, (cx + t * along, cy - out, z), m, 0.005)
                elif face == 2:
                    box(bw, 0.018, bh, (cx + t * along, cy + out, z), m, 0.005)
                elif face == 1:
                    box(0.018, bw, bh, (cx + out, cy + t * along, z), m, 0.005)
                else:
                    box(0.018, bw, bh, (cx - out, cy + t * along, z), m, 0.005)


def ring_blocks(cx, cy, z0, r, h, P, seed=1, per_row=4):
    """The same proud stones round a tower of radius r."""
    rnd = random.Random(seed)
    rows = max(3, int(h / 0.08))
    for r_ in range(rows):
        z = z0 + 0.1 + (h - 0.2) * (r_ + 0.5) / rows
        for k in range(per_row):
            a = 2 * math.pi * (k + rnd.random() * 0.8) / per_row + r_ * 0.9
            bw = rnd.uniform(0.045, 0.075)
            box(bw, 0.02, rnd.uniform(0.03, 0.042), (cx + (r + 0.001) * math.cos(a), cy + (r + 0.001) * math.sin(a), z), P[STONES[rnd.randrange(3)]], 0.005, (0, 0, a + math.pi / 2))


def flagstones(r_in, r_out, z, P, seed=2, n=46):
    """Paving slabs scattered over a round yard between two radii, each a little askew."""
    rnd = random.Random(seed)
    for i in range(n):
        a = 2 * math.pi * (i + rnd.random() * 0.6) / n * 3.0
        rr = r_in + (r_out - r_in) * ((i % 3) + rnd.random() * 0.7) / 3
        box(rnd.uniform(0.07, 0.1), rnd.uniform(0.05, 0.075), 0.008, (rr * math.cos(a), rr * math.sin(a), z + 0.003), P[STONES[rnd.randrange(3)]], 0.003, (0, 0, a + rnd.uniform(-0.12, 0.12)))


def _courses(cx, cy, z, r, h, P, m, segs, n=6, flare=1.3, turn=True):
    """A pointed roof built course by course: each ring of tiles laps the one below and is a part of its own, so it takes its own shade."""
    for k in range(n):
        t0, t1 = k / n, (k + 1) / n
        # A cone with a flared foot
        r0 = r * (flare * (1 - t0) ** 1.25 + 0.02)
        r1 = r * (flare * (1 - t1) ** 1.25) * 0.9
        z0_, z1 = z + h * t0, z + h * t1 + h * 0.04
        rot = (0, 0, (math.pi / segs if (turn and k % 2) else 0) + (math.pi / 4 if segs == 4 else 0))
        if k == n - 1:
            lathe([(r0, z0_), (r0 * 0.98, z0_ + 0.012), (0, z + h)], (cx, cy, 0), P[m], segs, rot=rot)
        else:
            lathe([(r0, z0_), (r0 * 0.98, z0_ + 0.012), (r1, z1)], (cx, cy, 0), P[m], segs, rot=rot)


def spire(cx, cy, z, r, h, P, m="player_roof", finial=True):
    """A conical roof laid in courses of tiles with a flared eave over a ring of rafter ends, in the owner's colour."""
    _courses(cx, cy, z, r, h, P, m, 12, n=7 if r > 0.08 else 4)
    lathe([(r * 1.05, z - 0.012), (r * 1.22, z - 0.004), (r * 1.22, z + 0.004)], (cx, cy, 0), P["timber"], 24)
    if r > 0.08:
        n = 10
        for i in range(n):
            a = 2 * math.pi * i / n
            box(0.02, 0.028, 0.02, (cx + r * 1.2 * math.cos(a), cy + r * 1.2 * math.sin(a), z - 0.008), P["timber"], 0.003, (0, 0, a))
    if finial:
        cyl(0.014, 0.05, (cx, cy, z + h - 0.005), P["gold"], 8, 0.003, r2=0.004)
        sphere(0.022, (cx, cy, z + h + 0.01), P["gold"], 8, 6)


def pyramid(cx, cy, z, size, h, P, m="player_roof"):
    """A steep four-sided roof laid in courses with gilt at the peak and a dormer, for a square tower."""
    r = size / 2 * math.sqrt(2)
    _courses(cx, cy, z, r, h, P, m, 4, n=6, flare=1.05, turn=False)
    sphere(0.02, (cx, cy, z + h + 0.008), P["gold"], 8, 6)
    # A dormer with a lit window on the front slope
    dz = z + h * 0.2
    dy = cy - size / 2 * 0.72
    box(0.09, 0.1, 0.075, (cx, dy, dz + 0.035), P["stone"], 0.006)
    arch(0.045, 0.06, 0.02, (cx, dy - 0.05, dz + 0.008), P["glow"], bevel=0.002)
    lathe([(0.085, dz + 0.07), (0.0, dz + 0.13)], (cx, dy, 0), P[m], 4, rot=(0, 0, math.pi / 4))


def lit(cx, cy, z, w, h, P, side=False, depth=0.02):
    """A lit round-headed window in a stone surround with a sill and a glazing bar, facing -Y (or +X with `side`)."""
    rot = (0, 0, math.pi / 2) if side else (0, 0, 0)
    ox, oy = (1, 0) if side else (0, -1)
    arch(w + 0.03, h + 0.02, depth, (cx, cy, z - 0.004), P["stone_dark"], rot=rot, bevel=0.004)
    arch(w, h, depth, (cx + ox * 0.006, cy + oy * 0.006, z), P["glow"], rot=rot, bevel=0.002)
    if side:
        box(depth, 0.008, h * 0.92, (cx + 0.01, cy, z + h * 0.46), P["black"], 0.0)
        box(depth, w, 0.008, (cx + 0.01, cy, z + h * 0.5), P["black"], 0.0)
        box(0.03, w + 0.05, 0.016, (cx + 0.008, cy, z - 0.008), P["stone_light"], 0.004)
    else:
        box(0.008, depth, h * 0.92, (cx, cy - 0.01, z + h * 0.46), P["black"], 0.0)
        box(w, depth, 0.008, (cx, cy - 0.01, z + h * 0.5), P["black"], 0.0)
        box(w + 0.05, 0.03, 0.016, (cx, cy - 0.008, z - 0.008), P["stone_light"], 0.004)


def ivy(cx, cy, z0, h, P, seed=1, spread=0.07, out=(0, -1)):
    """Ivy climbing a wall from the ground at (cx, cy): leafy clumps that thin out as they rise. `out` is the wall's outward direction."""
    rnd = random.Random(seed)
    n = int(14 * h / 0.3)
    for i in range(n):
        t = i / max(1, n - 1)
        along = rnd.uniform(-1, 1) * spread * (1 - 0.6 * t)
        r = rnd.uniform(0.016, 0.03) * (1.15 - 0.5 * t)
        x = cx + along * (-out[1]) + out[0] * 0.008
        y = cy + along * out[0] + out[1] * 0.008
        ico(r, (x, y, z0 + 0.02 + t * h + rnd.uniform(-0.01, 0.01)), P["ivy" if rnd.random() < 0.7 else "tuft"], 0, (1, 1, 0.8))


def torch(cx, cy, z, P):
    """A wall torch on an iron bracket, burning, on a wall facing -Y."""
    limb((cx, cy, z), (cx, cy - 0.03, z + 0.015), 0.006, 0.006, P["iron"], 6)
    cyl(0.011, 0.05, (cx, cy - 0.032, z + 0.035), P["timber"], 6, 0.0)
    sphere(0.018, (cx, cy - 0.032, z + 0.072), P["glow"], 8, 6, (1, 1, 1.4))


def slits(cx, cy, z, size, P, levels=(0.0,)):
    """Lit round-headed windows on the front and side of a square tower; z is the lowest sill."""
    for dz in levels:
        lit(cx, cy - size / 2 - 0.004, z + dz, 0.045, 0.1, P)
        lit(cx + size / 2 + 0.004, cy, z + dz, 0.045, 0.1, P, side=True)


def gate(cx, cy, z0, w, h, P, rot=(0, 0, 0), torches=True):
    """An arched gateway facing -Y: a stone surround with a keystone, a planked door with iron bands and a ring, a step and a pair of torches."""
    arch(w + 0.05, h + 0.03, 0.04, (cx, cy, z0), P["stone_dark"], rot=rot, bevel=0.006)
    arch(w, h, 0.05, (cx, cy - 0.006 * math.cos(rot[2]), z0), P["door"], rot=rot, bevel=0.004)
    if rot[2] == 0:
        box(w * 0.3, 0.05, 0.05, (cx, cy - 0.008, z0 + h + 0.012), P["stone_light"], 0.008)
        for dz in (0.3, 0.62):
            box(w * 0.96, 0.012, 0.014, (cx, cy - 0.034, z0 + h * dz), P["iron"], 0.002)
        box(0.006, 0.012, h * 0.86, (cx, cy - 0.033, z0 + h * 0.43), P["black"], 0.0)
        torus(0.012, 0.004, (cx + w * 0.2, cy - 0.04, z0 + h * 0.46), P["iron"], rot=(math.pi / 2, 0, 0), seg=10, ring=4)
        box(w + 0.1, 0.06, 0.018, (cx, cy - 0.04, z0 + 0.009), P["stone_light"], 0.006)
        if torches:
            for sx in (-1, 1):
                torch(cx + sx * (w / 2 + 0.05), cy - 0.01, z0 + h * 0.62, P)


def keep(cx, cy, z0, size, height, P, slits_=2, roof=None, seed=1, door=True):
    """A square stone tower with battlements on corbels, corner buttresses and a string course; `roof` adds a pyramid roof of that height behind them."""
    box(size, size, height, (cx, cy, z0 + height / 2), P["stone"], 0.014)
    box(size + 0.03, size + 0.03, 0.05, (cx, cy, z0 + 0.025), P["stone_dark"], 0.012)
    box(size + 0.02, size + 0.02, 0.022, (cx, cy, z0 + height * 0.36), P["stone_light"], 0.006)
    for sx in (-1, 1):
        for sy in (-1, 1):
            # Buttress: a stepped pier clasping each corner
            box(0.075, 0.075, height * 0.3, (cx + sx * size / 2, cy + sy * size / 2, z0 + height * 0.15), P["stone_dark"], 0.012)
            box(0.06, 0.06, height * 0.2, (cx + sx * size / 2, cy + sy * size / 2, z0 + height * 0.4), P["stone_dark"], 0.012)
            # Quoins up the rest of the corner
            for i in range(3):
                box(0.05, 0.05, 0.04, (cx + sx * (size / 2 - 0.006), cy + sy * (size / 2 - 0.006), z0 + height * (0.6 + 0.13 * i)), P["stone_light"], 0.008)
    blocks(cx, cy, z0, size, size, height, P, seed)
    # Corbels carrying the parapet
    n = 5
    for i in range(n):
        off = -size / 2 + 0.04 + i * (size - 0.08) / (n - 1)
        box(0.03, 0.035, 0.035, (cx + off, cy - size / 2 - 0.012, z0 + height - 0.02), P["stone_dark"], 0.006)
        box(0.035, 0.03, 0.035, (cx + size / 2 + 0.012, cy + off, z0 + height - 0.02), P["stone_dark"], 0.006)
    crenels(cx, cy, z0 + height, size, P)
    slits(cx, cy, z0 + height * 0.45, size, P, tuple(height * 0.3 * k for k in range(slits_)))
    ivy(cx + size * 0.3, cy - size / 2 - 0.006, z0, height * 0.5, P, seed + 3)
    ivy(cx + size / 2 + 0.006, cy + size * 0.25, z0, height * 0.7, P, seed + 5, out=(1, 0))
    if door:
        gate(cx, cy - size / 2 - 0.006, z0, 0.1, 0.17, P)
    if roof:
        pyramid(cx, cy, z0 + height + 0.04, size * 0.86, roof, P)


def turret(cx, cy, z0, r, height, P, roof=0.26, window=True, battlements=False):
    """A round tower: a corbelled head under a conical roof (or open battlements), string courses, an arrow loop and a lit window."""
    cyl(r, height, (cx, cy, z0 + height / 2), P["stone"], 12, 0.008)
    lathe([(r * 1.16, z0), (r * 1.16, z0 + 0.03), (r * 1.02, z0 + 0.075)], (cx, cy, 0), P["stone_dark"], 24)
    torus(r * 1.0, 0.012, (cx, cy, z0 + height * 0.4), P["stone_light"], seg=24, ring=6)
    ring_blocks(cx, cy, z0, r, height, P, seed=int(height * 97) + 1)
    if battlements:
        round_crenels(cx, cy, z0 + height, r, P)
    else:
        lathe([(r, z0 + height - 0.06), (r * 1.16, z0 + height - 0.02), (r * 1.16, z0 + height + 0.01)], (cx, cy, 0), P["stone_dark"], 24)
        for i in range(8):
            a = 2 * math.pi * (i + 0.5) / 8
            box(0.022, 0.03, 0.03, (cx + r * 1.08 * math.cos(a), cy + r * 1.08 * math.sin(a), z0 + height - 0.045), P["stone_light"], 0.004, (0, 0, a))
    if roof:
        spire(cx, cy, z0 + height + (0.02 if battlements else 0.005), r * (0.8 if battlements else 1.0), roof, P)
    if window:
        lit(cx, cy - r - 0.002, z0 + height * 0.62, 0.04, 0.085, P, depth=0.03)
        box(0.012, 0.02, 0.07, (cx, cy - r - 0.001, z0 + height * 0.2), P["black"], 0.0)
    if height > 0.35:
        ivy(cx - r * 0.6, cy - r * 0.8 - 0.004, z0, height * 0.35, P, int(height * 100), spread=0.04)


def banner(cx, cy, ztop, P, pole=0.34, length=0.2, height=0.12):
    limb((cx, cy, ztop - 0.02), (cx, cy, ztop + pole), 0.011, 0.009, P["pole"], 8)
    sphere(0.018, (cx, cy, ztop + pole + 0.012), P["gold"], 8, 6)
    flag(length, height, (cx + 0.008, cy, ztop + pole - 0.01), P["player_cloth"], amp=0.025)
    for k in range(2):
        torus(0.012, 0.004, (cx, cy, ztop + pole - 0.02 - k * height * 0.8), P["gold"], seg=10, ring=4)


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
            box(length * 0.98, 0.1, 0.018, (mx, my, z0 + height * 0.78), P["stone_light"], 0.005, (0, 0, ang))
            box(0.012, 0.1, height * 0.36, (mx, my, z0 + height * 0.45), P["black"], 0.0, (0, 0, ang))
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
