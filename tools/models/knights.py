"""Knights, levels 1-3. Shield, tabard, plinth (and the plume and banner at higher levels) take the player's colour; armour is steel."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, box, cyl, sphere, poly, export  # noqa: E402
from figure import plinth, body  # noqa: E402

level = int(sys.argv[sys.argv.index("--") + 2])
reset()
P = palette()
plinth(0.22 + 0.02 * level, P)
s = 1.0 + 0.08 * (level - 1)
neck = body(P, 0.085, 0.62 * s, "player", legs="steel", arms="steel", head="steel", scale=s)
# Helmet: a great helm with a visor slit
cyl(0.09 * s, 0.13 * s, (0, 0, neck + 0.08 * s), P["steel"], 8, 0.006)
box(0.12 * s, 0.02, 0.015, (0, -0.088 * s, neck + 0.09 * s), P["black"], 0.0)
# Shield on the left arm: a heater shape in the player's colour with a gold boss
pts = [(-0.09, 0.07), (0.09, 0.07), (0.09, -0.02), (0, -0.11), (-0.09, -0.02)]
poly([(x * s, y * s) for x, y in pts], 0.025, (-0.17 * s, -0.04, 0.085 + 0.42 * s), P["player"], 0.006, (math.pi / 2, 0, math.pi / 2))
sphere(0.025 * s, (-0.2 * s, -0.04, 0.085 + 0.42 * s), P["gold"], 6, 4)
# Spear in the right hand
cyl(0.012, 0.9 * s, (0.15 * s, -0.03, 0.085 + 0.45 * s), P["wood"], 6, 0.0)
cyl(0.03, 0.08, (0.15 * s, -0.03, 0.085 + 0.9 * s + 0.04), P["steel"], 4, 0.0, r2=0.0)
if level >= 2:
    # Plume and a short cape
    sphere(0.05 * s, (0, 0.02, neck + 0.19 * s), P["player"], 6, 5, (0.6, 1.4, 1.2))
    box(0.2 * s, 0.03, 0.3 * s, (0, 0.11 * s, 0.085 + 0.4 * s), P["player"], 0.006, (0.15, 0, 0))
if level >= 3:
    # Gilt crown on the helm and a pennant on the spear
    cyl(0.1 * s, 0.04, (0, 0, neck + 0.16 * s), P["gold"], 8, 0.004)
    poly([(0, 0), (0.18, 0.04), (0, 0.08)], 0.01, (0.15 * s, -0.03, 0.085 + 0.78 * s), P["player"], 0.0, (math.pi / 2, 0, 0))
export(f"knight_{level}")
