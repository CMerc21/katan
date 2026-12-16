"""Knights, levels 1 to 4, three designs (`-- <out.glb> <level> a|b|c`). Base, shield, cloth and crest take the player's colour.

a  The original Meshy figures, coloured: 1 the Tiny Shield Knight, 2 the Miniature Slate Knight, 3 the Stone Sentinel,
   4 the Slate Knight again as the Champion, gilded, crowned and carrying the realm's banner.
b  Footmen, stout and big-headed: 1 a spearman in a kettle hat, 2 a swordsman with a plume and a kite shield,
   3 a horned guard in a cape with a war hammer, 4 the Champion in a gilt crowned helm under the banner.
c  Riders: 1 a scout on a pony, 2 a lancer on a caparisoned horse, 3 a cataphract in full barding with a crest,
   4 the Champion on a white charger, gilded, caped and carrying the banner.
"""
import math, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, box, cyl, sphere, limb, pose, flag, export  # noqa: E402
from mini import palette, ngon, frustum, mesh, base, pennant, move, group, round_shield  # noqa: E402
import meshy  # noqa: E402
from mathutils import Vector  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1 :]
level = int(args[1])
design = args[2] if len(args) > 2 else "a"
reset()
P = palette()


def shield_face(shell, front="player", rim="steel"):
    """A shield's outer face in the player's colour, its edge and back in steel."""
    n = meshy.facing(shell)
    meshy.paint_by(shell, [P[front], P[rim]], lambda c, no: 0 if no.dot(n) > 0.8 else 1)


def tiny_shield_knight():
    for s in meshy.load("Meshy_AI_Tiny_Shield_Knight_0914121311_generate.glb"):
        if s.hi.z < -0.38:
            meshy.paint(s, P["player"])  # the base
        elif s.n > 400:
            # Helmet, breastplate and skirt are one shell: cut at the neck and the waist, and darken the visor slit.
            def pick(c, no):
                if c.z < -0.165:
                    return 0
                if c.z < 0.045:
                    return 1
                slit = 0.16 < c.z < 0.225 and c.y < -0.04 and (Vector((c.x, c.y, c.z - 0.22)).length < 0.158 or abs(no.z) > 0.75)
                return 3 if slit else 2
            meshy.paint_by(s, [P["player"], P["steel"], P["steel_light"], P["black"]], pick, cuts=[((0, 0, -0.165), (0, 0, 1)), ((0, 0, 0.045), (0, 0, 1))])
        elif s.c.z > 0.4:
            meshy.paint(s, P["gold"])  # the helmet's spike
        elif s.size.z > 0.3 and s.c.x > 0.2:
            shield_face(s)
        elif s.hi.z < -0.2:
            meshy.paint(s, P["steel_dark"])  # legs
        elif s.c.z > -0.05:
            meshy.paint(s, P["steel"])  # pauldrons
        else:
            meshy.paint(s, P["leather"])  # gauntlets


