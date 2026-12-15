"""Metropolis: a great twin-towered keep with a central spire and a crown. Roofs, crown, banners and plinth take the player's colour."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, cyl, box, export  # noqa: E402
from castle import keep, turret, banner  # noqa: E402

reset()
P = palette()
cyl(0.58, 0.07, (0, 0, 0.035), P["player"], 8, 0.015)
cyl(0.53, 0.03, (0, 0, 0.085), P["stone_dark"], 8, 0.008)
keep(0, 0.02, 0.1, 0.42, 0.62, P, slits=3)
for x in (-0.27, 0.27):
    turret(x, -0.18, 0.1, 0.1, 0.7, P, 0.3)
turret(0, 0.02, 0.72, 0.11, 0.3, P, 0.36)
# Gilt crown ring round the spire's foot
cyl(0.17, 0.05, (0, 0.02, 0.8), P["gold"], 12, 0.006)
for i in range(6):
    import math
    a = i * math.pi / 3
    box(0.04, 0.04, 0.07, (0.17 * math.cos(a), 0.02 + 0.17 * math.sin(a), 0.86), P["gold"], 0.006)
banner(-0.27, -0.18, 1.1, P, 0.2)
banner(0.27, -0.18, 1.1, P, 0.2)
export("metropolis")
