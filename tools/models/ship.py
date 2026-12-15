"""Ship: a single-masted cog. The sail and pennant take the player's colour; the hull is `neutral` (wood, or black for the pirate)."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, mat, box, cyl, hull, sail, flag, limb, sphere, export  # noqa: E402

reset()
P = palette()
HULL = mat("neutral_hull", "#8b6a45")
L = 1.0
hull(L, 0.34, 0.2, (0, 0, 0), HULL)
# Rails and a darker wale
box(0.02, L * 0.72, 0.03, (0.15, 0, 0.215), P["timber"], 0.004)
box(0.02, L * 0.72, 0.03, (-0.15, 0, 0.215), P["timber"], 0.004)
# Castles fore and aft
box(0.26, 0.16, 0.07, (0, -0.33, 0.27), P["timber"], 0.008)
box(0.18, 0.12, 0.05, (0, 0.34, 0.26), P["timber"], 0.008)
# Mast, yard and a bellied sail
limb((0, 0, 0.18), (0, 0, 0.92), 0.02, 0.014, P["pole"], 10)
limb((-0.27, 0.012, 0.82), (0.27, 0.012, 0.82), 0.014, 0.014, P["pole"], 8)
sail(0.46, 0.42, (0, 0.02, 0.38), P["player"])
# Crow's nest and a pennant at the masthead
cyl(0.04, 0.035, (0, 0, 0.87), P["timber"], 8, 0.006)
sphere(0.016, (0, 0, 0.94), P["gold"], 8, 6)
flag(0.18, 0.07, (0.01, 0, 0.93), P["player"], amp=0.02)
export("ship")
