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
          plate(829, bi("The sacral plexus and the pelvis from the side", "Sacral plexus aur pelvis, side se"), ["Sacral plexus", "Pudendal nerve", "Nerve to coccygeus", "Sympathetic trunk"]),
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
];

export const REGION_BY_ID: Record<string, Region> = Object.fromEntries(REGIONS.map((r) => [r.id, r]));
