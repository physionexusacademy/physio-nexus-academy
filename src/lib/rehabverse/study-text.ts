import { PROVIDER_LABEL, TRIAL_AI_CONFIG } from "./ai/trial-config.ts";

/**
 * The words a study participant reads that the researcher must supply. Nothing here is clinical or legal wording written by the developer: every such text is a visible
 * placeholder, listed in OPEN_ITEMS.md. The only sentence made by the system is the one naming the outside AI provider, taken from the frozen AI configuration.
 */
export const CONSENT_PLACEHOLDER = "[CONSENT TEXT: Dr. Raza to supply]";
export const WORDING_PLACEHOLDER = "[QUESTIONNAIRE WORDING: Dr. Raza to supply]";

/** Says plainly that text typed to the assistant goes to an outside company, and which one. The provider name cannot differ from the frozen configuration. */
export function providerStatement(lang: "en" | "ru"): string {
  const name = PROVIDER_LABEL[TRIAL_AI_CONFIG.provider][lang];
  return lang === "ru"
    ? `Agar aap AI wale version mein hon, to jo aap assistant ko likhte hain wo ek bahari AI service ko bheja jata hai: ${name}. Aap ka naam, e-mail aur phone number nahi bheja jata.`
    : `If you are in the version with the AI assistant, the text you type to the assistant is sent to an outside AI service: ${name}. Your name, e-mail and phone number are not sent.`;
}

/** The ten System Usability Scale statements: the wording is the researcher's; the scoring (odd items positive, even items negative) is the standard rule and is applied on the server. */
export const SUS_ITEMS: string[] = Array.from({ length: 10 }, (_, i) => `${WORDING_PLACEHOLDER} (SUS statement ${i + 1}, ${i % 2 === 0 ? "positive" : "negative"})`);

/** The question about other AI tools, same wording in both groups (the English wording is the researcher's; Roman Urdu is still to be supplied). */
export const OUTSIDE_AI_QUESTION = {
  en: "Have you used any other AI tool (for example, a general chatbot) for your back pain?",
  ru: `${WORDING_PLACEHOLDER} (Roman Urdu version of the question about other AI tools)`,
};
