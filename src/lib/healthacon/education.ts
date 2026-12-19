/**
 * Women's health education cards. Plain, gentle, bilingual (English / simple Roman Urdu). Original text, written to be read aloud.
 * NOT yet reviewed by a women's-health physiotherapist or doctor: the page says so until a reviewer signs it off (REVIEWED below).
 * Rules: never ask to count leaks or pads; never diagnose; always send warning signs to a doctor.
 */
export const EDU_REVIEWED = false;

export type EduCard = { id: string; en: { title: string; body: string[] }; ur: { title: string; body: string[] }; goal: "pelvic" | "postnatal" | "hysterectomy" | "all" };

export const EDU_CARDS: EduCard[] = [
  { id: "what-is-pf", goal: "pelvic",
    en: { title: "What is the pelvic floor?", body: ["It is a hammock of muscles at the bottom of your pelvis. It holds the bladder, womb and bowel in place and helps you stay dry.", "Like any muscle, it can get weak or too tight, and it can be trained."] },
    ur: { title: "Pelvic floor kya hai?", body: ["Yeh pelvis ke neeche muscles ka jhoola hai. Yeh pesha ki thaili, bachchedani aur aanton ko apni jagah rakhta hai aur control mein madad karta hai.", "Doosre muscles ki tarah yeh kamzor ya zyada tight ho sakta hai, aur is ki exercise ho sakti hai."] } },
  { id: "common-not-shameful", goal: "pelvic",
    en: { title: "It is common, and nothing to be ashamed of", body: ["Many women have bladder leaks, especially after having children. It is a body problem, not a personal fault.", "Your physiotherapist will never ask you to count leaks or pads. You only tell us what feels better or worse, and you may choose not to say."] },
    ur: { title: "Yeh aam hai, sharminda hone ki baat nahi", body: ["Bohat si khawateen ko, khaas tor par bachchon ke baad, pesha ka control kam ho jata hai. Yeh jism ka masla hai, aap ki ghalti nahi.", "Physiotherapist aap se kabhi leak ya pads ginne ko nahi kahegi. Aap sirf batati hain ke behtar ya kharab lag raha hai, aur na batana chahein to bhi theek hai."] } },
  { id: "squeeze-right", goal: "pelvic",
    en: { title: "How to squeeze the right muscle", body: ["Breathe out gently and lift the muscles you would use to stop passing wind, as if closing and lifting inside. Let go fully afterwards.", "Do not hold your breath, push down, or squeeze your buttocks, thighs or tummy hard. If you are unsure, ask your physiotherapist to check."] },
    ur: { title: "Sahi muscle ko kaise sikodein", body: ["Aahista saans bahar nikalein aur woh muscles upar ki taraf kheinchein jo hawa rokne ke liye istemal hote hain, jaise andar se band hona aur upar uthna. Phir poori tarah dheela chhorein.", "Saans na rokein, neeche zor na lagayein, aur kulhon, raanon ya pait ko zor se na bhinchein. Yaqeen na ho to physiotherapist se check karwayein."] } },
  { id: "daily-habits", goal: "pelvic",
    en: { title: "Habits that help every day", body: ["Do not strain on the toilet: sit, breathe and let it come. Eat fibre and drink water to avoid constipation.", "Use \"the Knack\": squeeze and lift just before you cough, sneeze or lift something."] },
    ur: { title: "Roz ki acchi aadatein", body: ["Toilet par zor na lagayein: baith kar aahista saans lein. Qabz se bachne ke liye ressa wali ghiza khayein aur pani peeyein.", "\"The Knack\" istemal karein: khansne, chheenkne ya kuch uthane se pehle muscles ko sikod kar upar kheinchein."] } },
  { id: "after-delivery", goal: "postnatal",
    en: { title: "After delivery: start gently", body: ["Walking, deep breathing and gentle pelvic floor work can start early if your doctor or midwife agrees.", "Heavy lifting and hard tummy exercises wait until you are cleared. Rest when you can."] },
    ur: { title: "Delivery ke baad: aahista shuru karein", body: ["Agar doctor ya dai ijazat dein to chalna, gehri saans aur halki pelvic floor exercise jaldi shuru ho sakti hai.", "Bhaari cheezein uthana aur pait ki sakht exercise ijazat milne tak rukein. Mauqa mile to aaram karein."] } },
  { id: "hyst-recovery", goal: "hysterectomy",
    en: { title: "Recovering after a hysterectomy", body: ["Your surgeon decides when you may lift, drive and start pelvic exercises. Follow that first.", "Short walks, deep breathing and ankle pumps help circulation. Support your tummy with a pillow when you cough."] },
    ur: { title: "Hysterectomy ke baad sehatyabi", body: ["Kab bojh uthana, gaari chalana aur pelvic exercise shuru karni hai, yeh surgeon tay karta hai. Pehle us ki baat manein.", "Chhoti sair, gehri saans aur ankle pumps se khoon ka dora behtar hota hai. Khansne par pait ko takiye se sahara dein."] } },
  { id: "see-doctor", goal: "all",
    en: { title: "See a doctor soon if", body: ["Bleeding that is heavy or new, fever, a wound that is red, leaking or opening, or foul-smelling discharge.", "Burning or blood when passing urine, a bulge or heaviness in the vagina, calf pain or swelling, or any severe or sudden pain."] },
    ur: { title: "In soorat mein jald doctor ko dikhayein", body: ["Zyada ya naya khoon, bukhar, zakhm ka laal hona, rissna ya khulna, ya badbudar discharge.", "Pesha mein jalan ya khoon, vagina mein ubhaar ya bhaari-pan, pindli mein dard ya sujan, ya achanak ya shadeed dard."] } },
];
