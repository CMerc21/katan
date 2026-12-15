"""Walled metropolis: the metropolis on a mound inside the curtain wall, its great tower raised higher still. The tallest piece on the board."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, cyl, export  # noqa: E402
from castle import metropolis_core, motte, wall_ring  # noqa: E402

reset()
P = palette()
cyl(0.68, 0.07, (0, 0, 0.035), P["player"], 12, 0.018)
cyl(0.63, 0.03, (0, 0, 0.085), P["stone_dark"], 12, 0.01)
wall_ring(0.52, 0.2, P)
metropolis_core(P, z0=motte(0.43, P), k=0.9, oy=0.03, rise=0.26, banners=1)
export("metropolis_walled")
