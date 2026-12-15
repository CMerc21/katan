"""Knights, levels 1 to 4. Surcoat, shield and plinth (and the plume, cape and banner at higher levels) take the player's colour.

1 Basic: a footman in a mail coif and kettle hat with a spear and a round shield.
2 Strong: a closed helm with a plume, a sword and a heater shield with a pale stripe.
3 Mighty: a crowned helm, a cape, a longer sword and a shield with a cross.
4 Champion (Banner & Blade): gilded and winged, a fur-collared cape and the realm's banner on his back.
"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, box, cyl, sphere, poly, lathe, limb, flag, torus, export  # noqa: E402
from figure import plinth, legs, torso, arm, head, moustache, coif, helm, crown, cape, sword, shield, plume, pouch, chest_cross, FLAT  # noqa: E402

level = int(sys.argv[sys.argv.index("--") + 2])
reset()
P = palette()
s = 1.0 + 0.06 * (level - 1)
z0 = plinth(0.25 + 0.015 * level, P, rim="gold" if level >= 4 else None, seed=level)
legs(P, z0, s)
torso(P, z0, s)
trim = "gold" if level >= 4 else "steel"
pouch(P, z0, s, 0.085)
if level >= 2:
    chest_cross(P, z0, s)
    # An empty scabbard on the hip
    limb((-0.1 * s, -0.07 * s, z0 + 0.32 * s), (-0.2 * s, 0.07 * s, z0 + 0.1 * s), 0.02 * s, 0.014 * s, P["leather"], 8)
    sphere(0.02 * s, (-0.2 * s, 0.07 * s, z0 + 0.1 * s), P["gold"], 6, 4)
else:
    # A dagger in its sheath
    limb((-0.09 * s, -0.09 * s, z0 + 0.33 * s), (-0.12 * s, -0.08 * s, z0 + 0.2 * s), 0.018 * s, 0.01 * s, P["leather"], 8)
    cyl(0.012 * s, 0.05 * s, (-0.086 * s, -0.092 * s, z0 + 0.36 * s), P["black"], 6, 0.0)

# Shield arm on the viewer's left, weapon arm on the right.
arm(P, z0, s, -1, (0.215, -0.04, 0.4), (0.19, -0.13, 0.38), pauldron=trim)
sx = -0.215 * s
if level == 1:
    shield(P, (sx, -0.185 * s, z0 + 0.4 * s), s, rot=(0, 0, -0.3), kind="round")
else:
    shield(P, (sx, -0.185 * s, z0 + 0.4 * s), s, rot=(0, 0, -0.3), rim=trim, emblem="cross" if level >= 3 else "pale", size=1.0 if level == 2 else 1.12)

if level == 1:
    hand = arm(P, z0, s, 1, (0.225, -0.03, 0.4), (0.215, -0.12, 0.43))
    limb((hand[0], hand[1], z0 + 0.01), (hand[0], hand[1], z0 + 1.0 * s), 0.013, 0.012, P["wood"], 8)
    lathe([(0.014, 0), (0.034, 0.035), (0.014, 0.1), (0, 0.13)], (hand[0], hand[1], z0 + 1.0 * s), P["steel"], 12, (1, 0.45, 1))
    lathe([(0.018, -0.03), (0.016, 0.0)], (hand[0], hand[1], z0 + 1.0 * s), P["steel_dark"], 10)
    # A strip of the owner's colour tied under the spearhead
    flag(0.1, 0.035, (hand[0] + 0.01, hand[1], z0 + 0.97 * s), P["player_cloth"], tails=False, amp=0.012, thick=0.008, cols=6)
    hz = head(P, z0, s)
    moustache(P, hz, s)
    coif(P, hz, s)
    # Kettle hat with a riveted brim
    lathe([(0.168 * s, hz + 0.03 * s), (0.163 * s, hz + 0.045 * s), (0.108 * s, hz + 0.075 * s), (0.088 * s, hz + 0.115 * s), (0, hz + 0.137 * s)], (0, 0, 0), P["steel"], 28)
    torus(0.108 * s, 0.008 * s, (0, 0, hz + 0.077 * s), P["steel_dark"])
    for i in range(8):
        a = 2 * math.pi * (i + 0.5) / 8
        sphere(0.009 * s, (0.14 * s * math.cos(a), 0.14 * s * math.sin(a), hz + 0.058 * s), P["steel_dark"], 6, 4)
else:
    hand = arm(P, z0, s, 1, (0.23, -0.03, 0.42), (0.225, -0.12, 0.5), pauldron=trim)
    sword(P, hand, length=0.36 + 0.04 * level, s=s, rot=(0.22, 0.32, 0), wide=0.028 + 0.003 * level)
    hz = helm(P, z0, s, trim="gold" if level >= 4 else "steel_dark")
    plume(P, hz, s, size=0.85 + 0.12 * (level - 2))
if level >= 3:
    cape(P, z0, s, hem=0.14 if level == 3 else 0.06, flare=0.24 if level == 3 else 0.27)
    crown(P, hz, s)
if level >= 4:
    # A fur collar over the cape
    lathe([(0.165 * s, z0 + 0.53 * s), (0.17 * s, z0 + 0.56 * s), (0.13 * s, z0 + 0.6 * s)], (0, 0.015 * s, 0), P["fur"], 24, (1, FLAT + 0.08, 1), ripple=(11, 0.05, 0.05))
    # Wings on the helm
    wing = [(0, 0), (0.05, -0.01), (0.1, 0.03), (0.135, 0.12), (0.14, 0.24), (0.105, 0.17), (0.09, 0.21), (0.065, 0.14), (0.05, 0.17), (0.03, 0.1), (0, 0.09)]
    for side in (-1, 1):
        pts = [(side * x * s, z * s) for x, z in wing]
        poly(pts if side > 0 else list(reversed(pts)), 0.016 * s, (side * 0.095 * s, 0.035 * s, hz + 0.0 * s), P["gold"], 0.005, (math.pi / 2, 0, -side * 0.5))
    # The banner: a pole on his back, a gilt finial and a long swallow-tailed flag with a pale cross
    top = z0 + 1.38 * s
    limb((0, 0.15 * s, z0 + 0.3 * s), (0, 0.15 * s, top), 0.014, 0.012, P["pole"], 8)
    sphere(0.028, (0, 0.15 * s, top + 0.02), P["gold"], 10, 7)
    flag(0.4 * s, 0.24 * s, (0.012, 0.15 * s, top - 0.02), P["player_cloth"])
    box(0.012, 0.03, 0.26 * s, (0.012, 0.15 * s, top - 0.02 - 0.12 * s), P["gold"], 0.003)
    for k in range(3):
        torus(0.016, 0.005, (0, 0.15 * s, top - 0.04 - 0.09 * k * s), P["gold"], seg=10, ring=4)
export(f"knight_{level}")