def slate_knight(champion=False):
    trim = "gold" if champion else "steel"
    for s in meshy.load("Meshy_AI_Miniature_Slate_Knigh_0914121305_generate.glb"):
        if s.hi.z < -0.4:
            meshy.paint(s, P["player"])  # the base
        elif s.size.z > 0.5 and s.size.x > 0.5:
            meshy.paint(s, P["player_cloth"])  # the cape
        elif s.lo.z > 0.28 and s.size.z > 0.1:
            meshy.paint(s, P["player"])  # the plume
        elif s.lo.z > 0.28:
            meshy.paint(s, P["gold"])  # the plume's socket
        elif s.lo.z > 0.04 and s.n > 100:
            meshy.paint(s, P[trim if champion else "steel_light"])  # the great helm
        elif s.lo.z > 0.04:
            meshy.paint(s, P["black"])  # the face behind the visor
        elif s.size.z > 0.4 and s.c.x > 0.1:
            shield_face(s, rim=trim)
        elif s.size.z > 0.3 and s.size.x < 0.1:
            meshy.paint(s, P["steel_light"])  # the blade
        elif s.n < 30 and s.c.x < -0.1 and s.size.x > 0.08:
            meshy.paint(s, P["gold"])  # the crossguard
        elif s.n < 50 and s.c.x < -0.1 and s.hi.z < -0.1:
            meshy.paint(s, P["gold"] if s.n > 30 else P["leather"])  # pommel, grip
        elif s.n < 30 and s.c.x < -0.1:
            meshy.paint(s, P["leather"])
        elif s.hi.z < -0.2:
            meshy.paint(s, P["leather"] if s.n < 70 else P["steel_dark"])  # boots, legs
        elif s.n > 300:
            meshy.paint_by(s, [P["player"], P["steel"]], lambda c, no: 0 if c.z < -0.13 else 1, cuts=[((0, 0, -0.13), (0, 0, 1))])  # breastplate over a tunic
        elif s.size.z > 0.2:
            meshy.paint(s, P[trim])  # pauldron and arm
        else:
            meshy.paint(s, P["leather"])  # gauntlets


def stone_sentinel():
    for s in meshy.load("Meshy_AI_Stone_Sentinel_0914121258_generate.glb"):
        if s.hi.z < -0.38:
            meshy.paint(s, P["player"])  # the base
        elif s.lo.z > 0.08:
            # The round helm: a dark slit across the face and a darker skull-cap, so it reads as a helmet and not a ball
            z0, z1 = s.lo.z + s.size.z * 0.36, s.lo.z + s.size.z * 0.5
            cap = s.lo.z + s.size.z * 0.78

            def pick(c, no, z0=z0, z1=z1, cap=cap):
                if z0 < c.z < z1 and no.y < -0.25:
                    return 1
                return 2 if c.z > cap else 0

            meshy.paint_by(s, [P["steel_light"], P["black"], P["steel"]], pick, cuts=[((0, 0, z0), (0, 0, 1)), ((0, 0, z1), (0, 0, 1)), ((0, 0, cap), (0, 0, 1))])
        elif s.size.z > 0.4:
            shield_face(s, rim="gold")
        elif s.hi.z < -0.26:
            meshy.paint(s, P["steel_dark"])  # legs
        elif s.hi.z < -0.15 and s.size.x > 0.4:
            meshy.paint(s, P["player"])  # the skirt
        elif s.size.x > 0.4:
            meshy.paint(s, P["player_cloth"])  # the surcoat over the breastplate
        elif s.lo.z > -0.05:
            meshy.paint(s, P["steel_light"])  # pauldrons
        else:
            meshy.paint(s, P["leather"])  # gauntlets



# ---------------------------------------------------------------- shared by designs b and c


def kite_shield(loc, w, h, face=-1, m="player", rim="steel", boss="gold", turn=0.0, lean=0.0):
    """A kite shield standing at `loc` (its middle), facing -Y (face -1) or +Y, turned about Z by `turn`."""
    def outline(k):
        return [(-w / 2 * k, h * 0.5 * k), (w / 2 * k, h * 0.5 * k), (w / 2 * k, h * 0.05), (0, -h * 0.5 * k), (-w / 2 * k, h * 0.05)]

    with group() as g:
        for k, t, y0, mm in ((1.0, 0.03, 0.0, rim), (0.8, 0.02, face * 0.024, m)):
            pts = outline(k)
            n = len(pts)
            verts = [(px, y0 - t / 2, pz) for px, pz in pts] + [(px, y0 + t / 2, pz) for px, pz in pts]
            faces = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
            o = mesh(verts, faces, P[mm], (0, 0, 0), (0, 0, 0), 0.0, "shield")
            import bmesh

            bm = bmesh.new()
            bm.from_mesh(o.data)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            bm.to_mesh(o.data)
            bm.free()
        sphere(w * 0.16, (0, face * 0.04, h * 0.12), P[boss], 6, 4)
    pose(g.parts, (0, 0, 0), rot=(lean, 0, turn), move=loc)
    return g.parts


