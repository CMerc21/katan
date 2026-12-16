"""Road: a plank causeway. Five broad, slightly uneven boards in the player's colour on two timber runners."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, mat, box, export  # noqa: E402

reset()
P = palette()
PLANK = mat("player_wood", "#a12a1e", 0.8, surface_kind="wood")
L, W = 1.0, 0.2
# Length along Y (glTF Z, which the game lays along the edge).
for s in (-1, 1):
    box(0.035, L, 0.05, (s * (W / 2 - 0.02), 0, 0.025), P["timber"], 0.006)
# Five broad boards, not nine narrow ones with nails: at play size the narrow ones read as a ladder laid on the board.
n = 5
gap = 0.014
board = (L - gap * (n - 1)) / n
for i in range(n):
    y = -L / 2 + board / 2 + i * (board + gap)
    box(W + 0.02 - 0.014 * (i % 3 == 1) - 0.008 * (i % 4 == 2), board, 0.035 - 0.004 * (i % 2), (0, y, 0.05 + 0.0175 - 0.002 * (i % 2)), PLANK, 0.006)
export("road")
