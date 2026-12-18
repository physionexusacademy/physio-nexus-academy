/**
 * The HealthaCon showcase ("RehabVerse Home"): three DEMO patients, their conversations, the therapist's board and the day's programme.
 * Everything here is invented for the demo and the page says so. Nothing is read from or written to the RehabVerse study or its database.
 * Fixed rules of the showcase: the AI only assists (organises the history, explains the exercises, structures the feedback); the physiotherapist makes the
 * diagnosis, writes the programme and releases the next day.
 */
export type Bi = { en: string; ru: string };
export type PersonaId = "aisha" | "nazia" | "rehman";

export type Exercise = { id: string; sets: number; reps?: number; hold?: number; camera?: boolean; note?: Bi };
export type Persona = {
  id: PersonaId;
  name: string; age: number; emoji: string; accent: string;
  tag: Bi; story: Bi; barrier: Bi;
  /** the assistant's intake: question, then the patient's own words (as typed) */
  chat: { q: Bi; a: string }[];
  /** the AI-organised history the therapist receives */
  brief: { safety: Bi; story: Bi[]; ask: Bi[]; mentioned: Bi };
  /** the therapist's own entries (typed by the physiotherapist, never by the AI) */
  therapist: { impression: Bi; goals: Bi[]; precautions: Bi };
  day: { n: number; title: Bi; exercises: Exercise[] };
  feedback: { words: string; pain: [number, number, number]; difficulty: number; done: string; structured: Bi[] };
  warning: Bi;
};

