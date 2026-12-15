"""The merchant: a stout trader in a fur-trimmed coat with a white beard, a wide feathered hat, a laden pack with a bedroll, pots and a scroll, and a lantern on a staff. Hat, bedroll and plinth take the caller's colour."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, mat, box, cyl, sphere, lathe, limb, torus, export  # noqa: E402
from figure import plinth, legs, torso, arm, head, moustache, band, pouch, FLAT  # noqa: E402

reset()
P = palette()
P["coat"] = mat("coat", "#c9b58a", 0.9)
P["vest"] = mat("vest_cloth", "#8a3b2c", 0.9)
P["beard"] = mat("beard", "#efeadc", 0.9, surface_kind="hair")
z0 = plinth(0.26, P, seed=21)
legs(P, z0, m="leather", boot="door")
torso(P, z0, m="coat", belly=0.035, under=None, collar=None, folds=7)
# The coat hangs open over a red waistcoat with gilt buttons; fur runs down both edges and round the hem
band(0.166, z0 + 0.36, z0 + 0.56, -0.3, 0.3, P["vest"], r_lo=0.168, flat=FLAT, n=6, thick=0.008)
for i in range(3):
    sphere(0.012, (0, -0.168 * FLAT - 0.006, z0 + 0.4 + 0.055 * i), P["gold"], 6, 4)
for sx in (-1, 1):
    limb((sx * 0.052, -0.135, z0 + 0.57), (sx * 0.062, -0.158, z0 + 0.36), 0.022, 0.024, P["fur"], 8)
    limb((sx * 0.062, -0.152, z0 + 0.33), (sx * 0.075, -0.14, z0 + 0.2), 0.022, 0.022, P["fur"], 8)
lathe([(0.162, z0 + 0.165), (0.172, z0 + 0.185), (0.16, z0 + 0.21)], (0, 0, 0), P["fur"], 28, (1, FLAT, 1), ripple=(7, 0.07, 0.07))
lathe([(0.12, z0 + 0.55), (0.125, z0 + 0.585), (0.08, z0 + 0.62)], (0, 0, 0), P["fur"], 24, (1, FLAT + 0.05, 1), ripple=(9, 0.05, 0.05))
pouch(P, z0, 1.0, 0.1)
# A coin held out in one hand, a staff with a lantern in the other
hand = arm(P, z0, 1.0, -1, (0.22, -0.05, 0.39), (0.19, -0.15, 0.39), m="coat", hand_m="skin", pauldron=None, r=0.047, cuff="fur")
cyl(0.04, 0.012, (hand[0], hand[1] - 0.03, hand[2] + 0.045), P["gold"], 14, 0.003, rot=(1.2, 0, 0))
cyl(0.026, 0.014, (hand[0], hand[1] - 0.033, hand[2] + 0.046), P["gold"], 10, 0.002, rot=(1.2, 0, 0))
hand = arm(P, z0, 1.0, 1, (0.235, -0.03, 0.41), (0.23, -0.13, 0.45), m="coat", hand_m="skin", pauldron=None, r=0.047, cuff="fur")
limb((hand[0], hand[1], z0 + 0.01), (hand[0], hand[1], z0 + 0.98), 0.016, 0.014, P["wood"], 8)
for z in (0.3, 0.66):
    torus(0.017, 0.005, (hand[0], hand[1], z0 + z), P["iron"], seg=10, ring=4)
limb((hand[0], hand[1], z0 + 0.97), (hand[0] + 0.09, hand[1], z0 + 0.99), 0.012, 0.01, P["wood"], 8)
lx = hand[0] + 0.085
limb((lx, hand[1], z0 + 0.98), (lx, hand[1], z0 + 0.93), 0.005, 0.005, P["black"], 6)
torus(0.014, 0.004, (lx, hand[1], z0 + 0.935), P["iron"], rot=(math.pi / 2, 0, 0), seg=10, ring=4)
box(0.055, 0.055, 0.075, (lx, hand[1], z0 + 0.875), P["glow"], 0.008)
cyl(0.05, 0.03, (lx, hand[1], z0 + 0.925), P["iron"], 4, 0.004, r2=0.012, rot=(0, 0, math.pi / 4))
box(0.075, 0.075, 0.014, (lx, hand[1], z0 + 0.833), P["iron"], 0.005)
for dx in (-0.03, 0.03):
    for dy in (-0.03, 0.03):
        box(0.008, 0.008, 0.08, (lx + dx, hand[1] + dy, z0 + 0.875), P["iron"], 0.0)
# Head: beard and moustache, rosy nose, then a wide hat with a band, a buckle and a feather
hz = head(P, z0, brows="beard")
sphere(0.082, (0, -0.045, hz - 0.08), P["beard"], 12, 8, (1.05, 0.8, 0.95))
sphere(0.05, (0, -0.07, hz - 0.13), P["beard"], 10, 7, (0.9, 0.7, 1.1))
for sx in (-1, 1):
    sphere(0.034, (sx * 0.088, -0.02, hz - 0.055), P["beard"], 8, 6, (0.6, 0.9, 1.2))
moustache(P, hz, 1.0, m="beard", droop=0.02)
lathe([(0.215, hz + 0.045), (0.205, hz + 0.066), (0.105, hz + 0.074)], (0, 0, 0), P["player_cloth"], 32, rot=(0.1, 0, 0), ripple=(5, 0.05, 0.0))
lathe([(0.108, hz + 0.066), (0.113, hz + 0.12), (0.09, hz + 0.175), (0, hz + 0.195)], (0, 0, 0), P["player_cloth"], 28, rot=(0.1, 0, 0))
torus(0.111, 0.014, (0, -0.008, hz + 0.088), P["leather"], rot=(0.1, 0, 0))
box(0.04, 0.012, 0.04, (0, -0.122, hz + 0.1), P["gold"], 0.006, (0.1, 0, 0))
# The feather: a quill swelling into a soft plume
limb((-0.09, 0.02, hz + 0.1), (-0.14, 0.08, hz + 0.22), 0.01, 0.034, P["cloth"], 10)
limb((-0.14, 0.08, hz + 0.22), (-0.2, 0.17, hz + 0.34), 0.034, 0.006, P["cloth"], 10)
# Pack: a framed leather pack with straps and buckles, a bedroll on top, a pot, a scroll and a little cask slung from it
box(0.24, 0.13, 0.27, (0, 0.17, z0 + 0.4), P["leather"], 0.03)
box(0.2, 0.03, 0.12, (0, 0.235, z0 + 0.34), P["door"], 0.012)
for x in (-0.07, 0.07):
    box(0.024, 0.14, 0.285, (x, 0.172, z0 + 0.4), P["door"], 0.004)
    box(0.034, 0.012, 0.034, (x, 0.245, z0 + 0.44), P["gold"], 0.004)
    limb((x * 1.3, -0.1, z0 + 0.54), (x * 1.5, 0.1, z0 + 0.55), 0.014, 0.014, P["door"], 6)
limb((-0.13, 0.17, z0 + 0.58), (0.13, 0.17, z0 + 0.58), 0.05, 0.05, P["player_cloth"], 14)
for x in (-0.07, 0.07):
    torus(0.052, 0.008, (x, 0.17, z0 + 0.58), P["rope"], rot=(0, 1.5708, 0))
# Cooking pot hung on one side
sphere(0.05, (-0.155, 0.19, z0 + 0.32), P["iron"], 10, 7, (1, 1, 0.85))
torus(0.04, 0.006, (-0.155, 0.19, z0 + 0.35), P["iron"], seg=12, ring=4)
limb((-0.13, 0.19, z0 + 0.45), (-0.155, 0.19, z0 + 0.36), 0.005, 0.005, P["rope"], 5)
# Scroll and cask on the other
limb((0.15, 0.12, z0 + 0.5), (0.15, 0.24, z0 + 0.5), 0.022, 0.022, P["cloth"], 10)
torus(0.023, 0.005, (0.15, 0.18, z0 + 0.5), P["vest"], rot=(math.pi / 2, 0, 0), seg=10, ring=4)
limb((0.155, 0.14, z0 + 0.33), (0.155, 0.24, z0 + 0.33), 0.04, 0.04, P["wood"], 12)
for y in (0.16, 0.22):
    torus(0.041, 0.005, (0.155, y, z0 + 0.33), P["iron"], rot=(math.pi / 2, 0, 0), seg=12, ring=4)
export("merchant")
