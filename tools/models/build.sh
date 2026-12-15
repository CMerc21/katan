#!/usr/bin/env bash
# Rebuild the Blender-made pieces into apps/web/public/models/.
# Needs Blender's Python module: `pip install bpy` (Python 3.13) or a Blender install (`blender -b -P <script> -- <out>`).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
out="$here/../../apps/web/public/models"
py="${BPY_PYTHON:-python3}"
for piece in settlement city road; do
  "$py" "$here/$piece.py" -- "$out/$piece.glb" | grep '^\[models\]'
done
