"""Walled metropolis: the metropolis keep inside the curtain wall. The tallest piece on the board."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, cyl, box, export  # noqa: E402
from castle import keep, turret, banner, wall_ring  # noqa: E402

reset()
P = palette()
cyl(0.66, 0.07, (0, 0, 0.035), P["player"], 8, 0.015)
cyl(0.61, 0.03, (0, 0, 0.085), P["stone_dark"], 8, 0.008)
wall_ring(0.5, 0.2, P)
keep(0, 0.06, 0.1, 0.34, 0.6, P, slits=3)
for x in (-0.2, 0.2):
    turret(x, -0.1, 0.1, 0.08, 0.66, P, 0.26)
turret(0, 0.06, 0.7, 0.09, 0.28, P, 0.32)
cyl(0.14, 0.045, (0, 0.06, 0.78), P["gold"], 12, 0.006)
for i in range(6):
    a = i * math.pi / 3
    box(0.035, 0.035, 0.06, (0.14 * math.cos(a), 0.06 + 0.14 * math.sin(a), 0.83), P["gold"], 0.006)
banner(-0.2, -0.1, 1.02, P, 0.18)
export("metropolis_walled")