export const PERSONAS: Record<PersonaId, Persona> = {
  aisha: {
    id: "aisha", name: "Aisha", age: 29, emoji: "🤱", accent: "#ec4899",
    tag: { en: "After delivery (8 weeks)", ru: "Delivery ke baad (8 hafte)" },
    story: { en: "Back pain and a weak tummy since the baby. Cannot leave the house to attend a clinic every day.", ru: "Bachay ke baad kamar dard aur pet ki kamzori. Roz clinic jaane ke liye ghar se nikalna mumkin nahi." },
    barrier: { en: "Looks after a newborn and an elder child; family does not allow daily travel.", ru: "Naya paida hua bacha aur bara bacha; ghar walay roz safar ki ijazat nahi dete." },
    chat: [
      { q: { en: "Assalam o alaikum Aisha. I am the RehabVerse assistant. I help your physiotherapist get to know you. Where does it bother you?", ru: "Assalam o alaikum Aisha. Main RehabVerse assistant hoon. Main aap ke physiotherapist ko aap ke bare mein bataane mein madad karti hoon. Takleef kahan hai?" }, a: "Delivery ke baad se kamar ke neeche dard hai aur pet bilkul dheela lagta hai." },
      { q: { en: "How long, and what makes it worse or better?", ru: "Kitne arse se, aur kis se barhta ya kam hota hai?" }, a: "8 hafte ho gaye. Bachay ko utha ke jhuknay se barhta hai, let ke aaram aata hai." },
      { q: { en: "Pain now, out of 10? And was it a normal delivery or a caesarean?", ru: "Abhi dard 10 mein se kitna? Delivery normal thi ya caesarean?" }, a: "Dard 5 hai. Caesarean tha, doctor ne ab exercise ki ijazat de di hai." },
      { q: { en: "Any leaking when you cough, a bulge or heaviness down below, or heavy bleeding?", ru: "Khansne par peshab nikalna, neeche bhaari pan ya ubhaar, ya zyada bleeding?" }, a: "Khansne par thora peshab nikal jata hai. Bleeding nahi hai." },
      { q: { en: "Fever, a swollen or hot calf, chest pain or breathlessness?", ru: "Bukhar, soojhi ya garam pindli, seene mein dard ya saans phoolna?" }, a: "Nahi, ye sab nahi." },
    ],
    brief: {
      safety: { en: "No red flag ticked. Leaking on coughing is mentioned in her own words: worth asking at the first visit.", ru: "Koi red flag tick nahi. Khansne par peshab ka zikr unke apne lafzon mein hai: pehli visit par poochna chahiye." },
      story: [
        { en: "29 years old, 8 weeks after a caesarean; the doctor has allowed exercise.", ru: "29 saal, caesarean ke 8 hafte baad; doctor ne exercise ki ijazat di hai." },
        { en: "Low back pain 5/10; worse lifting and bending to the baby, eased lying down.", ru: "Kamar ke neeche dard 5/10; bachay ko uthaane aur jhuknay se barhta hai, lait kar kam hota hai." },
        { en: "Own words: “pet bilkul dheela lagta hai”.", ru: "Apne lafz: “pet bilkul dheela lagta hai”." },
      ],
      ask: [
        { en: "Ask about the leaking: how often, any pad needed?", ru: "Peshab nikalne ke bare mein poochein: kitni baar, pad ki zaroorat?" },
        { en: "Check the caesarean scar and the gap in the tummy muscles.", ru: "Caesarean ke zakhm aur pet ke muscles ke gap ka muaina karein." },
      ],
      mentioned: { en: "Caesarean delivery 8 weeks ago", ru: "8 hafte pehle caesarean delivery" },
    },
    therapist: {
      impression: { en: "Post-caesarean low back pain with weak deep core and pelvic floor. Cleared to exercise by the obstetrician.", ru: "Caesarean ke baad kamar dard, gehre core aur pelvic floor ki kamzori. Obstetrician ne exercise ki ijazat di hai." },
      goals: [{ en: "Lift and carry the baby without pain", ru: "Bachay ko bina dard uthaana" }, { en: "Control the leaking on coughing", ru: "Khansne par peshab par qaabu" }],
      precautions: { en: "Stop with bleeding, scar pain, or a bulge down below.", ru: "Bleeding, zakhm mein dard, ya neeche ubhaar ho to ruk jayein." },
    },
    day: { n: 3, title: { en: "Breathing, pelvic floor, gentle core", ru: "Saans, pelvic floor, halka core" }, exercises: [
      { id: "diaphragmatic-breathing", sets: 2, reps: 8 }, { id: "pelvic-floor-lying", sets: 2, reps: 8, hold: 5 }, { id: "pelvic-tilt", sets: 2, reps: 10 }, { id: "glute-bridge", sets: 2, reps: 8, camera: true },
    ] },
    feedback: { words: "Aaj pet thora tight laga, bridge mein kamar mein halka khichaao tha, baki theek. Bachi ne beech mein rula diya to ek set chhoot gaya.", pain: [5, 4, 3], difficulty: 5, done: "Kuch (3 mein se 4)", structured: [
      { en: "Did most exercises; one set missed because the baby woke.", ru: "Zyada tar exercises ki; ek set bachi ke jaagne par chhoot gaya." },
      { en: "Mild pulling in the low back during the bridge.", ru: "Bridge mein kamar mein halka khichaao." },
      { en: "Pain went down 5 → 4 → 3 across the session.", ru: "Dard session mein 5 → 4 → 3 hua." },
    ] },
    warning: { en: "“Ek taraf bahut tez dard aur pindli garam hai.”", ru: "“Ek taraf bahut tez dard aur pindli garam hai.”" },
  },
  nazia: {
    id: "nazia", name: "Nazia", age: 31, emoji: "🤰", accent: "#8b5cf6",
    tag: { en: "Preparing for pregnancy", ru: "Pregnancy ki tayyari" },
    story: { en: "Planning a pregnancy; low back and pelvic weakness from years of housework. No women's physio near her.", ru: "Pregnancy ki planning; ghar ke kaam se kamar aur pelvic kamzori. Qareeb koi female physio nahi." },
    barrier: { en: "Small town: the nearest women's physiotherapist is hours away.", ru: "Chhota shehar: sab se qareebi female physiotherapist kai ghantay door." },
    chat: [
      { q: { en: "Assalam o alaikum Nazia. I am the RehabVerse assistant. What would you like help with?", ru: "Assalam o alaikum Nazia. Main RehabVerse assistant hoon. Aap ko kis cheez mein madad chahiye?" }, a: "Hum pregnancy plan kar rahe hain. Kamar mein aksar dard rehta hai aur pelvic area kamzor lagta hai." },
      { q: { en: "How long has the back pain been there, and what is your day like?", ru: "Kamar dard kitne arse se, aur aap ka din kaisa guzarta hai?" }, a: "2 saal se. Poora din jhuk ke ghar ka kaam, kapre dhona, jhaaroo." },
      { q: { en: "Pain now, out of 10? Any pelvic pain or pain with sitting?", ru: "Abhi dard 10 mein se kitna? Pelvic area mein dard ya baithne mein?" }, a: "Dard 4 hai. Zyada der baithne par kulhe mein dard hota hai." },
      { q: { en: "Any numbness down the legs, weakness, or problems passing urine?", ru: "Taangon mein sunn pan, kamzori, ya peshab ka masla?" }, a: "Nahi." },
      { q: { en: "Are you pregnant now? Any medical conditions?", ru: "Kya abhi pregnant hain? Koi bimari?" }, a: "Abhi nahi. Sirf thori anemia hai." },
    ],
    brief: {
      safety: { en: "No red flag ticked. Not pregnant now.", ru: "Koi red flag tick nahi. Abhi pregnant nahi." },
      story: [
        { en: "31 years old, planning a pregnancy; low back pain 4/10 for 2 years.", ru: "31 saal, pregnancy ki planning; kamar dard 4/10, 2 saal se." },
        { en: "Worse with long periods of bending for housework and long sitting (hip pain).", ru: "Ghar ke kaam mein der tak jhuknay aur der baithne se barhta hai (kulhe mein dard)." },
        { en: "Own words: “pelvic area kamzor lagta hai”.", ru: "Apne lafz: “pelvic area kamzor lagta hai”." },
      ],
      ask: [{ en: "Check hip and spine movement and core strength.", ru: "Kulhe aur reerh ki harkat aur core ki quwwat dekhein." }, { en: "Mentions mild anaemia: ask about her latest tests.", ru: "Halki anemia ka zikr: taaza tests ke bare mein poochein." }],
      mentioned: { en: "Mild anaemia", ru: "Halki anemia" },
    },
    therapist: {
      impression: { en: "Mechanical low back pain with weak core and glutes; build strength before pregnancy.", ru: "Mechanical kamar dard, core aur glutes kamzor; pregnancy se pehle quwwat banana." },
      goals: [{ en: "Do housework without back pain", ru: "Ghar ka kaam bina dard" }, { en: "Build a strong core and pelvic floor before pregnancy", ru: "Pregnancy se pehle mazboot core aur pelvic floor" }],
      precautions: { en: "Re-plan the programme as soon as pregnancy is confirmed.", ru: "Pregnancy confirm hote hi programme dobara tay hoga." },
    },
    day: { n: 5, title: { en: "Spine mobility and core control", ru: "Reerh ki harkat aur core control" }, exercises: [
      { id: "diaphragmatic-breathing", sets: 2, reps: 8 }, { id: "cat-camel", sets: 2, reps: 10, camera: true }, { id: "pelvic-floor-sitting", sets: 2, reps: 8, hold: 5 }, { id: "bird-dog", sets: 2, reps: 6, camera: true },
    ] },
    feedback: { words: "Cat-camel bohat acha laga. Bird-dog mein balance nahi bana, thora hil gayi. Dard kam hai.", pain: [4, 3, 2], difficulty: 6, done: "Sab", structured: [
      { en: "Completed all exercises.", ru: "Tamam exercises ki." },
      { en: "Balance was difficult in bird-dog.", ru: "Bird-dog mein balance mushkil tha." },
      { en: "Pain went down 4 → 3 → 2.", ru: "Dard 4 → 3 → 2 hua." },
    ] },
    warning: { en: "“Mujhe period late hai aur neeche pet mein tez dard hai.”", ru: "“Mujhe period late hai aur neeche pet mein tez dard hai.”" },
  },
  rehman: {
    id: "rehman", name: "Abdul Rehman", age: 58, emoji: "🧓", accent: "#0db3aa",
    tag: { en: "After a stroke (3 months)", ru: "Stroke ke baad (3 mahine)" },
    story: { en: "Left-side weakness after a stroke. The family cannot afford daily clinic visits or home physio.", ru: "Stroke ke baad bayen taraf kamzori. Ghar walay roz clinic ya home physio ka kharcha nahi utha sakte." },
    barrier: { en: "Daily travel and home visits cost more than the family can pay.", ru: "Roz ka safar aur home visit khandan ki ustaat se zyada mehnga." },
    chat: [
      { q: { en: "Assalam o alaikum. I am the RehabVerse assistant. Who is helping you today?", ru: "Assalam o alaikum. Main RehabVerse assistant hoon. Aaj aap ki madad kaun kar raha hai?" }, a: "Beta Usman saath hai. Abba ka bayan haath aur taang kamzor hai stroke ke baad." },
      { q: { en: "When was the stroke, and can he stand or walk?", ru: "Stroke kab hua, aur kya woh khare ho ya chal sakte hain?" }, a: "3 mahine pehle. Sahare se khare hote hain, chaar qadam chal lete hain." },
      { q: { en: "Any new weakness, trouble speaking, severe headache, chest pain, or a fall recently?", ru: "Nayi kamzori, bolne mein dikkat, shadeed sar dard, seene mein dard, ya haal mein gira hain?" }, a: "Nahi, pichle hafte thora dizzy hue the lekin ab theek hain." },
      { q: { en: "Medicines, and does his blood pressure stay controlled?", ru: "Dawaiyan, aur kya blood pressure qaabu mein rehta hai?" }, a: "BP aur blood thinner ki goli lete hain." },
    ],
    brief: {
      safety: { en: "Dizziness last week mentioned in the family’s own words: the physiotherapist should confirm before starting. Blood thinner mentioned.", ru: "Pichle hafte chakkar ka zikr khandan ke apne lafzon mein hai: shuru se pehle physiotherapist tasdeeq karein. Blood thinner ka zikr." },
      story: [
        { en: "58 years old, 3 months after a stroke with left-sided weakness.", ru: "58 saal, stroke ke 3 mahine baad, bayen taraf kamzori." },
        { en: "Stands with support and walks a few steps. Son helps at home.", ru: "Sahare se khare hote hain aur chand qadam chalte hain. Beta ghar par madad karta hai." },
        { en: "Own words: “pichle hafte thora dizzy hue the”.", ru: "Apne lafz: “pichle hafte thora dizzy hue the”." },
      ],
      ask: [{ en: "Check blood pressure and recent dizziness before starting.", ru: "Shuru se pehle BP aur haal ke chakkar ki jaanch karein." }, { en: "Check falls risk and what support the son can give.", ru: "Girne ka khatra aur beta kitni madad de sakta hai, dekhein." }],
      mentioned: { en: "Blood thinner, blood pressure medicine", ru: "Blood thinner, BP ki dawai" },
    },
    therapist: {
      impression: { en: "Subacute stroke, left hemiparesis; goal is safe standing, weight shift and hand use. A family member must be present.", ru: "Stroke ke baad bayen taraf kamzori; maqsad mehfooz khare hona, wazan ki muntaqili aur haath ka istemal. Ghar ka koi fard saath hona zaroori." },
      goals: [{ en: "Stand up from a chair with less help", ru: "Kursi se kam madad se uthna" }, { en: "Use the left hand to hold a cup", ru: "Bayen haath se cup pakarna" }],
      precautions: { en: "Always with a helper beside him. Stop with dizziness, chest pain, or new weakness.", ru: "Hamesha madadgaar saath. Chakkar, seene ka dard, ya nayi kamzori par ruk jayein." },
    },
    day: { n: 4, title: { en: "Sit-to-stand, weight shift, hand grip", ru: "Baith kar khare hona, wazan ki muntaqili, haath ki pakar" }, exercises: [
      { id: "sit-to-stand", sets: 2, reps: 6 }, { id: "standing-weight-shift", sets: 2, reps: 8 }, { id: "supine-marching", sets: 2, reps: 8, camera: true }, { id: "grip-squeeze", sets: 2, reps: 10 },
    ] },
    feedback: { words: "Beta kehta hai abba ne 6 baar uth ke dekha, aakhri baar thora chakkar sa aaya to ruk gaye. Haath ki pakar behtar hai.", pain: [1, 1, 1], difficulty: 7, done: "Kuch (4 mein se 3)", structured: [
      { en: "Completed three of four exercises.", ru: "Chaar mein se teen exercises ki." },
      { en: "A little dizziness on the last stand: he stopped. Needs the therapist’s review.", ru: "Aakhri baar khare hone par thora chakkar: ruk gaye. Therapist ka review zaroori." },
      { en: "Grip feels stronger.", ru: "Haath ki pakar behtar." },
    ] },
    warning: { en: "“Abba ka chehra aik taraf latak gaya aur bolne mein dikkat hai.”", ru: "“Abba ka chehra aik taraf latak gaya aur bolne mein dikkat hai.”" },
  },
};
export const PERSONA_ORDER: PersonaId[] = ["aisha", "nazia", "rehman"];