def sword(hand, length=0.36, up=(0, 0, 1), blade="steel_light", w=0.045):
    """A sword held at `hand`, its blade along `up` (only upright or tilted in the YZ plane)."""
    x, y, z = hand
    tilt = math.atan2(-up[1], up[2])
    with group() as g:
        box(w, 0.016, length, (0, 0, 0.06 + length / 2), P[blade], 0.004)
        ngon(4, w * 0.5, 0.0, 0.05, (0, 0, 0.06 + length), P[blade], 0.0, turn=0.0)
        box(0.13, 0.03, 0.03, (0, 0, 0.05), P["gold"], 0.006)
        cyl(0.016, 0.09, (0, 0, 0.0), P["leather"], 6, 0.0)
        sphere(0.024, (0, 0, -0.05), P["gold"], 6, 4)
    pose(g.parts, (0, 0, 0), rot=(tilt, 0, 0), move=(x, y, z))


def crown(z, r, y=0.0, x=0.0):
    ngon(10, r, r * 1.06, 0.04, (x, y, z), P["gold"], 0.004)
    for i in range(5):
        a = math.pi * 2 * i / 5 + 0.3
        ngon(4, 0.024, 0.0, 0.055, (x + r * 1.02 * math.cos(a), y + r * 1.02 * math.sin(a), z + 0.035), P["gold"], 0.0)


def plume(top, m="player", n=4, back=0.05, r=0.05):
    """A crest of feathers curling back from the top of a helm."""
    x, y, z = top
    for i in range(n):
        t = i / (n - 1)
        sphere(r * (1 - 0.35 * t), (x, y + back * i, z + 0.05 + 0.07 * math.sin(t * 2.2)), P[m], 6, 4, (0.7, 1, 1))


# ---------------------------------------------------------------- b: footmen


