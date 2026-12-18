/** Peripheral nerve supply of the muscles in Muscle Snap, and nerve-injury pictures for the "Injury detective" questions. Standard anatomy textbook teaching (Gray's / Moore); roots are the usual main contributions. */
export type NerveDef = { name: string; fam: string };
/** Every answer and every distractor comes from this list. Names never overlap (no generic "sciatic" or "common fibular") so a question has one right answer. */
export const NERVES: NerveDef[] = [
  { name: "Axillary nerve (C5–C6)", fam: "ax" },
  { name: "Musculocutaneous nerve (C5–C7)", fam: "mc" },
  { name: "Radial nerve (C5–T1)", fam: "rad" },
  { name: "Median nerve (C6–T1)", fam: "med" },
  { name: "Ulnar nerve (C8–T1)", fam: "uln" },
  { name: "Long thoracic nerve (C5–C7)", fam: "lt" },
  { name: "Dorsal scapular nerve (C4–C5)", fam: "ds" },
  { name: "Suprascapular nerve (C5–C6)", fam: "ss" },
  { name: "Spinal accessory nerve (cranial nerve XI)", fam: "sa" },
  { name: "Thoracodorsal nerve (C6–C8)", fam: "td" },
  { name: "Medial pectoral nerve (C8–T1)", fam: "mp" },
  { name: "Subscapular nerves (C5–C6)", fam: "sub" },
  { name: "Femoral nerve (L2–L4)", fam: "fem" },
  { name: "Obturator nerve (L2–L4)", fam: "obt" },
  { name: "Superior gluteal nerve (L4–S1)", fam: "sg" },
  { name: "Inferior gluteal nerve (L5–S2)", fam: "ig" },
  { name: "Tibial nerve (L4–S3)", fam: "tib" },
  { name: "Deep fibular (peroneal) nerve (L4–L5)", fam: "dfn" },
  { name: "Superficial fibular (peroneal) nerve (L5–S1)", fam: "sfn" },
  { name: "Lateral femoral cutaneous nerve (L2–L3)", fam: "lfc" },
  { name: "Phrenic nerve (C3–C5)", fam: "phr" },
  { name: "Dorsal rami of the spinal nerves", fam: "dr" },
  { name: "Intercostal nerves (T7–T12)", fam: "ic" },
  { name: "Nerve to piriformis (S1–S2)", fam: "np" },
];
export const nerveFam = (name: string) => NERVES.find((n) => n.name === name)?.fam ?? name;

const N = (fam: string) => NERVES.find((n) => n.fam === fam)!.name;
/** muscle id -> nerve name (from NERVES). Muscles with a shared or disputed supply are left out so no question is ambiguous. */
export const NERVE_OF: Record<string, string> = {
  sartorius: N("fem"), "rectus-femoris": N("fem"), vastus: N("fem"),
  tfl: N("sg"), "gluteus-medius": N("sg"), "gluteus-minimus": N("sg"), "gluteus-maximus": N("ig"), piriformis: N("np"),
  "biceps-femoris": N("tib"), semitendinosus: N("tib"), semimembranosus: N("tib"), "gastroc-soleus": N("tib"), "tibialis-posterior": N("tib"), popliteus: N("tib"), "flexor-hallucis-longus": N("tib"), "abductor-hallucis": N("tib"),
  "peroneus-longus": N("sfn"), "peroneus-brevis": N("sfn"), "tibialis-anterior": N("dfn"), "extensor-hallucis-longus": N("dfn"),
  gracilis: N("obt"), "adductor-longus": N("obt"),
  triceps: N("rad"), brachioradialis: N("rad"), "common-extensor": N("rad"), supinator: N("rad"), "ext-pollicis-longus": N("rad"), "abd-pollicis-longus": N("rad"),
  "biceps-brachii": N("mc"), coracobrachialis: N("mc"), brachialis: N("mc"),
  "pronator-teres": N("med"), "abd-pollicis-brevis": N("med"), "flex-pollicis-longus": N("med"),
  "flexor-carpi-ulnaris": N("uln"), "first-dorsal-interosseous": N("uln"), "adductor-pollicis": N("uln"),
  "post-deltoid": N("ax"), "mid-deltoid": N("ax"), "ant-deltoid": N("ax"),
  supraspinatus: N("ss"), subscapularis: N("sub"), "teres-major": N("sub"), latissimus: N("td"), serratus: N("lt"),
  "rhomboid-minor": N("ds"), "levator-scapulae": N("ds"), trapezius: N("sa"), "upper-trapezius": N("sa"), scm: N("sa"), "pec-minor": N("mp"),
  "rectus-abdominis": N("ic"), "external-oblique": N("ic"),
  "erector-spinae": N("dr"), multifidus: N("dr"), diaphragm: N("phr"),
};

