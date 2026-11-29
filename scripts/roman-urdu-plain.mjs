/**
 * Plain spoken Roman Urdu for PNA Teacher lessons.
 *
 * The owner's rule: Roman Urdu is the everyday English-Urdu mix that students and patients speak ("Har lung pleura ki double layer mein
 * wrapped hota hai"), not bookish Urdu ("Har phephra pleura ki dohri teh mein lipta hai"). Medical and common words stay in English.
 *
 * PLAIN_RULES maps heavy words and phrases to the plain form (longest phrases first). Each pattern is matched as whole words, any case;
 * the first letter keeps its case. Only words that never occur in the English text are listed, so a rule can never change English.
 *
 *   node scripts/roman-urdu-plain.mjs           rewrite the lesson sources in place
 *   node scripts/roman-urdu-plain.mjs --check   list heavy words still in lesson sources (exit 1 if any); validate:teacher runs this too
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const PLAIN_RULES = [
  ["umeed ke mutabiq", "expected"],
  ["ghair-mustahkam", "unstable"],
  ["ghair mustahkam", "unstable"],
  ["bina rukawat", "bina kisi limitation"],
  ["rukawat ke saath", "limitation ke saath"],
  ["mutasir kar", "affect kar"],
  ["mutasir hota", "affect hota"],
  ["mutasir hoti", "affect hoti"],
  ["mutasir hote", "affect hote"],
  ["mutasir ho", "affect ho"],
  ["harkat kar", "move kar"],
  ["tabdeeli kar", "change kar"],
  ["tasdeeq kar", "confirm kar"],
  ["tasdeeq ho", "confirm ho"],
  ["intikhab kar", "select kar"],
  ["tajweez kar", "suggest kar"],
  ["sifarish kar", "recommend kar"],
  ["nigrani kar", "monitor kar"],
  ["tashkhees kar", "diagnose kar"],
  ["ke zariye", "ke through"],
  // phrases first
  ["chhaati ki deewar", "chest wall"],
  ["chhaati ki satah", "chest surface"],
  ["chhati ki deewar", "chest wall"],
  ["dohri teh", "double layer"],
  ["patli teh", "thin layer"],
  ["ki satah par", "level par"],
  ["ki satah", "ka level"],
  ["ke mutabiq", "ke hisaab se"],
  ["kay mutabiq", "ke hisaab se"],
  ["ki bunyad par", "ke basis par"],
  ["ki buniyad par", "ke basis par"],
  ["misaal ke taur par", "for example"],
  ["misal ke taur par", "for example"],
  ["qabil-e-qubool", "acceptable"],
  ["qabil-e-qabool", "acceptable"],
  ["qabil-e-yaqeen", "reliable"],
  ["tasdeeq shuda", "confirmed"],
  ["himayat shuda", "supported"],
  ["sabit shuda", "proven"],
  ["istemal shuda", "used"],
  ["tay shuda", "fixed"],
  ["shirkat karne walon", "participants"],
  ["shirkat karne wale", "participants"],
  ["par munhasir hai", "par depend karta hai"],
  ["par munhasir", "par depend"],
  ["par mabni", "par based"],
  ["lambi muddat", "long term"],
  ["taweel muddat", "long term"],
  ["thori muddat", "short time"],
  ["jaiza le kar", "review kar ke"],
  ["jaiza lete", "review karte"],
  ["jaiza lene", "review karne"],
  ["jaiza lein", "review karein"],
  ["jaiza leta", "review karta"],
  ["jaiza leti", "review karti"],
  ["jaiza liya", "review kiya"],
  ["ehtiyat se", "carefully"],
  ["bayan karenge", "explain karenge"],
  ["bayan karein", "explain karein"],
  ["bayan karna", "explain karna"],
  ["bayan karta", "explain karta"],
  ["bayan karti", "explain karti"],
  ["bayan karte", "explain karte"],
  ["bayan kar", "explain kar"],
  ["nazar-andaaz", "ignore"],
  ["nazar-andaz", "ignore"],
  ["nuqta-e-nazar", "point of view"],
  ["qabl-az-waqt", "premature"],
  ["ghair-mamooli", "unusual"],
  ["tareeqa-e-kaar", "method"],
  ["barqarar rakh", "maintain kar"],
  // added 29 Nov 2026 (bookish words found in the Year 1-5 university lectures); "darmiyani" is left alone: it means both "mid" and "moderate"
  ["reedh ki haddi", "spine"], ["reerh ki haddi", "spine"], ["kulhe ke jor", "hip joint"], ["kulhe ka jor", "hip joint"],
  ["darja ba darja", "step by step"], ["marhala-war", "phase-wise"], ["ke muqabale mein", "ke comparison mein"], ["ke muqable mein", "ke comparison mein"],
  ["ek tihai", "one-third"], ["do tihai", "two-thirds"], ["ek chauthai", "one-quarter"], ["teen chauthai", "three-quarters"],
  ["gumrah kun", "misleading"], ["pas-e-manzar", "background"], ["hikmat-e-amliyan", "strategies"], ["hikmat-e-amli", "strategy"],
  ["sang-e-meel", "milestone"], ["be-harkati", "immobility"], ["be-sabaati", "instability"], ["nafsiyati-samaji", "psychosocial"],
  ["pur-sukoon", "calm"], ["ba-maqsad", "meaningful"], ["makhsoos dukhan", "specific tenderness"], ["daurne walon", "runners"],
  ["daurne wale", "runner"], ["dono jins", "male aur female dono"], ["ghiza ki kami", "malnutrition"], ["pehluon par", "sides par"], ["pehlu par", "side par"], ["pehlu ki taraf", "side ki taraf"], ["pehlu ki movement", "side ki movement"], ["ki faraham", "ki supply"],
  // single words
  ["dono phephre", "dono lungs"], ["phephron", "lungs"], ["phephre", "lung"], ["phephra", "lung"], ["phephde", "lungs"], ["phephda", "lung"],
  ["chhaati", "chest"], ["chhati", "chest"], ["seene", "chest"], ["seena", "chest"],
  ["deewarein", "walls"], ["deewar", "wall"], ["satah", "surface"],
  ["maaye", "fluid"], ["maaya", "fluid"], ["tehon", "layers"], ["teh", "layer"], ["dohri", "double"],
  ["taqreeban", "around"], ["takreeban", "around"], ["takriban", "around"],
  ["tabdeeliyon", "changes"], ["tabdeeliyan", "changes"], ["tabdeeli", "change"],
  ["harkaton", "movements"], ["harkaat", "movements"], ["harkat", "movement"],
  ["mukhtalif", "different"], ["saboot", "evidence"], ["mutabiq", "hisaab se"], ["shadeed", "severe"],
  ["alamaat", "symptoms"], ["alamat", "sign"], ["munasib", "sahi"], ["hifazati", "protective"], ["hifazat", "protection"],
  ["pindli", "calf"], ["tarteeb", "order"], ["tartib", "order"], ["raftaar", "speed"], ["raftar", "speed"], ["imkaan", "chance"],
  ["maqasid", "goals"], ["maqsad", "goal"], ["ehtiyatein", "precautions"], ["ehtiyat", "caution"], ["mazeed", "aur"],
  ["razamandi", "consent"], ["shirkat", "participation"],
  ["musalsal", "lagataar"], ["jild", "skin"], ["hamila", "pregnant"], ["hamal", "pregnancy"],
  ["imaandari", "honesty"], ["imaandar", "honest"], ["nigrani", "monitoring"], ["munhasir", "dependent"],
  ["tashkhees", "diagnosis"], ["jaiza", "review"], ["muddat", "duration"], ["miqdar", "amount"],
  ["tasdeeq", "confirmation"], ["intikhab", "choice"], ["nizaam", "system"], ["nizam", "system"], ["qubool", "accept"],
  ["bunyadi", "basic"], ["buniyad", "foundation"], ["bunyad", "foundation"], ["dhanche", "structure"], ["dhancha", "structure"],
  ["ikhtiyari", "voluntary"], ["iradi", "voluntary"], ["naliyan", "tubes"], ["nali", "tube"], ["phailao", "expansion"],
  ["muaina", "examination"], ["tadaad", "number"], ["mamool", "routine"], ["khalal", "disturbance"], ["waqfa", "break"],
  ["istehkam", "stability"], ["mustahkam", "stable"], ["wusat", "range"],
  ["mustaqil", "permanent"], ["mumkina", "possible"], ["shaya", "published"], ["misaal", "example"], ["misal", "example"],
  ["masalan", "jaise"], ["tafseelat", "details"], ["tafseeli", "detailed"], ["tafseel", "detail"], ["izafe", "increase"],
  ["izafa", "increase"], ["paidaish", "birth"], ["usool", "principle"], ["marammat", "repair"], ["mutasir", "affected"],
  ["wajuhaat", "reasons"], ["wajuhat", "reasons"], ["hidayat", "instructions"], ["khulasa", "summary"], ["haqeeqi", "real"],
  ["wasi", "wide"], ["nadir", "rare"], ["munsifana", "fair"], ["tajziye", "analysis"], ["tajziya", "analysis"],
  ["yaqeeniyat", "certainty"], ["himayat", "support"], ["shiddat", "intensity"], ["tajweez", "suggestion"], ["mauzu", "topic"],
  ["marahil", "stages"], ["marhale", "stage"], ["marhala", "stage"], ["girawat", "drop"], ["bharosemand", "reliable"],
  ["mufaadat", "interests"], ["durusti", "accuracy"], ["rukawatein", "barriers"], ["rukawat", "barrier"],
  ["sifarishat", "recommendations"], ["sifarish", "recommendation"], ["baqaida", "regular"], ["nijiyat", "privacy"],
  ["muhaqqiq", "researcher"], ["mayaari", "standard"], ["mayaar", "standard"], ["mayar", "standard"], ["rujhan", "trend"],
  ["salahiyat", "ability"], ["hadood", "limits"], ["mubham", "vague"], ["asraat", "effects"], ["bradari", "community"],
  ["takrao", "conflict"], ["muqami", "local"], ["maqami", "local"], ["qudrati", "natural"], ["lazmi", "zaroori"],
  ["tasawwur", "concept"], ["musannifon", "authors"], ["musannifi", "authorship"], ["musannif", "author"],
  ["amali", "practical"], ["peshgoi", "prediction"], ["tarjeeh", "priority"], ["mutafiq", "agree"],
  ["mutawaqqa", "expected"], ["mutawaqqe", "expected"], ["mu'assir", "effective"], ["ahmiyat", "importance"],
  ["aaghaz", "start"], ["muqarrar", "fixed"], ["maharat", "skill"], ["manfi", "negative"], ["musbat", "positive"],
  ["shumariyati", "statistical"], ["shumariyat", "statistics"], ["tafseer", "interpretation"], ["itminan", "satisfaction"],
  ["haqaiq", "facts"], ["simt", "direction"], ["mutabadil", "alternative"], ["nuqsandeh", "harmful"], ["sangeen", "serious"],
  ["sehatyabi", "recovery"], ["afraad", "log"], ["mutaliq", "related"], ["fehrist", "list"], ["zehreelay", "toxic"],
  ["intehai", "extreme"], ["muzahimat", "resistance"], ["akhlaqi", "ethical"], ["sozish", "inflammation"],
  ["hassas", "sensitive"], ["gumnaam", "anonymous"], ["takheer", "delay"], ["hamwar", "smooth"], ["munazzam", "organised"],
  ["nazariye", "theory"], ["infiradi", "individual"], ["numaya", "clear"], ["aitemad", "confidence"], ["waqiyaat", "events"],
  ["dastiyab", "available"], ["markooz", "focused"], ["jadeed", "modern"], ["chunindah", "selected"],
  ["shaffafiyat", "transparency"], ["mantiq", "logic"], ["andaruni", "internal"], ["ittefaq", "agreement"],
  ["ittifaq", "agreement"], ["fisad", "percent"],
  ["pehluon", "aspects"], ["pehlu", "aspect"], ["karkardagi", "performance"], ["makhsoos", "specific"], ["dukhan", "tenderness"],
  ["reedh", "spine"], ["reerh", "spine"], ["kulhon", "hips"], ["kulhe", "hip"], ["kulha", "hip"], ["ghizai", "nutritional"], ["ghiza", "diet"],
  ["tawajjoh", "focus"], ["jins", "gender"], ["shuruaati", "early"], ["daira", "scope"], ["maiyar", "standard"], ["asbaab", "causes"],
  ["asbab", "causes"], ["auzaar", "tools"], ["jazb", "absorb"], ["azo", "organs"], ["muzir", "harmful"], ["qalil", "kam"], ["izafi", "extra"],
  ["haftawar", "weekly"], ["ilaaqai", "regional"], ["kunji", "key"], ["mowassar", "effective"], ["jismani", "physical"],
  ["nafsiyati", "psychological"], ["chaurai", "width"], ["pecheedagiyon", "complications"], ["pecheedagiyan", "complications"],
  ["nashonuma", "growth"], ["shamooliyat", "inclusion"], ["tawaqqaat", "expectations"], ["tawaqqo", "expectation"], ["ajza", "components"],
  ["zachgi", "delivery"], ["jarasim", "germs"], ["muntakhib", "selected"], ["taeed", "support"], ["zehni", "mental"],
  ["hassasiyat", "sensitivity"], ["faraham", "provide"], ["rehnuma", "guide"], ["mukhtari", "autonomy"], ["farogh", "promotion"],
  ["markazi", "central"], ["paimaish", "measurement"], ["tajrabaati", "experimental"], ["mashkook", "doubtful"], ["maashi", "economic"],
  ["ikhtilaf", "disagreement"], ["mustanad", "valid"], ["juzwi", "partial"], ["nisbatan", "relatively"], ["mushahida", "observation"],
  ["tarjeehat", "priorities"], ["paishawarana", "professional"], ["muradifaat", "synonyms"], ["laagat", "cost"], ["haiz", "periods"],
];

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const COMPILED = PLAIN_RULES.map(([from, to]) => [new RegExp(`(?<![A-Za-z'-])${escape(from)}(?![A-Za-z'-])`, "gi"), to]);
const keepCase = (match, to) => (match[0] === match[0].toUpperCase() && match[0] !== match[0].toLowerCase() ? to[0].toUpperCase() + to.slice(1) : to);

export function plainRomanUrdu(text) {
  let out = text.replace(/(\d)\s+fisad\b/gi, "$1%");
  for (const [re, to] of COMPILED) out = out.replace(re, (m) => keepCase(m, to));
  return out;
}

export function heavyWords(text) {
  const found = new Set();
  for (const [re] of COMPILED) for (const m of text.matchAll(re)) found.add(m[0].toLowerCase());
  return [...found];
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const LESSON_SOURCE_DIRS = ["src/lib/teacher/lessons", "src/lib/teacher/lessons/authored", "src/components/teacher/widgets"];
/** Roman Urdu of the manual therapy lessons (the file holds only Roman Urdu). */
export const LESSON_SOURCE_FILES = ["src/lib/manual-therapy-urdu-content.ts"];
/** Strings the PNA Teacher speaks from recorded audio (public/voice): rewording them would orphan the recording, so they keep their wording
 *  until they are re-recorded. A string is protected when it contains one of these markers. */
