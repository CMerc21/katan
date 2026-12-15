"""City with a wall: the city's keep and hall inside a curtain wall with a gatehouse. Plinth, roofs and banners take the player's colour."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, cyl, box, gable_house, export  # noqa: E402
from castle import keep, turret, banner, wall_ring  # noqa: E402

reset()
P = palette()
cyl(0.66, 0.07, (0, 0, 0.035), P["player"], 8, 0.015)
cyl(0.61, 0.03, (0, 0, 0.085), P["stone_dark"], 8, 0.008)
wall_ring(0.5, 0.2, P)
gable_house(-0.12, -0.08, 0.1, 0.34, 0.24, 0.2, 0.17, P["plaster"], P["player"], P["timber"], glow=P["glow"], door=P["door"], overhang=0.05)
keep(0.14, 0.13, 0.1, 0.26, 0.5, P)
turret(0.01, 0.26, 0.1, 0.07, 0.62, P, 0.2)
banner(0.18, 0.15, 0.65, P)
export("city_walled")
