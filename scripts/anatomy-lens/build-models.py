"""
Builds the Anatomy Lens model set from the BodyParts3D 4.0 data pack (npm: @somakine/bodyparts3d-musculoskeletal, CC BY 4.0).

  python3 scripts/anatomy-lens/build-models.py <extracted package dir> <output dir>

It copies the glTF files the regions need and writes regions.json: for each region the files, every part (the glTF node, the structure's name, its type and side) and
the body points the photo is lined up with (joint centres, fingertips ...), all measured from the meshes themselves. Coordinates: metres, y up, +x is the person's left.
"""
import json, os, shutil, struct, sys
import numpy as np

SRC, OUT = sys.argv[1], sys.argv[2]
PACK = json.load(open(f"{SRC}/public/pack.json"))
ASSETS = f"{SRC}/public/assets/bodyparts3d"
EN = next(l for l in PACK["locales"] if l["locale"] == "en")["labels"]
STRUCT = {s["id"]: s for s in PACK["structures"]}
INST = {m["id"]: m for m in PACK["meshInstances"]}
REP = {r["structureId"]: r for r in PACK["representations"]}

# the files each UI region draws, and which structures of a shared file it keeps (None = all)
REGIONS = {
    "head-neck":  [("head-neck", None), ("supplement-head-neck-connective", None)],
    "shoulder":   [("shoulder", None), ("supplement-shoulder-muscle", None)],
    "spine-trunk": [("spine-trunk", None), ("supplement-spine-trunk-connective", None), ("supplement-spine-trunk-muscle-pectorals", None), ("supplement-spine-trunk-muscle-erector-spinae", None)],
    "elbow-forearm": [("elbow-forearm", None), ("wrist-hand", {"radius"}), ("shoulder", {"humerus"}), ("supplement-elbow-forearm-muscle", None), ("supplement-wrist-hand-muscle", None), ("supplement-elbow-forearm-connective", None)],
    "wrist-hand": [("wrist-hand", None), ("elbow-forearm", {"ulna"}), ("supplement-wrist-hand-muscle", None), ("supplement-wrist-hand-connective", None), ("supplement-elbow-forearm-muscle", None)],
    "hip-pelvis": [("hip-pelvis", None), ("supplement-hip-pelvis-muscle", None)],
    "knee":       [("knee", None), ("hip-pelvis", {"femur"}), ("supplement-knee-muscle", None), ("supplement-knee-connective", None)],
    "ankle-foot": [("ankle-foot", None), ("knee", {"tibia", "fibula"}), ("supplement-ankle-foot-muscle", None), ("supplement-ankle-foot-connective", None)],
    # a whole limb in one set, for the whole-body view where every part is drawn at once: nothing twice, nothing from the midline (the trunk's own set has that)
    "arm-full": [("shoulder", None), ("supplement-shoulder-muscle", None), ("elbow-forearm", None), ("supplement-elbow-forearm-muscle", None), ("supplement-elbow-forearm-connective", None), ("wrist-hand", None), ("supplement-wrist-hand-muscle", None), ("supplement-wrist-hand-connective", None)],
    "leg-full": [("hip-pelvis", None), ("supplement-hip-pelvis-muscle", None), ("knee", None), ("supplement-knee-muscle", None), ("supplement-knee-connective", None), ("ankle-foot", None), ("supplement-ankle-foot-muscle", None), ("supplement-ankle-foot-connective", None)],
}
LIMB_SETS = {"arm-full", "leg-full"}

MUSCLES = {"sternocleidomastoid"}

def sentence(label):
    """'Proximal Phalanx Of Index Finger' -> 'Proximal phalanx of index finger' (only when every word is capitalised)."""
    words = label.split(' ')
    if len(words) > 1 and all(w[:1].isupper() for w in words):
        return words[0] + ' ' + ' '.join(w.lower() for w in words[1:])
    return label

def glb(path):
    b = open(path, "rb").read()
    clen, _ = struct.unpack("<II", b[12:20]); j = json.loads(b[20:20 + clen])
    off = 20 + clen; blen, _ = struct.unpack("<II", b[off:off + 8])
    return j, b[off + 8: off + 8 + blen]

