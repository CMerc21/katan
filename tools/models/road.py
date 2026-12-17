"""Roads, three designs (`-- <out.glb> a|b|c`). Length along Y (glTF Z, which the game lays along the edge), one unit long.

a  The causeway: pale cobbles between two kerbs in the player's colour.
b  The log road: round logs laid side by side in the player's colour on timber runners, roped at the ends.
c  The beam: one squared timber in the player's colour, strapped with gilt bands, like the game piece it stands for.
"""
import math, os, random, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import reset, box, cyl, sphere, export  # noqa: E402
from mini import palette, frustum, ngon  # noqa: E402

design = sys.argv[sys.argv.index("--") + 2] if len(sys.argv) > sys.argv.index("--") + 2 else "a"
reset()
P = palette()
L = 1.0


def causeway():
    W = 0.24
    box(W, L, 0.05, (0, 0, 0.025), P["stone_dark"], 0.01)
    for sx in (-1, 1):
        box(0.055, L, 0.1, (sx * (W / 2 - 0.02), 0, 0.05), P["player"], 0.016)
    rnd = random.Random(5)
    rows = 9
    for i in range(rows):
        y = -L / 2 + (i + 0.5) * L / rows
        cols = 2 if i % 2 else 1
        for k in range(cols):
            w = (W - 0.1) / cols
            x = (k - (cols - 1) / 2) * w
            box(w - 0.012, L / rows - 0.014, 0.03 + rnd.random() * 0.012, (x, y, 0.062), P[("cobble", "stone_light", "stone")[rnd.randrange(3)]], 0.012)


def log_road():
    """The most numerous piece on the table (fifteen a player in the piles alone), so it is built lean: seven-sided logs with
    cut ends and no chamfers, about 370 triangles where the first build had 1,800."""
    W = 0.25
    for sx in (-1, 1):
        box(0.05, L, 0.05, (sx * (W / 2 - 0.055), 0, 0.025), P["timber"], 0)
    n = 10
    rnd = random.Random(3)
    for i in range(n):
        y = -L / 2 + (i + 0.5) * L / n
        r = 0.045 + rnd.random() * 0.006
        ln = W - 0.02 + rnd.random() * 0.03
        cx = rnd.uniform(-0.006, 0.006)
        ngon(7, r, r, ln, (cx - ln / 2, y, 0.045 + r * 0.55), P["player" if i % 2 else "player_dark"], 0.0, rot=(0, math.pi / 2, 0), turn=rnd.random())
    for sy in (-1, 1):
        for sx in (-1, 1):
            ngon(6, 0.026, 0.022, 0.15, (sx * (W / 2 - 0.004), sy * (L / 2 - 0.05), 0), P["timber"], 0.0)
        box(W + 0.01, 0.022, 0.022, (0, sy * (L / 2 - 0.05), 0.128), P["rope"], 0)


def beam():
    W, H = 0.2, 0.12
    box(W, L, H, (0, 0, H / 2), P["player"], 0.022)
    box(W - 0.08, L - 0.2, 0.02, (0, 0, H), P["player_dark"], 0.006)
    for y in (-L / 2 + 0.07, 0, L / 2 - 0.07):
        box(W + 0.022, 0.07 if y else 0.09, H + 0.012, (0, y, H / 2 + 0.002), P["gold"], 0.008)
        for sx in (-1, 1):
            sphere(0.018, (sx * 0.055, y, H + 0.01), P["iron"], 6, 4)


{"a": causeway, "b": log_road, "c": beam}[design]()
export(f"road_{design}", texture=512)
