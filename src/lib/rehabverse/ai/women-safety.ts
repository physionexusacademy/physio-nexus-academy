import { fromUrduScript } from "../../pna-ai/language.ts";
import { stripDenials } from "./denials.ts";
import type { Bi } from "../types.ts";

/**
 * Women's health warning signs, screened by plain code BEFORE any model is called, only in the women's health pathway (a patient who started with
 * ?pathway=women, or whose programme has a pelvic floor exercise). Same design as the other safety screens: on a hit the model does not answer, the
 * patient is told what to do today, and the physiotherapist is notified. The rules are deliberately cautious: a false alarm only means "stop and ask".
 */
export type WomenSafety = { level: "urgent"; kind: string; message: Bi };

const normalise = (text: string) =>
  fromUrduScript(text).toLowerCase().replace(/[’'`]/g, "").replace(/[^a-z0-9+\s]/g, " ").replace(/\s+/g, " ").trim();

const RULES: { kind: string; test: RegExp[]; message: Bi }[] = [
  {
    kind: "women-bleeding",
    test: [
      /\b(heavy|more|lot of|zyada|bohat|bahut)\b.{0,15}\b(bleeding|blood|khoon)\b/,
      /\b(bleeding|khoon)\b.{0,25}\b(again|started|restarted|heavy|clots?|zyada|dobara|phir|shuru|bohat|bahut)\b/,
      /\b(soaking|soaked|soak)\b.{0,12}\b(pad|pads)\b/,
    ],
    message: {
      en: "Bleeding needs a doctor today. Please stop exercising and contact your doctor or the clinic now. Your physiotherapist has been told.",
      ru: "Bleeding mein aaj hi doctor se milna zaroori hai. Exercise rok dein aur abhi apni doctor ya clinic se rabta karein. Aap ke physiotherapist ko bata diya gaya hai.",
    },
  },
  {
    kind: "women-bulge",
    test: [
      /\b(bulge|bulging|dragging|prolapse)\b/,
      /\b(heaviness|heavy|bhaari pan|bhari pan|bojh)\b.{0,25}\b(down below|vagina|vaginal|pelvis|pelvic|neeche|andar)\b/,
      /\b(ubhaar|ubhar|baahar aa|bahar aa)\b.{0,25}\b(neeche|andar|vagina|peshab|pelvic)\b|\b(neeche|vagina)\b.{0,25}\b(ubhaar|ubhar|bahar aa|baahar aa)\b/,
    ],
    message: {
      en: "A bulge or heaviness down below should be checked by your physiotherapist or doctor before any more exercise. Please stop for now. Your physiotherapist has been told.",
      ru: "Neeche ubhaar ya bhaari pan ho to mazeed exercise se pehle physiotherapist ya doctor se check karwayein. Abhi ruk jayein. Aap ke physiotherapist ko bata diya gaya hai.",
    },
  },
  {
    kind: "women-urine",
    test: [
      /\b(burning|burn|jalan|jalti)\b.{0,25}\b(urine|peshab|pishab|passing|toilet)\b|\b(urine|peshab|pishab)\b.{0,25}\b(burning|burn|jalan|jalti)\b/,
      /\b(blood|khoon)\b.{0,15}\b(in|mein|me)\b.{0,12}\b(urine|peshab|pishab)\b|\b(urine|peshab|pishab)\b.{0,15}\b(blood|khoon)\b/,
    ],
    message: {
      en: "Burning or blood with urine can be an infection or something that needs a doctor. Please stop exercising and contact your doctor today. Your physiotherapist has been told.",
      ru: "Peshab mein jalan ya khoon infection ya koi aur masla ho sakta hai. Exercise rok dein aur aaj hi doctor se rabta karein. Aap ke physiotherapist ko bata diya gaya hai.",
    },
  },
  {
    kind: "women-pregnancy",
    test: [
      /\b(pregnan\w*|hamla|hamal|baby|bachay|bachche)\b.{0,60}\b(severe headache|bad headache|blurred vision|blurry|dhundla|sar dard|face swelling|swollen face|sooj\w*|baby (is )?(not|nahi) mov\w*|less movement|harkat kam)\b/,
      /\b(severe headache|blurred vision|dhundla nazar|face swelling|sudden swelling|achanak sooj\w*)\b.{0,60}\b(pregnan\w*|hamla|hamal|baby)\b/,
      /\b(waters? broke|water (broke|leak\w*)|paani (toot|nikal)\w*)\b/,
    ],
    message: {
      en: "In pregnancy this can be serious. Please contact your doctor or go to the nearest hospital now. Your physiotherapist has been told.",
      ru: "Pregnancy mein ye serious ho sakta hai. Abhi apni doctor se rabta karein ya qareebi hospital jayein. Aap ke physiotherapist ko bata diya gaya hai.",
    },
  },
  {
    kind: "women-wound",
    test: [
      /\b(fever|temperature|bukhar|tapish)\b.{0,50}\b(wound|stitch\w*|scar|surgery|operation|zakhm|tanke|delivery)\b|\b(wound|stitch\w*|scar|zakhm|tanke)\b.{0,50}\b(fever|bukhar)\b/,
      /\b(wound|stitch\w*|scar|zakhm|tanke)\b.{0,40}\b(red|redness|pus|leak\w*|oozing|open\w*|burst|laal|ris\w*|khul\w*|peep)\b/,
      /\b(foul|bad|smelly|smelling|badboo\w*|badbu\w*)\b.{0,20}\b(discharge|smell|badboo\w*|badbu\w*)\b/,
    ],
    message: {
      en: "A fever, or a wound that is red, leaking or opening, or a foul-smelling discharge after surgery or delivery needs your surgeon or doctor today. Please stop exercising and contact them now. Your physiotherapist has been told.",
      ru: "Operation ya delivery ke baad bukhar, ya zakhm ka laal, ristna ya khulna, ya badboodar discharge ho to aaj hi surgeon ya doctor se milna zaroori hai. Exercise rok dein aur abhi rabta karein. Aap ke physiotherapist ko bata diya gaya hai.",
    },
  },
  {
    kind: "women-calf",
    test: [/\b(calf|pindli)\b.{0,30}\b(hot|warm|swollen|swelling|garam|sooj\w*|dard)\b|\b(hot|warm|swollen|garam|sooj\w*)\b.{0,20}\b(calf|pindli)\b/],
    message: {
      en: "A hot, swollen or painful calf after delivery or surgery can be a blood clot. Please stop exercising and get medical care today. Your physiotherapist has been told.",
      ru: "Delivery ya surgery ke baad pindli ka garam, soojha hua ya dard wala hona blood clot ho sakta hai. Exercise rok dein aur aaj hi medical madad lein. Aap ke physiotherapist ko bata diya gaya hai.",
    },
  },
];

/** Null when nothing needs stopping. Plain denials ("no bleeding") are not a report. */
export function screenWomenText(text: string): WomenSafety | null {
  const cleaned = normalise(stripDenials(text));
  for (const rule of RULES) if (rule.test.some((pattern) => pattern.test(cleaned))) return { level: "urgent", kind: rule.kind, message: rule.message };
  return null;
}