/** The therapist's board: demo patients, with the reasons for each colour (fixed rules, never a model). */
export type Light = "red" | "amber" | "green";
export type BoardRow = { id: string; name: string; persona?: PersonaId; age: number; area: Bi; day: string; light: Light; done: number; reasons: Bi[]; last: Bi };
export const BOARD: BoardRow[] = [
  { id: "p1", name: "Zainab", age: 36, area: { en: "Pelvic floor, after delivery", ru: "Pelvic floor, delivery ke baad" }, day: "Day 6/14", light: "red", done: 62, reasons: [{ en: "Reported leaking worse, pain 7/10", ru: "Peshab ka nikalna barh gaya, dard 7/10" }, { en: "Programme paused for review", ru: "Programme review ke liye pause" }], last: { en: "2 h ago", ru: "2 ghante pehle" } },
  { id: "rehman", name: "Abdul Rehman", persona: "rehman", age: 58, area: { en: "Stroke, left side", ru: "Stroke, bayen taraf" }, day: "Day 4/21", light: "amber", done: 78, reasons: [{ en: "Dizziness on the last stand", ru: "Aakhri baar khare hone par chakkar" }, { en: "Day 4 feedback waiting for you", ru: "Day 4 ka feedback aap ke intezar mein" }], last: { en: "20 min ago", ru: "20 minute pehle" } },
  { id: "aisha", name: "Aisha", persona: "aisha", age: 29, area: { en: "Low back, after caesarean", ru: "Kamar, caesarean ke baad" }, day: "Day 3/14", light: "amber", done: 86, reasons: [{ en: "Day 3 feedback waiting for you", ru: "Day 3 ka feedback aap ke intezar mein" }], last: { en: "1 h ago", ru: "1 ghanta pehle" } },
  { id: "nazia", name: "Nazia", persona: "nazia", age: 31, area: { en: "Low back, before pregnancy", ru: "Kamar, pregnancy se pehle" }, day: "Day 5/14", light: "green", done: 94, reasons: [{ en: "Pain better 4 → 2; 94% of days done", ru: "Dard behtar 4 → 2; 94% din mukammal" }], last: { en: "Today", ru: "Aaj" } },
  { id: "p5", name: "Mr. Tariq", age: 64, area: { en: "Stroke, right arm", ru: "Stroke, dayan bazu" }, day: "Day 12/21", light: "green", done: 91, reasons: [{ en: "On track", ru: "Theek chal raha hai" }], last: { en: "Today", ru: "Aaj" } },
  { id: "p6", name: "Rubina", age: 41, area: { en: "Neck and shoulder", ru: "Gardan aur kandha" }, day: "Day 8/14", light: "amber", done: 55, reasons: [{ en: "No activity for 5 days", ru: "5 din se koi activity nahi" }], last: { en: "5 days ago", ru: "5 din pehle" } },
  { id: "p7", name: "Sadia", age: 27, area: { en: "Pregnancy back pain (2nd trimester)", ru: "Pregnancy mein kamar dard (2nd trimester)" }, day: "Day 9/14", light: "green", done: 88, reasons: [{ en: "On track", ru: "Theek chal rahi hain" }], last: { en: "Yesterday", ru: "Kal" } },
  { id: "p8", name: "Hajra", age: 52, area: { en: "Knee, after surgery", ru: "Ghutna, surgery ke baad" }, day: "Day 2/14", light: "green", done: 100, reasons: [{ en: "Just started", ru: "Abhi shuru kiya" }], last: { en: "Today", ru: "Aaj" } },
];

