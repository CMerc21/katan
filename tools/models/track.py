"""The barbarian fleet's track on the table (`-- <out_dir>`): three sea tiles, the course marker and the landing's tower.

track_tile_1..3  A hex of dark, restless water, one unit to each corner and pointed along Y, its top at z = 0: wave crests,
                 foam and rocks at the corners (the fleet sails through the middle and the edge midpoints, which stay clear).
                 1 has only rocks, 2 a wreck, 3 a raiders' totem.
track_marker     A buoy on the course: a floating cask under a pole and pennant. The pennant and its knob are `player` parts,
                 which the game draws bone, then gold once the fleet has passed.
track_tower      The landing: a stone watchtower on a rock with a beacon burning on top, blood-red banners and a jetty.
"""
import math, os, random, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, mat, box, cyl, sphere, limb, flag, export  # noqa: E402
from mini import palette, frustum, ngon, rock, group, move, barrel, crenels_ring, lit_window, slit, door, banner, TAU  # noqa: E402

OUT = sys.argv[sys.argv.index("--") + 1]


def colours():
    P = palette()
    P.update(
        {
            "sea_side": mat("sea_side", "#0d2c47", 0.6),
            "sea_top": mat("sea_top", "#17466b", 0.45),
            "sea_swell": mat("sea_swell", "#225c86", 0.45),
            "sea_crest": mat("sea_crest", "#3f86ad", 0.4),
            "foam": mat("foam", "#e4eef0", 0.7),
            "reef": mat("reef", "#4d5762", 0.9),
            "reef_dark": mat("reef_dark", "#38414b", 0.9),
            "weed": mat("weed", "#3f6b4a", 0.9),
        }
    )
    return P


def crest(P, x, y, heading, length, rnd):
    """A wave: a swell with a paler crest riding it and a fleck or two of foam, running across `heading`."""
    c, s = math.cos(heading), math.sin(heading)
    n = 4
    pts = []
    for i in range(n + 1):
        u = i / n - 0.5
        bow = 0.07 * length * (1 - (2 * u) ** 2)
        pts.append((x - s * u * length + c * bow, y + c * u * length + s * bow))
    for i in range(n):
        (x0, y0), (x1, y1) = pts[i], pts[i + 1]
        r = 0.03 * (1 - 0.5 * abs((i + 0.5) / n - 0.5) * 2) + 0.006
        limb((x0, y0, -0.008), (x1, y1, -0.008), r * 1.5, r * 1.5, P["sea_swell"], 5)
        limb((x0 + c * 0.012, y0 + s * 0.012, 0.004), (x1 + c * 0.012, y1 + s * 0.012, 0.004), r * 0.8, r * 0.8, P["sea_crest"], 5)
    for k in range(rnd.randint(1, 2)):
        i = rnd.randint(1, n - 1)
        sphere(0.02 + 0.012 * rnd.random(), (pts[i][0] + c * 0.03, pts[i][1] + s * 0.03, 0.014), P["foam"], 6, 4, (1.5, 1, 0.5))


def reef(P, angle, radius, seed, big=1.0):
    """Rocks breaking the surface at a corner of the hex, foam round their feet."""
    rnd = random.Random(seed)
    x, y = radius * math.cos(angle), radius * math.sin(angle)
    for i in range(3):
        a = TAU * i / 3 + rnd.random() * 2
        d = 0.07 * big * (i > 0)
        r = (0.085 if i == 0 else 0.05 + 0.02 * rnd.random()) * big
        px, py = x + d * math.cos(a), y + d * math.sin(a)
        ngon(7, r * 1.45, r * 1.3, 0.012, (px, py, -0.002), P["foam"], 0.0, turn=rnd.random())
        rock(r, (px, py, r * 0.35), P["reef" if i % 2 == 0 else "reef_dark"], seed + i, (1, 1, 1.1 if i == 0 else 0.8), 0.24)
    return x, y


