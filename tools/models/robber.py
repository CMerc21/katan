"""The robber: a hooded figure in a ragged dark cloak with pale eyes glinting in the hood, a dagger in one hand and a patched sack of loot over the shoulder."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, mat, box, cyl, sphere, lathe, limb, torus, cut, export  # noqa: E402
from figure import plinth, arm, sword, band, pouch, FLAT  # noqa: E402

reset()
P = palette()
P["cloak"] = mat("cloak", "#343744", 0.9)
P["cloak_dark"] = mat("cloak_dark", "#1c1d26", 0.9)
P["mantle"] = mat("mantle", "#4b4f60", 0.9)
P["scarf"] = mat("scarf_cloth", "#7a2f2a", 0.9)
P["burlap"] = mat("burlap", "#b9975f", 0.95)
P["patch"] = mat("patch_cloth", "#8f6f45", 0.95)
EYES = mat("glow_eyes", "#f4f1e6", 0.4, 4.0)
z0 = plinth(0.26, P, m="stone_dark", top="stone", seed=11)
# Cloak to the ground in heavy folds with a ragged hem, a shorter mantle over the shoulders
lathe([(0.215, z0), (0.212, z0 + 0.04), (0.175, z0 + 0.2), (0.14, z0 + 0.38), (0.142, z0 + 0.47), (0.15, z0 + 0.53), (0.09, z0 + 0.585), (0.06, z0 + 0.6)], (0, 0, 0), P["cloak"], 40, (1, FLAT, 1), ripple=(11, 0.085, 0.0))
lathe([(0.225, z0 - 0.005), (0.2, z0 + 0.09)], (0, 0, 0), P["cloak_dark"], 40, (1, FLAT, 1), ripple=(17, 0.09, 0.03))
lathe([(0.2, z0 + 0.4), (0.193, z0 + 0.455), (0.15, z0 + 0.56), (0.085, z0 + 0.61)], (0, 0, 0), P["mantle"], 36, (1, FLAT + 0.05, 1), ripple=(9, 0.06, 0.0))
# Rope belt with a knot and hanging ends, a pouch, and a strap across the chest with a buckle
torus(0.143, 0.014, (0, 0, z0 + 0.37), P["rope"], scale=(1, FLAT, 1))
sphere(0.024, (0.05, -0.122, z0 + 0.37), P["rope"], 8, 6)
limb((0.05, -0.12, z0 + 0.37), (0.065, -0.135, z0 + 0.25), 0.012, 0.014, P["rope"], 8)
limb((0.05, -0.12, z0 + 0.37), (0.03, -0.14, z0 + 0.27), 0.012, 0.014, P["rope"], 8)
pouch(P, z0 + 0.03, 1.0, -0.07)
for i in range(7):
    t0, t1 = i / 7, (i + 1) / 7
    a0, a1 = -0.75 + 1.5 * t0, -0.75 + 1.5 * t1
    z_a, z_b = z0 + 0.57 - 0.19 * t0, z0 + 0.57 - 0.19 * t1
    r_a, r_b = 0.158 - 0.012 * t0, 0.158 - 0.012 * t1
    limb((r_a * math.sin(a0), -r_a * math.cos(a0) * FLAT - 0.012, z_a), (r_b * math.sin(a1), -r_b * math.cos(a1) * FLAT - 0.012, z_b), 0.014, 0.014, P["leather"], 6)
box(0.04, 0.02, 0.045, (0.0, -0.148, z0 + 0.475), P["steel_dark"], 0.008, (0, 0.13, 0))
for x in (-0.07, 0.07):
    sphere(0.05, (x, -0.16, z0 + 0.03), P["black"], 10, 7, (0.9, 1.3, 0.6))
# A scarf wound round the neck with a tail down the chest
torus(0.1, 0.03, (0, -0.005, z0 + 0.6), P["scarf"], scale=(1, 1, 0.8))
limb((-0.05, -0.1, z0 + 0.6), (-0.075, -0.15, z0 + 0.47), 0.03, 0.022, P["scarf"], 8)
# Hood with a shadowed opening, a rolled rim and a pointed tip falling back
hz = z0 + 0.72
hood = sphere(0.14, (0, 0.005, hz), P["mantle"], 14, 10, (1, 1.08, 1.06))
cut(hood, sphere(0.108, (0, -0.1, hz - 0.005), P["mantle"], 12, 9, (0.88, 1, 1.02)))
torus(0.097, 0.014, (0, -0.092, hz - 0.004), P["cloak"], rot=(math.pi / 2, 0, 0), scale=(0.94, 1, 1.06))
limb((0, 0.05, hz + 0.07), (0, 0.19, hz + 0.1), 0.075, 0.012, P["mantle"])
sphere(0.1, (0, -0.012, hz - 0.005), P["cloak_dark"], 12, 9)
for x in (-0.038, 0.038):
    sphere(0.017, (x, -0.104, hz + 0.008), EYES, 8, 6)
    # A heavy brow sloping down to the middle, so the eyes scowl
    side = 1 if x > 0 else -1
    limb((x - side * 0.028, -0.11, hz + 0.02), (x + side * 0.026, -0.104, hz + 0.042), 0.011, 0.009, P["cloak_dark"], 6)
# Dagger hand and the hand that grips the sack
hand = arm(P, z0, 1.0, -1, (0.21, -0.05, 0.38), (0.19, -0.15, 0.37), m="cloak", hand_m="leather", pauldron=None, cuff="leather")
sword(P, hand, length=0.17, rot=(1.05, 0, 0.25), guard="steel_dark", wide=0.022)
grip = arm(P, z0, 1.0, 1, (0.22, -0.04, 0.44), (0.16, -0.1, 0.54), m="cloak", hand_m="leather", pauldron=None, cuff="leather")
limb(grip, (0.15, 0.12, z0 + 0.6), 0.02, 0.03, P["burlap"], 10)
sphere(0.135, (0.13, 0.2, z0 + 0.42), P["burlap"], 14, 10, (1, 0.95, 1.2))
sphere(0.1, (0.17, 0.25, z0 + 0.33), P["burlap"], 12, 8, (1, 0.95, 1.0))
torus(0.035, 0.012, (0.145, 0.14, z0 + 0.585), P["rope"], rot=(0.9, 0, 0))
# Patches sewn on the sack, and a gold cup poking out of a tear
box(0.07, 0.012, 0.07, (0.2, 0.315, z0 + 0.42), P["patch"], 0.004, (0.25, 0, 0.35))
box(0.06, 0.012, 0.05, (0.245, 0.17, z0 + 0.48), P["patch"], 0.004, (0, 0.3, 1.3))
cyl(0.03, 0.05, (0.04, 0.3, z0 + 0.5), P["gold"], 10, 0.004, r2=0.02, rot=(-0.9, 0.3, 0))
# Coins that fell out
for x, y, r, h in ((-0.15, -0.14, 0.3, 0.0), (0.19, -0.02, 1.2, 0.0), (0.175, -0.035, 0.4, 0.011), (-0.02, 0.21, 0.9, 0.0)):
    cyl(0.028, 0.01, (x, y, z0 + 0.006 + h), P["gold"], 12, 0.003, rot=(0.0, 0.08 if h else 0.0, r))
export("robber")
