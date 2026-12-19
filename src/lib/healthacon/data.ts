/**
 * The HealthaCon showcase ("RehabVerse Home"): three DEMO patients, their conversations, the therapist's board and the day's programme.
 * Everything here is invented for the demo and the page says so. Nothing is read from or written to the RehabVerse study or its database.
 * Fixed rules of the showcase: the AI only assists (organises the history, explains the exercises, structures the feedback); the physiotherapist makes the
 * diagnosis, writes the programme and releases the next day.
 */
export type Bi = { en: string; ru: string };
export type PersonaId = "aisha" | "nazia" | "samina";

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
        { en: "Ask gently, in private, about bladder control at the first visit.", ru: "Pehli visit par akeli mein narmi se peshab ke control ke bare mein poochein." },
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
      { id: "diaphragmatic-breathing", sets: 2, reps: 8 }, { id: "kegel-side-lying", sets: 2, reps: 8, hold: 5 }, { id: "pelvic-tilt", sets: 2, reps: 10 }, { id: "pelvic-floor-bridge", sets: 2, reps: 8, camera: true },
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
      { id: "diaphragmatic-breathing", sets: 2, reps: 8 }, { id: "cat-camel", sets: 2, reps: 10, camera: true }, { id: "kegel-standing", sets: 2, reps: 8, hold: 5 }, { id: "bird-dog", sets: 2, reps: 6, camera: true },
    ] },
    feedback: { words: "Cat-camel bohat acha laga. Bird-dog mein balance nahi bana, thora hil gayi. Dard kam hai.", pain: [4, 3, 2], difficulty: 6, done: "Sab", structured: [
      { en: "Completed all exercises.", ru: "Tamam exercises ki." },
      { en: "Balance was difficult in bird-dog.", ru: "Bird-dog mein balance mushkil tha." },
      { en: "Pain went down 4 → 3 → 2.", ru: "Dard 4 → 3 → 2 hua." },
    ] },
    warning: { en: "“Mujhe period late hai aur neeche pet mein tez dard hai.”", ru: "“Mujhe period late hai aur neeche pet mein tez dard hai.”" },
  },
  samina: {
    id: "samina", name: "Samina", age: 38, emoji: "👩‍👧‍👦", accent: "#0db3aa",
    tag: { en: "Leaking urine (mother of three)", ru: "Peshab nikalna (teen bachon ki ammi)" },
    story: { en: "Urine leaks when she coughs, laughs or lifts. She feels shy to tell anyone and there is no women's physio in her town.", ru: "Khansne, hansne ya wazan uthaane par peshab nikal jata hai. Kisi ko batane mein sharm aati hai aur shehar mein female physio nahi." },
    barrier: { en: "Shame, and no female therapist nearby. At home she can ask privately.", ru: "Sharm, aur qareeb female therapist nahi. Ghar par woh akeli mein pooch sakti hain." },
    chat: [
      { q: { en: "Assalam o alaikum Samina. I am the RehabVerse assistant. Everything you tell me goes only to your physiotherapist. What is bothering you?", ru: "Assalam o alaikum Samina. Main RehabVerse assistant hoon. Jo aap batayengi sirf aap ki physiotherapist ko jayega. Kya takleef hai?" }, a: "Khansne ya hansne par peshab nikal jata hai. Bohat sharam aati hai." },
      { q: { en: "Since when, and how many children? Was there any difficult delivery?", ru: "Kab se, aur kitne bachay hain? Koi mushkil delivery hui?" }, a: "3 saal se. Teen bachay hain, aakhri delivery 4 saal pehle thi." },
      { q: { en: "You can answer in private and skip anything you prefer to tell the therapist yourself. Any burning when passing urine, blood in the urine, or a bulge down below?", ru: "Aap akeli mein jawab dein, aur jo baat khud therapist ko batana chahein wo chhor sakti hain. Peshab mein jalan, peshab mein khoon, ya neeche ubhaar?" }, a: "Jalan nahi hai, khoon nahi hai, ubhaar nahi hai." },
      { q: { en: "Any back pain, fever, or trouble emptying the bladder?", ru: "Kamar dard, bukhar, ya peshab poora na hona?" }, a: "Nahi, bas thori kamar dukhti hai." },
    ],
    brief: {
      safety: { en: "No red flag ticked: no burning, no blood, no bulge, no fever.", ru: "Koi red flag tick nahi: jalan nahi, khoon nahi, ubhaar nahi, bukhar nahi." },
      story: [
        { en: "38 years old, three children; leaks urine on coughing, laughing and lifting for 3 years.", ru: "38 saal, teen bachay; 3 saal se khansne, hansne aur wazan uthaane par peshab nikalta hai." },
        { en: "Mild low back ache.", ru: "Halki kamar dard." },
        { en: "Own words: “bohat sharam aati hai”.", ru: "Apne lafz: “bohat sharam aati hai”." },
      ],
      ask: [{ en: "Ask about fluid intake, constipation and caffeine.", ru: "Pani, qabz aur chai ke bare mein poochein." }, { en: "Assess the pelvic floor (strength and endurance) at the first visit.", ru: "Pehli visit par pelvic floor ki quwwat aur dum dekhein." }],
      mentioned: { en: "Three vaginal deliveries", ru: "Teen normal deliveries" },
    },
    therapist: {
      impression: { en: "Stress urinary incontinence with weak pelvic floor; good chance of improving with a daily pelvic floor programme.", ru: "Stress incontinence, pelvic floor kamzor; roz ke pelvic floor programme se behtari ki achhi umeed." },
      goals: [{ en: "Cough and laugh without leaking", ru: "Khansne aur hansne par peshab na nikle" }, { en: "Feel more in control within 6 weeks", ru: "6 hafton mein behtar control mehsoos karna" }],
      precautions: { en: "Stop and tell the therapist with burning, blood in the urine, bulge or fever.", ru: "Jalan, peshab mein khoon, ubhaar ya bukhar ho to ruk kar therapist ko batayein." },
    },
    day: { n: 4, title: { en: "Squeeze, hold, and the Knack", ru: "Dabana, hold karna, aur The Knack" }, exercises: [
      { id: "diaphragmatic-breathing", sets: 2, reps: 8 }, { id: "kegel-quick-flicks", sets: 2, reps: 10 }, { id: "kegel-hold-and-count", sets: 2, reps: 8, hold: 5 }, { id: "the-knack", sets: 2, reps: 6 },
    ] },
    feedback: { words: "Aaj hold karna aasaan laga. Khansi par ab kam peshab nikla. Teesre set mein thak gayi.", pain: [2, 1, 1], difficulty: 5, done: "Sab", structured: [
      { en: "Completed all exercises.", ru: "Tamam exercises ki." },
      { en: "Less leaking on coughing today; tired in the third set.", ru: "Aaj khansi par kam peshab nikla; teesre set mein thakan." },
      { en: "Back ache went down 2 → 1 → 1.", ru: "Kamar dard 2 → 1 → 1 hua." },
    ] },
    warning: { en: "“Peshab mein jalan hai aur khoon aaya hai.”", ru: "“Peshab mein jalan hai aur khoon aaya hai.”" },
  },
};
export const PERSONA_ORDER: PersonaId[] = ["aisha", "nazia", "samina"];

