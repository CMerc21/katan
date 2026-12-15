"""Settlement: a timber-framed cottage on an octagonal plinth. Roof and plinth take the player's colour."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, cyl, box, gable_house, export  # noqa: E402

reset()
P = palette()
cyl(0.50, 0.07, (0, 0, 0.035), P["player"], 8, 0.015)
cyl(0.44, 0.03, (0, 0, 0.085), P["stone"], 8, 0.008)
W, D, H, RH, z0 = 0.56, 0.42, 0.34, 0.28, 0.10
gable_house(0, 0, z0, W, D, H, RH, P["plaster"], P["player"], P["timber"], glow=P["glow"], door=P["door"])
# Cross braces and side windows
for y in (-D / 2, D / 2):
    box(0.035, 0.03, H * 0.85, (W * 0.25 * (1 if y > 0 else -1), y, z0 + H / 2), P["timber"], 0.004, (0, 0.6, 0))
for x in (-0.1, 0.12):
    box(0.02, 0.09, 0.08, (0.29, x, z0 + 0.2), P["glow"], 0.003)
# Stone chimney
box(0.09, 0.09, 0.26, (0.17, 0.1, z0 + H + RH * 0.6), P["stone"], 0.008)
box(0.11, 0.11, 0.03, (0.17, 0.1, z0 + H + RH * 0.6 + 0.14), P["stone_dark"], 0.006)
export("settlement")