def footman():
    g = base(P, r=0.36, h=0.09, top="cobble")
    champion = level == 4
    plate = P["gold"] if champion else P["steel"]
    bright = P["gold"] if champion else P["steel_light"]
    # Legs and boots
    for sx in (-1, 1):
        frustum(0.1, 0.12, 0.115, 0.13, 0.17, (sx * 0.085, 0.0, g), P["steel_dark"], 0.012)
        box(0.12, 0.18, 0.065, (sx * 0.085, -0.03, g + 0.032), P["leather"], 0.016)
    # The tunic's skirt, the belt and the breastplate
    ngon(8, 0.215, 0.16, 0.15, (0, 0, g + 0.13), P["player"], 0.012, turn=math.pi / 8)
    ngon(8, 0.165, 0.2, 0.2, (0, 0, g + 0.27), plate if level > 1 else P["player_cloth"], 0.022, turn=math.pi / 8)
    ngon(8, 0.175, 0.175, 0.045, (0, 0, g + 0.255), P["leather"], 0.006, turn=math.pi / 8)
    box(0.06, 0.03, 0.06, (0, -0.165, g + 0.277), P["gold"], 0.008)
    if level >= 3:  # a cape down the back
        frustum(0.36, 0.05, 0.3, 0.05, 0.46, (0, 0.2, g + 0.03), P["player_cloth"], 0.012, rot=(-0.12, 0, 0))
        for sx in (-1, 1):
            sphere(0.035, (sx * 0.12, 0.13, g + 0.46), P["gold"], 6, 4)
    # Shoulders
    sz = g + 0.45
    for sx in (-1, 1):
        sphere(0.09 if level >= 3 else 0.075, (sx * 0.21, 0, sz), bright if level > 1 else P["leather"], 8, 5, (1, 1, 0.8))
    # The head
    hz = g + 0.62
    if level == 1:
        sphere(0.135, (0, 0, hz), P["skin"], 8, 6)
        box(0.03, 0.02, 0.035, (-0.05, -0.125, hz + 0.0), P["black"], 0.0)
        box(0.03, 0.02, 0.035, (0.05, -0.125, hz + 0.0), P["black"], 0.0)
        ngon(10, 0.235, 0.2, 0.035, (0, 0, hz + 0.035), P["steel"], 0.008)
        sphere(0.145, (0, 0, hz + 0.05), P["steel_light"], 10, 5, (1, 1, 0.75))
        sphere(0.03, (0, 0, hz + 0.165), P["steel"], 6, 4)
    elif level == 2:
        sphere(0.155, (0, 0, hz + 0.01), P["steel_light"], 10, 7, (1, 1, 1.05))
        box(0.17, 0.05, 0.035, (0, -0.135, hz + 0.01), P["black"], 0.004)
        box(0.035, 0.05, 0.13, (0, -0.15, hz + 0.0), P["steel"], 0.006)
        ngon(10, 0.165, 0.16, 0.03, (0, 0, hz - 0.06), P["steel"], 0.006)
        plume((0, -0.04, hz + 0.13), n=4, back=0.055, r=0.06)
    else:
        ngon(8, 0.15, 0.158, 0.235, (0, 0, hz - 0.12), bright, 0.022, turn=math.pi / 8)
        box(0.19, 0.04, 0.032, (0, -0.136, hz + 0.02), P["black"], 0.004)
        box(0.032, 0.04, 0.2, (0, -0.146, hz - 0.01), P["gold"] if not champion else P["steel_dark"], 0.006)
        for sx in (-1, 1):
            for k in range(3):
                box(0.014, 0.03, 0.014, (sx * (0.04 + k * 0.025), -0.143, hz - 0.06), P["black"], 0.0)
        if champion:
            crown(hz + 0.11, 0.15)
            plume((0, 0, hz + 0.12), n=4, back=0.05, r=0.055)
        else:  # horns
            for sx in (-1, 1):
                limb((sx * 0.14, 0, hz + 0.04), (sx * 0.25, 0, hz + 0.1), 0.04, 0.03, P["bone"], 6)
                limb((sx * 0.25, 0, hz + 0.1), (sx * 0.27, 0, hz + 0.23), 0.03, 0.006, P["bone"], 6)
    # The shield arm (the figure's left, +X) and the weapon arm
    if level == 1:
        limb((0.21, 0, sz), (0.24, -0.16, sz - 0.14), 0.05, 0.045, P["player_cloth"], 6)
        round_shield(P, (0.2, -0.24, sz - 0.14), 0.16, (0, -1, 0), m="player", rim="steel", boss="gold")
    elif level == 3:
        pass
    else:
        limb((0.21, 0, sz), (0.24, -0.16, sz - 0.14), 0.05, 0.045, plate, 6)
        kite_shield((0.2, -0.235, sz - 0.14), 0.27 if champion else 0.25, 0.4 if champion else 0.36, -1, rim="gold" if champion else "steel", turn=math.radians(12))
    hand = (-0.27, -0.13, sz - 0.13)
    if level != 3:
        limb((-0.21, 0, sz), hand, 0.05, 0.045, plate if level > 1 else P["player_cloth"], 6)
        sphere(0.05, hand, P["leather"], 6, 4)
    if level == 1:  # a spear, butt on the ground
        cyl(0.017, 0.86, (hand[0], hand[1], g + 0.43), P["pole"], 6, 0.0)
        ngon(4, 0.04, 0.0, 0.12, (hand[0], hand[1], g + 0.86), P["steel_light"], 0.0)
        ngon(6, 0.026, 0.026, 0.03, (hand[0], hand[1], g + 0.83), P["steel"], 0.0)
    elif level == 2:
        sword(hand, 0.4, (0, -0.25, 1))
    elif level == 3:  # both hands on a war hammer resting on the ground in front
        for sx in (-1, 1):
            limb((sx * 0.21, 0, sz), (sx * 0.05, -0.23, sz - 0.1), 0.055, 0.05, plate, 6)
            sphere(0.052, (sx * 0.05, -0.23, sz - 0.1), P["leather"], 6, 4)
        cyl(0.02, 0.5, (0, -0.23, g + 0.33), P["pole"], 6, 0.0)
        box(0.3, 0.13, 0.13, (0, -0.23, g + 0.075), P["steel_dark"], 0.016)
        for sx in (-1, 1):
            box(0.035, 0.145, 0.145, (sx * 0.1, -0.23, g + 0.075), P["gold"], 0.006)
        sphere(0.03, (0, -0.23, g + 0.6), P["gold"], 6, 4)
    else:
        sword(hand, 0.42, (0, -0.2, 1), blade="steel_light", w=0.05)
        pennant(P, (0.06, 0.2, g), pole=1.12, length=0.32, height=0.22, r=0.017, turn=math.radians(180))


