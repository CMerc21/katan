"""The pirate: a black-hulled ship with a dark red sail and a black flag."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, mat, box, cyl, hull, sail, flag, limb, sphere, export  # noqa: E402
from shipkit import rig, ratlines, barrel, lantern, wales  # noqa: E402

reset()
P = palette()
HULL = mat("hull_black", "#1d1b1a", 0.8)
SAIL = mat("sail_red", "#7a2a2a", 0.9)
hull(1.0, 0.4, 0.22, (0, 0, 0), HULL)
box(0.3, 0.18, 0.08, (0, -0.33, 0.3), HULL, 0.008)
box(0.02, 0.7, 0.03, (0.17, 0, 0.235), P["timber"], 0.004)
box(0.02, 0.7, 0.03, (-0.17, 0, 0.235), P["timber"], 0.004)
limb((0, 0.02, 0.2), (0, 0.02, 1.0), 0.022, 0.015, P["pole"], 10)
limb((-0.3, 0.032, 0.92), (0.3, 0.032, 0.92), 0.015, 0.015, P["pole"], 8)
sail(0.52, 0.48, (0, 0.04, 0.42), SAIL)
flag(0.22, 0.12, (0.01, 0.02, 1.0), P["black"], tails=False, amp=0.02)
# Two cannon ports a side
for y in (-0.1, 0.15):
    for s in (-1, 1):
        cyl(0.025, 0.06, (s * 0.19, y, 0.16), P["black"], 6, 0.0, rot=(0, 1.5708, 0))
# Brass muzzles in the ports, rigging, a pale skull-less device of crossed blades on the sail, loot and a lantern
for y in (-0.1, 0.15):
    for s in (-1, 1):
        cyl(0.014, 0.03, (s * 0.225, y, 0.16), P["gold"], 6, 0.0, rot=(0, 1.5708, 0))
top = (0, 0.02, 0.98)
rig(P, top, [(0, 0.47, 0.32), (0, -0.4, 0.34), (-0.3, 0.032, 0.92), (0.3, 0.032, 0.92)])
for sx in (-1, 1):
    ratlines(P, (sx * 0.012, -0.03, 0.94), (sx * 0.17, -0.03, 0.24))
for r in (-0.6, 0.6):
    box(0.022, 0.012, 0.26, (0, 0.105, 0.66), P["cloth"], 0.003, (0, r, 0))
wales(P, 0.19, 1.0, 0.14, m="gold", n=1)
barrel(P, 0.07, 0.2, 0.22)
box(0.09, 0.06, 0.05, (-0.06, 0.18, 0.245), P["wood"], 0.008)
box(0.095, 0.065, 0.02, (-0.06, 0.18, 0.275), P["gold"], 0.008)
lantern(P, 0, -0.4, 0.34)
box(0.016, 0.07, 0.2, (0, -0.5, 0.13), P["timber"], 0.004)
# Patches on the sail
for x, z in ((-0.13, 0.52), (0.12, 0.74)):
    box(0.07, 0.012, 0.06, (x, 0.085, z), P["black"], 0.003, (0, 0.2, 0))
export("pirate")
