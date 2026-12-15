"""City: a stone keep with a round tower, a hall and a banner, on a wide plinth. Roofs, banner and plinth take the player's colour."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, cyl, box, gable_house, export  # noqa: E402

reset()
P = palette()
# Plinth
cyl(0.55, 0.07, (0, 0, 0.035), P["player"], 8, 0.015)
cyl(0.50, 0.03, (0, 0, 0.085), P["stone_dark"], 8, 0.008)
z0 = 0.10
# Hall: a long house to the front-left, plaster over a stone footing
box(0.5, 0.36, 0.08, (-0.14, -0.12, z0 + 0.04), P["stone"], 0.008)
gable_house(-0.14, -0.12, z0 + 0.08, 0.5, 0.34, 0.24, 0.22, P["plaster"], P["player"], P["timber"], glow=P["glow"], door=P["door"])
# Keep: a square stone tower at the back-right with crenellations
KX, KY, KS, KH = 0.2, 0.14, 0.34, 0.62
box(KS, KS, KH, (KX, KY, z0 + KH / 2), P["stone"], 0.012)
box(KS + 0.05, KS + 0.05, 0.05, (KX, KY, z0 + KH + 0.025), P["stone_dark"], 0.008)
for i in range(4):
    for s in (-1, 1):
        off = -KS / 2 + 0.03 + i * (KS - 0.06) / 3
        box(0.06, 0.05, 0.07, (KX + off, KY + s * (KS / 2 + 0.005), z0 + KH + 0.085), P["stone"], 0.006)
        box(0.05, 0.06, 0.07, (KX + s * (KS / 2 + 0.005), KY + off, z0 + KH + 0.085), P["stone"], 0.006)
# Arrow-slit windows (lit) and a door on the keep
for z in (0.3, 0.48):
    box(0.035, 0.02, 0.08, (KX, KY - KS / 2 - 0.008, z0 + z), P["glow"], 0.003)
    box(0.02, 0.035, 0.08, (KX + KS / 2 + 0.008, KY, z0 + z), P["glow"], 0.003)
box(0.1, 0.03, 0.16, (KX + 0.06, KY - KS / 2 - 0.01, z0 + 0.08), P["door"], 0.006)
# Round turret on the keep's corner with a conical roof
TX, TY = KX - KS / 2, KY + KS / 2
cyl(0.09, 0.82, (TX, TY, z0 + 0.41), P["stone"], 10, 0.008)
cyl(0.12, 0.26, (TX, TY, z0 + 0.82 + 0.13), P["player"], 10, 0.01, r2=0.0)
# Banner on the keep: pole and a swallow-tailed flag
box(0.02, 0.02, 0.34, (KX + 0.08, KY + 0.04, z0 + KH + 0.05 + 0.17), P["pole"], 0.0)
box(0.16, 0.012, 0.1, (KX + 0.08 + 0.09, KY + 0.04, z0 + KH + 0.05 + 0.28), P["player"], 0.004)
export("city")
