"""The barbarian longship: a long low hull with a striped dark red sail, a row of shields and a curled prow."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, mat, box, cyl, hull, poly, export  # noqa: E402

reset()
P = palette()
HULL = mat("hull_dark", "#2e2620", 0.85)
SAIL = mat("sail_red", "#7a2a2a", 0.9)
STRIPE = mat("sail_cream", "#d8ccb0", 0.9)
hull(1.0, 0.3, 0.16, (0, 0, 0), HULL, sections=9, sheer=0.22)
# Curled prow and stern posts
for s in (-1, 1):
    cyl(0.025, 0.22, (0, s * 0.5, 0.36), HULL, 6, 0.0, rot=(s * 0.4, 0, 0))
    cyl(0.04, 0.03, (0, s * 0.56, 0.47), P["gold"], 6, 0.0, rot=(0, math.pi / 2, 0))
# Shields along the rails
for i in range(5):
    y = -0.24 + i * 0.12
    for sx in (-1, 1):
        col = P["gold"] if i % 2 else SAIL
        cyl(0.045, 0.015, (sx * 0.155, y, 0.19), col, 8, 0.0, rot=(0, math.pi / 2, 0))
cyl(0.016, 0.62, (0, 0, 0.47), P["pole"], 6, 0.0)
box(0.46, 0.02, 0.02, (0, 0.01, 0.74), P["pole"], 0.0)
for k in range(4):
    m = SAIL if k % 2 == 0 else STRIPE
    poly([(-0.22, 0), (-0.11, 0), (-0.11, 0.36), (-0.22, 0.36)], 0.025, (0.11 * k, 0.03, 0.37), m, 0.0, (1.5708, 0, 0))
export("barbarian_ship")
