import type { PostureMetricId } from "./measures.ts";
import type { Region, Severity } from "./scan.ts";
import type { Bi } from "./text.ts";

/**
 * Words that make a Full Posture Scan result easy to read and easy to hand over: which way a signed number points ("your left shoulder is higher"), the "at a glance"
 * summary, and the wording of the PDF report. Pure functions and plain data (English and Roman Urdu), shared by the page and the PDF and tested in node.
 */

/** Which way a signed number points, in words. null when the number is inside its own margin of error (no direction is claimed) or has no direction to give. */
export function directionOf(id: PostureMetricId, value: number, plusMinus: number): Bi | null {
  if (Math.abs(value) <= plusMinus && id !== "headForward" && id !== "earShoulderAngle" && id !== "kneeAngle") return null;
  const pos = value > 0;
  switch (id) {
    case "headForward":
      return value >= 8 ? { en: "The head sits forward of the shoulder.", ur: "Sar kandhe se aage hai." } : null;
    case "earShoulderAngle":
      return value < 80 ? { en: "The ear sits in front of the shoulder (head forward).", ur: "Kaan kandhe se aage hai (sar aage)." } : null;
    case "trunkLean":
      return pos ? { en: "Leaning forward.", ur: "Aage ki taraf jhuka hua." } : { en: "Leaning back.", ur: "Peeche ki taraf jhuka hua." };
    case "standingOffset":
      return pos ? { en: "The shoulder is in front of the ankle.", ur: "Kandha takhne se aage hai." } : { en: "The shoulder is behind the ankle.", ur: "Kandha takhne se peeche hai." };
    case "kneeAngle":
      return value < 172 ? { en: "The knee is slightly bent while standing.", ur: "Khare hone mein ghutna halka mura hua hai." } : null;
    case "shoulderTilt":
      return pos ? { en: "Your left shoulder is higher.", ur: "Aap ka left kandha oopar hai." } : { en: "Your right shoulder is higher.", ur: "Aap ka right kandha oopar hai." };
    case "hipTilt":
      return pos ? { en: "Your left hip is higher.", ur: "Aap ka left kulha oopar hai." } : { en: "Your right hip is higher.", ur: "Aap ka right kulha oopar hai." };
    case "headTilt":
      return pos ? { en: "Your left ear is higher (head tilts to the right).", ur: "Aap ka left kaan oopar hai (sar right ki taraf jhuka)." } : { en: "Your right ear is higher (head tilts to the left).", ur: "Aap ka right kaan oopar hai (sar left ki taraf jhuka)." };
    case "trunkShift":
      return pos ? { en: "The shoulders sit to your left of the hips.", ur: "Kandhay kulhon se aap ke left ki taraf hain." } : { en: "The shoulders sit to your right of the hips.", ur: "Kandhay kulhon se aap ke right ki taraf hain." };
    case "leftKnee":
    case "rightKnee":
      return pos ? { en: "The knee falls inwards.", ur: "Ghutna andar ki taraf aa raha hai." } : { en: "The knee bows outwards.", ur: "Ghutna bahar ki taraf ja raha hai." };
  }
}

export type GlanceInput = {
  severities: Record<Region, Severity | null>;
  label: (r: Region) => string;
  /** the largest finding to name, if any: its label and the value text */
  largest?: { label: string; value: string } | null;
  lang: "en" | "ur";
};

/** The few plain sentences at the top of the report. Never says more than the numbers do: it counts regions and names them. */
export function glanceLines(input: GlanceInput): string[] {
  const { severities, label, lang } = input;
  const regions = Object.keys(severities) as Region[];
  const group = (s: Severity | null) => regions.filter((r) => severities[r] === s).map(label);
  const look = group(2), little = group(1), usual = group(0), none = group(null);
  const out: string[] = [];
  const list = (a: string[]) => a.join(", ");
  const en = lang === "en";
  if (look.length) out.push(en ? `${look.length} ${look.length === 1 ? "area is" : "areas are"} worth a closer look: ${list(look)}.` : `${look.length} hissay qareeb se dekhne ke qabil hain: ${list(look)}.`);
  if (little.length) out.push(en ? `${little.length} ${little.length === 1 ? "area is" : "areas are"} a little off: ${list(little)}.` : `${little.length} hissoon mein thora farq hai: ${list(little)}.`);
  if (usual.length) out.push(en ? `${usual.length} ${usual.length === 1 ? "area is" : "areas are"} in the usual range: ${list(usual)}.` : `${usual.length} hissay aam range mein hain: ${list(usual)}.`);
  if (none.length) out.push(en ? `Not measured: ${list(none)}.` : `Naapa nahi gaya: ${list(none)}.`);
  if (input.largest) out.push(en ? `Largest finding: ${input.largest.label}, ${input.largest.value}.` : `Sab se bara farq: ${input.largest.label}, ${input.largest.value}.`);
  if (!look.length && !little.length && usual.length) out.push(en ? "Nothing stands out on these measures." : "In paimanon par kuch numayan nahi.");
  return out;
}

