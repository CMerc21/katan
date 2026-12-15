"""Road: a plank causeway. Boards in the player's colour on two timber runners, with stone kerbs at each end."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, palette, box, export  # noqa: E402

reset()
P = palette()
L, W = 1.0, 0.2
# Length along Y (glTF Z, which the game lays along the edge).
for s in (-1, 1):
    box(0.035, L, 0.05, (s * (W / 2 - 0.02), 0, 0.025), P["timber"], 0.006)
n = 9
gap = 0.012
board = (L - gap * (n - 1)) / n
for i in range(n):
    y = -L / 2 + board / 2 + i * (board + gap)
    box(W + 0.02, board, 0.035, (0, y, 0.05 + 0.0175), P["player"], 0.006)
export("road")
