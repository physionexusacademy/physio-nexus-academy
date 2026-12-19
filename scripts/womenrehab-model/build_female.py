"""
Builds the WomenRehab guide's female 3D body as a NEW file (assets/womenrehab/guide-female.glb) with Blender (bpy).

It starts from the CC0 body the site already uses (public/virtual-patient/patient.glb, decoded to a plain GLB first) and never changes that file or any
site code. The result keeps the same skeleton, skin weights and material names, so every pose and demonstration works on it unchanged.

Run:   see scripts/womenrehab-model/README.md
Usage: python build_female.py <plain-base.glb> <out.glb>
"""
import sys
import numpy as np
import bpy

SRC, OUT = sys.argv[-2], sys.argv[-1]
OFFSET_Y, OFFSET_Z = 0.8629, 0.1732  # Blender (x, y, z) -> rig frame (x, z + OFFSET_Y, -y + OFFSET_Z); rig frame: y up, +z front


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
for ob in list(bpy.data.objects):
    if ob.type == "MESH" and ob.name != "patient":
        bpy.data.objects.remove(ob, do_unlink=True)  # a stray helper sphere in the source file
body = bpy.data.objects["patient"]
mesh = body.data
n = len(mesh.vertices)

co = np.empty(n * 3)
mesh.vertices.foreach_get("co", co)
co = co.reshape(-1, 3)
rig = np.stack([co[:, 0], co[:, 2] + OFFSET_Y, -co[:, 1] + OFFSET_Z], axis=1)  # x, y(up), z(front)


def group_weight(pattern_prefixes):
    """Per-vertex total weight of the vertex groups whose name starts with one of the prefixes."""
    names = {g.index: g.name for g in body.vertex_groups}
    hit = {i for i, nm in names.items() if any(nm.startswith(p) for p in pattern_prefixes)}
    out = np.zeros(n)
    for v in mesh.vertices:
        out[v.index] = min(1.0, sum(g.weight for g in v.groups if g.group in hit))
    return out


shoulders = group_weight(("clavicle", "shoulder01", "spine05"))
breast = group_weight(("breast",))
legs = group_weight(("pelvis", "upperleg"))
neckw = group_weight(("neck01", "neck02"))

x, y, z = rig[:, 0].copy(), rig[:, 1].copy(), rig[:, 2].copy()
ax = np.abs(x)
trunk = ax < 0.26

# --- female proportions (rig-frame metres) -------------------------------------------------------------------------------------------
m = trunk & (y > 1.28) & (y < 1.5)
x[m] *= 1 - 0.09 * shoulders[m]                                   # narrower shoulders
w = smooth(1.26, 1.14, y) * smooth(0.98, 1.06, y)
m = trunk & (y > 0.98) & (y < 1.26)
x[m] *= 1 - 0.10 * w[m]                                           # waist
z[m] *= 1 - 0.05 * w[m]
h = smooth(0.74, 0.88, y) * smooth(1.02, 0.94, y)
m = (y > 0.74) & (y < 1.02)
x[m] *= 1 + 0.11 * h[m]                                           # wider hips
z[m] += np.where(z[m] > 0, 0.004, 0.012) * h[m]                   # rounder behind
m = (y < 0.88) & (y > 0.45)
x[m] *= 1 + 0.035 * legs[m] * smooth(0.45, 0.8, y[m])             # fuller thighs
m = (y > 1.46) & (y < 1.62) & (ax < 0.07)
k = 0.10 * np.maximum(neckw, smooth(1.46, 1.5, y) * (1 - smooth(1.56, 1.6, y)))
x[m] *= 1 - k[m]
z[m] = 0.03 + (z[m] - 0.03) * (1 - k[m])                          # slimmer neck
m = y > 1.5
f = 1 - 0.05 * smooth(1.5, 1.6, y)
x[m] *= f[m]
y[m] = 1.636 + (y[m] - 1.636) * f[m]
z[m] = 0.05 + (z[m] - 0.05) * f[m]                                # smaller head against the shoulders
m = (y > 1.5) & (y < 1.6) & (z > 0.02)
x[m] *= 1 - 0.10 * smooth(1.6, 1.52, y[m])                        # softer jaw
# bust: pushed forward from the breast bones' influence (normals are recomputed afterwards, so use the front direction + a little out)
b = breast
x += np.sign(rig[:, 0]) * 0.012 * b
y += -0.004 * b
z += 0.026 * b

new = np.stack([x, y, z], axis=1)
out_co = np.stack([new[:, 0], -(new[:, 2] - OFFSET_Z), new[:, 1] - OFFSET_Y], axis=1)
mesh.vertices.foreach_set("co", out_co.reshape(-1))
mesh.update()