/** Warning signs that need a physiotherapist or doctor now, shown before the coach answers (added to the site-wide rules in coach-safety). */
export const WOMENS_FLAGS: { test: RegExp; msg: Bi }[] = [
  { test: /\b(calf|pindli)\b.*\b(hot|warm|swollen|garam|sooj|soojh)\b|\b(hot|swollen|garam|sooj)\b.*\b(calf|pindli)\b/i, msg: { en: "A hot, swollen or painful calf after delivery or surgery can be a blood clot. Please stop exercising and get medical care today.", ru: "Delivery ya surgery ke baad pindli ka garam, soojha hua ya dard wala hona blood clot ho sakta hai. Exercise rok dein aur aaj hi medical madad lein." } },
  { test: /\b(bleed|bleeding|blood|khoon)\b/i, msg: { en: "Bleeding needs a doctor today. Please stop exercising and contact your doctor or the clinic.", ru: "Bleeding mein aaj hi doctor se milna zaroori hai. Exercise rok dein aur doctor ya clinic se rabta karein." } },
  { test: /\b(bulge|heaviness|dragging|ubhaar|bhari pan|bhaari pan)\b/i, msg: { en: "A bulge or heaviness down below should be checked by your physiotherapist or doctor before more exercise.", ru: "Neeche ubhaar ya bhaari pan ho to mazeed exercise se pehle physiotherapist ya doctor se check karwayein." } },
  { test: /\b(severe headache|blurred vision|vision|swelling face|face swelling|sooj)\b.*\b(pregnan|baby|bachay)\b|\b(pregnan|baby|bachay)\b.*\b(severe headache|blurred vision|swelling)\b/i, msg: { en: "A severe headache, blurred vision or sudden swelling in pregnancy can be serious. Please contact your doctor now.", ru: "Pregnancy mein shadeed sar dard, dhundla nazar aana ya achanak sooj serious ho sakti hai. Abhi doctor se rabta karein." } },
  { test: /\b(period late|late period|missed period|period late hai)\b.*\b(pain|dard)\b|\b(pain|dard)\b.*\b(period late)\b/i, msg: { en: "Pain with a missed period needs a doctor today. Please stop and contact her.", ru: "Period late ke saath dard mein aaj hi doctor se milna zaroori hai. Ruk jayein aur rabta karein." } },
  { test: /\b(face|chehra)\b.*\b(droop|latak|tedha)\b|\b(slurred|bolne mein dikkat|speech)\b/i, msg: { en: "Face drooping or trouble speaking can be a new stroke. Call emergency services (1122 in much of Pakistan) now.", ru: "Chehra latakna ya bolne mein dikkat naya stroke ho sakta hai. Foran emergency (1122) ko call karein." } },
];
