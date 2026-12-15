"""City with a wall: the city's castle on a low mound inside a curtain wall with a gatehouse and a roofed tower at every corner. Plinth, roofs and banner take the player's colour."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, cyl, export  # noqa: E402
from castle import castle_core, motte, wall_ring  # noqa: E402

reset()
P = palette()
cyl(0.68, 0.07, (0, 0, 0.035), P["player"], 12, 0.018)
cyl(0.63, 0.03, (0, 0, 0.085), P["stone_dark"], 12, 0.01)
wall_ring(0.52, 0.2, P)
castle_core(P, z0=motte(0.42, P), k=1.08, ox=-0.02, oy=0.0)
export("city_walled")
