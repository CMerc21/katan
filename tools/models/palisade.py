"""Palisade (Banner & Blade): a wall of sharpened stakes that bars a road. It stands across the road, so its width is Blender X and the road
runs through it along Y (glTF Z, the axis the game lays along an edge). The painted stake tips and the pennant take the player's colour."""
import math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, mat, box, cyl, lathe, limb, sphere, torus, flag, clip_below, export  # noqa: E402

reset()
P = palette()
EARTH = mat("earth", "#7a5a3c", 0.95)
LOG = mat("log", "#9a7448", 0.9)
LOG_DARK = mat("log_dark", "#7c5a36", 0.9)
rnd = random.Random(4)
# A bank of earth under the stakes
clip_below(sphere(0.5, (0, 0, 0.0), EARTH, 16, 8, (0.86, 0.26, 0.11)))
n = 9
width = 0.74
for i in range(n):
    x = -width / 2 + width * i / (n - 1)
    end = i in (0, n - 1)
    r = 0.05 if end else 0.043
    h = (0.56 if end else 0.4) + rnd.uniform(-0.025, 0.035)
    lean = rnd.uniform(-0.05, 0.05)
    m = LOG if i % 2 else LOG_DARK
    lathe([(r, 0.0), (r * 0.96, h * 0.5), (r * 0.9, h)], (x, 0, 0.02), m, 12, rot=(lean, 0, 0))
    # The sharpened tip, dipped in the owner's colour
    lathe([(r * 0.9, h), (r * 0.5, h + r * 1.2), (0, h + r * 2.3)], (x, 0, 0.02), P["player"], 12, rot=(lean, 0, 0))
# Two rails lashed across the back, rope at each crossing
for z in (0.14, 0.31):
    limb((-width / 2 - 0.03, 0.05, z), (width / 2 + 0.03, 0.05, z + 0.012), 0.022, 0.022, LOG_DARK, 10)
for i in range(1, n - 1, 2):
    x = -width / 2 + width * i / (n - 1)
    torus(0.05, 0.009, (x, 0.012, 0.31), P["rope"], seg=14, ring=5)
# Braces behind the end posts and a pennant on one of them
for s in (-1, 1):
    limb((s * width / 2, 0.02, 0.36), (s * (width / 2 - 0.03), 0.22, 0.03), 0.02, 0.022, LOG, 10)
top = 0.02 + 0.62
limb((width / 2, 0, top - 0.1), (width / 2, 0, top + 0.2), 0.01, 0.008, P["pole"], 8)
flag(-0.2, 0.1, (width / 2 - 0.008, 0, top + 0.19), P["player_cloth"], amp=0.02)
# Iron bands on the end posts, a shield nailed to the middle and stones heaped at the foot
for s in (-1, 1):
    for z in (0.2, 0.42):
        torus(0.051, 0.007, (s * width / 2, 0, z), P["iron"], seg=12, ring=4)
cyl(0.075, 0.016, (0, -0.05, 0.26), P["iron"], 10, 0.0, rot=(math.pi / 2, 0, 0))
cyl(0.064, 0.02, (0, -0.054, 0.26), P["player"], 10, 0.0, rot=(math.pi / 2, 0, 0))
sphere(0.02, (0, -0.066, 0.26), P["gold"], 8, 5)
for i in range(7):
    x = -0.32 + i * 0.105 + rnd.uniform(-0.02, 0.02)
    sphere(rnd.uniform(0.03, 0.045), (x, -0.07 + rnd.uniform(-0.02, 0.02), 0.03), P["pebble"], 8, 5, (1.1, 0.9, 0.7))
export("palisade")
