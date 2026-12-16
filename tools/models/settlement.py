"""Settlement: a tall timber-framed house on a round plinth, with a steep shingled gable roof, a stone chimney, a barrel and a bush by the wall. Roof and plinth take the player's colour."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import math
from kit import reset, palette, mat, cyl, box, ico, torus, limb, sphere, window, gable_house, export  # noqa: E402

reset()
P = palette()
cyl(0.50, 0.07, (0, 0, 0.035), P["player"], 12, 0.018)
cyl(0.45, 0.03, (0, 0, 0.085), P["grass"], 12, 0.01)
# Tall walls under a steep roof with short eaves: from the playing camera (about 50 degrees up) the old low cottage was
# all roof, a flat tile of the player's colour. These proportions leave the pale walls in view below it.
W, D, H, RH, z0 = 0.5, 0.4, 0.46, 0.4, 0.10
box(W + 0.03, D + 0.03, 0.05, (0, 0, z0 + 0.025), P["stone"], 0.01)
gable_house(0, 0, z0, W, D, H, RH, P["plaster"], P["player_roof"], P["timber"], glow=P["glow"], door=P["door"], overhang=0.05)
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
# Diagonal braces and a mid rail on the front, shutters and a flower box under the window
box(W, 0.03, 0.03, (0, -D / 2, z0 + H * 0.5), P["timber"], 0.004)
wx = W * 0.22
for sx in (-1, 1):
    box(0.035, 0.014, 0.11, (wx + sx * 0.088, -D / 2 - 0.018, z0 + H * 0.58), P["door"], 0.004)
box(0.15, 0.04, 0.035, (wx, -D / 2 - 0.03, z0 + H * 0.58 - 0.085), P["wood"], 0.006)
FLOWER = mat("flower_cloth", "#e8c64a", 0.9)
for i in range(5):
    ico(0.016, (wx - 0.055 + i * 0.027, -D / 2 - 0.032, z0 + H * 0.58 - 0.06), FLOWER if i % 2 else P["ivy"], 0, (1, 1, 1))
# Door furniture and a stone step
for dz in (0.05, 0.13):
    box(0.085, 0.01, 0.012, (-W * 0.2, -D / 2 - 0.03, z0 + dz), P["iron"], 0.002)
box(0.17, 0.07, 0.02, (-W * 0.2, -D / 2 - 0.05, z0 + 0.008), P["stone_light"], 0.006)
# A lantern by the door
limb((-W * 0.2 + 0.09, -D / 2 - 0.01, z0 + 0.25), (-W * 0.2 + 0.09, -D / 2 - 0.045, z0 + 0.26), 0.005, 0.005, P["iron"], 5)
box(0.026, 0.026, 0.036, (-W * 0.2 + 0.09, -D / 2 - 0.047, z0 + 0.235), P["glow"], 0.004)
box(0.032, 0.032, 0.008, (-W * 0.2 + 0.09, -D / 2 - 0.047, z0 + 0.257), P["iron"], 0.002)
# A woodpile against the back wall and an axe in the chopping block
for i, (dx, dz) in enumerate(((-0.06, 0), (0, 0), (0.06, 0), (-0.03, 0.05), (0.03, 0.05), (0, 0.1))):
    limb((-0.12 + dx, D / 2 + 0.03, z0 + 0.028 + dz), (-0.12 + dx, D / 2 + 0.15, z0 + 0.028 + dz), 0.028, 0.028, P["wood" if i % 2 else "timber"], 10)
cyl(0.045, 0.06, (0.12, D / 2 + 0.1, z0 + 0.03), P["wood"], 10, 0.006)
limb((0.12, D / 2 + 0.1, z0 + 0.06), (0.17, D / 2 + 0.13, z0 + 0.16), 0.007, 0.007, P["timber"], 6)
box(0.04, 0.01, 0.03, (0.125, D / 2 + 0.103, z0 + 0.075), P["steel"], 0.002, (0, 0.5, 0.5))
# A wattle fence along one side and stepping stones to the door
for i in range(5):
    a = math.radians(200 + i * 14)
    x, y = 0.41 * math.cos(a), 0.41 * math.sin(a)
    limb((x, y, z0), (x, y, z0 + 0.1), 0.01, 0.008, P["timber"], 6)
    if i:
        for dz in (0.035, 0.075):
            limb((px, py, z0 + dz), (x, y, z0 + dz), 0.007, 0.007, P["wood"], 6)
    px, py = x, y
for i, (x, y) in enumerate(((-W * 0.2, -D / 2 - 0.13), (-W * 0.16, -D / 2 - 0.2))):
    ico(0.035, (x, y, z0 - 0.002), P["pebble"], 0, (1.2, 1, 0.25))
# Tufts of grass round the plinth
for i in range(9):
    a = 2 * math.pi * i / 9 + 0.4
    for k in range(3):
        cyl(0.007, 0.045, (0.4 * math.cos(a) + 0.012 * k, 0.4 * math.sin(a) + 0.008 * (k % 2), z0 + 0.02), P["tuft"], 4, 0.0, r2=0.0, rot=(0.2 * (k - 1), 0.15, 0))
export("settlement")
