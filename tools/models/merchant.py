"""The merchant: a stout trader in a tan coat with a white beard, a wide feathered hat, a pack and bedroll, and a lantern on a staff. Hat, bedroll and plinth are `player` so the caller's colour drives them."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, mat, box, cyl, sphere, lathe, limb, torus, export  # noqa: E402
from figure import plinth, legs, torso, arm, head, FLAT  # noqa: E402

reset()
P = palette()
P["coat"] = mat("coat", "#c9b58a", 0.9)
z0 = plinth(0.26, P)
legs(P, z0, m="leather", boot="door")
torso(P, z0, m="coat", belly=0.035)
# A coin held out in one hand, a staff with a lantern in the other
hand = arm(P, z0, 1.0, -1, (0.22, -0.05, 0.39), (0.19, -0.15, 0.39), m="coat", hand_m="skin", pauldron=None, r=0.047)
cyl(0.04, 0.012, (hand[0], hand[1] - 0.03, hand[2] + 0.045), P["gold"], 14, 0.003, rot=(1.2, 0, 0))
hand = arm(P, z0, 1.0, 1, (0.235, -0.03, 0.41), (0.23, -0.13, 0.45), m="coat", hand_m="skin", pauldron=None, r=0.047)
limb((hand[0], hand[1], z0 + 0.01), (hand[0], hand[1], z0 + 0.98), 0.016, 0.014, P["wood"], 8)
limb((hand[0], hand[1], z0 + 0.97), (hand[0] + 0.09, hand[1], z0 + 0.99), 0.012, 0.01, P["wood"], 8)
limb((hand[0] + 0.085, hand[1], z0 + 0.98), (hand[0] + 0.085, hand[1], z0 + 0.92), 0.005, 0.005, P["black"], 6)
box(0.06, 0.06, 0.075, (hand[0] + 0.085, hand[1], z0 + 0.875), P["glow"], 0.01)
box(0.075, 0.075, 0.018, (hand[0] + 0.085, hand[1], z0 + 0.918), P["black"], 0.005)
box(0.075, 0.075, 0.014, (hand[0] + 0.085, hand[1], z0 + 0.833), P["black"], 0.005)
# Purse at the belt
sphere(0.045, (-0.1, -0.115, z0 + 0.29), P["leather"], 10, 7, (1, 0.8, 1.15))
# Head: beard, then a wide hat with a band and a feather
hz = head(P, z0)
sphere(0.085, (0, -0.045, hz - 0.065), P["cloth"], 12, 8, (1.05, 0.8, 0.95))
lathe([(0.215, hz + 0.045), (0.205, hz + 0.066), (0.105, hz + 0.074)], (0, 0, 0), P["player"], 32, rot=(0.1, 0, 0))
lathe([(0.108, hz + 0.066), (0.113, hz + 0.12), (0.09, hz + 0.175), (0, hz + 0.195)], (0, 0, 0), P["player"], 28, rot=(0.1, 0, 0))
torus(0.111, 0.012, (0, -0.008, hz + 0.086), P["gold"], rot=(0.1, 0, 0))
limb((-0.09, 0.02, hz + 0.1), (-0.17, 0.12, hz + 0.3), 0.024, 0.005, P["cloth"], 10)
# Pack and bedroll
box(0.24, 0.13, 0.27, (0, 0.17, z0 + 0.4), P["leather"], 0.03)
box(0.16, 0.02, 0.1, (0, 0.24, z0 + 0.36), P["wood"], 0.01)
limb((-0.13, 0.17, z0 + 0.58), (0.13, 0.17, z0 + 0.58), 0.05, 0.05, P["player"], 14)
for x in (-0.07, 0.07):
    torus(0.052, 0.008, (x, 0.17, z0 + 0.58), P["rope"], rot=(0, 1.5708, 0))
export("merchant")
