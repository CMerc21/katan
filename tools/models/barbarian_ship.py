"""The barbarian longship: a long low hull with a striped dark red sail, a row of shields and a curled prow."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, mat, box, cyl, hull, sail, limb, sphere, torus, export  # noqa: E402
from shipkit import rig, oars, barrel, wales  # noqa: E402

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
# Shields along the rails, each with a boss and an iron rim
for i in range(5):
    y = -0.24 + i * 0.12
    for sx in (-1, 1):
        col = P["gold"] if i % 2 else SAIL
        cyl(0.048, 0.012, (sx * 0.153, y, 0.19), P["iron"], 10, 0.0, rot=(0, math.pi / 2, 0))
        cyl(0.04, 0.016, (sx * 0.155, y, 0.19), col, 10, 0.0, rot=(0, math.pi / 2, 0))
        sphere(0.013, (sx * 0.165, y, 0.19), P["iron"], 6, 4)
# Oars out between the shields, thwarts across the hull, a beast's head on the prow with glinting eyes
oars(P, 0.15, (-0.18, -0.06, 0.06, 0.18), 0.16, length=0.26)
for y in (-0.18, -0.06, 0.06, 0.18):
    box(0.24, 0.035, 0.014, (0, y, 0.165), P["wood"], 0.003)
sphere(0.045, (0, 0.56, 0.52), HULL, 10, 7, (0.8, 1.5, 0.9))
for sx in (-1, 1):
    sphere(0.01, (sx * 0.03, 0.59, 0.535), P["glow"], 6, 4)
    limb((sx * 0.02, 0.53, 0.55), (sx * 0.035, 0.5, 0.61), 0.01, 0.003, P["cloth"], 6)
wales(P, 0.15, 1.0, 0.12, m="gold", n=1)
barrel(P, 0.0, -0.3, 0.16, r=0.03, h=0.06)
limb((0, 0, 0.15), (0, 0, 0.8), 0.018, 0.013, P["pole"], 10)
limb((-0.25, 0.01, 0.74), (0.25, 0.01, 0.74), 0.012, 0.012, P["pole"], 8)
for k in range(4):
    sail(0.44, 0.36, (0, 0.02, 0.37), SAIL if k % 2 == 0 else STRIPE, u0=k / 4, u1=(k + 1) / 4, taper=0.0)
rig(P, (0, 0, 0.79), [(0, 0.46, 0.3), (0, -0.46, 0.3), (-0.25, 0.01, 0.74), (0.25, 0.01, 0.74), (-0.14, -0.1, 0.18), (0.14, -0.1, 0.18)])
export("barbarian_ship")
