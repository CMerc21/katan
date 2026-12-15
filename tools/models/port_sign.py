"""Harbour signpost: a post with a hanging board, a lantern and a coil of rope. Its face is glTF +Z (Blender -Y), which the harbour turns toward the land."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import math
from kit import reset, palette, box, cyl, limb, sphere, torus, export  # noqa: E402

reset()
P = palette()
cyl(0.03, 0.9, (-0.18, 0, 0.45), P["timber"], 6, 0.004)
box(0.42, 0.04, 0.04, (0.02, 0, 0.86), P["timber"], 0.005)
for x in (-0.06, 0.14):
    box(0.012, 0.012, 0.1, (x, 0, 0.8), P["rope"], 0.0)
box(0.36, 0.04, 0.2, (0.04, 0, 0.66), P["wood"], 0.01)
box(0.3, 0.045, 0.14, (0.04, -0.004, 0.66), P["plaster"], 0.006)
# Lantern on the post
box(0.06, 0.06, 0.08, (-0.18, -0.06, 0.72), P["glow"], 0.006)
box(0.08, 0.08, 0.02, (-0.18, -0.06, 0.77), P["iron"], 0.004)
box(0.075, 0.075, 0.012, (-0.18, -0.06, 0.678), P["iron"], 0.003)
cyl(0.09, 0.05, (-0.1, 0.08, 0.025), P["rope"], 10, 0.01)
cyl(0.05, 0.12, (0.18, 0.06, 0.06), P["wood"], 8, 0.01)
# A brace under the arm, iron straps, an anchor painted on the board, hoops on the cask and a mooring post with a gull-proof cap
limb((-0.18, 0, 0.66), (-0.02, 0, 0.84), 0.014, 0.014, P["timber"], 6)
for z in (0.2, 0.84):
    torus(0.032, 0.006, (-0.18, 0, z), P["iron"], seg=10, ring=4)
box(0.014, 0.012, 0.085, (0.04, -0.03, 0.665), P["slate"], 0.0)
box(0.05, 0.012, 0.012, (0.04, -0.03, 0.69), P["slate"], 0.0)
torus(0.03, 0.007, (0.04, -0.03, 0.645), P["slate"], rot=(math.pi / 2, 0, 0), seg=12, ring=4)
torus(0.012, 0.005, (0.04, -0.03, 0.715), P["slate"], rot=(math.pi / 2, 0, 0), seg=10, ring=4)
for x in (-0.1, 0.18):
    sphere(0.008, (x, -0.028, 0.72), P["iron"], 6, 4)
    sphere(0.008, (x, -0.028, 0.6), P["iron"], 6, 4)
for z in (0.03, 0.09):
    torus(0.051, 0.005, (0.18, 0.06, z), P["iron"], seg=12, ring=4)
torus(0.07, 0.016, (-0.1, 0.08, 0.055), P["rope"], seg=16, ring=6)
cyl(0.03, 0.14, (0.06, -0.14, 0.07), P["timber"], 8, 0.006)
cyl(0.036, 0.02, (0.06, -0.14, 0.14), P["iron"], 8, 0.004)
torus(0.034, 0.008, (0.06, -0.14, 0.09), P["rope"], seg=12, ring=4)
export("port_sign")
