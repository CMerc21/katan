"""The merchant: a figure in a tan coat and a green hat, with a pack and a coin purse. The green bits are `player` so the caller's colour drives them."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, mat, box, cyl, sphere, export  # noqa: E402
from figure import plinth, body  # noqa: E402

reset()
P = palette()
COAT = mat("coat", "#c9b58a", 0.9)
P["coat"] = COAT
plinth(0.22, P)
neck = body(P, 0.085, 0.62, "coat", legs="door", head="skin")
cyl(0.16, 0.02, (0, 0, neck + 0.12), P["player"], 10, 0.004)
cyl(0.08, 0.1, (0, 0, neck + 0.17), P["player"], 8, 0.006, r2=0.06)
box(0.18, 0.1, 0.22, (0, 0.13, 0.4), P["wood"], 0.01)
sphere(0.04, (0.14, -0.06, 0.34), P["gold"], 6, 4)
export("merchant")