def verts(j, binary, mesh):
    out = []
    for pr in j["meshes"][mesh]["primitives"]:
        a = j["accessors"][pr["attributes"]["POSITION"]]; bv = j["bufferViews"][a["bufferView"]]
        o = bv.get("byteOffset", 0) + a.get("byteOffset", 0); stride = bv.get("byteStride", 12); n = a["count"]
        arr = np.frombuffer(binary, dtype=np.uint8, count=n * stride, offset=o).reshape(n, stride)[:, :12].copy().view(np.float32).reshape(n, 3)
        out.append(arr)
    v = np.concatenate(out)
    return np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1) / 1000.0

# node name -> (structure, laterality) from the pack
NODE = {}
for m in PACK["meshInstances"]:
    asset = m["assetId"].split(":")[-1]
    rid = next((r["structureId"] for r in PACK["representations"] if m["id"] in r["instanceIds"]), None)
    if rid: NODE[(asset, m["selector"]["value"])] = (rid, m["laterality"])

cache = {}
def load(name):
    if name not in cache: cache[name] = glb(f"{ASSETS}/{name}.glb")
    return cache[name]

# vertices of every bone by (slug, side) for the body points (side from where the mesh lies: a few structures are missing from the pack's index)
BONES = {}
MUSCLE_SLUGS = {"sternocleidomastoid"}
for name in ["shoulder", "elbow-forearm", "wrist-hand", "hip-pelvis", "knee", "ankle-foot", "spine-trunk", "head-neck"]:
    j, b = load(name)
    for n in j["nodes"]:
        if "mesh" not in n: continue
        info = NODE.get((name, n["name"]))
        slug = info[0].split(":")[-1] if info else n["name"].split(":")[1]
        typ = STRUCT[info[0]]["type"] if info else ("muscle" if slug in MUSCLE_SLUGS else "bone")
        if typ != "bone": continue
        v = verts(j, b, n["mesh"]); cx = v.mean(0)[0]
        side = "left" if cx > 0.008 else "right" if cx < -0.008 else "mid"
        BONES.setdefault((slug, side), []).append(v)
for k in list(BONES): BONES[k] = np.concatenate(BONES[k])

def bone(slug, side): return BONES[(slug, side)]
def end(v, which, cm):   # centroid of the top/bottom `cm` of a bone
    ys = v[:, 1]
    sel = v[ys >= ys.max() - cm / 100.0] if which == "top" else v[ys <= ys.min() + cm / 100.0]
    return sel.mean(0)

def points(side):
    opp = "right" if side == "left" else "left"
    p = {}
    hum = bone("humerus", side); p["shoulder"] = end(hum, "top", 3.5); p["elbow"] = end(hum, "bottom", 3.0)
    rad = bone("radius", side); uln = bone("ulna", side)
    p["wrist"] = (end(rad, "bottom", 1.5) + end(uln, "bottom", 1.5)) / 2
    hand_slugs = [k for k in BONES if k[1] == side and ("phalanx" in k[0] and "finger" in k[0])]
    p["fingertip"] = min((bone(*k)[bone(*k)[:, 1].argmin()] for k in hand_slugs if "middle-finger" in k[0] and k[0].startswith("distal")), key=lambda a: a[1])
    fem = bone("femur", side); top = fem[fem[:, 1] >= fem[:, 1].max() - 0.05]
    medial = top[(top[:, 0] < np.median(top[:, 0])) if side == "left" else (top[:, 0] > np.median(top[:, 0]))]
    p["hip"] = medial.mean(0)
    tib = bone("tibia", side)
    p["knee"] = (end(fem, "bottom", 2.5) + end(tib, "top", 2.5)) / 2
    tal = bone("talus", side); p["ankle"] = tal.mean(0)
    toe = bone("distal-phalanx-of-big-toe", side); p["bigtoe"] = toe[toe[:, 2].argmax()]
    # the rigid parts get more points, so the lining-up uses the whole palm / foot and not one line: the heads of the 2nd, 3rd and 5th metacarpals (the knuckles), the tips of
    # the five fingers, the heel
    for slug, name in (("second-metacarpal-bone", "mcp2"), ("third-metacarpal-bone", "mcp3"), ("fifth-metacarpal-bone", "mcp5")):
        if (slug, side) in BONES: p[name] = end(bone(slug, side), "bottom", 0.8)
    for slug, name in (("distal-phalanx-of-thumb", "thumbtip"), ("distal-phalanx-of-index-finger", "indextip"), ("distal-phalanx-of-ring-finger", "ringtip"), ("distal-phalanx-of-little-finger", "pinkytip")):
        if (slug, side) in BONES: p[name] = bone(slug, side)[bone(slug, side)[:, 1].argmin()]
    if ("calcaneus", side) in BONES:
        cal = bone("calcaneus", side); p["heel"] = cal[cal[:, 2].argmin()]
    return {k: [round(float(x), 4) for x in v] for k, v in p.items()}

