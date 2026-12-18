/** Surface landmarks that exist on the Virtual Patient (src/lib/virtual-patient/generated/rig.json) and which camera angles show them. f=front, b=back, r=patient's right side, l=patient's left side. */
export type Angle = "f" | "b" | "r" | "l";
export type Landmark = { id: string; name: string; region: "upper" | "lower"; pair: boolean; views: Angle[] };
export const LANDMARKS: Landmark[] = [
  { id: "suprasternal-notch", name: "Suprasternal notch (top of the manubrium)", region: "upper", pair: false, views: ["f", "r", "l"] },
  { id: "sternal-angle", name: "Sternal angle", region: "upper", pair: false, views: ["f", "r", "l"] },
  { id: "xiphoid", name: "Xiphoid process", region: "upper", pair: false, views: ["f", "r", "l"] },
  { id: "c7", name: "C7 spinous process", region: "upper", pair: false, views: ["b", "r", "l"] },
  { id: "ac-joint", name: "Acromioclavicular joint / acromion", region: "upper", pair: true, views: ["f", "b", "r", "l"] },
  { id: "coracoid", name: "Coracoid process", region: "upper", pair: true, views: ["f"] },
  { id: "scapular-spine", name: "Spine of the scapula", region: "upper", pair: true, views: ["b"] },
  { id: "inferior-angle", name: "Inferior angle of the scapula", region: "upper", pair: true, views: ["b"] },
  { id: "medial-epicondyle", name: "Medial epicondyle of the humerus", region: "upper", pair: true, views: ["f", "b"] },
  { id: "lateral-epicondyle", name: "Lateral epicondyle of the humerus", region: "upper", pair: true, views: ["f", "b", "r", "l"] },
  { id: "olecranon", name: "Olecranon", region: "upper", pair: true, views: ["b", "r", "l"] },
  { id: "radial-styloid", name: "Radial styloid process", region: "upper", pair: true, views: ["f", "r", "l"] },
  { id: "iliac-crest", name: "Iliac crest", region: "lower", pair: true, views: ["f", "b", "r", "l"] },
  { id: "asis", name: "Anterior superior iliac spine (ASIS)", region: "lower", pair: true, views: ["f", "r", "l"] },
  { id: "psis", name: "Posterior superior iliac spine (PSIS)", region: "lower", pair: true, views: ["b"] },
  { id: "greater-trochanter", name: "Greater trochanter", region: "lower", pair: true, views: ["f", "b", "r", "l"] },
  { id: "ischial-tuberosity", name: "Ischial tuberosity", region: "lower", pair: true, views: ["b"] },
  { id: "patella", name: "Patella", region: "lower", pair: true, views: ["f", "r", "l"] },
  { id: "tibial-tuberosity", name: "Tibial tuberosity", region: "lower", pair: true, views: ["f", "r", "l"] },
  { id: "fibular-head", name: "Head of the fibula", region: "lower", pair: true, views: ["f", "b", "r", "l"] },
  { id: "medial-malleolus", name: "Medial malleolus", region: "lower", pair: true, views: ["f", "b"] },
  { id: "lateral-malleolus", name: "Lateral malleolus", region: "lower", pair: true, views: ["f", "b", "r", "l"] },
  { id: "calcaneus", name: "Calcaneus (heel)", region: "lower", pair: true, views: ["b", "r", "l"] },
];
export const lmName = (id: string) => LANDMARKS.find((l) => l.id === id)?.name ?? id;

/** How a movement is shown on the patient: joint angles in degrees (see the Virtual Patient pose system). `from` is the starting pose. */
export type JointKey = "hip" | "knee" | "ankle" | "shoulder" | "elbow" | "wrist";
export type Demo = { joints?: Partial<Record<JointKey, { flex?: number; abd?: number; rot?: number }>>; from?: Partial<Record<JointKey, { flex?: number; abd?: number; rot?: number }>>; trunk?: { flex?: number; abd?: number; rot?: number }; neck?: { flex?: number; abd?: number; rot?: number } };
export type Muscle = {
  id: string; name: string;
  /** Landmark questions: where it arises or attaches, on a bony landmark that can be touched. */
  taps?: { kind: "origin" | "insertion"; lm: string; note: string }[];
  /** The main action, and a group id so two muscles with the same action are never offered as wrong answers for each other. */
  action: string; group: string; demo?: Demo; side?: boolean;
};

