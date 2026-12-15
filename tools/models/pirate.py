"""The pirate: a black-hulled ship with a dark red sail and a black flag."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, mat, box, cyl, hull, sail, flag, limb, export  # noqa: E402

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
export("pirate")