/** The therapist's board: demo patients, with the reasons for each colour (fixed rules, never a model). */
export type Light = "red" | "amber" | "green";
export type BoardRow = { id: string; name: string; persona?: PersonaId; age: number; area: Bi; day: string; light: Light; done: number; reasons: Bi[]; last: Bi };
export const BOARD: BoardRow[] = [
  { id: "p1", name: "Zainab", age: 36, area: { en: "Pelvic floor, after delivery", ru: "Pelvic floor, delivery ke baad" }, day: "Day 6/14", light: "red", done: 62, reasons: [{ en: "Reported leaking worse, pain 7/10", ru: "Peshab ka nikalna barh gaya, dard 7/10" }, { en: "Programme paused for review", ru: "Programme review ke liye pause" }], last: { en: "2 h ago", ru: "2 ghante pehle" } },
  { id: "samina", name: "Samina", persona: "samina", age: 38, area: { en: "Leaking urine, 3 children", ru: "Peshab nikalna, 3 bachay" }, day: "Day 4/21", light: "amber", done: 78, reasons: [{ en: "Day 4 feedback waiting for you", ru: "Day 4 ka feedback aap ke intezar mein" }, { en: "Less leaking reported", ru: "Peshab kam nikalna bataya" }], last: { en: "20 min ago", ru: "20 minute pehle" } },
  { id: "aisha", name: "Aisha", persona: "aisha", age: 29, area: { en: "Low back, after caesarean", ru: "Kamar, caesarean ke baad" }, day: "Day 3/14", light: "amber", done: 86, reasons: [{ en: "Day 3 feedback waiting for you", ru: "Day 3 ka feedback aap ke intezar mein" }], last: { en: "1 h ago", ru: "1 ghanta pehle" } },
  { id: "nazia", name: "Nazia", persona: "nazia", age: 31, area: { en: "Low back, before pregnancy", ru: "Kamar, pregnancy se pehle" }, day: "Day 5/14", light: "green", done: 94, reasons: [{ en: "Pain better 4 → 2; 94% of days done", ru: "Dard behtar 4 → 2; 94% din mukammal" }], last: { en: "Today", ru: "Aaj" } },
  { id: "p5", name: "Farah", age: 44, area: { en: "Pelvic floor, after menopause", ru: "Pelvic floor, menopause ke baad" }, day: "Day 12/21", light: "green", done: 91, reasons: [{ en: "On track", ru: "Theek chal rahi hain" }], last: { en: "Today", ru: "Aaj" } },
  { id: "p6", name: "Rubina", age: 41, area: { en: "Neck and shoulder", ru: "Gardan aur kandha" }, day: "Day 8/14", light: "amber", done: 55, reasons: [{ en: "No activity for 5 days", ru: "5 din se koi activity nahi" }], last: { en: "5 days ago", ru: "5 din pehle" } },
  { id: "p7", name: "Sadia", age: 27, area: { en: "Pregnancy back pain (2nd trimester)", ru: "Pregnancy mein kamar dard (2nd trimester)" }, day: "Day 9/14", light: "green", done: 88, reasons: [{ en: "On track", ru: "Theek chal rahi hain" }], last: { en: "Yesterday", ru: "Kal" } },
  { id: "p9", name: "Rukhsana", age: 47, area: { en: "After hysterectomy (5 weeks)", ru: "Hysterectomy ke baad (5 hafte)" }, day: "Day 5/14", light: "amber", done: 70, reasons: [{ en: "Waiting for her surgeon's clearance before core work", ru: "Core exercise se pehle surgeon ki ijazat ka intezar" }], last: { en: "Yesterday", ru: "Kal" } },
  { id: "p8", name: "Hajra", age: 33, area: { en: "Pelvic girdle pain, 3rd trimester", ru: "Pelvic girdle dard, 3rd trimester" }, day: "Day 2/14", light: "green", done: 100, reasons: [{ en: "Just started", ru: "Abhi shuru kiya" }], last: { en: "Today", ru: "Aaj" } },
];