# --- lips and brows: painted into the skin texture (through the UV layout), so nothing else has to change ---------------------------------
def read_glb_skin_image(path):
    """Returns (bytes, extension) of the skin material's base-colour texture inside a plain GLB."""
    import json, struct
    data = open(path, "rb").read()
    jlen = struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20:20 + jlen])
    bin_start = 20 + jlen + 8
    mat = [m for m in doc["materials"] if m.get("name") == "skin"][0]
    tex = doc["textures"][mat["pbrMetallicRoughness"]["baseColorTexture"]["index"]]
    source = tex.get("source")
    if source is None:  # an image extension (WebP / KTX2) names the source instead
        source = next(ext["source"] for ext in tex.get("extensions", {}).values() if "source" in ext)
    image = doc["images"][source]
    view = doc["bufferViews"][image["bufferView"]]
    start = bin_start + view.get("byteOffset", 0)
    return data[start:start + view["byteLength"]], image.get("mimeType", "image/png")


def paint_face(new_rig):
    """Rose lips and a hint of cheek colour, painted in the 8-bit sRGB texture (so the skin tone is untouched everywhere else)."""
    import io
    from PIL import Image
    raw, _mime = read_glb_skin_image(SRC)
    pil = Image.open(io.BytesIO(raw)).convert("RGB")
    W, H = pil.size
    px = np.asarray(pil, dtype=np.float32) / 255.0
    X, Y, Z = new_rig[:, 0], new_rig[:, 1], new_rig[:, 2]
    lip = (1 - smooth(0.85, 1.15, np.hypot(X / 0.032, (Y - 1.5535) / 0.0105))) * (Z > 0.06)
    cheek = (1 - smooth(0.6, 1.0, np.hypot((np.abs(X) - 0.047) / 0.026, (Y - 1.572) / 0.02))) * 0.5 * (Z > 0.06)
    uv = mesh.uv_layers.active.data
    for poly in mesh.polygons:
        vs = list(poly.vertices)
        if max(lip[v] + cheek[v] for v in vs) < 0.05:
            continue
        loops = list(poly.loop_indices)
        pts = np.array([[uv[l].uv[0] * W, (1 - uv[l].uv[1]) * H] for l in loops])  # glTF/Blender UV origin is at the bottom
        lo = np.floor(pts.min(0)).astype(int) - 1
        hi = np.ceil(pts.max(0)).astype(int) + 1
        for tri in range(1, len(loops) - 1):
            a, b2, c = pts[0], pts[tri], pts[tri + 1]
            den = (b2[1] - c[1]) * (a[0] - c[0]) + (c[0] - b2[0]) * (a[1] - c[1])
            if abs(den) < 1e-9:
                continue
            xs, ys = np.meshgrid(np.arange(max(lo[0], 0), min(hi[0], W)), np.arange(max(lo[1], 0), min(hi[1], H)))
            l1 = ((b2[1] - c[1]) * (xs - c[0]) + (c[0] - b2[0]) * (ys - c[1])) / den
            l2 = ((c[1] - a[1]) * (xs - c[0]) + (a[0] - c[0]) * (ys - c[1])) / den
            l3 = 1 - l1 - l2
            inside = (l1 >= -0.02) & (l2 >= -0.02) & (l3 >= -0.02)
            if not inside.any():
                continue
            v0, v1, v2 = vs[0], vs[tri], vs[tri + 1]
            wl = np.clip(l1 * lip[v0] + l2 * lip[v1] + l3 * lip[v2], 0, 1)[inside]
            wc = np.clip(l1 * cheek[v0] + l2 * cheek[v1] + l3 * cheek[v2], 0, 1)[inside]
            yy, xx = ys[inside], xs[inside]
            cur = px[yy, xx]
            cur = cur * (1 - wl[:, None]) + cur * np.array([0.97, 0.80, 0.84]) * wl[:, None]   # soft rose lips
            cur = cur * (1 + wc[:, None] * np.array([0.015, -0.03, -0.015]))                    # a hint of colour on the cheeks
            px[yy, xx] = np.clip(cur, 0, 1)
    out_png = OUT + ".skin.png"
    Image.fromarray((px * 255 + 0.5).astype(np.uint8)).save(out_png)
    skin_mat = [m for m in mesh.materials if m.name == "skin"][0]
    node = [nd for nd in skin_mat.node_tree.nodes if nd.type == "TEX_IMAGE"][0]
    painted = bpy.data.images.load(out_png)
    painted.colorspace_settings.name = "sRGB"
    painted.pack()
    node.image = painted


paint_face(new)

# --- hair: real geometry cut from the scalp, the sides (over the ears), the back of the neck and the shoulders ------------------------------
names = {g.index: g.name for g in body.vertex_groups}
boneof = []
for v in mesh.vertices:
    best = max(v.groups, key=lambda g: g.weight) if len(v.groups) else None
    boneof.append(names[best.group] if best else "root")
