"""Ship: a single-masted cog. The sail and pennant take the player's colour; the hull is `neutral` (wood, or black for the pirate)."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, mat, box, cyl, hull, sail, flag, limb, sphere, torus, export  # noqa: E402
from shipkit import rig, ratlines, shields, barrel, crate, lantern, wales  # noqa: E402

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
sail(0.46, 0.42, (0, 0.02, 0.38), P["player_cloth"])
# Seams, a row of reef points and a pale device on the sail
for x in (-0.115, 0.0, 0.115):
    box(0.008, 0.012, 0.4, (x, 0.062 - abs(x) * 0.25, 0.6), P["cloth"], 0.0)
sphere(0.06, (0, 0.085, 0.6), P["cloth"], 12, 6, (1, 0.18, 1))
sphere(0.036, (0, 0.092, 0.6), P["player_cloth"], 10, 6, (1, 0.18, 1))
# Rigging: stays fore and aft, shrouds with ratlines to both rails, sheets from the yard
top = (0, 0, 0.9)
rig(P, top, [(0, 0.47, 0.3), (0, -0.4, 0.31), (-0.27, 0.012, 0.82), (0.27, 0.012, 0.82)])
rig(P, (-0.23, 0.05, 0.4), [(-0.15, -0.2, 0.22)])
rig(P, (0.23, 0.05, 0.4), [(0.15, -0.2, 0.22)])
for sx in (-1, 1):
    ratlines(P, (sx * 0.012, -0.05, 0.86), (sx * 0.15, -0.05, 0.22))
# Shields in the owner's colour along the rails, cargo on deck, a rudder and a stern lantern
shields(P, 0.165, (-0.12, 0.0, 0.12, 0.24), 0.17)
wales(P, 0.165, L, 0.13)
barrel(P, 0.06, 0.2, 0.2)
barrel(P, -0.05, 0.16, 0.2, r=0.03, h=0.06)
crate(P, -0.05, -0.16, 0.2, rot=0.3)
box(0.016, 0.07, 0.2, (0, -0.5, 0.12), P["timber"], 0.004)
lantern(P, 0, -0.39, 0.3)
# Crenellated rails on the castles
for x in (-0.11, 0.0, 0.11):
    box(0.04, 0.02, 0.03, (x, -0.405, 0.32), P["timber"], 0.004)
torus(0.022, 0.006, (0, 0, 0.3), P["rope"], seg=12, ring=4)
# Crow's nest and a pennant at the masthead
cyl(0.04, 0.035, (0, 0, 0.87), P["timber"], 8, 0.006)
sphere(0.016, (0, 0, 0.94), P["gold"], 8, 6)
flag(0.18, 0.07, (0.01, 0, 0.93), P["player_cloth"], amp=0.02)
export("ship")
