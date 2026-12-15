"""The robber: a hooded, cloaked figure with a shadowed face, pale glinting eyes and a sack over the shoulder."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, mat, box, cyl, sphere, export  # noqa: E402

reset()
P = palette()
CLOAK = mat("cloak", "#2b2a30", 0.9)
CLOAK_DARK = mat("cloak_dark", "#1b1a1f", 0.9)
EYES = mat("glow_eyes", "#f4f1e6", 0.4, 4.0)
cyl(0.24, 0.05, (0, 0, 0.025), CLOAK_DARK, 10, 0.01)
# Cloak: a long faceted cone flaring to the ground
cyl(0.22, 0.62, (0, 0, 0.05 + 0.31), CLOAK, 9, 0.01, r2=0.1)
# Hood: a squashed sphere tipped forward, with a dark opening
sphere(0.15, (0, -0.01, 0.74), CLOAK, 9, 7, (1, 1.05, 1.1))
cyl(0.12, 0.1, (0, -0.0, 0.86), CLOAK, 8, 0.0, r2=0.0)
sphere(0.1, (0, -0.075, 0.72), CLOAK_DARK, 8, 6, (1, 0.7, 1))
for x in (-0.035, 0.035):
    sphere(0.016, (x, -0.145, 0.735), EYES, 6, 4)
# Sack over the shoulder
sphere(0.11, (0.15, 0.12, 0.62), P["rope"], 8, 6, (0.9, 0.9, 1.1))
box(0.03, 0.03, 0.03, (0.1, 0.05, 0.68), P["rope"], 0.0)
export("robber")