/** Warning signs that need a physiotherapist or doctor now, shown before the coach answers (added to the site-wide rules in coach-safety). */
export const WOMENS_FLAGS: { test: RegExp; msg: Bi }[] = [
  { test: /\b(calf|pindli)\b.*\b(hot|warm|swollen|garam|sooj|soojh)\b|\b(hot|swollen|garam|sooj)\b.*\b(calf|pindli)\b/i, msg: { en: "A hot, swollen or painful calf after delivery or surgery can be a blood clot. Please stop exercising and get medical care today.", ru: "Delivery ya surgery ke baad pindli ka garam, soojha hua ya dard wala hona blood clot ho sakta hai. Exercise rok dein aur aaj hi medical madad lein." } },
  { test: /\b(bleed|bleeding|blood|khoon)\b/i, msg: { en: "Bleeding needs a doctor today. Please stop exercising and contact your doctor or the clinic.", ru: "Bleeding mein aaj hi doctor se milna zaroori hai. Exercise rok dein aur doctor ya clinic se rabta karein." } },
  { test: /\b(bulge|heaviness|dragging|ubhaar|bhari pan|bhaari pan)\b/i, msg: { en: "A bulge or heaviness down below should be checked by your physiotherapist or doctor before more exercise.", ru: "Neeche ubhaar ya bhaari pan ho to mazeed exercise se pehle physiotherapist ya doctor se check karwayein." } },
  { test: /\b(severe headache|blurred vision|vision|swelling face|face swelling|sooj)\b.*\b(pregnan|baby|bachay)\b|\b(pregnan|baby|bachay)\b.*\b(severe headache|blurred vision|swelling)\b/i, msg: { en: "A severe headache, blurred vision or sudden swelling in pregnancy can be serious. Please contact your doctor now.", ru: "Pregnancy mein shadeed sar dard, dhundla nazar aana ya achanak sooj serious ho sakti hai. Abhi doctor se rabta karein." } },
  { test: /\b(period late|late period|missed period|period late hai)\b.*\b(pain|dard)\b|\b(pain|dard)\b.*\b(period late)\b/i, msg: { en: "Pain with a missed period needs a doctor today. Please stop and contact her.", ru: "Period late ke saath dard mein aaj hi doctor se milna zaroori hai. Ruk jayein aur rabta karein." } },
  { test: /(burning|jalan).*(urine|peshab)|(urine|peshab).*(blood|khoon)|(blood|khoon).*(urine|peshab)/i, msg: { en: "Burning or blood with urine can be an infection or something else that needs a doctor. Please stop and contact your doctor today.", ru: "Peshab mein jalan ya khoon infection ya koi aur masla ho sakta hai. Ruk jayein aur aaj hi doctor se rabta karein." } },
];