HEADRE = ("head", "neck03", "special", "temporalis", "levator", "jaw")
BACKRE = ("neck", "spine03", "spine04", "spine05", "clavicle", "shoulder", "special", "head")
X, Y, Z = new[:, 0], new[:, 1], new[:, 2]
field = np.full(n, -1.0)
for i in range(n):
    xi, yi, zi = X[i], Y[i], Z[i]
    axi = abs(xi)
    if yi >= 1.5 and boneof[i].startswith(HEADRE):
        deg = abs(np.degrees(np.arctan2(xi, zi - 0.045)))
        hairline = 1.712 - 0.045 * smooth(25, 80, deg) - 0.1 * smooth(75, 100, deg) - 0.16 * smooth(100, 150, deg)
        f = yi - hairline
        if deg < 78:
            f = min(f, (axi - 0.045) * 0.6 + 0.02)
        if f > -0.03:
            field[i] = f
    elif zi < 0.035 and 1.2 < yi < 1.55 and axi < 0.2 and boneof[i].startswith(BACKRE):
        reach = 0.19 - 0.03 * smooth(1.45, 1.25, yi)
        f = min(reach - axi, (yi - 1.2) * 0.9, (0.035 - zi) * 2.5, (1.55 - yi) * 4)
        if f > -0.03:
            field[i] = f

bpy.ops.object.select_all(action="DESELECT")
body.select_set(True)
bpy.context.view_layer.objects.active = body
bpy.ops.object.duplicate()
hair = bpy.context.active_object
hair.name = "hair"
hair.data = hair.data.copy()
import bmesh
bm = bmesh.new()
bm.from_mesh(hair.data)
bm.verts.ensure_lookup_table()
bm.faces.ensure_lookup_table()
drop = [f for f in bm.faces if not all(field[v.index] > -0.015 for v in f.verts)]
bmesh.ops.delete(bm, geom=drop, context="FACES")
bm.verts.ensure_lookup_table()
rng = np.random.default_rng(7)
for v in bm.verts:
    i = v.index  # indices are kept until the next ensure/reindex
    if field[i] <= -1:
        continue
for v in list(bm.verts):
    if not v.link_faces:
        bm.verts.remove(v)
bm.to_mesh(hair.data)
bm.free()
hair.data.update()
# the vertices keep their order (only faces and loose vertices were removed), so push each one out along its normal by a hair thickness
hv = hair.data.vertices
orig_index = {}
# find each hair vertex's source index by matching positions (positions are unchanged so far)
src = out_co
from scipy.spatial import cKDTree
tree = cKDTree(src)
pos = np.empty(len(hv) * 3)
hv.foreach_get("co", pos)
pos = pos.reshape(-1, 3)
_, idx = tree.query(pos)
nor = np.empty(len(hv) * 3)
hv.foreach_get("normal", nor)
nor = nor.reshape(-1, 3)
head_f = smooth(1.54, 1.6, new[idx, 1])
edge = field[idx]
thick = (0.004 + 0.012 * head_f + 0.02 * (1 - head_f)) * (0.05 + 0.95 * smooth(0.0, 0.05, edge))
noise = (rng.random(len(hv)) - 0.5) * 0.002
pos = pos + nor * (thick + noise)[:, None]
hv.foreach_set("co", pos.reshape(-1))
hair.data.update()
mat = bpy.data.materials.new("hair")
mat.use_nodes = True
bsdf = mat.node_tree.nodes["Principled BSDF"]
bsdf.inputs["Base Color"].default_value = (0.012, 0.006, 0.004, 1)
bsdf.inputs["Roughness"].default_value = 0.42
hair.data.materials.clear()
hair.data.materials.append(mat)
sol = hair.modifiers.new("solidify", "SOLIDIFY")
sol.thickness = 0.004
sol.offset = 1
bpy.ops.object.select_all(action="DESELECT")
hair.select_set(True)
bpy.context.view_layer.objects.active = hair
bpy.ops.object.modifier_apply(modifier="solidify")
bpy.ops.object.shade_smooth()

# the source file carried custom (split) normals; they no longer fit the new shape
bpy.ops.object.select_all(action="DESELECT")
bpy.context.view_layer.objects.active = body
body.select_set(True)
bpy.ops.object.mode_set(mode="OBJECT")
try:
    bpy.ops.mesh.customdata_custom_splitnormals_clear()
except RuntimeError:
    pass
bpy.ops.object.shade_smooth()

bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format="GLB",
    export_skins=True,
    export_animations=False,
    export_apply=False,
    export_yup=True,
    export_image_format="AUTO",
)
print("WOMENREHAB: wrote", OUT, "vertices", n)
