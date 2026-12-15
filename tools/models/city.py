"""City: a small stone castle on a wide plinth. A square keep under a steep roof, two round towers with pointed roofs, a gatehouse and a banner.
Stone and spires where the settlement is plaster, timber and a gable, so the two cannot be mistaken. Roofs, banner and plinth take the player's colour."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, cyl, box, torus, limb, sphere, export  # noqa: E402
from castle import castle_core, flagstones  # noqa: E402

reset()
P = palette()
cyl(0.56, 0.07, (0, 0, 0.035), P["player"], 12, 0.018)
cyl(0.51, 0.03, (0, 0, 0.085), P["stone_dark"], 12, 0.01)
castle_core(P, k=1.12, ox=-0.02, oy=-0.02)
flagstones(0.2, 0.47, 0.1, P)
# Life in the yard: a well, barrels and a crate by the gate
cyl(0.05, 0.05, (-0.33, -0.24, 0.125), P["stone_light"], 10, 0.006)
cyl(0.038, 0.01, (-0.33, -0.24, 0.151), P["black"], 10, 0.0)
for sx in (-1, 1):
    limb((-0.33 + sx * 0.045, -0.24, 0.14), (-0.33 + sx * 0.045, -0.24, 0.24), 0.008, 0.008, P["timber"], 6)
limb((-0.385, -0.24, 0.24), (-0.275, -0.24, 0.24), 0.009, 0.009, P["timber"], 6)
box(0.14, 0.1, 0.012, (-0.33, -0.24, 0.262), P["player_roof"], 0.003, (0.35, 0, 0))
for x, y in ((0.26, -0.33), (0.33, -0.27)):
    cyl(0.032, 0.07, (x, y, 0.135), P["wood"], 10, 0.01)
    for z in (0.115, 0.155):
        torus(0.033, 0.005, (x, y, z), P["iron"], seg=12, ring=4)
box(0.07, 0.07, 0.06, (0.2, -0.4, 0.13), P["wood"], 0.006, (0, 0, 0.4))
box(0.075, 0.012, 0.012, (0.2, -0.4, 0.13), P["timber"], 0.0, (0, 0, 0.4))
export("city")