def tile(variant):
    reset()
    P = colours()
    rnd = random.Random(40 + variant)
    ngon(6, 1.0, 1.0, 0.18, (0, 0, -0.2), P["sea_side"], 0.0, turn=math.pi / 2)
    ngon(6, 0.975, 0.965, 0.03, (0, 0, -0.03), P["sea_top"], 0.0, turn=math.pi / 2)
    wind = rnd.random() * TAU
    placed = []
    tries = 0
    while len(placed) < 9 and tries < 400:
        tries += 1
        r = 0.26 + 0.52 * math.sqrt(rnd.random())
        a = rnd.random() * TAU
        x, y = r * math.cos(a), r * math.sin(a)
        if any(math.hypot(x - px, y - py) < 0.3 for px, py in placed):
            continue
        placed.append((x, y))
        crest(P, x, y, wind + (rnd.random() - 0.5) * 0.5, 0.2 + 0.14 * rnd.random(), rnd)
    corners = [math.pi / 2 + TAU * k / 6 for k in range(6)]
    picks = rnd.sample(range(6), 3)
    reef(P, corners[picks[0]], 0.74, 10 * variant + 1)
    reef(P, corners[picks[1]], 0.78, 10 * variant + 2, 0.7)
    x, y = 0.72 * math.cos(corners[picks[2]]), 0.72 * math.sin(corners[picks[2]])
    if variant == 2:
        # A wreck: a snapped mast with a rag of sail, a spar and a cask adrift
        limb((x, y, -0.03), (x + 0.07, y + 0.05, 0.32), 0.03, 0.022, P["plank_dark"], 6)
        limb((x - 0.02, y + 0.03, 0.2), (x + 0.16, y + 0.04, 0.27), 0.014, 0.012, P["plank_dark"], 5)
        frustum(0.15, 0.02, 0.1, 0.02, 0.12, (x + 0.07, y + 0.035, 0.1), P["blood"], 0.0, rot=(0, 0.12, 0.2))
        box(0.2, 0.05, 0.02, (x - 0.16, y - 0.1, 0.004), P["plank"], 0.004, (0, 0, 0.7))
        box(0.14, 0.04, 0.02, (x + 0.02, y - 0.17, 0.004), P["plank_dark"], 0.004, (0, 0, -0.4))
        with group() as g:
            barrel(P, (0, 0, 0), 0.04, 0.09)
        for o in g.parts:
            o.rotation_euler = (1.2, 0, 0.5)
            o.location = (x - 0.12 + o.location.x, y + 0.14 + o.location.y, 0.012 + o.location.z * 0.3)
        ngon(7, 0.09, 0.08, 0.01, (x, y, -0.002), P["foam"], 0.0)
    elif variant == 3:
        # The raiders' totem on a rock: a horned skull on a post over a strip of red cloth
        reef(P, corners[picks[2]], 0.72, 77, 1.25)
        limb((x, y, 0.05), (x, y, 0.4), 0.02, 0.016, P["plank_dark"], 6)
        sphere(0.055, (x, y, 0.43), P["bone"], 7, 5, (1, 0.9, 1))
        box(0.06, 0.05, 0.035, (x, y - 0.012, 0.385), P["bone"], 0.006)
        for sx in (-1, 1):
            limb((x + sx * 0.04, y, 0.45), (x + sx * 0.11, y, 0.5), 0.018, 0.01, P["bone"], 5)
            limb((x + sx * 0.11, y, 0.5), (x + sx * 0.12, y, 0.57), 0.01, 0.003, P["bone"], 5)
            sphere(0.014, (x + sx * 0.022, y - 0.045, 0.435), P["black"], 5, 4)
        frustum(0.06, 0.012, 0.05, 0.012, 0.16, (x, y - 0.024, 0.19), P["blood"], 0.0)
    else:
        reef(P, corners[picks[2]], 0.76, 55, 0.9)
        # Weed on the swell
        for k in range(3):
            a = rnd.random() * TAU
            ngon(5, 0.035, 0.03, 0.008, (0.45 * math.cos(a), 0.45 * math.sin(a), 0.0), P["weed"], 0.0, turn=a)
    export(f"track_tile_{variant}", pivot="foot", out=os.path.join(OUT, f"track_tile_{variant}.glb"), texture=512)


def marker():
    reset()
    P = colours()
    # The cask rides low and a little askew, a ring of foam round it
    ngon(8, 0.3, 0.27, 0.012, (0, 0, 0), P["foam"], 0.0)
    with group() as g:
        cyl(0.2, 0.3, (0, 0, 0.1), P["plank"], 10, 0.03)
        for z in (0.02, 0.18):
            cyl(0.208, 0.035, (0, 0, z), P["iron"], 10, 0.0)
        cyl(0.215, 0.05, (0, 0, 0.1), P["blood"], 10, 0.0)
        cyl(0.03, 0.62, (0, 0, 0.5), P["plank_dark"], 6, 0.0)
        sphere(0.06, (0, 0, 0.84), P["player"], 8, 6)
        flag(0.3, 0.2, (0.03, 0, 0.6), P["player"], tails=True, waves=1.0, amp=0.03, thick=0.035, cols=6)
        # A rope coiled round the pole's foot
        cyl(0.07, 0.04, (0, 0, 0.27), P["rope"], 8, 0.01)
    from kit import pose

    pose(g.parts, (0, 0, 0), rot=(0.1, -0.08, 0))
    export("track_marker", pivot="foot", out=os.path.join(OUT, "track_marker.glb"), texture=512)