export const MUSCLES: Muscle[] = [
  { id: "sartorius", name: "Sartorius", taps: [{ kind: "origin", lm: "asis", note: "Sartorius arises from the anterior superior iliac spine." }], action: "Hip flexion, abduction and external rotation, with knee flexion (cross-legged sitting)", group: "sartorius", demo: { joints: { hip: { flex: 60, abd: 12, rot: -25 }, knee: { flex: 70 } } }, side: true },
  { id: "tfl", name: "Tensor fasciae latae", taps: [{ kind: "origin", lm: "asis", note: "Tensor fasciae latae arises from the anterior superior iliac spine and the anterior iliac crest; it tightens the iliotibial band." }], action: "Hip flexion, abduction and internal rotation; tightens the iliotibial band", group: "tfl", demo: { joints: { hip: { flex: 35, abd: 20, rot: 15 } } }, side: true },
  { id: "rectus-femoris", name: "Rectus femoris", taps: [{ kind: "insertion", lm: "tibial-tuberosity", note: "Rectus femoris joins the quadriceps tendon, patella and patellar tendon, which insert on the tibial tuberosity." }], action: "Knee extension and hip flexion", group: "knee-ext", demo: { joints: { hip: { flex: 55 }, knee: { flex: 5 } }, from: { hip: { flex: 55 }, knee: { flex: 80 } } }, side: true },
  { id: "gluteus-medius", name: "Gluteus medius", taps: [{ kind: "insertion", lm: "greater-trochanter", note: "Gluteus medius inserts on the lateral surface of the greater trochanter." }], action: "Hip abduction; holds the pelvis level in single-leg stance", group: "hip-abd", demo: { joints: { hip: { abd: 35 } } }, side: true },
  { id: "piriformis", name: "Piriformis", taps: [{ kind: "insertion", lm: "greater-trochanter", note: "Piriformis inserts on the upper border of the greater trochanter." }], action: "Hip external rotation (neutral hip) and stabilises the hip joint", group: "hip-er", demo: { joints: { hip: { rot: -30 } } }, side: true },
  { id: "biceps-femoris", name: "Biceps femoris (long head)", taps: [{ kind: "origin", lm: "ischial-tuberosity", note: "The long head arises from the ischial tuberosity." }, { kind: "insertion", lm: "fibular-head", note: "Biceps femoris inserts mainly on the head of the fibula." }], action: "Knee flexion and hip extension", group: "hams", demo: { joints: { knee: { flex: 85 } } }, side: true },
  { id: "semitendinosus", name: "Semitendinosus", taps: [{ kind: "origin", lm: "ischial-tuberosity", note: "Semitendinosus arises from the ischial tuberosity (common tendon with biceps femoris long head)." }], action: "Knee flexion, hip extension and medial rotation of the flexed knee", group: "hams-m", demo: { joints: { knee: { flex: 85 } } }, side: true },
  { id: "gastroc-soleus", name: "Gastrocnemius and soleus (Achilles tendon)", taps: [{ kind: "insertion", lm: "calcaneus", note: "The Achilles tendon inserts on the posterior calcaneus." }], action: "Ankle plantarflexion (gastrocnemius also flexes the knee)", group: "pf", demo: { joints: { ankle: { flex: -35 } } }, side: true },
  { id: "peroneus-longus", name: "Fibularis (peroneus) longus", taps: [{ kind: "origin", lm: "fibular-head", note: "Fibularis longus arises from the head and upper lateral shaft of the fibula." }], action: "Ankle eversion and weak plantarflexion", group: "evert", demo: { joints: { ankle: { rot: -18, flex: -10 } } }, side: true },
  { id: "tibialis-anterior", name: "Tibialis anterior", action: "Ankle dorsiflexion and foot inversion", group: "df", demo: { joints: { ankle: { flex: 25, rot: 10 } } }, side: true },
  { id: "triceps", name: "Triceps brachii", taps: [{ kind: "insertion", lm: "olecranon", note: "Triceps inserts on the olecranon of the ulna." }], action: "Elbow extension (the long head also extends the shoulder)", group: "elbow-ext", demo: { joints: { elbow: { flex: 0 } }, from: { elbow: { flex: 100 } } }, side: true },
  { id: "common-flexor", name: "Wrist flexors (common flexor origin)", taps: [{ kind: "origin", lm: "medial-epicondyle", note: "The common flexor tendon arises from the medial epicondyle (golfer's elbow)." }], action: "Wrist flexion (pronator teres also pronates the forearm)", group: "wrist-flex", demo: { joints: { wrist: { flex: 50 } } }, side: true },
  { id: "common-extensor", name: "Wrist extensors (common extensor origin)", taps: [{ kind: "origin", lm: "lateral-epicondyle", note: "The common extensor tendon arises from the lateral epicondyle (tennis elbow)." }], action: "Wrist extension (cocking the wrist back)", group: "wrist-ext", demo: { joints: { wrist: { flex: -45 } } }, side: true },
  { id: "brachioradialis", name: "Brachioradialis", taps: [{ kind: "insertion", lm: "radial-styloid", note: "Brachioradialis inserts on the radial styloid process." }], action: "Elbow flexion, strongest with the forearm in mid-position", group: "elbow-flex", demo: { joints: { elbow: { flex: 100 } } }, side: true },
  { id: "biceps-brachii", name: "Biceps brachii (short head)", taps: [{ kind: "origin", lm: "coracoid", note: "The short head arises from the coracoid process." }], action: "Elbow flexion and forearm supination", group: "biceps", demo: { joints: { elbow: { flex: 115 } } }, side: true },
  { id: "coracobrachialis", name: "Coracobrachialis", taps: [{ kind: "origin", lm: "coracoid", note: "Coracobrachialis arises from the coracoid process." }], action: "Shoulder flexion and adduction", group: "sh-flex", demo: { joints: { shoulder: { flex: 60 } } }, side: true },
  { id: "pec-minor", name: "Pectoralis minor", taps: [{ kind: "insertion", lm: "coracoid", note: "Pectoralis minor inserts on the coracoid process." }], action: "Protracts and depresses the scapula (draws it forward and down)", group: "pec-minor", side: true },
  { id: "post-deltoid", name: "Deltoid (posterior fibres)", taps: [{ kind: "origin", lm: "scapular-spine", note: "Posterior deltoid arises from the spine of the scapula." }], action: "Shoulder extension and horizontal abduction", group: "sh-ext", demo: { joints: { shoulder: { flex: -45 } } }, side: true },
  { id: "mid-deltoid", name: "Deltoid (middle fibres)", taps: [{ kind: "origin", lm: "ac-joint", note: "Middle deltoid arises from the acromion (felt at the top of the shoulder, beside the AC joint)." }], action: "Shoulder abduction (supraspinatus helps from the start; the deltoid takes over as the arm rises)", group: "sh-abd", demo: { joints: { shoulder: { abd: 80 } } }, side: true },
  { id: "trapezius", name: "Trapezius (middle fibres)", taps: [{ kind: "insertion", lm: "scapular-spine", note: "Trapezius inserts on the lateral clavicle, acromion and spine of the scapula." }], action: "Scapular retraction (upper fibres elevate, lower fibres depress)", group: "retract", side: true },
  { id: "rhomboid-minor", name: "Rhomboid minor", taps: [{ kind: "origin", lm: "c7", note: "Rhomboid minor arises from the spinous processes of C7 and T1." }], action: "Scapular retraction, elevation and downward rotation", group: "retract-r", side: true },
  { id: "teres-major", name: "Teres major", taps: [{ kind: "origin", lm: "inferior-angle", note: "Teres major arises from the dorsal surface of the inferior angle of the scapula." }], action: "Shoulder extension, adduction and internal rotation", group: "tmajor", demo: { joints: { shoulder: { flex: -35, rot: 25 } } }, side: true },
  { id: "scm", name: "Sternocleidomastoid", taps: [{ kind: "origin", lm: "suprasternal-notch", note: "The sternal head arises from the manubrium (felt at the suprasternal notch); the clavicular head from the medial clavicle." }], action: "One side: tilts the head to the same side and rotates the face to the opposite side", group: "scm", demo: { neck: { rot: 40, abd: -15 } } },
  { id: "rectus-abdominis", name: "Rectus abdominis", taps: [{ kind: "insertion", lm: "xiphoid", note: "Rectus abdominis inserts on the xiphoid process and the 5th to 7th costal cartilages." }], action: "Trunk flexion; tilts the pelvis backwards", group: "trunk-flex", demo: { trunk: { flex: 30 } } },
  { id: "external-oblique", name: "External oblique", taps: [{ kind: "insertion", lm: "iliac-crest", note: "External oblique inserts on the anterior iliac crest and the linea alba." }], action: "Trunk rotation to the opposite side and trunk flexion (both sides)", group: "oblique", demo: { trunk: { rot: 30 } }, side: true },
  { id: "erector-spinae", name: "Erector spinae", taps: [{ kind: "origin", lm: "iliac-crest", note: "The erector spinae share a broad tendon from the posterior iliac crest, sacrum and lumbar spinous processes." }], action: "Trunk extension (one side: side flexion)", group: "trunk-ext", demo: { trunk: { flex: -20 } } },
  { id: "quadratus-lumborum", name: "Quadratus lumborum", taps: [{ kind: "origin", lm: "iliac-crest", note: "Quadratus lumborum arises from the iliolumbar ligament and the iliac crest, and inserts on the 12th rib and lumbar transverse processes." }], action: "Lateral flexion of the trunk and 'hip hiking' (pelvic elevation)", group: "ql", demo: { trunk: { abd: 15 } }, side: true },
  { id: "gluteus-maximus", name: "Gluteus maximus", action: "Hip extension and external rotation (stair climbing, rising from a chair)", group: "hip-ext", demo: { joints: { hip: { flex: -20 } } }, side: true },
  { id: "iliopsoas", name: "Iliopsoas", action: "Hip flexion (the strongest hip flexor)", group: "hip-flex", demo: { joints: { hip: { flex: 85 } } }, side: true },
  { id: "adductor-magnus", name: "Adductor magnus", action: "Hip adduction (its hamstring part also extends the hip)", group: "hip-add", demo: { joints: { hip: { abd: -15 } } }, side: true },
  { id: "vastus", name: "Vastus medialis, lateralis and intermedius", action: "Knee extension", group: "knee-ext-v", demo: { joints: { knee: { flex: 0 } }, from: { knee: { flex: 80 } } }, side: true },
  { id: "tibialis-posterior", name: "Tibialis posterior", action: "Foot inversion and weak plantarflexion; supports the medial arch", group: "invert", demo: { joints: { ankle: { rot: 18, flex: -10 } } }, side: true },
  { id: "supraspinatus", name: "Supraspinatus", action: "Helps start shoulder abduction and compresses the humeral head in the socket", group: "supra", demo: { joints: { shoulder: { abd: 15 } } }, side: true },
  { id: "infraspinatus", name: "Infraspinatus and teres minor", action: "Shoulder external rotation", group: "sh-er", demo: { joints: { shoulder: { rot: -35 }, elbow: { flex: 90 } } }, side: true },
  { id: "subscapularis", name: "Subscapularis", action: "Shoulder internal rotation", group: "sh-ir", demo: { joints: { shoulder: { rot: 40 }, elbow: { flex: 90 } } }, side: true },
  { id: "latissimus", name: "Latissimus dorsi", action: "Shoulder extension, adduction and internal rotation (a pull-up or crutch push-down)", group: "lat", demo: { joints: { shoulder: { flex: -30, rot: 20 } } }, side: true },
  { id: "serratus", name: "Serratus anterior", action: "Scapular protraction and upward rotation; holds the scapula flat on the ribs", group: "serratus", side: true },
  { id: "popliteus", name: "Popliteus", action: "Unlocks the knee at the start of flexion (rotates the femur laterally on a fixed tibia)", group: "popliteus", side: true },
  { id: "pectineus", name: "Pectineus", action: "Hip flexion and adduction", group: "hip-add", demo: { joints: { hip: { flex: 35, abd: -8 } } }, side: true },
  { id: "gluteus-minimus", name: "Gluteus minimus", taps: [{ kind: "insertion", lm: "greater-trochanter", note: "Gluteus minimus inserts on the anterior surface of the greater trochanter." }], action: "Hip abduction and internal rotation; helps hold the pelvis level", group: "hip-abd", demo: { joints: { hip: { abd: 30, rot: 12 } } }, side: true },
  { id: "semimembranosus", name: "Semimembranosus", taps: [{ kind: "origin", lm: "ischial-tuberosity", note: "Semimembranosus arises from the ischial tuberosity and inserts on the posterior medial tibial condyle." }], action: "Knee flexion, hip extension and medial rotation of the flexed knee", group: "hams-m", demo: { joints: { knee: { flex: 85 } } }, side: true },
  { id: "gracilis", name: "Gracilis", action: "Hip adduction and knee flexion; part of the pes anserinus", group: "hip-add", demo: { joints: { hip: { abd: -12 }, knee: { flex: 25 } } }, side: true },
  { id: "adductor-longus", name: "Adductor longus", action: "Hip adduction; a common site of groin strain in kickers", group: "hip-add", demo: { joints: { hip: { abd: -12 } } }, side: true },
  { id: "peroneus-brevis", name: "Fibularis (peroneus) brevis", action: "Ankle eversion; protects the lateral ligaments against inversion sprains", group: "evert", demo: { joints: { ankle: { rot: -18 } } }, side: true },
  { id: "extensor-hallucis-longus", name: "Extensor hallucis longus", action: "Big toe extension and ankle dorsiflexion (the L5 key muscle)", group: "toe-ext", side: true },
  { id: "flexor-hallucis-longus", name: "Flexor hallucis longus", action: "Big toe flexion and push-off in walking", group: "toe-flex", side: true },
  { id: "abductor-hallucis", name: "Abductor hallucis", taps: [{ kind: "origin", lm: "calcaneus", note: "Abductor hallucis arises from the medial process of the calcaneal tuberosity." }], action: "Big toe abduction; supports the medial longitudinal arch", group: "arch", side: true },
  { id: "ant-deltoid", name: "Deltoid (anterior fibres)", action: "Shoulder flexion and internal rotation", group: "sh-flex", demo: { joints: { shoulder: { flex: 70 } } }, side: true },
  { id: "levator-scapulae", name: "Levator scapulae", action: "Elevates the scapula and rotates it downward", group: "retract-r", side: true },
  { id: "upper-trapezius", name: "Trapezius (upper fibres)", taps: [{ kind: "insertion", lm: "ac-joint", note: "Upper trapezius inserts on the lateral third of the clavicle and the acromion (felt around the AC joint)." }], action: "Scapular elevation (shrug) and upward rotation; extends and side-flexes the neck", group: "shrug", side: true },
  { id: "brachialis", name: "Brachialis", action: "Elbow flexion in every forearm position (the 'workhorse' flexor)", group: "elbow-flex", demo: { joints: { elbow: { flex: 110 } } }, side: true },
  { id: "pronator-teres", name: "Pronator teres", taps: [{ kind: "origin", lm: "medial-epicondyle", note: "Pronator teres arises from the medial epicondyle (common flexor origin) and the coronoid process." }], action: "Forearm pronation and weak elbow flexion", group: "pron", side: true },
  { id: "supinator", name: "Supinator", action: "Forearm supination (the biceps adds power with the elbow bent)", group: "supin", side: true },
  { id: "flexor-carpi-ulnaris", name: "Flexor carpi ulnaris", taps: [{ kind: "origin", lm: "medial-epicondyle", note: "Flexor carpi ulnaris arises from the medial epicondyle and the olecranon." }], action: "Wrist flexion with ulnar deviation", group: "wrist-flex", demo: { joints: { wrist: { flex: 45 } } }, side: true },
  { id: "abd-pollicis-longus", name: "Abductor pollicis longus", action: "Thumb abduction and extension; the tendon is the one irritated in de Quervain's", group: "thumb-ab", side: true },
  { id: "ext-pollicis-longus", name: "Extensor pollicis longus", action: "Thumb interphalangeal extension (the 'thumbs-up' muscle)", group: "thumb-ext", side: true },
  { id: "flex-pollicis-longus", name: "Flexor pollicis longus", action: "Thumb interphalangeal flexion (pinch)", group: "thumb-flex", side: true },
  { id: "abd-pollicis-brevis", name: "Abductor pollicis brevis", action: "Palmar abduction of the thumb; wasted in carpal tunnel syndrome", group: "thumb-pab", side: true },
  { id: "adductor-pollicis", name: "Adductor pollicis", action: "Thumb adduction (grip on paper): Froment sign tests it", group: "thumb-add", side: true },
  { id: "first-dorsal-interosseous", name: "First dorsal interosseous", action: "Index finger abduction away from the middle finger", group: "finger-ab", side: true },
  { id: "internal-oblique", name: "Internal oblique", taps: [{ kind: "origin", lm: "iliac-crest", note: "Internal oblique arises from the thoracolumbar fascia, the intermediate line of the iliac crest and the lateral inguinal ligament." }], action: "Trunk rotation to the same side and trunk flexion (both sides)", group: "oblique-i", demo: { trunk: { rot: -30 } }, side: true },
  { id: "transversus-abdominis", name: "Transversus abdominis", taps: [{ kind: "origin", lm: "iliac-crest", note: "Transversus abdominis arises from the inner lip of the anterior iliac crest, the thoracolumbar fascia, the inguinal ligament and the lower six costal cartilages." }], action: "Compresses the abdomen and stabilises the lumbar spine and pelvis (the 'corset' muscle)", group: "tva", side: true },
  { id: "multifidus", name: "Multifidus", action: "Segmental stabilisation of the spine; extension and rotation to the opposite side", group: "multifidus", side: true },
  { id: "diaphragm", name: "Diaphragm", action: "Main muscle of inspiration; its dome flattens and the lower ribs lift", group: "breath" },
];

export type Q =
  | { type: "tap"; muscle: string; kind: "origin" | "insertion"; lm: string; side: "left" | "right" | "mid"; note: string; name: string }
  | { type: "action"; muscle: string; name: string; options: string[]; answer: number; side: "left" | "right"; demo?: Demo }
  | { type: "quiz"; kind: "nerve" | "lesion"; muscle: string; name: string; ask: string; prompt: string; options: string[]; answer: number; note: string };
