"""Export a .blend scene or round-trip the Wilds test rig without textures."""
import sys
from pathlib import Path

import bpy

source, target = sys.argv[sys.argv.index("--") + 1:]
options = {}
if source.lower().endswith(".glb"):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if "FINISHED" not in bpy.ops.import_scene.gltf(filepath=source):
        raise RuntimeError("Cannot import test rig")
    # Node's GLTFLoader has no browser image decoder.
    options["export_materials"] = "NONE"
elif "FINISHED" not in bpy.ops.wm.open_mainfile(filepath=source, use_scripts=False):
    raise RuntimeError("Cannot open scene")

if Path(target).exists():
    raise FileExistsError(target)
result = bpy.ops.export_scene.gltf(
    filepath=target, export_format="GLB", export_yup=True,
    export_skins=True, export_animations=True, export_cameras=False,
    export_lights=False, **options,
)
if "FINISHED" not in result:
    raise RuntimeError("GLB export failed")
