"""The robber: a hooded figure in a dark cloak with pale eyes glinting in the hood, a dagger in one hand and a sack of loot over the shoulder."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, mat, cyl, sphere, lathe, limb, torus, cut, export  # noqa: E402
from figure import plinth, arm, sword, FLAT  # noqa: E402

reset()
P = palette()
P["cloak"] = mat("cloak", "#343744", 0.9)
P["cloak_dark"] = mat("cloak_dark", "#1c1d26", 0.9)
P["mantle"] = mat("mantle", "#4b4f60", 0.9)
P["burlap"] = mat("burlap", "#b9975f", 0.95)
EYES = mat("glow_eyes", "#f4f1e6", 0.4, 4.0)
z0 = plinth(0.26, P, m="stone_dark", top="stone")
# Cloak to the ground, a mantle over the shoulders
lathe([(0.21, z0), (0.212, z0 + 0.04), (0.175, z0 + 0.2), (0.14, z0 + 0.38), (0.142, z0 + 0.47), (0.15, z0 + 0.53), (0.09, z0 + 0.585), (0.06, z0 + 0.6)], (0, 0, 0), P["cloak"], 28, (1, FLAT, 1))
lathe([(0.195, z0 + 0.42), (0.19, z0 + 0.46), (0.15, z0 + 0.56), (0.085, z0 + 0.61)], (0, 0, 0), P["mantle"], 28, (1, FLAT + 0.05, 1))
torus(0.141, 0.014, (0, 0, z0 + 0.37), P["rope"], scale=(1, FLAT, 1))
limb((0.05, -0.115, z0 + 0.37), (0.06, -0.125, z0 + 0.26), 0.014, 0.012, P["rope"], 8)
for x in (-0.07, 0.07):
    sphere(0.05, (x, -0.15, z0 + 0.03), P["black"], 10, 7, (0.9, 1.3, 0.6))
# Hood with a shadowed opening and a pointed tip falling back
hz = z0 + 0.72
hood = sphere(0.14, (0, 0.005, hz), P["mantle"], 14, 10, (1, 1.08, 1.06))
cut(hood, sphere(0.108, (0, -0.1, hz - 0.005), P["mantle"], 12, 9, (0.88, 1, 1.02)))
limb((0, 0.05, hz + 0.07), (0, 0.19, hz + 0.1), 0.075, 0.012, P["mantle"])
sphere(0.1, (0, -0.012, hz - 0.005), P["cloak_dark"], 12, 9)
for x in (-0.038, 0.038):
    sphere(0.017, (x, -0.104, hz + 0.008), EYES, 8, 6)
# Dagger hand and the hand that grips the sack
hand = arm(P, z0, 1.0, -1, (0.21, -0.05, 0.38), (0.19, -0.15, 0.37), m="cloak", hand_m="leather", pauldron=None)
sword(P, hand, length=0.17, rot=(1.05, 0, 0.25), guard="steel_dark", wide=0.022)
grip = arm(P, z0, 1.0, 1, (0.22, -0.04, 0.44), (0.16, -0.1, 0.54), m="cloak", hand_m="leather", pauldron=None)
limb(grip, (0.15, 0.12, z0 + 0.6), 0.02, 0.03, P["burlap"], 10)
sphere(0.135, (0.13, 0.2, z0 + 0.42), P["burlap"], 14, 10, (1, 0.95, 1.2))
torus(0.035, 0.012, (0.145, 0.14, z0 + 0.585), P["rope"], rot=(0.9, 0, 0))
# Two coins that fell out
for x, y, r in ((-0.15, -0.14, 0.3), (0.19, -0.02, 1.2)):
    cyl(0.028, 0.01, (x, y, z0 + 0.006), P["gold"], 12, 0.003, rot=(0.0, 0.0, r))
export("robber")
