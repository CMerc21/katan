#!/usr/bin/env bash
# Rebuild the Blender-made pieces into apps/web/public/models/.
# Needs Blender's Python module: `pip install bpy` (Python 3.13) or a Blender install (`blender -b -P <script> -- <out>`).
# `build.sh pieces` builds only the pieces that come in three designs, `build.sh props` only the scenery; no argument builds everything.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
out="$here/../../apps/web/public/models"
py="${BPY_PYTHON:-python3}"
what="${1:-all}"
run() { "$py" "$@" | grep '^\[models\]'; }

if [ "$what" = all ] || [ "$what" = pieces ]; then
  # Settlements, cities, knights, roads, ships and the barbarians' ship: three designs each (apps/web/src/board3d/pieceDesigns.ts).
  for d in a b c; do
    for piece in settlement road ship barbarian_ship; do
      run "$here/$piece.py" -- "$out/${piece}_$d.glb" "$d"
    done
    run "$here/city.py" -- "$out/city_$d.glb" "$d"
    run "$here/city.py" -- "$out/city_walled_$d.glb" "$d" walled
    run "$here/city.py" -- "$out/metropolis_$d.glb" "$d" metropolis
    run "$here/city.py" -- "$out/metropolis_walled_$d.glb" "$d" walled metropolis
    for level in 1 2 3 4; do
      run "$here/knights.py" -- "$out/knight_${level}_$d.glb" "$level" "$d"
    done
  done
  # The barbarian track's tiles, marker and tower.
  run "$here/track.py" -- "$out"
fi
if [ "$what" = all ]; then
  for piece in port_sign robber merchant pirate palisade; do
    run "$here/$piece.py" -- "$out/$piece.glb"
  done
fi
if [ "$what" = all ] || [ "$what" = props ]; then
  run "$here/props.py" -- "$out/props"
fi
