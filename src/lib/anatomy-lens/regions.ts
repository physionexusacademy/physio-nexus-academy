import { PLATE_CREDITS } from "./credits.ts";
import type { Bi, Plate, Region } from "./types.ts";

/**
 * The six regions of the Anatomy Lens, each with four layers of labelled plates (Gray's Anatomy, 1918, public domain).
 * `labels` are structures drawn and named in that plate. The wording is provisional until a physiotherapist of the clinic has reviewed it.
 */
const bi = (en: string, ur: string): Bi => ({ en, ur });
function plate(n: number, title: Bi, labels: string[]): Plate {
  const c = PLATE_CREDITS[n];
  if (!c) throw new Error(`no credit record for plate ${n}`);
  return { n, title, labels, w: c.w, h: c.h };
}

export const REGIONS: Region[] = [
  {
    id: "shoulder",
    name: bi("Shoulder", "Kandha"),
    blurb: bi("Shoulder blade, collarbone and the upper arm bone", "Shoulder blade, collarbone aur bazu ki haddi"),
    spots: [{ x: 37.3, y: 21.5 }, { x: 62.7, y: 21.5 }],
    problems: ["rotator-cuff-tendinopathy", "adhesive-capsulitis", "glenohumeral-instability", "acromioclavicular-joint-injury", "biceps-related-shoulder-pain", "thoracic-outlet-syndrome"],
    layers: {
      bones: {
        intro: bi(
          "The shoulder is built from three bones: the collarbone (clavicle), the shoulder blade (scapula) and the upper arm bone (humerus). The ball of the humerus sits in a shallow socket on the shoulder blade. That is why the shoulder moves so freely, and also why it is easy to strain.",
          "Kandha teen haddiyon se bana hai: collarbone (clavicle), shoulder blade (scapula) aur bazu ki haddi (humerus). Humerus ki gend shoulder blade ke ek chhichhle gaddhe mein baithti hai. Isi liye kandha bohot ghoomta hai, aur isi liye asaani se kheench bhi jata hai.",
        ),
        plates: [
          plate(202, bi("Shoulder blade, from the front (rib side)", "Shoulder blade, saamne se (pasli ki taraf)"), ["Subscapular fossa", "Coracoacromial ligament", "Articular capsule", "Serratus anterior (red line)"]),
          plate(203, bi("Shoulder blade, from behind", "Shoulder blade, peeche se"), ["Acromion", "Coracoid process", "Supraspinous fossa", "Infraspinous fossa", "Inferior angle", "Medial (vertebral) border"]),
          plate(207, bi("Upper arm bone (humerus), front", "Bazu ki haddi (humerus), saamne se"), ["Head", "Surgical neck", "Deltoid attachment", "Trochlea", "Capitulum", "Medial and lateral epicondyle"]),
        ],
      },
      ligaments: {
        intro: bi(
          "Ligaments join bone to bone and hold the joint together. The shoulder capsule and the ligaments between the collarbone, the acromion and the coracoid process keep the ball in its socket and the collarbone attached. The long tendon of the biceps runs through the joint.",
          "Ligaments haddi ko haddi se jorte hain aur joint ko sambhalte hain. Kandhe ka capsule aur collarbone, acromion aur coracoid ke beech ke ligaments gend ko gaddhe mein aur collarbone ko apni jagah rakhte hain. Biceps ka lamba tendon joint ke andar se guzarta hai.",
        ),
        plates: [
          plate(326, bi("Shoulder and collarbone joints with their ligaments", "Kandhe aur collarbone ke joints, ligaments ke saath"), ["Coraco-clavicular ligament", "Acromio-clavicular ligament", "Coraco-acromial ligament", "Coraco-humeral ligament", "Capsular ligament", "Tendon of biceps"]),
          plate(327, bi("The shoulder joint capsule", "Kandhe ke joint ka capsule"), ["Coracoid process", "Superior transverse ligament", "Transverse humeral ligament", "Tendon of biceps", "Bursa under subscapularis"]),
        ],
      },
      muscles: {
        intro: bi(
          "The four rotator cuff muscles (supraspinatus, infraspinatus, teres minor and subscapularis) keep the ball centred in the socket. The deltoid lifts the arm. The muscles of the chest and back move and steady the shoulder blade, so the shoulder works as a team.",
          "Rotator cuff ke chaar muscles (supraspinatus, infraspinatus, teres minor aur subscapularis) gend ko gaddhe ke beech mein rakhte hain. Deltoid bazu ko uthata hai. Seene aur peeth ke muscles shoulder blade ko hilate aur sambhalte hain, yani kandha ek team ki tarah kaam karta hai.",
        ),
        plates: [
          plate(412, bi("The muscles behind the shoulder blade and the triceps", "Shoulder blade ke peeche ke muscles aur triceps"), ["Supraspinatus", "Infraspinatus", "Teres minor", "Teres major", "Deltoid (cut)", "Triceps brachii"]),
          plate(410, bi("Chest, shoulder cap and front of the arm", "Seena, kandhe ka cap aur bazu ka agla hissa"), ["Pectoralis major", "Deltoid", "Biceps brachii", "Brachialis", "Coracobrachialis", "Brachioradialis"]),
          plate(411, bi("Deeper muscles of the chest and arm", "Seene aur bazu ke gehre muscles"), ["Pectoralis minor", "Subclavius", "Serratus anterior", "Intercostal muscles", "Biceps brachii", "Brachialis"]),
          plate(409, bi("Muscles of the back that move the shoulder blade", "Peeth ke muscles jo shoulder blade ko hilate hain"), ["Trapezius", "Latissimus dorsi", "Rhomboids", "Infraspinatus", "Spine of scapula", "Lumbar triangle"]),
        ],
      },
      nerves: {
        intro: bi(
          "The nerves of the arm start in the neck as the brachial plexus and pass behind the collarbone. The axillary nerve serves the deltoid and teres minor, the suprascapular nerve serves two rotator cuff muscles, and the arteries around the shoulder blade feed the muscles.",
          "Bazu ke nerves gardan se brachial plexus ke taur par shuru hote hain aur collarbone ke peeche se guzarte hain. Axillary nerve deltoid aur teres minor ko, suprascapular nerve rotator cuff ke do muscles ko nerve deta hai, aur shoulder blade ke irdgird ki nasen muscles ko khoon pahunchati hain.",
        ),
        plates: [
          plate(808, bi("The brachial plexus, from the front", "Brachial plexus, saamne se"), ["Suprascapular nerve", "Long thoracic nerve", "Dorsal scapular nerve", "Phrenic nerve", "Subclavian artery", "Clavicle"]),
          plate(810, bi("Suprascapular and axillary nerves, from behind", "Suprascapular aur axillary nerves, peeche se"), ["Suprascapular nerve", "Axillary nerve: superior branch", "Axillary nerve: inferior branch", "Nerve to teres minor", "Cutaneous branches"]),
          plate(818, bi("Suprascapular, axillary and radial nerves in the arm", "Bazu mein suprascapular, axillary aur radial nerves"), ["Suprascapular nerve", "Axillary nerve", "Radial nerve", "Deep branch of radial nerve"]),
          plate(521, bi("The arteries around the shoulder blade", "Shoulder blade ke irdgird ki nasen"), ["Transverse scapular artery", "Acromial branch", "Anterior humeral circumflex artery", "Termination of subscapular artery"]),
        ],
      },
    },
  },
  {
    id: "elbow",
    name: bi("Elbow and arm", "Kohni aur bazu"),
    blurb: bi("Upper arm, elbow joint and forearm bones", "Upper arm, kohni ka joint aur forearm ki haddiyan"),
    spots: [{ x: 30.7, y: 36 }, { x: 69.3, y: 36 }],
    problems: ["lateral-epicondylalgia", "medial-epicondylalgia", "cubital-tunnel-syndrome"],
    layers: {
      bones: {
        intro: bi(
          "The elbow joins the humerus above to the two forearm bones below: the ulna on the little-finger side and the radius on the thumb side. The bony bumps on each side of the lower humerus (the epicondyles) are where the forearm muscles start.",
          "Kohni upar ki humerus ko neeche ki do forearm haddiyon se jorti hai: chhoti ungli ki taraf ulna aur angoothe ki taraf radius. Humerus ke neeche ke dono taraf ke ubhaar (epicondyles) wo jagah hain jahan se forearm ke muscles shuru hote hain.",
        ),
        plates: [
          plate(207, bi("Upper arm bone (humerus), front", "Bazu ki haddi (humerus), saamne se"), ["Trochlea", "Capitulum", "Medial epicondyle", "Lateral epicondyle", "Common flexor origin", "Common extensor origin"]),
          plate(213, bi("The two forearm bones, from the front", "Forearm ki do haddiyan, saamne se"), ["Olecranon", "Coronoid process", "Head of the radius", "Radial tuberosity", "Pronator quadratus", "Styloid processes"]),
        ],
      },
      ligaments: {
        intro: bi(
          "Strong ligaments on the inner (ulnar collateral) and outer (radial collateral) sides keep the elbow from bending sideways. The annular ligament is a ring that holds the head of the radius against the ulna so the forearm can turn.",
          "Andar (ulnar collateral) aur bahar (radial collateral) ke mazboot ligaments kohni ko paas se mudne se rokte hain. Annular ligament ek chhalla hai jo radius ke sir ko ulna ke saath rakhta hai taake forearm ghoom sake.",
        ),
        plates: [
          plate(329, bi("Elbow ligaments, front and inner side", "Kohni ke ligaments, saamne aur andar ki taraf"), ["Ulnar collateral ligament", "Anterior ligament", "Annular ligament", "Coronoid process", "Oblique cord"]),
          plate(330, bi("Elbow ligaments, back and outer side", "Kohni ke ligaments, peeche aur bahar ki taraf"), ["Radial collateral ligament", "Annular ligament", "Posterior ligament", "Lateral epicondyle", "Olecranon"]),
          plate(333, bi("The annular ligament from above", "Annular ligament, upar se"), ["Annular ligament", "Quadrate ligament", "Radial notch", "Semilunar notch"]),
        ],
      },
      muscles: {
        intro: bi(
          "The biceps and brachialis bend the elbow and the triceps straightens it. The forearm muscles that bend the wrist and fingers start from the inner epicondyle; those that straighten them start from the outer epicondyle. Overuse of these starting points is behind tennis and golfer's elbow.",
          "Biceps aur brachialis kohni ko modte hain, aur triceps seedha karta hai. Kalai aur ungliyan modne wale forearm muscles andar ke epicondyle se, seedha karne wale bahar ke epicondyle se shuru hote hain. In shuruati jagahon par zyada kaam tennis aur golfer's elbow ki wajah hai.",
        ),
        plates: [
          plate(412, bi("Triceps and the muscles behind the shoulder", "Triceps aur kandhe ke peeche ke muscles"), ["Triceps brachii (long and lateral head)", "Olecranon", "Teres major", "Latissimus dorsi"]),
          plate(414, bi("Muscles on the front of the forearm", "Forearm ke aglay hisse ke muscles"), ["Biceps brachii", "Brachioradialis", "Pronator teres", "Flexor carpi radialis", "Palmaris longus", "Flexor carpi ulnaris"]),
          plate(419, bi("Muscles on the back of the forearm", "Forearm ke pichlay hisse ke muscles"), ["Lateral epicondyle", "Medial epicondyle", "Extensor carpi radialis longus and brevis", "Extensor carpi ulnaris"]),
        ],
      },
      nerves: {
        intro: bi(
          "Three main nerves cross the elbow: the median nerve at the front, the radial nerve on the outer side, and the ulnar nerve behind the inner epicondyle (the \"funny bone\"). That is why a knock or a long time on the elbow can cause tingling in the hand.",
          "Kohni se teen bade nerves guzarte hain: median nerve saamne se, radial nerve bahar ki taraf se, aur ulnar nerve andar ke epicondyle ke peeche se (\"funny bone\"). Isi liye kohni par chot ya der tak dabao se hath mein jhanjhanahat ho sakti hai.",
        ),
        plates: [
          plate(413, bi("A slice through the upper arm", "Upper arm ka cross-section"), ["Median nerve", "Ulnar nerve", "Radial nerve", "Brachial artery and veins", "Biceps brachii", "Triceps brachii"]),
          plate(417, bi("A slice through the forearm", "Forearm ka cross-section"), ["Median nerve", "Radial artery and nerve", "Ulnar artery and nerve", "Radius", "Ulna", "Flexor muscles"]),
          plate(420, bi("Deep branch of the radial nerve near the elbow", "Kohni ke paas radial nerve ki gehri shakh"), ["Deep branch of radial nerve", "Radial collateral ligament", "Annular ligament", "Interosseous recurrent artery"]),
        ],
      },
    },
  },
  {
    id: "wrist-hand",
    name: bi("Wrist and hand", "Kalai aur hath"),
    blurb: bi("Eight wrist bones, the palm and the fingers", "Kalai ki aath haddiyan, hatheli aur ungliyan"),
    spots: [{ x: 26.0, y: 47 }, { x: 74.0, y: 47 }],
    problems: ["carpal-tunnel-syndrome", "de-quervain-tenosynovitis", "trigger-finger", "scaphoid-fracture", "distal-radius-fracture"],
    layers: {
      bones: {
        intro: bi(
          "The wrist is a group of eight small carpal bones between the forearm bones and the five long bones of the palm (metacarpals). Each finger has three small bones (phalanges) and the thumb has two. The scaphoid, on the thumb side, is the carpal bone that breaks most often.",
          "Kalai mein aath chhoti carpal haddiyan hain jo forearm ki haddiyon aur hatheli ki paanch lambi haddiyon (metacarpals) ke beech hain. Har ungli mein teen chhoti haddiyan (phalanges) aur angoothe mein do hoti hain. Angoothe ki taraf ki scaphoid wo carpal haddi hai jo sab se zyada tootti hai.",
        ),
        plates: [
          plate(219, bi("Bones of the hand, palm side", "Hath ki haddiyan, hatheli ki taraf"), ["Scaphoid (navicular)", "Lunate", "Triquetral", "Pisiform", "Capitate", "Hamate", "Metacarpals", "Phalanges"]),
          plate(220, bi("Bones of the hand, back", "Hath ki haddiyan, peeche ki taraf"), ["Carpus (wrist bones)", "Metacarpus", "Phalanges", "Extensor tendon attachments"]),
        ],
      },
      ligaments: {
        intro: bi(
          "Many small ligaments bind the wrist bones together. The flexor retinaculum (transverse carpal ligament) is a strong band across the palm side of the wrist; under it the nine finger-bending tendons and the median nerve pass through the carpal tunnel. Tendons run inside slippery sheaths, which can become inflamed.",
          "Bohot se chhote ligaments kalai ki haddiyon ko jorte hain. Flexor retinaculum (transverse carpal ligament) kalai ki hatheli ki taraf ek mazboot patti hai; iske neeche se ungliyan modne wale nau tendons aur median nerve carpal tunnel mein se guzarte hain. Tendons chikni nalion (sheaths) ke andar chalte hain, jinmein soojan aa sakti hai.",
        ),
        plates: [
          plate(334, bi("Wrist ligaments, palm side", "Kalai ke ligaments, hatheli ki taraf"), ["Volar radiocarpal ligament", "Volar ulnocarpal ligament", "Intercarpal ligaments", "Pisohamate ligament", "Distal radio-ulnar joint"]),
          plate(335, bi("Wrist ligaments, back", "Kalai ke ligaments, peeche ki taraf"), ["Dorsal radiocarpal ligament", "Intercarpal ligaments", "Carpometacarpal joints", "Distal radio-ulnar joint"]),
          plate(423, bi("The carpal tunnel and the tendon sheaths of the palm", "Carpal tunnel aur hatheli ke tendon sheaths"), ["Transverse carpal ligament", "Sheaths of the finger flexor tendons", "Sheath of flexor pollicis longus", "Muscles of the thumb pad"]),
          plate(424, bi("Extensor tendons on the back of the wrist", "Kalai ke peeche ke extensor tendons"), ["Extensor retinaculum", "Abductor pollicis longus", "Extensor carpi radialis longus and brevis", "Extensor tendons to the fingers"]),
        ],
      },
      muscles: {
        intro: bi(
          "The long muscles that move the fingers sit in the forearm and pull through tendons. Inside the hand, the small muscles of the thumb pad (thenar), the little-finger pad, the lumbricals and the interossei give the fine, precise movements: pinching, spreading and gripping.",
          "Ungliyan hilane wale lambe muscles forearm mein hote hain aur tendons ke zariye kheenchte hain. Hath ke andar angoothe ka pad (thenar), chhoti ungli ka pad, lumbricals aur interossei ke chhote muscles nafees harkaten dete hain: chutki, ungliyan phailana aur pakarna.",
        ),
        plates: [
          plate(414, bi("Muscles on the front of the forearm", "Forearm ke aglay hisse ke muscles"), ["Flexor carpi radialis", "Palmaris longus", "Flexor carpi ulnaris", "Flexor digitorum sublimis", "Brachioradialis"]),
          plate(426, bi("The muscles of the thumb pad", "Angoothe ke pad ke muscles"), ["Opponens pollicis", "Abductor pollicis brevis", "Flexor pollicis brevis", "Adductor pollicis", "Transverse carpal ligament"]),
          plate(427, bi("Palm muscles and the finger tendons", "Hatheli ke muscles aur ungliyon ke tendons"), ["Lumbricals", "Tendons of flexor digitorum", "Sheath of the finger tendons"]),
          plate(428, bi("The interosseous muscles (between the hand bones)", "Interossei muscles (hath ki haddiyon ke beech)"), ["Dorsal interossei", "Metacarpals", "Phalanges"]),
        ],
      },
      nerves: {
        intro: bi(
          "The median nerve (thumb, index, middle finger) passes through the carpal tunnel. The ulnar nerve (little finger and half the ring finger) runs beside the pisiform. The radial nerve gives feeling to the back of the hand. The radial artery, where the pulse is felt, runs at the thumb side of the wrist.",
          "Median nerve (angootha, shahadat aur beech ki ungli) carpal tunnel se guzarta hai. Ulnar nerve (chhoti ungli aur anamika ka aadha) pisiform ke saath chalta hai. Radial nerve hath ke peeche ko ehsaas deta hai. Radial artery, jahan nabz mehsoos hoti hai, kalai ki angoothe wali taraf chalti hai.",
        ),
        plates: [
          plate(422, bi("A slice through the wrist", "Kalai ka cross-section"), ["Median nerve", "Ulnar artery and nerve", "Radial artery", "Transverse carpal ligament", "Flexor tendons", "Palmaris longus"]),
          plate(815, bi("Superficial nerves of the palm", "Hatheli ke oopar ke nerves"), ["Median nerve", "Ulnar nerve", "Radial nerve", "Digital nerves", "Superficial palmar arch"]),
          plate(817, bi("Deeper nerves of the palm", "Hatheli ke gehre nerves"), ["Deep branch of ulnar nerve", "Median nerve branches", "Nerve to the thumb muscles", "Deep palmar arch"]),
          plate(527, bi("Arteries of the forearm and hand", "Forearm aur hath ki nasen"), ["Radial artery", "Ulnar artery", "Superficial and deep palmar arch", "Digital arteries"]),
        ],
      },
    },
  },
  {
    id: "hip",
    name: bi("Hip and thigh", "Kulha aur ran"),
    blurb: bi("Pelvis, the ball-and-socket hip joint and the thigh bone", "Pelvis, kulhe ka gend-gaddha joint aur ran ki haddi"),
    spots: [{ x: 42.7, y: 57 }, { x: 57.3, y: 57 }],
    problems: ["hip-osteoarthritis", "femoroacetabular-impingement-syndrome", "gluteal-tendinopathy", "groin-pain-in-athletes", "hip-fracture", "pelvic-girdle-pain", "hamstring-strain"],
    layers: {
      bones: {
        intro: bi(
          "The hip is a deep ball-and-socket joint: the round head of the thigh bone (femur) fits into the cup (acetabulum) of the pelvis. The big bumps on the upper femur, the greater and lesser trochanters, are attachment points for the hip muscles.",
          "Kulha ek gehra gend-gaddha joint hai: ran ki haddi (femur) ka gol sir pelvis ke gaddhe (acetabulum) mein baithta hai. Femur ke upar ke bade ubhaar (greater aur lesser trochanter) kulhe ke muscles ke jurne ki jagah hain.",
        ),
        plates: [
          plate(241, bi("The male pelvis", "Mard ka pelvis"), ["Ilium", "Sacrum", "Pubic symphysis", "Acetabulum", "Ischium"]),
          plate(243, bi("Upper end of the thigh bone", "Ran ki haddi ka upar ka sira"), ["Head of femur", "Fovea capitis", "Greater trochanter", "Lesser trochanter", "Piriformis insertion"]),
          plate(244, bi("The thigh bone (femur), front", "Ran ki haddi (femur), saamne se"), ["Head", "Neck", "Greater trochanter", "Shaft", "Condyles"]),
        ],
      },
      ligaments: {
        intro: bi(
          "A thick capsule and three strong ligaments (iliofemoral, pubofemoral and ischiofemoral) wrap the hip and make it very stable. The ligamentum teres is a small ligament inside the joint, and the labrum (cotyloid ligament) is a rim of cartilage that deepens the socket.",
          "Ek mota capsule aur teen mazboot ligaments (iliofemoral, pubofemoral aur ischiofemoral) kulhe ko lapete hue hain, jis se wo bohot mustehkam hai. Ligamentum teres joint ke andar ek chhota ligament hai, aur labrum (cotyloid ligament) cartilage ka kinara hai jo gaddhe ko gehra karta hai.",
        ),
        plates: [
          plate(339, bi("The hip joint from the front", "Kulhe ka joint, saamne se"), ["Iliofemoral ligament", "Pubocapsular ligament", "Anterior inferior iliac spine", "Greater trochanter", "Lesser trochanter"]),
          plate(340, bi("The hip joint from behind", "Kulhe ka joint, peeche se"), ["Ischiofemoral ligament", "Spiral fibres", "Greater trochanter", "Ischium"]),
          plate(342, bi("The joint opened up", "Joint khola hua"), ["Acetabulum", "Ligamentum teres", "Capsular ligament", "Cotyloid ligament (labrum)"]),
          plate(343, bi("The hip capsule from behind", "Kulhe ka capsule, peeche se"), ["Capsule", "Zona orbicularis", "Greater trochanter", "Spine of ischium"]),
        ],
      },
      muscles: {
        intro: bi(
          "The gluteal muscles at the back (gluteus maximus, medius and minimus) extend and steady the hip, and the weak side drops when they are not working. The iliopsoas at the front lifts the thigh, the quadriceps and hamstrings cross to the knee, and the adductors pull the thigh inward.",
          "Peeche ke gluteal muscles (gluteus maximus, medius aur minimus) kulhe ko seedha karte aur sambhalte hain; unke kamzor hone par kulha ek taraf gir jata hai. Aage ka iliopsoas ran ko uthata hai, quadriceps aur hamstrings ghutne tak jate hain, aur adductors ran ko andar kheenchte hain.",
        ),
        plates: [
          plate(344, bi("A slice through the hip joint", "Kulhe ke joint ka cross-section"), ["Acetabulum", "Gluteus maximus", "Gluteus medius and minimus", "Iliacus and psoas major", "Pectineus", "Obturator externus", "Piriformis"]),
          plate(430, bi("The muscles at the front of the thigh and hip", "Kulhe aur ran ke aglay hisse ke muscles"), ["Psoas major", "Iliacus", "Sartorius", "Rectus femoris", "Quadratus lumborum"]),
          plate(434, bi("The muscles at the back of the hip and thigh", "Kulhe aur ran ke pichlay hisse ke muscles"), ["Gluteus maximus", "Gluteus medius", "Hamstrings", "Biceps femoris", "Semitendinosus", "Semimembranosus"]),
          plate(436, bi("A deep hip muscle and a ligament", "Kulhe ka ek gehra muscle aur ligament"), ["Obturator externus", "Pubocapsular ligament", "Iliofemoral ligament", "Head of femur", "Ischial tuberosity"]),
        ],
      },
      nerves: {
        intro: bi(
          "The femoral nerve and artery cross the front of the hip into the thigh. The sciatic nerve, the thickest nerve in the body, leaves the pelvis deep to the gluteus maximus behind the hip, beside the piriformis, and runs down the back of the thigh.",
          "Femoral nerve aur artery kulhe ke agle hisse se ran mein jati hain. Sciatic nerve, jism ka sab se mota nerve, pelvis se gluteus maximus ke neeche, piriformis ke saath, kulhe ke peeche se nikalta hai aur ran ke pichlay hisse se neeche jata hai.",
        ),
        plates: [
          plate(344, bi("A slice through the hip joint", "Kulhe ke joint ka cross-section"), ["Femoral nerve", "Femoral artery and vein", "Obturator nerve", "Sciatic nerve", "Piriformis"]),
          plate(432, bi("A slice through the middle of the thigh", "Ran ke beech ka cross-section"), ["Sciatic nerve", "Femoral artery and vein", "Saphenous nerve", "Quadriceps", "Hamstrings", "Femur"]),
          plate(548, bi("Arteries of the thigh", "Ran ki nasen"), ["Common femoral artery", "Deep femoral artery", "Superficial femoral artery", "Circumflex branches"]),
        ],
      },
    },
  },
  {
    id: "knee",
    name: bi("Knee and leg", "Ghutna aur taang"),
    blurb: bi("Thigh bone, shin bone, kneecap and the ligaments between them", "Ran ki haddi, pindli ki haddi, ghutne ki katori aur beech ke ligaments"),
    spots: [{ x: 44.0, y: 72 }, { x: 56.0, y: 72 }],
    problems: ["knee-osteoarthritis", "patellofemoral-pain", "patellar-tendinopathy", "meniscal-injury", "acl-injury", "knee-collateral-and-pcl-injuries"],
    layers: {
      bones: {
        intro: bi(
          "The knee joins the thigh bone (femur) to the shin bone (tibia). The kneecap (patella) sits in front, inside the quadriceps tendon, and the thinner fibula runs beside the tibia and does not form part of the main knee joint.",
          "Ghutna ran ki haddi (femur) ko pindli ki bari haddi (tibia) se jorta hai. Ghutne ki katori (patella) aage quadriceps ke tendon ke andar hoti hai, aur patli fibula tibia ke saath chalti hai aur ghutne ke mukhya joint ka hissa nahi.",
        ),
        plates: [
          plate(244, bi("The thigh bone (femur), front", "Ran ki haddi (femur), saamne se"), ["Shaft", "Medial and lateral condyle", "Patellar surface"]),
          plate(258, bi("The bones of the leg, front", "Taang ki haddiyan, saamne se"), ["Tibia", "Fibula", "Tibial tuberosity", "Medial malleolus", "Lateral malleolus"]),
          plate(259, bi("The bones of the leg, back", "Taang ki haddiyan, peeche se"), ["Tibia", "Fibula", "Head of the fibula", "Soleal line"]),
        ],
      },
      ligaments: {
        intro: bi(
          "Four main ligaments steady the knee: the anterior and posterior cruciate ligaments inside the joint stop it sliding forward and back, and the tibial (medial) and fibular (lateral) collateral ligaments stop it bending sideways. The two crescent-shaped menisci are shock absorbers between the bones.",
          "Chaar mukhya ligaments ghutne ko sambhalte hain: joint ke andar anterior aur posterior cruciate ligaments use aage peeche phislne se, aur tibial (andar) aur fibular (bahar) collateral ligaments paas ki taraf mudne se rokte hain. Do hilal-numa menisci haddiyon ke beech jhatke sokhne wale hain.",
        ),
        plates: [
          plate(345, bi("The knee from the front", "Ghutna, saamne se"), ["Patella", "Tendon of quadriceps", "Patellar ligament", "Tibia", "Fibula"]),
          plate(347, bi("The knee from the front, with the inside ligaments", "Ghutna saamne se, andar ke ligaments ke saath"), ["Femoral condyles", "Medial meniscus", "Lateral meniscus", "Cruciate ligaments", "Head of fibula"]),
          plate(348, bi("The knee from behind, with the inside ligaments", "Ghutna peeche se, andar ke ligaments ke saath"), ["Anterior cruciate ligament", "Medial meniscus", "Lateral meniscus", "Tibial collateral ligament", "Fibular collateral ligament", "Tendon of popliteus"]),
          plate(349, bi("The top of the shin bone with the menisci", "Pindli ki haddi ka upar ka hissa, menisci ke saath"), ["Medial meniscus", "Lateral meniscus", "Anterior cruciate ligament", "Posterior cruciate ligament", "Transverse ligament"]),
          plate(350, bi("A cut through the middle of the knee", "Ghutne ke beech ka cross-section"), ["Quadriceps tendon", "Patellar ligament", "Medial meniscus", "Oblique popliteal ligament", "Bursae", "Fat pad"]),
          plate(352, bi("The knee capsule from behind", "Ghutne ka capsule, peeche se"), ["Anterior cruciate ligament", "Posterior cruciate ligament", "Tibial collateral ligament", "Fibular collateral ligament", "Medial and lateral meniscus"]),
        ],
      },
      muscles: {
        intro: bi(
          "The quadriceps at the front straighten the knee, and the hamstrings at the back bend it. The calf muscles (gastrocnemius and soleus) start near the back of the knee and form the Achilles tendon. A small muscle, the popliteus, unlocks the knee when it starts to bend.",
          "Aage ka quadriceps ghutne ko seedha karta hai, aur peeche ke hamstrings modte hain. Pindli ke muscles (gastrocnemius aur soleus) ghutne ke peeche ke paas se shuru hote hain aur Achilles tendon banate hain. Chhota muscle popliteus ghutne ko modte waqt unlock karta hai.",
        ),
        plates: [
          plate(430, bi("The muscles at the front of the thigh", "Ran ke aglay hisse ke muscles"), ["Rectus femoris", "Vastus muscles", "Sartorius", "Patella", "Quadriceps tendon"]),
          plate(434, bi("The muscles at the back of the thigh", "Ran ke pichlay hisse ke muscles"), ["Biceps femoris", "Semitendinosus", "Semimembranosus", "Gracilis", "Gluteus maximus"]),
          plate(438, bi("The calf muscles", "Pindli ke muscles"), ["Gastrocnemius", "Soleus", "Tendo calcaneus (Achilles)", "Plantaris"]),
          plate(439, bi("The deep muscles of the calf", "Pindli ke gehre muscles"), ["Popliteus", "Tibialis posterior", "Flexor digitorum longus", "Flexor hallucis longus"]),
        ],
      },
      nerves: {
        intro: bi(
          "The sciatic nerve splits above the back of the knee into the tibial nerve (down the calf) and the common peroneal (fibular) nerve, which winds around the neck of the fibula just under the skin. That is why a blow or a tight cast there can cause foot drop.",
          "Sciatic nerve ghutne ke peeche se zara upar tibial nerve (pindli ke peeche) aur common peroneal (fibular) nerve mein batt jata hai. Peroneal nerve fibula ki gardan ke gird khaal ke bilkul neeche se guzarta hai. Isi liye wahan chot ya tang cast se pair ka latak jana (foot drop) ho sakta hai.",
        ),
        plates: [
          plate(432, bi("A slice through the middle of the thigh", "Ran ke beech ka cross-section"), ["Sciatic nerve", "Femoral artery and vein", "Saphenous nerve", "Hamstrings", "Quadriceps"]),
          plate(835, bi("Deep nerves at the front of the leg", "Taang ke aglay hisse ke gehre nerves"), ["Common peroneal nerve", "Superficial peroneal nerve", "Deep peroneal nerve", "Saphenous nerve", "Sural nerve"]),
          plate(553, bi("Arteries of the lower leg", "Pindli ki nasen"), ["Anterior tibial artery", "Dorsalis pedis artery", "Genicular (knee) branches", "Perforating branch of peroneal artery"]),
        ],
      },
    },
  },
  {
    id: "ankle-foot",
    name: bi("Ankle and foot", "Takhna aur pair"),
    blurb: bi("The ankle joint, 26 bones of the foot and the Achilles tendon", "Takhne ka joint, pair ki 26 haddiyan aur Achilles tendon"),
    spots: [{ x: 44.0, y: 92 }, { x: 56.0, y: 92 }],
    problems: ["lateral-ankle-sprain", "achilles-tendinopathy", "plantar-heel-pain", "tibial-stress-injury"],
    layers: {
      bones: {
        intro: bi(
          "The ankle joint is formed by the shin bone (tibia), the fibula and the talus. Below the talus, the calcaneus (heel bone) takes the body's weight. The foot has 26 bones in all, arranged as arches: the long inner arch is held up by the tibialis posterior and the plantar fascia.",
          "Takhne ka joint tibia, fibula aur talus se bana hai. Talus ke neeche calcaneus (edi ki haddi) jism ka wazan uthati hai. Pair mein kul 26 haddiyan hain jo mehraabon ki shakal mein hain: andar ki lambi mehraab ko tibialis posterior aur plantar fascia thame rakhte hain.",
        ),
        plates: [
          plate(268, bi("Bones of the foot, top", "Pair ki haddiyan, upar se"), ["Talus", "Calcaneus", "Navicular", "Cuneiform bones", "Metatarsals", "Phalanges"]),
          plate(269, bi("Bones of the foot, sole", "Pair ki haddiyan, talve ki taraf"), ["Calcaneal tuberosity", "Cuboid", "Navicular tuberosity", "Metatarsals", "Sesamoid bones"]),
          plate(290, bi("The skeleton of the foot, inner side", "Pair ka dhancha, andar ki taraf"), ["Talus", "Calcaneus", "Navicular", "Cuneiforms", "First metatarsal"]),
          plate(291, bi("The skeleton of the foot, outer side", "Pair ka dhancha, bahar ki taraf"), ["Calcaneus", "Cuboid", "Fifth metatarsal", "Talus"]),
        ],
      },
      ligaments: {
        intro: bi(
          "On the outer side three small ligaments (anterior talofibular, calcaneofibular and posterior talofibular) are the ones sprained in an ankle roll. The strong triangular deltoid ligament protects the inner side. Tendons pass around the ankle inside sheaths, held down by bands (retinacula).",
          "Bahar ki taraf teen chhote ligaments (anterior talofibular, calcaneofibular aur posterior talofibular) takhna mudne par mooch khate hain. Andar ki taraf mazboot, tikoni deltoid ligament hifazat karta hai. Tendons takhne ke irdgird sheaths ke andar chalte hain aur pattiyon (retinacula) se bandhe hote hain.",
        ),
        plates: [
          plate(355, bi("Ligaments of the foot and ankle, outer side", "Pair aur takhne ke ligaments, bahar ki taraf"), ["Anterior talofibular ligament", "Calcaneofibular ligament", "Posterior talofibular ligament", "Dorsal ligaments", "Long plantar ligament"]),
          plate(354, bi("Ligaments of the foot and ankle, inner side", "Pair aur takhne ke ligaments, andar ki taraf"), ["Deltoid ligament", "Talonavicular ligament", "Plantar calcaneonavicular (spring) ligament", "Long plantar ligament"]),
          plate(357, bi("A cut through the ankle joint", "Takhne ke joint ka cross-section"), ["Medial malleolus", "Deltoid ligament", "Lateral malleolus", "Calcaneofibular ligament", "Tibiofibular ligament", "Peroneal tendons"]),
          plate(358, bi("Ligaments and tendons of the sole", "Talve ke ligaments aur tendons"), ["Long plantar ligament", "Plantar calcaneonavicular ligament", "Tendon of peroneus longus", "Tendon of tibialis posterior"]),
        ],
      },
      muscles: {
        intro: bi(
          "The calf muscles (gastrocnemius and soleus) pull the heel up through the Achilles tendon. The muscles at the front of the leg lift the foot, and the peroneal muscles on the outer side steady the ankle. Under the foot, four layers of small muscles support the arch.",
          "Pindli ke muscles (gastrocnemius aur soleus) Achilles tendon ke zariye edi ko oopar kheenchte hain. Taang ke aglay muscles pair ko oopar uthate hain, aur bahar ke peroneal muscles takhne ko sambhalte hain. Pair ke neeche chhote muscles ki chaar parten mehraab ko sahara deti hain.",
        ),
        plates: [
          plate(437, bi("Muscles at the front of the leg and the foot", "Taang aur pair ke aglay muscles"), ["Tibialis anterior", "Extensor digitorum longus", "Extensor hallucis longus", "Retinacula"]),
          plate(438, bi("The calf muscles and the Achilles tendon", "Pindli ke muscles aur Achilles tendon"), ["Gastrocnemius", "Soleus", "Tendo calcaneus (Achilles)", "Tendons behind the inner ankle bone"]),
          plate(443, bi("The first layer of muscles under the foot", "Pair ke neeche muscles ki pehli parat"), ["Flexor digitorum brevis", "Abductor hallucis", "Abductor digiti minimi", "Plantar aponeurosis"]),
          plate(444, bi("The second layer of muscles under the foot", "Pair ke neeche muscles ki doosri parat"), ["Quadratus plantae", "Lumbricals", "Tendons of flexor digitorum longus", "Flexor hallucis longus"]),
        ],
      },
      nerves: {
        intro: bi(
          "The tibial nerve passes behind the inner ankle bone, through the tarsal tunnel, and divides into the medial and lateral plantar nerves for the sole. The peroneal nerves supply the top of the foot. The dorsalis pedis artery, where a foot pulse is felt, runs on the top of the foot.",
          "Tibial nerve andar ke takhne ki haddi ke peeche, tarsal tunnel se guzarta hai aur talve ke liye medial aur lateral plantar nerves mein batt jata hai. Peroneal nerves pair ke oopar ke hisse ko nerve dete hain. Dorsalis pedis artery, jahan pair ki nabz milti hai, pair ke oopar chalti hai.",
        ),
        plates: [
          plate(833, bi("The nerves of the sole", "Talve ke nerves"), ["Medial plantar nerve", "Lateral plantar nerve", "Deep branch", "Digital nerves"]),
          plate(836, bi("The nerves on the top of the foot", "Pair ke oopar ke nerves"), ["Superficial peroneal nerve", "Deep peroneal nerve", "Sural nerve", "Saphenous nerve", "Saphenous vein"]),
          plate(835, bi("Deep nerves at the front of the leg", "Taang ke aglay hisse ke gehre nerves"), ["Common peroneal nerve", "Superficial peroneal nerve", "Deep peroneal nerve", "Sural nerve"]),
          plate(553, bi("Arteries of the lower leg and foot", "Pindli aur pair ki nasen"), ["Anterior tibial artery", "Dorsalis pedis artery", "Anterior lateral malleolar branch", "Deep plantar branch"]),
        ],
      },
    },
  },
  {
    id: "neck",
    name: bi("Neck", "Gardan"),
    blurb: bi("Seven neck bones, their ligaments, muscles and nerves", "Gardan ki saat haddiyan, unke ligaments, muscles aur nerves"),
    spots: [{ x: 41, y: 14.5, side: "left" }],
    problems: ["mechanical-neck-pain", "cervical-radiculopathy", "whiplash-associated-disorder", "cervicogenic-headache", "cervical-myelopathy", "cervical-artery-dysfunction"],
    layers: {
      bones: {
        intro: bi(
          "The neck has seven vertebrae (C1 to C7). The top two are special: the atlas (C1) carries the skull and lets you nod, and the axis (C2) has a peg (the dens) that the atlas turns around, so about half of all head rotation happens there. Each cervical vertebra has a small hole in its side for the vertebral artery.",
          "Gardan mein saat vertebrae (C1 se C7) hain. Upar ke do khaas hain: atlas (C1) khopri ko uthata hai aur sar hilane deta hai, aur axis (C2) mein ek khoonti (dens) hai jis ke gird atlas ghoomta hai, is liye sar ke ghoomne ka lagbhag aadha hissa wahin hota hai. Har cervical vertebra ke pehlu mein ek chhota sa suraakh hota hai jis se vertebral artery guzarti hai.",
        ),
        plates: [
          plate(86, bi("The first neck bone (atlas)", "Gardan ki pehli haddi (atlas)"), ["Anterior arch", "Posterior arch", "Lateral mass", "Transverse process", "Foramen transversarium", "Groove for the vertebral artery"]),
          plate(88, bi("The second neck bone (axis), from the side", "Gardan ki doosri haddi (axis), side se"), ["Odontoid process (dens)", "Body", "Spinous process", "Lamina", "Inferior articular process", "Transverse process"]),
          plate(89, bi("The seventh neck bone (vertebra prominens)", "Gardan ki satvin haddi (vertebra prominens)"), ["Body", "Spinous process", "Transverse process", "Superior articular surface"]),
        ],
      },
      ligaments: {
        intro: bi(
          "Strong ligaments hold the skull to the top of the neck and keep the peg of the axis from pressing on the spinal cord: the transverse ligament holds the peg against the atlas, and the alar ligaments limit rotation. These top two joints are held by ligaments more than by bone, which is why they are checked with care after a neck injury.",
          "Mazboot ligaments khopri ko gardan ke upar ke hisse se jorte hain aur axis ki khoonti ko spinal cord par dabne se rokte hain: transverse ligament khoonti ko atlas ke saath rakhta hai, aur alar ligaments ghoomne ko had mein rakhte hain. Upar ke ye do joints haddi se zyada ligaments par tike hote hain, is liye gardan ki chot ke baad inhein ehtiyat se dekha jata hai.",
        ),
        plates: [
          plate(304, bi("Ligaments at the top of the neck, from the front", "Gardan ke upar ke ligaments, saamne se"), ["Anterior atlanto-occipital membrane", "Anterior atlantoaxial ligament", "Anterior longitudinal ligament", "Joint capsules", "Occipital bone"]),
          plate(307, bi("The deep ligaments behind the peg", "Khoonti ke peeche ke gehre ligaments"), ["Transverse ligament", "Alar ligaments", "Apical odontoid ligament", "Membrana tectoria", "Posterior longitudinal ligament"]),
        ],
      },
      muscles: {
        intro: bi(
          "The sternocleidomastoid turns and tilts the head, and the scalenes lift the top ribs and bend the neck. Deep muscles at the back (the splenius and semispinalis muscles) hold the head up against gravity. Long hours looking down loads these back muscles, and the trapezius and levator scapulae link the neck to the shoulder blade.",
          "Sternocleidomastoid sar ko ghumata aur jhukata hai, aur scalenes upar ki pasliyan uthate aur gardan ko modte hain. Peeche ke gehre muscles (splenius aur semispinalis) sar ko gravity ke khilaf uthaye rakhte hain. Der tak neeche dekhne se in peeche ke muscles par bojh parta hai, aur trapezius aur levator scapulae gardan ko shoulder blade se jorte hain.",
        ),
        plates: [
          plate(385, bi("Muscles of the neck, from the side", "Gardan ke muscles, side se"), ["Sternocleidomastoid", "Scalenus anterior and medius", "Levator scapulae", "Splenius", "Trapezius", "Omohyoid and sternohyoid"]),
          plate(378, bi("Muscles of the head, face and neck", "Sar, chehre aur gardan ke muscles"), ["Platysma", "Sternocleidomastoid", "Trapezius", "Masseter", "Occipitalis"]),
          plate(384, bi("A slice through the neck", "Gardan ka cross-section"), ["Sternocleidomastoid", "Scalenus anterior and medius", "Splenius colli", "Semispinalis capitis", "Trapezius", "6th cervical vertebra"]),
        ],
      },
      nerves: {
        intro: bi(
          "The cervical nerves leave the spinal cord between the neck bones. The upper ones form the cervical plexus (skin of the neck and the phrenic nerve to the diaphragm), and the lower ones join the brachial plexus for the arm. The carotid arteries carry blood to the brain at the front of the neck and the vertebral arteries run up through the holes in the neck bones.",
          "Gardan ke nerves spinal cord se gardan ki haddiyon ke beech se nikalte hain. Upar ke nerves cervical plexus banate hain (gardan ki khaal aur diaphragm ka phrenic nerve), aur neeche ke brachial plexus mein mil kar bazu jate hain. Carotid arteries gardan ke aglay hisse se dimagh ko khoon pahunchati hain, aur vertebral arteries gardan ki haddiyon ke surakhon se oopar jati hain.",
        ),
        plates: [
          plate(794, bi("The cervical plexus and the nerves beside the neck", "Cervical plexus aur gardan ke paas ke nerves"), ["2nd and 3rd cervical nerves", "Hypoglossal nerve", "Vagus nerve", "Internal jugular vein", "Carotid artery", "Scalenus anterior"]),
          plate(804, bi("Plan of the cervical plexus", "Cervical plexus ka nakshaa"), ["Small occipital nerve", "Great auricular nerve", "Phrenic nerve", "Spinal accessory nerve", "Superficial cervical nerve"]),
          plate(513, bi("The carotid and vertebral arteries", "Carotid aur vertebral arteries"), ["Common carotid artery", "Internal and external carotid arteries", "Vertebral artery", "Subclavian artery"]),
          plate(808, bi("The brachial plexus, from the front", "Brachial plexus, saamne se"), ["Brachial plexus", "Long thoracic nerve", "Dorsal scapular nerve", "Phrenic nerve", "Clavicle"]),
        ],
      },
    },
  },
  {
    id: "jaw-head",
    name: bi("Jaw and head", "Jabra aur sar"),
    blurb: bi("The skull, the jaw joint and the muscles of chewing", "Khopri, jabre ka joint aur chabane ke muscles"),
    spots: [{ x: 63, y: 7, side: "right" }],
    problems: ["cervicogenic-headache", "whiplash-associated-disorder", "vestibular-bppv", "traumatic-brain-injury"],
    layers: {
      bones: {
        intro: bi(
          "The skull is made of many bones joined by immovable seams (sutures). The lower jaw (mandible) is the only skull bone that moves: its rounded top (the condyle) fits into a hollow of the temporal bone just in front of the ear, forming the temporomandibular joint (TMJ).",
          "Khopri bohot si haddiyon se bani hai jo na hilne wali sivan (sutures) se jurti hain. Neeche ka jabra (mandible) khopri ki wahid haddi hai jo hilti hai: iska gol upri sira (condyle) kaan ke saamne temporal haddi ke gaddhe mein baithta hai, aur yehi jabre ka joint (TMJ) hai.",
        ),
        plates: [
          plate(188, bi("The skull, from the side", "Khopri, side se"), ["Frontal bone", "Parietal bone", "Temporal bone", "Zygomatic bone", "Maxilla", "Mandible"]),
          plate(176, bi("The lower jaw (mandible), outer surface", "Neeche ka jabra (mandible), bahar ki satah"), ["Condyle", "Ramus", "Angle", "Coronoid process", "Mandibular notch", "Mental foramen"]),
        ],
      },
      ligaments: {
        intro: bi(
          "The jaw joint has a small disc of cartilage between the two bones, which glides forward as the mouth opens. A loose capsule and the lateral ligament hold it together. When the disc does not glide smoothly the joint can click or catch.",
          "Jabre ke joint mein do haddiyon ke beech cartilage ki ek chhoti disc hoti hai jo munh kholte waqt aage phisalti hai. Dhila capsule aur lateral ligament ise jore rakhte hain. Jab disc saaf nahi phisalti to joint mein click ya atkaav aa sakta hai.",
        ),
        plates: [
          plate(309, bi("The jaw joint, from the side", "Jabre ka joint, side se"), ["Temporal bone", "Zygomatic process", "Mandible", "Lateral ligament", "Joint capsule"]),
          plate(311, bi("A cut through the jaw joint", "Jabre ke joint ka cross-section"), ["Articular disc", "Articular tubercle", "Mandibular fossa", "Condyle", "Lateral pterygoid muscle"]),
        ],
      },
      muscles: {
        intro: bi(
          "Four strong muscles close the jaw: the masseter (cheek) and the temporalis (temple) are the ones you can feel when you clench your teeth, and the two pterygoids work from the inside. The lateral pterygoid pulls the jaw forward and helps open it. Grinding or clenching can tire these muscles and cause jaw and temple pain.",
          "Chaar mazboot muscles jabre ko band karte hain: masseter (gaal) aur temporalis (kanpati) wo hain jo daant bheenchne par mehsoos hote hain, aur do pterygoid andar se kaam karte hain. Lateral pterygoid jabre ko aage kheenchta aur kholne mein madad karta hai. Daant peesne ya bheenchne se ye muscles thak kar jabre aur kanpati mein dard kar sakte hain.",
        ),
        plates: [
          plate(382, bi("The temporalis muscle (temple)", "Temporalis muscle (kanpati)"), ["Temporalis", "Coronoid process of the mandible", "Zygomatic arch", "Temporal bone"]),
          plate(176, bi("Where the chewing muscles attach on the jaw", "Jabre par chabane ke muscles kahan lagte hain"), ["Masseter", "Temporalis", "Buccinator", "Platysma", "Mentalis"]),
          plate(378, bi("Muscles of the head, face and neck", "Sar, chehre aur gardan ke muscles"), ["Masseter", "Temporal fascia", "Orbicularis oris", "Platysma", "Sternocleidomastoid"]),
        ],
      },
      nerves: {
        intro: bi(
          "The trigeminal nerve gives feeling to the face and powers the chewing muscles. Its lower (mandibular) branch supplies the jaw, the lower teeth and the chewing muscles, and a branch near the jaw joint, the auriculotemporal nerve, is often the source of pain felt in front of the ear.",
          "Trigeminal nerve chehre ko ehsaas deta hai aur chabane ke muscles ko taqat. Iski neeche (mandibular) shakh jabre, neeche ke daanton aur chabane ke muscles ko nerve deti hai, aur jabre ke joint ke paas ki ek shakh auriculotemporal nerve aksar kaan ke saamne mehsoos hone wale dard ki wajah hoti hai.",
        ),
        plates: [
          plate(778, bi("The trigeminal nerve and its jaw branches", "Trigeminal nerve aur jabre ki shakhein"), ["Trigeminal ganglion", "Maxillary nerve", "Mandibular nerve", "Auriculotemporal nerve", "Inferior alveolar nerve", "Lingual nerve"]),
          plate(781, bi("The mandibular nerve in the face", "Chehre mein mandibular nerve"), ["Masseteric nerve", "Auriculotemporal nerve", "Inferior alveolar nerve", "Mental nerve", "Lingual nerve"]),
        ],
      },
    },
  },
  {
    id: "chest",
    name: bi("Chest and ribs", "Seena aur pasliyan"),
    blurb: bi("Breastbone, 12 pairs of ribs and the muscles of breathing", "Seene ki haddi, pasliyon ke 12 jore aur saans ke muscles"),
    spots: [{ x: 50, y: 27, side: "below" }],
    problems: ["rib-related-pain", "thoracic-spine-pain", "thoracic-outlet-syndrome", "thoracic-serious-pathology", "copd-pulmonary-rehabilitation"],
    layers: {
      bones: {
        intro: bi(
          "The rib cage is made of the breastbone (sternum), 12 pairs of ribs and the thoracic spine behind. The upper seven pairs join the sternum through their own cartilage, the next three join the cartilage above them, and the last two are \"floating\". It protects the heart and lungs and moves a little with every breath.",
          "Seene ka dhancha seene ki haddi (sternum), pasliyon ke 12 jore aur peeche ki thoracic reedh se bana hai. Upar ke saat jore apni cartilage ke zariye sternum se jurte hain, agle teen apne oopar ki cartilage se, aur aakhri do \"tairte\" hain. Ye dil aur phephron ki hifazat karta hai aur har saans ke saath thora hilta hai.",
        ),
        plates: [
          plate(112, bi("The rib cage, from the front", "Seene ka dhancha, saamne se"), ["Sternum", "Ribs", "Costal cartilages", "First thoracic vertebra", "First lumbar vertebra"]),
          plate(115, bi("The breastbone and rib cartilages", "Seene ki haddi aur pasliyon ki cartilage"), ["Manubrium", "Body of the sternum", "Xiphoid process", "True ribs", "False ribs", "Costal cartilages"]),
        ],
      },
      ligaments: {
        intro: bi(
          "Each rib joins the spine in two places, at the vertebral body and at its transverse process, held by small radiate and costotransverse ligaments. At the front the ribs join the sternum through cartilage. These joints glide a little with each breath, and a joint that gets stuck can cause sharp, catching pain.",
          "Har pasli reedh se do jagah jurti hai, vertebra ke body par aur uske transverse process par, chhote radiate aur costotransverse ligaments ke saath. Aage pasliyan cartilage ke zariye sternum se jurti hain. Ye joints har saans ke saath thora phisalte hain, aur agar koi joint atak jaye to tez, atakne wala dard ho sakta hai.",
        ),
        plates: [
          plate(312, bi("Where the ribs join the spine, from the front", "Jahan pasliyan reedh se jurti hain, saamne se"), ["Radiate ligament", "Anterior costotransverse ligaments", "Interarticular ligament", "Intervertebral fibrocartilage", "Anterior longitudinal ligament"]),
          plate(313, bi("A rib joining the spine, from above", "Reedh se jurti pasli, upar se"), ["Neck of the rib", "Ligament of the neck", "Ligament of the tubercle", "Transverse process", "Articular capsule"]),
          plate(315, bi("Where the ribs join the breastbone", "Jahan pasliyan seene ki haddi se jurti hain"), ["Radiate sternocostal ligaments", "Interarticular ligament", "Synovial membranes", "Costal cartilages", "Interchondral ligaments"]),
        ],
      },
      muscles: {
        intro: bi(
          "The diaphragm, a dome-shaped muscle under the lungs, does most of the work of breathing in. The small intercostal muscles between the ribs help lift and lower them, and the serratus anterior and pectoral muscles lie on the outside. When these muscles are strained, breathing in or twisting can hurt.",
          "Diaphragm, phephron ke neeche ka gumbad-numa muscle, saans andar lene ka zyada kaam karta hai. Pasliyon ke beech ke chhote intercostal muscles unhein uthane aur girane mein madad karte hain, aur serratus anterior aur pectoral muscles bahar ki taraf hote hain. In muscles par khichao ho to saans lene ya mudne par dard ho sakta hai.",
        ),
        plates: [
          plate(391, bi("The diaphragm, from below", "Diaphragm, neeche se"), ["Central tendon", "Right and left leaflets", "Crura", "Xiphoid process", "Psoas major", "Quadratus lumborum"]),
          plate(411, bi("The deeper muscles of the chest", "Seene ke gehre muscles"), ["Pectoralis minor", "Serratus anterior", "Intercostal muscles", "Subclavius", "Sternum"]),
          plate(410, bi("The chest muscle (pectoralis major)", "Seene ka muscle (pectoralis major)"), ["Pectoralis major", "Deltoid", "Clavicle", "Sternum", "Biceps brachii"]),
        ],
      },
      nerves: {
        intro: bi(
          "Each rib has an intercostal nerve running along its lower edge, carrying feeling from the skin and moving the small muscles between the ribs. Pain from an irritated intercostal nerve follows the line of a rib around the chest, and a rib that is stuck can feel like it. Chest pain that is new, crushing or comes with breathlessness needs a doctor straight away.",
          "Har pasli ke neeche ke kinare par ek intercostal nerve chalta hai jo khaal ka ehsaas laata hai aur pasliyon ke beech ke chhote muscles ko hilata hai. Intercostal nerve ke tang hone ka dard pasli ki line ke saath seene ke gird chalta hai. Seene ka naya, kuchalne wala dard ya saans ki taklif ke saath dard ho to foran doctor ko dikhayein.",
        ),
        plates: [
          plate(819, bi("An intercostal nerve", "Ek intercostal nerve"), ["Intercostal nerve", "Posterior division", "Lateral cutaneous branch", "Anterior cutaneous branch", "Sympathetic ganglion"]),
          plate(799, bi("A spinal nerve and its roots (scheme)", "Spinal nerve aur uski roots (nakshaa)"), ["Spinal nerve", "Posterior nerve root", "Anterior nerve root", "Spinal ganglion", "Sympathetic cord", "Rami communicantes"]),
        ],
      },
    },
  },
  {
    id: "back",
    name: bi("Back and spine", "Peeth aur reedh"),
    blurb: bi("Thoracic and lumbar spine, the sacrum and the muscles of the back", "Thoracic aur lumbar reedh, sacrum aur peeth ke muscles"),
    spots: [{ x: 50, y: 41.5, side: "below" }],
    problems: ["non-specific-low-back-pain", "lumbar-radiculopathy", "lumbar-spinal-stenosis", "lumbar-spondylolisthesis", "pelvic-girdle-pain", "thoracic-spine-pain", "cauda-equina-syndrome"],
    layers: {
      bones: {
        intro: bi(
          "Below the neck the spine has 12 thoracic vertebrae (each with ribs), five large lumbar vertebrae that carry most of the body's weight, and the sacrum, a triangular bone that wedges between the two hip bones. The discs between the vertebral bodies act as shock absorbers.",
          "Gardan ke neeche reedh mein 12 thoracic vertebrae (har ek ke saath pasliyan), paanch bade lumbar vertebrae jo jism ka zyada wazan uthate hain, aur sacrum hai, ek tikoni haddi jo kulhe ki do haddiyon ke beech phansi hoti hai. Vertebrae ke bodies ke beech ki discs jhatke sokhne ka kaam karti hain.",
        ),
        plates: [
          plate(82, bi("A thoracic vertebra, from above", "Ek thoracic vertebra, upar se"), ["Body", "Pedicle", "Lamina", "Transverse process", "Spinous process"]),
          plate(92, bi("A lumbar vertebra, from the side", "Ek lumbar vertebra, side se"), ["Body", "Pedicle", "Transverse process", "Spinous process", "Superior articular process", "Inferior articular process"]),
          plate(95, bi("The sacrum, front surface", "Sacrum, aglay hissa"), ["Promontory", "Ala", "Body of the 1st sacral vertebra", "Anterior sacral foramina", "Coccyx"]),
          plate(97, bi("The sacrum and coccyx, from the side", "Sacrum aur coccyx, side se"), ["Auricular surface", "Sacral tuberosity", "Medial sacral crest", "Cornu of the sacrum", "Coccyx"]),
        ],
      },
      ligaments: {
        intro: bi(
          "Long ligaments run along the front (anterior longitudinal) and the back (posterior longitudinal) of the vertebral bodies, and short ligaments (ligamenta flava, interspinous and supraspinous) link the bony arches behind. In the pelvis the sacroiliac, sacrotuberous and sacrospinous ligaments lock the sacrum between the hip bones, which is why the sacroiliac joint hardly moves.",
          "Lambay ligaments vertebrae ke bodies ke aage (anterior longitudinal) aur peeche (posterior longitudinal) chalte hain, aur chhote ligaments (ligamenta flava, interspinous aur supraspinous) peeche ki haddi ki mehraabon ko jorte hain. Pelvis mein sacroiliac, sacrotuberous aur sacrospinous ligaments sacrum ko kulhe ki haddiyon ke beech jakre rakhte hain, isi liye sacroiliac joint bohot kam hilta hai.",
        ),
        plates: [
          plate(301, bi("Two lumbar vertebrae and their ligaments", "Do lumbar vertebrae aur unke ligaments"), ["Anterior longitudinal ligament", "Posterior longitudinal ligament", "Intervertebral disc", "Ligamenta flava", "Interspinous ligament", "Supraspinous ligament"]),
          plate(319, bi("Ligaments of the pelvis, from the front", "Pelvis ke ligaments, saamne se"), ["Anterior sacroiliac ligament", "Iliolumbar ligament", "Lumbosacral ligament", "Sacrospinous ligament", "Sacrotuberous ligament"]),
          plate(320, bi("Ligaments of the pelvis, from behind", "Pelvis ke ligaments, peeche se"), ["Long posterior sacroiliac ligament", "Short posterior sacroiliac ligament", "Iliolumbar ligament", "Sacrospinous ligament", "Sacrotuberous ligament"]),
        ],
      },
      muscles: {
        intro: bi(
          "The erector spinae (iliocostalis, longissimus and spinalis) run along both sides of the spine and keep you upright. The small multifidus muscles steady each vertebra, and the quadratus lumborum and psoas lie at the sides and front of the lower back. The thoracolumbar fascia ties all of this together.",
          "Erector spinae (iliocostalis, longissimus aur spinalis) reedh ke dono taraf chalte hain aur aap ko seedha rakhte hain. Chhote multifidus muscles har vertebra ko sambhalte hain, aur quadratus lumborum aur psoas kamar ke pehlu aur aage hote hain. Thoracolumbar fascia in sab ko jorta hai.",
        ),
        plates: [
          plate(389, bi("The deep muscles of the back (erector spinae)", "Peeth ke gehre muscles (erector spinae)"), ["Iliocostalis", "Longissimus", "Spinalis", "Multifidus", "Semispinalis capitis"]),
          plate(409, bi("The muscles of the upper back", "Peeth ke upar ke muscles"), ["Trapezius", "Latissimus dorsi", "Rhomboids", "Spine of scapula", "Lumbar triangle"]),
          plate(388, bi("A slice through the lower back", "Kamar ka cross-section"), ["Sacrospinalis", "Quadratus lumborum", "Psoas major", "Lumbodorsal fascia", "Obliquus externus and internus"]),
          plate(430, bi("The psoas and the front of the hip and thigh", "Psoas aur kulhe aur ran ka agla hissa"), ["Psoas major", "Quadratus lumborum", "Iliacus", "Rectus femoris", "Sartorius"]),
        ],
      },
      nerves: {
        intro: bi(
          "Spinal nerves leave the spinal cord through gaps between the vertebrae. In the lower back they form the lumbar plexus, which supplies the front of the thigh (femoral nerve) and the groin, and joins the sacral nerves to make the sciatic nerve. A disc bulge or narrowing that squeezes a nerve root can send pain, tingling or weakness down the leg.",
          "Spinal nerves spinal cord se vertebrae ke beech ki jagah se nikalte hain. Kamar mein ye lumbar plexus banate hain jo ran ke agle hisse (femoral nerve) aur groin ko nerve deta hai, aur sacral nerves ke saath mil kar sciatic nerve banata hai. Disc ka ubhaar ya tangi jo nerve root ko dabaye, to dard, jhanjhanahat ya kamzori taang tak utar sakti hai.",
        ),
        plates: [
          plate(796, bi("The spinal cord and its nerve roots", "Spinal cord aur uske nerve roots"), ["Anterior roots", "Posterior roots", "Ligamentum denticulatum", "Spinal nerve", "Dura (opened)"]),
          plate(822, bi("Plan of the lumbar plexus", "Lumbar plexus ka nakshaa"), ["Iliohypogastric nerve", "Ilioinguinal nerve", "Genitofemoral nerve", "Lateral femoral cutaneous nerve", "Femoral nerve", "Obturator nerve", "Lumbosacral trunk"]),
          plate(432, bi("A slice through the thigh (the sciatic nerve)", "Ran ka cross-section (sciatic nerve)"), ["Sciatic nerve", "Femoral artery and vein", "Hamstrings", "Quadriceps", "Femur"]),
        ],
      },
    },
  },
];

const ORDER = ["jaw-head", "neck", "shoulder", "chest", "back", "elbow", "wrist-hand", "hip", "knee", "ankle-foot"];
REGIONS.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));

export const REGION_BY_ID: Record<string, Region> = Object.fromEntries(REGIONS.map((r) => [r.id, r]));
