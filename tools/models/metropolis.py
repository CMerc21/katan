"""Metropolis: a great keep with twin gate towers and a crowned central spire. Roofs, banners and plinth take the player's colour; the crown is gilt."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, cyl, export  # noqa: E402
from castle import metropolis_core  # noqa: E402

reset()
P = palette()
cyl(0.6, 0.07, (0, 0, 0.035), P["player"], 12, 0.018)
cyl(0.55, 0.03, (0, 0, 0.085), P["stone_dark"], 12, 0.01)
metropolis_core(P)
export("metropolis")