def tower():
    reset()
    P = colours()
    rnd = random.Random(7)
    # The rock it stands on, foam where the sea breaks on it
    ngon(10, 0.62, 0.58, 0.014, (0, 0, 0), P["foam"], 0.0)
    rock(0.5, (0, 0, 0.02), P["reef"], 3, (1, 1, 0.42), 0.16, 2)
    for i in range(5):
        a = TAU * i / 5 + 0.4
        rock(0.13 + 0.05 * rnd.random(), (0.46 * math.cos(a), 0.46 * math.sin(a), 0.03), P["reef_dark" if i % 2 else "reef"], 20 + i, (1, 1, 0.8), 0.24)
    g = 0.2
    # The shaft: battered at the foot, with proud stones in every course
    R0, R1, H = 0.3, 0.245, 0.78
    ngon(10, R0 + 0.05, R0, 0.1, (0, 0, g - 0.02), P["stone_dark"], 0.012)
    ngon(10, R0, R1, H, (0, 0, g + 0.06), P["stone"], 0.012)
    for course in range(6):
        z = g + 0.12 + course * 0.115
        r = R0 + (R1 - R0) * (z - g - 0.06) / H
        for k in range(4):
            a = TAU * (k + 0.5 * (course % 2)) / 4 + rnd.random() * 0.5
            if -2.1 < a % TAU - TAU * 0.75 + 0.55 < 0 and course < 2:
                continue  # the door
            box(0.035, 0.12 + 0.05 * rnd.random(), 0.075, ((r + 0.004) * math.cos(a), (r + 0.004) * math.sin(a), z), P["stone_light" if (k + course) % 2 else "stone_dark"], 0.008, (0, 0, a))
    top = g + 0.06 + H
    # A corbelled walk and its merlons
    ngon(10, R1, R1 + 0.07, 0.06, (0, 0, top - 0.04), P["stone_dark"], 0.008)
    ngon(10, R1 + 0.075, R1 + 0.075, 0.07, (0, 0, top + 0.02), P["stone"], 0.01)
    crenels_ring(R1 + 0.075, top + 0.09, P["stone_light"], 6, 0.11, 0.09, 0.07)
    # The beacon: an iron basket of burning logs
    ngon(8, 0.1, 0.15, 0.07, (0, 0, top + 0.09), P["iron"], 0.0)
    for k in range(3):
        a = TAU * k / 3
        limb((0.09 * math.cos(a), 0.09 * math.sin(a), top + 0.14), (-0.07 * math.cos(a), -0.07 * math.sin(a), top + 0.2), 0.028, 0.028, P["plank_dark"], 5)
    ngon(6, 0.1, 0.0, 0.24, (0, 0, top + 0.16), P["ember"], 0.0)
    ngon(5, 0.055, 0.0, 0.16, (0.04, 0.02, top + 0.18), P["glow"], 0.0)
    # Door, windows and the red cloths
    door(P, (0, -R0 + 0.012, g + 0.06), 0.14, 0.24)
    lit_window(P, (0, -(R0 + R1) / 2 + 0.03, g + 0.56), 0.085, 0.13)
    slit(P, ((R0 + R1) / 2 - 0.02, 0, g + 0.5), 0.14, 0.03, face="side")
    slit(P, (-(R0 + R1) / 2 + 0.02, 0, g + 0.4), 0.14, 0.03, face="left")
    for sx in (-1, 1):
        banner(P, (sx * 0.17, -(R1 + 0.075) * math.cos(0.6) - 0.012, top + 0.02), 0.1, 0.26, m="blood", face=-1)
    # A jetty out over the water
    for i in range(4):
        box(0.2, 0.11, 0.025, (0.42 + i * 0.0, -0.2 - i * 0.115, 0.1), P["plank" if i % 2 else "plank_dark"], 0.006)
    for sx in (-1, 1):
        for y in (-0.22, -0.56):
            cyl(0.025, 0.2, (0.42 + sx * 0.09, y, 0.06), P["plank_dark"], 6, 0.0)
    # Steps up the rock to the door
    for i in range(3):
        box(0.16, 0.07, 0.04, (0.0, -R0 - 0.1 - i * 0.07, g - 0.02 - i * 0.045), P["stone_light"], 0.008)
    export("track_tower", pivot="foot", out=os.path.join(OUT, "track_tower.glb"), texture=1024)


os.makedirs(OUT, exist_ok=True)
for v in (1, 2, 3):
    tile(v)
marker()
tower()
