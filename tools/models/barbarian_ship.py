"""The barbarian longship: a long low hull with a striped dark red sail, a row of shields and a curled prow."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, mat, box, cyl, hull, sail, limb, torus, export  # noqa: E402

reset()
P = palette()
HULL = mat("hull_dark", "#2e2620", 0.85)
SAIL = mat("sail_red", "#7a2a2a", 0.9)
STRIPE = mat("sail_cream", "#d8ccb0", 0.9)
hull(1.0, 0.3, 0.16, (0, 0, 0), HULL, sections=9, sheer=0.22)
# Curled prow and stern posts, each ending in a gilt ring
for s in (-1, 1):
    limb((0, s * 0.47, 0.3), (0, s * 0.54, 0.5), 0.03, 0.02, HULL, 10)
    torus(0.035, 0.014, (0, s * 0.535, 0.535), P["gold"], rot=(0, math.pi / 2, 0), seg=14, ring=6)
# Shields along the rails
for i in range(5):
    y = -0.24 + i * 0.12
    for sx in (-1, 1):
        col = P["gold"] if i % 2 else SAIL
        cyl(0.045, 0.015, (sx * 0.155, y, 0.19), col, 8, 0.0, rot=(0, math.pi / 2, 0))
limb((0, 0, 0.15), (0, 0, 0.8), 0.018, 0.013, P["pole"], 10)
limb((-0.25, 0.01, 0.74), (0.25, 0.01, 0.74), 0.012, 0.012, P["pole"], 8)
for k in range(4):
    sail(0.44, 0.36, (0, 0.02, 0.37), SAIL if k % 2 == 0 else STRIPE, u0=k / 4, u1=(k + 1) / 4, taper=0.0)
export("barbarian_ship")