const RECORDED = ["Comparable sign choose aur record karein", "Aam teaching range takreeban"];
const RECORDED_STRING = new RegExp(`"(?:[^"\\\\]|\\\\.)*(?:${RECORDED.map(escape).join("|")})(?:[^"\\\\]|\\\\.)*"`, "g");
const protect = (text, fn) => {
  const kept = [];
  const masked = text.replace(RECORDED_STRING, (m) => `\u0000${kept.push(m) - 1}\u0000`);
  const out = fn(masked);
  return typeof out === "string" ? out.replace(/\u0000(\d+)\u0000/g, (_, n) => kept[+n]) : out;
};

export function lessonSourceFiles() {
  return LESSON_SOURCE_DIRS.flatMap((dir) =>
    fs.readdirSync(path.join(root, dir)).filter((f) => /\.(pna|ts|tsx)$/.test(f)).map((f) => path.join(root, dir, f)),
  ).concat(LESSON_SOURCE_FILES.map((f) => path.join(root, f)));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const check = process.argv.includes("--check");
  let changed = 0;
  const left = [];
  for (const file of lessonSourceFiles()) {
    const text = fs.readFileSync(file, "utf8");
    if (check) {
      const words = protect(text, heavyWords);
      if (words.length) left.push(`${path.relative(root, file)}: ${words.join(", ")}`);
      continue;
    }
    const next = protect(text, plainRomanUrdu);
    if (next !== text) {
      fs.writeFileSync(file, next);
      changed++;
    }
  }
  if (check) {
    if (left.length) {
      console.error(`Heavy Urdu words in Roman Urdu lesson text (use the plain English-Urdu mix; run node scripts/roman-urdu-plain.mjs):\n${left.join("\n")}`);
      process.exit(1);
    }
    console.log("Roman Urdu is plain spoken mix in every lesson source.");
  } else console.log(`Plain Roman Urdu: ${changed} files rewritten.`);
}
