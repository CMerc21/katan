"""Ship: a single-masted cog. The sail and pennant take the player's colour; the hull is `neutral` (wood, or black for the pirate)."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, mat, box, cyl, hull, poly, export  # noqa: E402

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
cyl(0.018, 0.7, (0, 0.0, 0.55), P["pole"], 6, 0.0)
box(0.5, 0.025, 0.025, (0, 0.01, 0.82), P["pole"], 0.0)
sail = [(-0.23, 0), (0.23, 0), (0.25, 0.42), (-0.25, 0.42)]
poly(sail, 0.03, (0, 0.035, 0.38), P["player"], 0.004, (1.5708, 0, 0))
# Pennant at the masthead
poly([(0, 0), (0.16, 0.03), (0, 0.06)], 0.01, (0.0, 0.0, 0.88), P["player"], 0.0, (1.5708, 0, 0))
export("ship")