# ---------------------------------------------------------------- c: riders


def horse(g, coat, mane, capar=None, trim=None, armour=False, big=1.0):
    """A stocky horse standing on ground height `g`, head toward -Y. Returns the saddle's height."""
    C, M = P[coat], P[mane]
    back = g + 0.47 * big
    belly = g + 0.26 * big
    # Barrel, rump and chest
    box(0.21, 0.42, back - belly, (0, 0.02, (back + belly) / 2), C, 0.06)
    sphere(0.14, (0, 0.2, back - 0.115), C, 8, 6, (1, 1, 1))
    sphere(0.135, (0, -0.16, back - 0.105), C, 8, 6, (1, 1, 1.05))
    # Legs and hooves
    for sx in (-1, 1):
        for y in (-0.19, 0.22):
            limb((sx * 0.075, y, belly + 0.06), (sx * 0.08, y + (0.01 if y > 0 else -0.01), g + 0.03), 0.052, 0.036, C, 6)
            cyl(0.045, 0.05, (sx * 0.08, y + (0.01 if y > 0 else -0.01), g + 0.025), P["tar"], 6, 0.006)
    # Neck and head
    n0, n1 = (0, -0.2, back - 0.08), (0, -0.33, back + 0.2)
    limb(n0, n1, 0.105, 0.075, C, 7)
    h1 = (0, -0.5, back + 0.07)
    limb((0, -0.31, back + 0.21), h1, 0.078, 0.05, C, 7)
    for sx in (-1, 1):
        ngon(4, 0.024, 0.0, 0.07, (sx * 0.04, -0.3, back + 0.26), C, 0.0)
        sphere(0.016, (sx * 0.055, -0.39, back + 0.19), P["black"], 6, 4)
    # Mane and tail
    frustum(0.035, 0.08, 0.03, 0.05, 0.3, (0, -0.135, back - 0.03), M, 0.008, rot=(0.47, 0, 0))
    sphere(0.04, (0, -0.33, back + 0.27), M, 6, 4, (0.8, 1.2, 1))
    limb((0, 0.3, back - 0.06), (0, 0.4, back - 0.16), 0.04, 0.045, M, 6)
    limb((0, 0.4, back - 0.16), (0, 0.41, g + 0.1), 0.045, 0.02, M, 6)
    if capar:
        K = P[capar]
        # The cloth hangs to the knees over the barrel, the rump and the chest
        frustum(0.3, 0.52, 0.24, 0.46, back - g - 0.13, (0, 0.03, g + 0.15), K, 0.02)
        frustum(0.3, 0.1, 0.22, 0.1, 0.27, (0, -0.27, g + 0.17), K, 0.014)
        if trim:
            box(0.31, 0.535, 0.03, (0, 0.03, g + 0.165), P[trim], 0.006)
    if armour:
        # A chamfron down the face and a crinet up the neck
        limb((0, -0.325, back + 0.235), (0, -0.505, back + 0.09), 0.07, 0.045, P["steel_light"] if armour is True else P[armour], 6)
        ngon(4, 0.025, 0.0, 0.07, (0, -0.4, back + 0.22), P["gold"], 0.0, rot=(0.6, 0, 0))
    # Saddle and girth
    box(0.2, 0.2, 0.05, (0, 0.02, back + 0.015), P["leather"], 0.02)
    box(0.18, 0.045, 0.07, (0, 0.12, back + 0.045), P["leather"], 0.014)
    # Reins
    limb((0.03, -0.47, back + 0.07), (0.07, -0.1, back + 0.14), 0.008, 0.008, P["leather"], 4)
    limb((-0.03, -0.47, back + 0.07), (-0.07, -0.1, back + 0.14), 0.008, 0.008, P["leather"], 4)
    return back + 0.04


