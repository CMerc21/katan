"""Harbour signpost: a post with a hanging board, a lantern and a coil of rope. Its face is glTF +Z (Blender -Y), which the harbour turns toward the land."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, box, cyl, export  # noqa: E402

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
box(0.08, 0.08, 0.02, (-0.18, -0.06, 0.77), P["black"], 0.004)
cyl(0.09, 0.05, (-0.1, 0.08, 0.025), P["rope"], 10, 0.01)
cyl(0.05, 0.12, (0.18, 0.06, 0.06), P["wood"], 8, 0.01)
export("port_sign")
