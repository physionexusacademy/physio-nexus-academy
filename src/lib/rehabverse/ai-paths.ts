/**
 * Every place in the code that can reach an AI model, and how it is gated. One list: the source scan in `scripts/validate-ai-gate.ts` fails if a file reaches a provider that is
 * not here, and `TRIAL_CONFIG.md` prints it.
 */
export type AiPath = { file: string; feature: string; gate: string; who: string; note: string };

export const AI_PATHS: AiPath[] = [
  { file: "src/app/rehabverse/ai-actions.ts", feature: "intake, coach, checkin", gate: "patientContext(", who: "the signed-in participant", note: "nine server actions; the participant comes from the session, the group from the locked allocation; frozen configuration only" },
  { file: "src/app/rehabverse/formcheck-actions.ts", feature: "camera", gate: 'gateAi("camera"', who: "the signed-in participant", note: "saving a camera record; also needs the study's camera flag" },
  { file: "src/app/admin/(dashboard)/rehabverse/actions.ts", feature: "staff_polish", gate: 'gateAi("staff_polish"', who: "a clinician", note: "smoothing a message to a patient; refused for a Group B participant" },
  { file: "src/app/api/physio-nexus-ai/route.ts", feature: "public_assistant", gate: 'gateAi("public_assistant"', who: "any visitor", note: "refused for any account enrolled in the study; its button is not drawn on RehabVerse pages" },
  { file: "src/app/api/notes-tutor/route.ts", feature: "public_assistant", gate: 'gateAi("public_assistant"', who: "any visitor", note: "explains a section of the visitor's own notes, learning only; refused for any account enrolled in the study" },
  { file: "src/app/api/rehabverse/ai/selftest/route.ts", feature: "selftest", gate: 'gateAi("selftest"', who: "staff", note: "runs three scripted messages, no patient data" },
];

/** The library files that talk to the providers: not entry points, only reached through the paths above. */
export const AI_LIBRARY = [
  "src/lib/rehabverse/ai/claude-request.ts", "src/lib/rehabverse/ai/claude.ts", "src/lib/rehabverse/ai/groq-request.ts", "src/lib/rehabverse/ai/groq.ts",
  "src/lib/rehabverse/ai/model.ts", "src/lib/rehabverse/ai/provider.ts",
];
