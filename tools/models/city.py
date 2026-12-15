"""City: a small stone castle on a wide plinth. A square keep under a steep roof, two round towers with pointed roofs, a gatehouse and a banner.
Stone and spires where the settlement is plaster, timber and a gable, so the two cannot be mistaken. Roofs, banner and plinth take the player's colour."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, cyl, export  # noqa: E402
from castle import castle_core  # noqa: E402

reset()
P = palette()
cyl(0.56, 0.07, (0, 0, 0.035), P["player"], 12, 0.018)
cyl(0.51, 0.03, (0, 0, 0.085), P["stone_dark"], 12, 0.01)
castle_core(P, k=1.12, ox=-0.02, oy=-0.02)
export("city")