def rider():
    champion = level == 4
    g = base(P, r=0.4, h=0.09, top="grass")
    coat, mane, capar, trim, armour = [
        ("plank", "hull_dark", None, None, False),
        ("stone", "black", "player", None, False),
        ("tar", "tar", "player", "gold", True),
        ("bone", "sailcloth", "player", "gold", "gold"),
    ][level - 1]
    seat = horse(g, coat, mane, capar, trim, armour)
    if level == 1:  # a saddle blanket is the scout's only colour on the horse
        box(0.25, 0.26, 0.035, (0, 0.03, seat - 0.035), P["player"], 0.012)
        for sx in (-1, 1):
            box(0.03, 0.26, 0.12, (sx * 0.118, 0.03, seat - 0.09), P["player"], 0.01)
    plate = P["gold"] if champion else P["steel"]
    bright = P["gold"] if champion else P["steel_light"]
    # Legs astride, torso, shoulders
    for sx in (-1, 1):
        limb((sx * 0.09, 0.0, seat + 0.04), (sx * 0.155, -0.04, seat - 0.12), 0.055, 0.045, P["steel_dark"] if level > 1 else P["leather"], 6)
        box(0.06, 0.11, 0.05, (sx * 0.16, -0.06, seat - 0.15), P["leather"], 0.012)
    ngon(8, 0.105, 0.13, 0.2, (0, 0.01, seat + 0.02), plate if level > 1 else P["player_cloth"], 0.02, turn=math.pi / 8)
    ngon(8, 0.115, 0.115, 0.035, (0, 0.01, seat + 0.015), P["leather"], 0.006, turn=math.pi / 8)
    sz = seat + 0.2
    for sx in (-1, 1):
        sphere(0.06, (sx * 0.14, 0.01, sz), bright if level > 1 else P["leather"], 8, 5, (1, 1, 0.8))
    # Head
    hz = seat + 0.33
    if level == 1:
        sphere(0.095, (0, 0, hz), P["skin"], 8, 6)
        sphere(0.102, (0, 0.012, hz + 0.022), P["leather"], 8, 5, (1, 1, 0.8))
        for sx in (-1, 1):
            box(0.022, 0.02, 0.026, (sx * 0.035, -0.088, hz - 0.005), P["black"], 0.0)
        ngon(4, 0.02, 0.0, 0.13, (0.03, 0.03, hz + 0.08), P["player"], 0.0, rot=(-0.4, 0.2, 0))
    elif level == 2:
        sphere(0.108, (0, 0, hz), P["steel_light"], 10, 7)
        box(0.12, 0.04, 0.026, (0, -0.092, hz + 0.005), P["black"], 0.004)
        plume((0, -0.02, hz + 0.09), n=4, back=0.045, r=0.048)
    else:
        ngon(8, 0.1, 0.106, 0.18, (0, 0, hz - 0.085), bright, 0.018, turn=math.pi / 8)
        box(0.13, 0.03, 0.024, (0, -0.093, hz + 0.015), P["black"], 0.004)
        box(0.024, 0.03, 0.14, (0, -0.1, hz - 0.005), P["gold"] if not champion else P["steel_dark"], 0.004)
        if champion:
            crown(hz + 0.09, 0.1)
            plume((0, 0, hz + 0.1), n=4, back=0.04, r=0.045)
        else:  # a fan crest across the helm
            for k in range(-2, 3):
                frustum(0.035, 0.03, 0.05, 0.02, 0.13 - 0.015 * abs(k), (k * 0.04, 0, hz + 0.09), P["player"], 0.004, rot=(0, k * 0.22, 0))
    # Shield on the left arm, weapon in the right
    if level == 1:
        limb((0.14, 0.01, sz), (0.17, -0.1, sz - 0.1), 0.04, 0.036, P["player_cloth"], 6)
        round_shield(P, (0.2, -0.08, sz - 0.1), 0.11, (1, 0, 0), m="player", rim="steel", boss="gold")
    else:
        limb((0.14, 0.01, sz), (0.17, -0.1, sz - 0.1), 0.04, 0.036, plate, 6)
        kite_shield((0.215, -0.07, sz - 0.11), 0.2, 0.3, -1, rim="gold" if level >= 3 else "steel", turn=math.radians(78))
    hand = (-0.19, -0.1, sz - 0.1)
    limb((-0.14, 0.01, sz), hand, 0.04, 0.036, plate if level > 1 else P["player_cloth"], 6)
    sphere(0.04, hand, P["leather"], 6, 4)
    if level == 1:  # a short spear held upright
        cyl(0.014, 0.62, (hand[0], hand[1], hand[2] + 0.12), P["pole"], 6, 0.0)
        ngon(4, 0.032, 0.0, 0.1, (hand[0], hand[1], hand[2] + 0.43), P["steel_light"], 0.0)
    elif level == 4:
        sword(hand, 0.34, (0, -0.25, 1), w=0.042)
        pennant(P, (-0.04, 0.2, seat - 0.02), pole=0.74, length=0.3, height=0.2, r=0.015, turn=math.radians(180))
    else:  # a couched lance tilted up, with a pennon on the heavier one
        L = 0.95 if level == 3 else 0.85
        tilt = math.radians(62)
        with group() as gl:
            cyl(0.016 if level == 2 else 0.02, L, (0, 0, L / 2 - 0.25), P["pole"], 6, 0.0)
            ngon(4, 0.03, 0.0, 0.1, (0, 0, L - 0.25), P["steel_light"], 0.0)
            ngon(8, 0.012, 0.05, 0.07, (0, 0, 0.03), plate, 0.0)
        pose(gl.parts, (0, 0, 0), rot=(tilt, 0, 0), move=hand)
        tip = (hand[0], hand[1] - math.sin(tilt) * (L - 0.33), hand[2] + math.cos(tilt) * (L - 0.33))
        with group() as gf:
            flag(0.2 if level == 3 else 0.15, 0.09, (0, 0, 0), P["player"], tails=True, waves=1.0, amp=0.02, thick=0.02, cols=5)
        move(gf.parts, by=(tip[0], tip[1], tip[2] - 0.02), rot_z=math.radians(90))


if design == "b":
    footman()
elif design == "c":
    rider()
elif design == "a":
    if level == 1:
        tiny_shield_knight()
    elif level == 2:
        slate_knight()
    elif level == 3:
        stone_sentinel()
    else:
        slate_knight(champion=True)
        # A crown round the helm and the banner on his back
        ngon(10, 0.125, 0.135, 0.035, (0, 0.025, 0.27), P["gold"], 0.004)
        for i in range(5):
            a = math.pi * 2 * i / 5 + 0.3
            ngon(4, 0.022, 0.0, 0.05, (0.125 * math.cos(a), 0.025 + 0.125 * math.sin(a), 0.3), P["gold"], 0.0)
        pennant(P, (0.1, 0.2, -0.42), pole=1.08, length=0.3, height=0.2, r=0.016, turn=math.radians(200))
export(f"knight_{level}_{design}")