export type Lesion = { id: string; nerve: string; signs: string; why: string };
/** A patient picture -> which nerve is injured. Signs are the classic textbook ones. */
export const LESIONS: Lesion[] = [
  { id: "axillary", nerve: N("ax"), signs: "After a shoulder dislocation, a patient cannot lift the arm sideways past the first few degrees. The deltoid looks flat and there is a patch of numb skin over the outer upper arm.", why: "The axillary nerve winds round the surgical neck of the humerus: it is at risk in anterior shoulder dislocations and surgical-neck fractures. Deltoid and teres minor lose power; the 'regimental badge' skin patch is numb." },
  { id: "radial-groove", nerve: N("rad"), signs: "A man falls asleep with his arm hanging over a chair back. He wakes with a dropped wrist and cannot extend his fingers or thumb. Elbow extension is normal.", why: "The radial nerve lies in the spiral groove of the humerus ('Saturday night palsy', humeral shaft fracture). Triceps is spared because its branches leave higher up, so only the wrist and finger extensors fail: wrist drop." },
  { id: "median-ctx", nerve: N("med"), signs: "A 50-year-old keyboard worker has night-time tingling in the thumb, index and middle fingers. The muscle pad at the base of the thumb is wasted and she cannot press the pad of the thumb straight up away from the palm.", why: "Median nerve compression in the carpal tunnel: sensory loss over the lateral 3½ fingers and thenar muscle wasting (abductor pollicis brevis). Phalen and Tinel tests help; the thenar branch is the weak point." },
  { id: "ulnar", nerve: N("uln"), signs: "After resting on the elbow for months, a driver has numbness of the little finger and half the ring finger. He cannot grip paper between thumb and index finger without bending the thumb tip (Froment sign) and the ring and little fingers curl into a claw.", why: "The ulnar nerve is compressed behind the medial epicondyle (cubital tunnel). The adductor pollicis and the interossei fail, so the thumb flexor (median) substitutes: Froment sign. Claw hand follows." },
  { id: "long-thoracic", nerve: N("lt"), signs: "After axillary surgery, a woman's shoulder blade sticks out like a wing when she pushes against a wall. She cannot lift her arm above shoulder height.", why: "The long thoracic nerve supplies serratus anterior, which holds the scapula flat on the ribs and rotates it upward. Injury gives a winged scapula and a loss of overhead reach." },
  { id: "accessory", nerve: N("sa"), signs: "After a lymph-node biopsy in the neck, a patient has a drooping shoulder and cannot shrug. The scapula sits slightly lower and further out, and abduction above 90° is weak.", why: "The spinal accessory nerve (cranial nerve XI) runs through the posterior triangle of the neck and is superficial there. Trapezius and sternocleidomastoid are affected: shoulder droop and a weak shrug." },
  { id: "suprascapular", nerve: N("ss"), signs: "A volleyball player has deep posterior shoulder pain and weakness of external rotation with a wasted hollow below the scapular spine. The deltoid works normally.", why: "The suprascapular nerve passes through the suprascapular and spinoglenoid notches, where it can be trapped (overhead athletes, ganglion cysts). Infraspinatus (and supraspinatus) waste; the deltoid, supplied by the axillary nerve, is spared." },
  { id: "musculocutaneous", nerve: N("mc"), signs: "After a weightlifting accident, a man cannot bend his elbow with the forearm supinated and cannot supinate against resistance. Numbness covers the outer forearm.", why: "The musculocutaneous nerve supplies biceps, brachialis and coracobrachialis, and gives the lateral cutaneous nerve of the forearm. Elbow flexion is weak (brachioradialis, radial nerve, still helps)." },
  { id: "femoral", nerve: N("fem"), signs: "After abdominal surgery with a retractor in the groin, a patient cannot straighten the knee, the knee gives way on stairs, the knee jerk is absent and the front of the thigh is numb.", why: "The femoral nerve (L2–L4) supplies quadriceps and sartorius; the patellar reflex is lost and the anterior thigh and medial leg (saphenous branch) are numb." },
  { id: "obturator", nerve: N("obt"), signs: "After a pelvic operation, a patient's leg tends to swing outwards when walking, the thighs cannot be squeezed together and the inner thigh is numb.", why: "The obturator nerve (L2–L4) leaves the pelvis through the obturator canal and supplies the adductor group. Adduction is weak and a patch of the medial thigh is numb." },
  { id: "superior-gluteal", nerve: N("sg"), signs: "After a badly placed gluteal injection, a woman walks with a waddle. When she stands on the right leg, the left side of the pelvis drops (positive Trendelenburg sign).", why: "The superior gluteal nerve supplies gluteus medius, gluteus minimus and tensor fasciae latae. On the weak stance side the pelvis drops on the opposite side because the hip abductors cannot hold it level." },
  { id: "inferior-gluteal", nerve: N("ig"), signs: "After a hip operation, a patient cannot climb stairs or rise from a chair without using the arms and leans the trunk back when walking.", why: "The inferior gluteal nerve supplies gluteus maximus, the powerful hip extensor used on stairs and for rising from sitting. The trunk is thrown back to keep the weight line behind the hip." },
  { id: "fibular", nerve: N("dfn"), signs: "A patient who sat with crossed legs for hours has a foot that slaps down when walking and a high stepping gait. The foot cannot be pulled up or the big toe extended. Sensation is lost only on the web space between the first and second toes.", why: "Deep fibular nerve injury causes foot drop and loss of sensation in the first web space. If the whole common fibular nerve (at the fibular neck) is hit, the lateral leg and dorsum of the foot are numb as well." },
  { id: "tibial", nerve: N("tib"), signs: "After a knee dislocation, a patient cannot rise onto the toes or curl the toes, and the sole of the foot is numb.", why: "The tibial nerve supplies gastrocnemius, soleus, tibialis posterior and the toe flexors. Plantarflexion, inversion and toe flexion are lost, and the sole is numb." },
  { id: "meralgia", nerve: N("lfc"), signs: "A man with a tight belt and weight gain has burning, tingling and numbness over the outer thigh. Strength is completely normal and the knee jerk is normal.", why: "Meralgia paraesthetica: compression of the lateral femoral cutaneous nerve under the inguinal ligament. It is purely sensory, so there is no weakness." },
  { id: "phrenic", nerve: N("phr"), signs: "After neck surgery, a patient is short of breath when lying flat and one side of the diaphragm sits high on the chest X-ray.", why: "The phrenic nerve (C3–C5, 'C3, 4, 5 keeps the diaphragm alive') is the only motor supply of the diaphragm. Injury raises the hemidiaphragm and reduces lung volume." },
];
