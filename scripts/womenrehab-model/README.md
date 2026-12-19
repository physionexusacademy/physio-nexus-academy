# WomenRehab female guide model

A NEW 3D body for the WomenRehab product, built as its own file: `assets/womenrehab/guide-female.glb`. The site's own body
(`public/virtual-patient/patient.glb`) and all site code are NOT touched.

What it is: the same CC0 body the site uses, re-modelled in Blender (script `build_female.py`): narrower shoulders, waist and wider hips,
fuller bust, slimmer neck and jaw, a smaller head, real hair geometry (scalp, sides over the ears, down the back and shoulders),
soft rose lips and a hint of colour on the cheeks painted into the skin texture. Same skeleton, skin weights and material names (`skin`, `eyes`),
so every pose, demonstration and the 3D guide work on it unchanged. Clothes (scrubs) are still added at run time by the engine.

Rebuild (needs Python 3.13, Node, internet for pip/npm):
1. `python3 -m venv bv && bv/bin/pip install bpy==5.3.1 numpy scipy pillow`
2. decode the compressed original: `npx @gltf-transform/cli@4 copy public/virtual-patient/patient.glb base.glb`
3. `bv/bin/python scripts/womenrehab-model/build_female.py base.glb assets/womenrehab/guide-female.glb`

How the standalone product uses it: the export script copies the file into the WomenRehab repo and points `MODEL_URL`
(src/lib/virtual-patient/shared-room.ts) at it. Nothing in this repository loads it.

Honest limits: a stylised character made from a generic body, not a scan; the face is softened, not redrawn. A 3D artist's GLB with the
same skeleton can replace this file later.