/** Wording of the PDF report and its download panel. */
export const PDF_TEXT = {
  title: { en: "3D Posture Scan report", ur: "3D Posture Scan report" },
  subtitle: {
    en: "A screening aid read from four phone pictures on the person's own device. It is not a diagnosis and not a medical measurement. Left and right are the person's own sides.",
    ur: "Chaar phone tasveeron se shakhs ke apne device par parha gaya screening ka zariya. Yeh tashkhees nahi aur medical paimaish nahi. Left aur right shakhs ke apne sides hain.",
  },
  patient: { en: "Name", ur: "Naam" },
  date: { en: "Date", ur: "Tareekh" },
  glance: { en: "At a glance", ur: "Ek nazar mein" },
  skeleton: { en: "Your 3D skeleton", ur: "Aap ka 3D skeleton" },
  skeletonNote: {
    en: "An illustrative standard adult skeleton, moved to match the points the phone could measure. It is not an X-ray and it cannot see the spine.",
    ur: "Aik tasveeri standard balig skeleton, jo un points ke mutabiq hilaya gaya jo phone naap saka. Yeh X-ray nahi aur reedh nahi dekh sakta.",
  },
  regions: { en: "Each part of the body", ur: "Jism ka har hissa" },
  photos: { en: "The pictures and the lines the numbers were read from", ur: "Tasveerein aur woh lakeerein jin se number parhay gaye" },
  photosNote: {
    en: "The pictures are in this file only because the person chose to include them. They were made on the device and were not uploaded anywhere. Share this file with care.",
    ur: "Tasveerein is file mein sirf is liye hain ke shakhs ne unhein shamil karna chuna. Woh device par bani aur kahin upload nahi hui. Is file ko ehtiyat se share karein.",
  },
  numbers: { en: "The numbers", ur: "Number" },
  factors: { en: "Everyday things that can load these areas", ur: "Roz ki cheezein jo in hissoon par bojh daal sakti hain" },
  next: { en: "What next", ur: "Ab aage" },
  safe: { en: "Please note", ur: "Zaroor dekhein" },
  limits: { en: "About this report", ur: "Is report ke baare mein" },
  whatLabel: { en: "What this measures", ur: "Yeh kya naapta hai" },
  footer: { en: "Physio Nexus Academy · physionexusacademy.com · Screening aid, not a diagnosis", ur: "Physio Nexus Academy · physionexusacademy.com · Screening ka zariya, tashkhees nahi" },
  page: { en: "Page", ur: "Safha" },
  limitsList: [
    { en: "A screen for learning and awareness, not a diagnosis. A clinician should examine anyone with pain, stiffness or a worry.", ur: "Seekhne aur agahi ke liye screen, tashkhees nahi. Dard, akarahat ya fikr ho to clinician se muaina karwayein." },
    { en: "Every number has a plus-or-minus. The ranges are provisional until a validation study is finished.", ur: "Har number ke saath ghalti ki hadd hai. Ranges tab tak provisional hain jab tak validation study mukammal na ho." },
    { en: "The phone, clothes, distance and picture all add error. Loose clothing can hide the hips and shoulders, so a repeat in fitted clothes is the better test.", ur: "Phone, kapray, faasla aur tasveer sab ghalti shamil karte hain. Dhilay kapray kulhay aur kandhay chhupa sakte hain, is liye tang kapron mein dobara scan behtar test hai." },
    { en: "It does not measure the spine, a rib hump or scoliosis.", ur: "Yeh reedh, pasli ka ubhaar ya scoliosis nahi naapta." },
  ] as Bi[],
  // the download panel on the page
  panelTitle: { en: "Download your report (PDF)", ur: "Apni report download karein (PDF)" },
  panelLead: {
    en: "A PDF of this whole report: the 3D skeleton, the status of each body part, every number with its margin, and the advice. It is made on this device and not uploaded. Give it to a patient or keep it for the file.",
    ur: "Is poori report ka PDF: 3D skeleton, jism ke har hisse ki haalat, har number ghalti ki hadd ke saath, aur mashwara. Yeh isi device par banta hai aur upload nahi hota. Mareez ko dein ya file ke liye rakhein.",
  },
  nameLabel: { en: "Name on the report (optional)", ur: "Report par naam (zaroori nahi)" },
  namePlace: { en: "e.g. the patient's name", ur: "masalan mareez ka naam" },
  includePhotos: { en: "Include the four pictures with the lines", ur: "Chaaron tasveerein lakeeron ke saath shamil karein" },
  includeHint: {
    en: "The pictures are put into the PDF file on this device. Leave this off if you do not want the file to hold a photo of the person.",
    ur: "Tasveerein is device par PDF file mein daali jati hain. Agar file mein shakhs ki tasveer nahi chahiye to isay band rakhein.",
  },
  languageLabel: { en: "Report language", ur: "Report ki zaban" },
  download: { en: "Download PDF", ur: "PDF download karein" },
  share: { en: "Share (WhatsApp…)", ur: "Share karein (WhatsApp…)" },
  making: { en: "Making the PDF…", ur: "PDF ban rahi hai…" },
  done: { en: "The PDF was made on this device.", ur: "PDF isi device par bani." },
  partial: { en: "Some pictures could not be added on this phone. Open this report in Chrome or Safari and try once more.", ur: "Is phone par kuch tasveerein shamil nahi ho sakin. Report Chrome ya Safari mein khol kar dobara koshish karein." },
  failed: { en: "The PDF could not be made. Try again, or use Print.", ur: "PDF nahi ban saki. Dobara koshish karein, ya Print istemal karein." },
} satisfies Record<string, Bi | Bi[]>;
