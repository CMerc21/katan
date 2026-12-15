"""Settlement: a timber-framed cottage on a round plinth, with a shingled gable roof, a stone chimney, a barrel and a bush by the wall. Roof and plinth take the player's colour."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, mat, cyl, box, ico, torus, window, gable_house, export  # noqa: E402

reset()
P = palette()
cyl(0.50, 0.07, (0, 0, 0.035), P["player"], 12, 0.018)
cyl(0.45, 0.03, (0, 0, 0.085), P["grass"], 12, 0.01)
W, D, H, RH, z0 = 0.56, 0.42, 0.34, 0.28, 0.10
box(W + 0.03, D + 0.03, 0.05, (0, 0, z0 + 0.025), P["stone"], 0.01)
gable_house(0, 0, z0, W, D, H, RH, P["plaster"], P["player"], P["timber"], glow=P["glow"], door=P["door"])
# Cross braces on the long walls, windows on the gable end
for y in (-D / 2, D / 2):
    box(0.035, 0.03, H * 0.85, (W * 0.25 * (1 if y > 0 else -1), y, z0 + H / 2), P["timber"], 0.004, (0, 0.6, 0))
window(W / 2 + 0.006, 0.0, z0 + 0.2, 0.1, 0.1, P["glow"], P["timber"], face="side")
box(0.03, 0.05, 0.035, (W / 2 + 0.012, 0, z0 + H + RH * 0.45), P["glow"], 0.004)
# Stone chimney with a pot
box(0.1, 0.1, 0.3, (0.17, 0.1, z0 + H + RH * 0.55), P["stone"], 0.012)
box(0.125, 0.125, 0.035, (0.17, 0.1, z0 + H + RH * 0.55 + 0.155), P["stone_dark"], 0.008)
cyl(0.03, 0.05, (0.17, 0.1, z0 + H + RH * 0.55 + 0.19), P["door"], 8, 0.006)
# A barrel by the door and a bush at the corner
cyl(0.045, 0.1, (0.2, -D / 2 - 0.07, z0 + 0.05), P["wood"], 10, 0.012)
for z in (0.025, 0.075):
    torus(0.046, 0.006, (0.2, -D / 2 - 0.07, z0 + z), P["steel_dark"], seg=16, ring=5)
BUSH = mat("bush", "#4f8a3c")
BUSH_LIGHT = mat("bush_light", "#74ad4c")
for x, y, z, r, m in ((-0.33, -0.12, 0.05, 0.07, BUSH), (-0.35, -0.02, 0.04, 0.055, BUSH_LIGHT), (-0.3, -0.19, 0.035, 0.045, BUSH_LIGHT)):
    ico(r, (x, y, z0 + z), m, 1, (1, 1, 0.85))
export("settlement")