pts = {"left": points("left"), "right": points("right")}
# the trunk and the head are midline: points on the spine and the skull
def centroid(slug): return BONES[(slug, "mid")].mean(0) if (slug, "mid") in BONES else None
mid = {}
for name, slug in (("c7", "seventh-cervical-vertebra"), ("l5", "fifth-lumbar-vertebra"), ("t1", "first-thoracic-vertebra")):
    c = centroid(slug)
    if c is not None: mid[name] = c
skull = [BONES[k] for k in BONES if k[1] in ("mid", "left", "right") and k[0] in ("parietal-bone", "frontal-bone", "occiput")]
mand = [BONES[k] for k in BONES if k[0] == "mandible"]
if skull: allv = np.concatenate(skull); mid["headtop"] = allv[allv[:, 1].argmax()]
if mand: allm = np.concatenate(mand); mid["chin"] = allm[allm[:, 1].argmin()]
pts["mid"] = {k: [round(float(x), 4) for x in v] for k, v in mid.items()}
print("midline points:", json.dumps(pts["mid"]))

os.makedirs(OUT, exist_ok=True)
out = {"credit": "Anatomy: BodyParts3D © The Database Center for Life Science (CC BY 4.0). Packaged by Somakine and adapted for Physio Nexus Academy: regions cut, structures named and arranged by layer.", "points": pts, "regions": {}}
copied = set()
for rid, spec in REGIONS.items():
    files, parts = [], []
    seen = set()
    for fname, keep in spec:
        j, b = load(fname)
        fi = len(files); used = False
        for n in j["nodes"]:
            if "mesh" not in n: continue
            info = NODE.get((fname, n["name"]))
            slug = n["name"].split(":")[1]
            if info:
                sid = info[0]; typ = STRUCT[sid]["type"]; slug = sid.split(":")[-1]; label = EN.get(sid, slug.replace("-", " ").capitalize())
            else:   # a few structures (vertebrae, skull bones, ribs ...) are not in the pack's index: classify by name
                typ = "muscle" if slug in MUSCLES else "bone"; label = slug.replace("-", " ").capitalize()
            if keep is not None and slug not in keep: continue
            c = verts(j, b, n["mesh"]).mean(0)
            side = "left" if c[0] > 0.008 else "right" if c[0] < -0.008 else "mid"
            if rid in LIMB_SETS:
                if side == "mid" or (slug, side) in seen: continue
                seen.add((slug, side))
            parts.append({"f": fi, "n": n["name"], "k": slug, "l": sentence(label), "t": typ, "s": side})
            used = True
        if used:
            files.append(fname + ".glb")
            if fname not in copied:
                shutil.copy(f"{ASSETS}/{fname}.glb", f"{OUT}/{fname}.glb"); copied.add(fname)
        else:
            parts = [p for p in parts if p["f"] != fi]
    out["regions"][rid] = {"files": files, "parts": parts}
json.dump(out, open(f"{OUT}/regions.json", "w"), separators=(",", ":"))
for rid, r in out["regions"].items():
    types = {}
    for p in r["parts"]: types[p["t"]] = types.get(p["t"], 0) + 1
    print(rid, len(r["files"]), "files", len(r["parts"]), "parts", types)
print("points left:", json.dumps(pts["left"]))
