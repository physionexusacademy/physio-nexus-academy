"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Send } from "lucide-react";
import { submitAssessmentAction, type IntakeResult } from "@/app/rehabverse/actions";
import { INTAKE_DURATION, INTAKE_ONSET, INTAKE_REGIONS, INTAKE_RED_FLAGS, INTAKE_SYMPTOMS, PAIN_WORDS, type Option } from "@/lib/rehabverse/intake";
import { EMPTY_FLOW, SymptomFlow, type FlowAnswers } from "@/components/symptom/SymptomFlow";
import { INTAKE_REGION_FOR_CHECKER, checkerAnswersFromIntake } from "@/lib/symptom/snapshot";
import { clearHandover, flowFromHandover, readHandover } from "@/lib/symptom/handover";
import { checkerCopy } from "@/lib/symptom/copy";
import { ScreeningCard } from "./ScreeningCard";
import { GUIDE, TOPIC_RED_FLAGS } from "@/lib/rehabverse/guide";
import { GuideStage } from "./GuideStage";
import { T, useRvLang } from "./useLang";

/** With the symptom-checker pictures ("screen") in place of the plain area list; the plain list stays for a form pre-filled by the AI chat. */
// Short on purpose (pilot feedback: the old form felt long): mostly one-tap answers, typing is always optional.
const CLASSIC_STEPS = ["area", "history", "pain", "daily", "health", "safety"] as const;
const CHECKER_STEPS = ["screen", "pain", "daily", "health", "safety"] as const;
type Step = (typeof CLASSIC_STEPS)[number] | (typeof CHECKER_STEPS)[number];

const painColour = (n: number) => (n <= 3 ? "#0db3aa" : n <= 6 ? "#d99a00" : "#d6293a");

type Form = {
  regions: string[]; symptoms: string[]; other_symptoms: string;
  pain_now: number | null; pain_worst: number | null; pain_best: number | null;
  duration: string; onset: string; possible_cause: string;
  aggravating: string; relieving: string;
  functional_limitations: string; previous_treatment: string; medical_conditions: string; medications: string;
  red_flags: string[]; no_red_flags: boolean; own_words: string;
};
const EMPTY: Form = {
  regions: [], symptoms: [], other_symptoms: "", pain_now: null, pain_worst: null, pain_best: null, duration: "", onset: "", possible_cause: "",
  aggravating: "", relieving: "", functional_limitations: "", previous_treatment: "", medical_conditions: "", medications: "", red_flags: [], no_red_flags: false, own_words: "",
};

function Choice({ option, on, onClick, multi }: { option: Option; on: boolean; onClick: () => void; multi?: boolean }) {
  const [lang] = useRvLang();
  return (
    <button type="button" role={multi ? "checkbox" : "radio"} aria-checked={on} onClick={onClick} className={"rv-card flex w-full items-center gap-3 text-left " + (on ? "rv-card-on" : "")}>
      <span className={"grid h-5 w-5 shrink-0 place-items-center border-2 " + (multi ? "rounded-md " : "rounded-full ") + (on ? "border-teal-500 bg-teal-500 text-white" : "border-slate-300")}>
        {on ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : null}
      </span>
      <span className="text-[14.5px] font-semibold leading-5 text-navy-800">{option.label[lang]}</span>
    </button>
  );
}

function Pain({ label, value, onChange, required }: { label: React.ReactNode; value: number | null; onChange: (n: number) => void; required?: boolean }) {
  const [lang] = useRvLang();
  return (
    <fieldset>
      <legend className="rv-label">{label}{required ? " *" : ""}</legend>
      <div className="rv-nprs">
        {Array.from({ length: 11 }, (_, n) => (
          <button key={n} type="button" aria-pressed={value === n} aria-label={`${n} — ${PAIN_WORDS[n][lang]}`} onClick={() => onChange(n)} style={value === n ? { background: painColour(n) } : undefined}>{n}</button>
        ))}
      </div>
      <p className="rv-hint" aria-live="polite">{value === null ? <T en="0 = no pain, 10 = worst pain you can imagine" ru="0 = dard nahi, 10 = sab se zyada dard jo aap soch sakein" /> : `${value}/10 — ${PAIN_WORDS[value][lang]}`}</p>
    </fieldset>
  );
}

function Area({ id, label, value, onChange, hint, rows = 3, max = 600 }: { id: string; label: React.ReactNode; value: string; onChange: (v: string) => void; hint?: React.ReactNode; rows?: number; max?: number }) {
  return (
    <div>
      <label className="rv-label" htmlFor={id}>{label}</label>
      <textarea id={id} rows={rows} maxLength={max} value={value} onChange={(e) => onChange(e.target.value)} className="rv-input" />
      {hint ? <p className="rv-hint">{hint}</p> : null}
    </div>
  );
}

/** One-tap answers. The English words are what the physiotherapist reads; the patient sees their own language. */
type Bi = { en: string; ru: string };
const WORSE: Bi[] = [
  { en: "Sitting long", ru: "Der tak baithna" }, { en: "Standing long", ru: "Der tak khara hona" }, { en: "Walking", ru: "Chalna" },
  { en: "Stairs", ru: "Seerhiyan" }, { en: "Bending forward", ru: "Aage jhukna" }, { en: "Lifting", ru: "Wazan uthana" },
  { en: "Arm overhead", ru: "Baazu upar karna" }, { en: "Namaz (sajda, sitting)", ru: "Namaz (sajda, baithna)" },
  { en: "Mobile or computer use", ru: "Mobile ya computer" }, { en: "Morning, after waking", ru: "Subah uthte waqt" },
  { en: "At night", ru: "Raat ko" }, { en: "Coughing or sneezing", ru: "Khansi ya cheenk" },
];
const BETTER: Bi[] = [
  { en: "Rest", ru: "Aaram" }, { en: "Heat", ru: "Garam sekai" }, { en: "Ice", ru: "Barf / thanda" }, { en: "Painkiller", ru: "Dard ki dawai" },
  { en: "Gentle movement", ru: "Halki harkat" }, { en: "Lying down", ru: "Letna" }, { en: "Massage", ru: "Maalish" }, { en: "Nothing helps", ru: "Kisi cheez se farq nahi" },
];
const HARD: Bi[] = [
  { en: "Walking", ru: "Chalna" }, { en: "Sleeping", ru: "Sona" }, { en: "Work / job", ru: "Kaam / job" }, { en: "Housework", ru: "Ghar ka kaam" },
  { en: "Namaz", ru: "Namaz" }, { en: "Sitting", ru: "Baithna" }, { en: "Getting up from floor or chair", ru: "Zameen ya kursi se uthna" },
  { en: "Stairs", ru: "Seerhiyan" }, { en: "Lifting or carrying", ru: "Wazan uthana" }, { en: "Driving / bike", ru: "Gaari / bike chalana" },
  { en: "Dressing", ru: "Kapre pehenna" }, { en: "Sport / exercise", ru: "Khel / exercise" },
];
const CONDITIONS: Bi[] = [
  { en: "None", ru: "Koi nahi" }, { en: "Diabetes (sugar)", ru: "Sugar" }, { en: "High blood pressure", ru: "Blood pressure" },
  { en: "Heart problem", ru: "Dil ka masla" }, { en: "Thyroid", ru: "Thyroid" }, { en: "Asthma", ru: "Dama / asthma" },
  { en: "Arthritis", ru: "Joron ka masla" }, { en: "Weak bones (osteoporosis)", ru: "Kamzor haddiyan" }, { en: "Pregnant", ru: "Pregnancy" },
];
const TREATED: Bi[] = [
  { en: "Nothing yet", ru: "Abhi kuch nahi" }, { en: "Painkillers", ru: "Dard ki dawai" }, { en: "Physiotherapy", ru: "Physiotherapy" },
  { en: "Injection", ru: "Injection" }, { en: "X-ray or MRI done", ru: "X-ray ya MRI karwaya" }, { en: "Surgery", ru: "Operation" },
  { en: "Hakeem / desi treatment", ru: "Hakeem / desi ilaj" },
];
type ChipField = "aggravating" | "relieving" | "functional_limitations" | "medical_conditions" | "previous_treatment";
const NO_CHIPS: Record<ChipField, string[]> = { aggravating: [], relieving: [], functional_limitations: [], medical_conditions: [], previous_treatment: [] };

function Chips({ label, options, on, onToggle }: { label: React.ReactNode; options: Bi[]; on: string[]; onToggle: (en: string) => void }) {
  const [lang] = useRvLang();
  return (
    <fieldset>
      <legend className="rv-label">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const active = on.includes(o.en);
          return (
            <button key={o.en} type="button" aria-pressed={active} onClick={() => onToggle(o.en)}
              className={"min-h-[44px] rounded-full border px-4 text-[14.5px] font-semibold transition-colors " + (active ? "border-teal-500 bg-teal-500 text-white" : "border-slate-300 bg-white text-navy-800 hover:border-teal-400")}>
              {active ? "✓ " : ""}{o[lang]}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function Line({ id, label, value, onChange }: { id: string; label: React.ReactNode; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="rv-hint !mt-0 block" htmlFor={id}>{label}</label>
      <input id={id} type="text" maxLength={400} value={value} onChange={(e) => onChange(e.target.value)} className="rv-input" />
    </div>
  );
}

export type IntakeForm = Form;
export type IntakeStep = Step;

/** The assessment questionnaire. It can start empty, or pre-filled from the AI conversation (the patient always checks and can change every answer). */
export function IntakeWizard({ initial, startStep, aiConversationId, notice, ageYears }: { initial?: Partial<Form>; startStep?: Step; aiConversationId?: string; notice?: React.ReactNode; ageYears?: number } = {}) {
  const [lang] = useRvLang();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // The symptom-checker pictures and clues, unless the AI chat already filled in the areas (then its answers are checked in the plain form).
  const withChecker = typeof ageYears === "number" && !(initial?.regions && initial.regions.length > 0);
  const STEPS = withChecker ? CHECKER_STEPS : CLASSIC_STEPS;
  const [stepIndex, setStepIndex] = useState(startStep ? Math.max(0, (STEPS as readonly Step[]).indexOf(startStep)) : 0);
  const [form, setForm] = useState<Form>({ ...EMPTY, ...(initial ?? {}) });
  // Answers carried over from the public symptom checker (same browser tab): the pictures start at the history step with them filled in.
  const [handover] = useState(() => (withChecker ? readHandover() : null));
  const [flow, setFlow] = useState<FlowAnswers>(() => (handover ? { ...EMPTY_FLOW, ...flowFromHandover(handover) } : EMPTY_FLOW));
  const [chips, setChips] = useState<Record<ChipField, string[]>>(NO_CHIPS);
  const toggleChip = (key: ChipField, en: string) => setChips((c) => ({ ...c, [key]: c[key].includes(en) ? c[key].filter((x) => x !== en) : [...c[key], en] }));
  /** The tapped answers first, then anything the person typed. */
  const joined = (key: ChipField) => [chips[key].join(", "), form[key].trim()].filter(Boolean).join(". ") || undefined;
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<IntakeResult | null>(null);
  const token = useRef<string>("");
  useEffect(() => {
    token.current = crypto.randomUUID();
  }, []);
  const top = useRef<HTMLDivElement>(null);

  const step: Step = STEPS[stepIndex];
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));
  const toggle = (key: "regions" | "symptoms" | "red_flags", id: string) =>
    setForm((f) => ({ ...f, [key]: f[key].includes(id) ? f[key].filter((x) => x !== id) : [...f[key], id], ...(key === "red_flags" ? { no_red_flags: false } : {}) }));

  const valid = useMemo(() => {
    if (step === "area" || step === "screen") return form.regions.length > 0;
    if (step === "pain") return form.pain_now !== null;
    if (step === "safety") return form.no_red_flags || form.red_flags.length > 0;
    return true;
  }, [step, form]);

  const go = (to: number) => {
    setError(null);
    setStepIndex(to);
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  /** The picture questions are done: the main area, how it started and how long become the assessment's own answers. */
  const lastMain = useRef<string | null>(null);
  const finishFlow = (answers: FlowAnswers) => {
    if (!answers.region) return;
    const main = INTAKE_REGION_FOR_CHECKER[answers.region];
    const before = lastMain.current;
    lastMain.current = main;
    // The main area comes first; areas ticked as "also bothers me" stay, but the main area the person picked before (if they changed it) does not.
    setForm((f) => ({ ...f, regions: [main, ...f.regions.filter((r) => r !== main && r !== before && r !== "multiple")], onset: answers.onset, duration: answers.duration }));
    go(1);
  };
  const mainRegion = flow.region ? INTAKE_REGION_FOR_CHECKER[flow.region] : null;
  const toggleExtraArea = (id: string) => setForm((f) => ({ ...f, regions: f.regions.includes(id) ? f.regions.filter((r) => r !== id) : [...f.regions, id] }));

  const submit = () => {
    setError(null);
    startTransition(async () => {
      const r = await submitAssessmentAction({
        client_token: token.current,
        regions: form.regions, symptoms: form.symptoms, pain_now: form.pain_now ?? 0,
        pain_worst: form.pain_worst ?? undefined, pain_best: form.pain_best ?? undefined,
        duration: form.duration || undefined, onset: form.onset || undefined, possible_cause: form.possible_cause || undefined,
        aggravating: joined("aggravating"), relieving: joined("relieving"),
        functional_limitations: joined("functional_limitations"), previous_treatment: joined("previous_treatment"),
        medical_conditions: joined("medical_conditions"), medications: form.medications || undefined,
        other_symptoms: form.other_symptoms || undefined, own_words: form.own_words || undefined,
        red_flags: form.red_flags,
      }, aiConversationId, withChecker && flow.region
        ? { region: flow.region, language: lang, source: handover ? "handover" : "checker", answers: checkerAnswersFromIntake({ ageYears: ageYears ?? 0, onset: flow.onset, duration: flow.duration, impact: flow.impact, location: flow.location, clues: flow.clues }) }
        : undefined);
      if (!r.ok) {
        if (r.code === "open_assessment_exists") return router.replace("/rehabverse/me");
        return setError(r.code === "too many submissions" ? "rate" : "failed");
      }
      setResult(r.result);
      if (handover) clearHandover();
      // No router.refresh() here: the start page sends a patient who has an open assessment to the dashboard, so a refresh would replace this confirmation
      // (the reference code and the screening) with the dashboard a moment after it appears. The dashboard link below loads fresh data anyway.
      top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const beats = result ? (result.red_flag_level === "none" ? GUIDE.submitted : GUIDE.flagged) : step === "safety" ? GUIDE.intakeSafety : GUIDE.intake;

  /* ───────────────────────── result ───────────────────────── */
  if (result) {
    const flagged = result.red_flag_level !== "none";
    return (
      <div ref={top} className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1fr_1fr]">
        <div className="rv-glass space-y-4 p-5 sm:p-7 rv-fade-up">
          {flagged ? (
            <>
              <span className={"inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold " + (result.red_flag_level === "emergency" ? "rv-chip-rose" : "rv-chip-amber")}><AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" /> <T en="Please get checked first" ru="Pehle check karwayein" /></span>
              <h1 className="font-heading text-2xl font-bold text-navy-800"><T en="Your answers need a clinician before any exercise." ru="Aap ke jawabat ke mutabiq exercise se pehle clinician ka check zaroori hai." /></h1>
              <p className="text-[15px] leading-7 text-slate-700"><T en="No exercise programme has been started. Your physiotherapist has been alerted and will follow this up." ru="Koi exercise programme shuru nahi kiya gaya. Aap ke physiotherapist ko alert bhej diya gaya hai aur wo is par follow-up karenge." /></p>
              <ul className="list-disc space-y-1.5 pl-5 text-[14px] leading-6 text-slate-700">
                <li><T en="Book a clinical assessment with Physio Nexus Academy, or see your doctor." ru="Physio Nexus Academy se clinical assessment book karein, ya apne doctor ko dikhayein." /></li>
                {result.red_flag_level === "emergency" ? (
                  <li className="font-bold text-[#a1121f]"><T en="Because of what you reported, please seek urgent medical care today — your local emergency number (for example 1122 in much of Pakistan) or the nearest emergency department." ru="Jo aap ne bataya uski wajah se aaj hi foran medical madad lein — apna local emergency number (jaise Pakistan mein aksar jagah 1122) ya qareebi emergency department." /></li>
                ) : (
                  <li><T en="If your symptoms get worse, or you develop new weakness, numbness or trouble with bladder or bowel control, seek urgent care." ru="Agar alamaat barhein, ya nayi kamzori, sunn-pan ya peshab/pakhane par control mein mushkil ho to foran medical madad lein." /></li>
                )}
              </ul>
              <div className="flex flex-wrap gap-2">
                <Link href="/appointment" className="rv-btn rv-btn-primary"><T en="Book an assessment" ru="Assessment book karein" /></Link>
                <Link href="/rehabverse/me" className="rv-btn rv-btn-ghost"><T en="My dashboard" ru="Mera dashboard" /></Link>
              </div>
            </>
          ) : (
            <>
              <span className="rv-chip rv-chip-teal inline-flex items-center gap-1.5 text-xs"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> <T en="Assessment received" ru="Assessment mil gaya" /></span>
              <h1 className="font-heading text-2xl font-bold text-navy-800"><T en="Thank you — your physiotherapist will review it." ru="Shukriya — aap ke physiotherapist isay review karenge." /></h1>
              <p className="text-[15px] leading-7 text-slate-700"><T en="You will see your programme on your dashboard once it is ready and approved. Please do not start exercises on your own until then." ru="Programme tayyar aur approve hote hi aap ke dashboard par nazar aayega. Tab tak apni marzi se exercises shuru na karein." /></p>
              {result.reference_code ? <p className="text-sm text-slate-600"><T en="Your reference:" ru="Aap ka reference:" /> <b>{result.reference_code}</b></p> : null}
              {withChecker ? <ScreeningCard /> : null}
              <Link href="/rehabverse/me" className="rv-btn rv-btn-primary"><T en="Go to my dashboard" ru="Mere dashboard par jayein" /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
            </>
          )}
        </div>
        <GuideStage beats={beats} restartKey={flagged ? "flagged" : "submitted"} />
      </div>
    );
  }

  /* ───────────────────────── the picture questions (same as the public symptom checker) ───────────────────────── */
  if (step === "screen") {
    return (
      <div ref={top} className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
        <div>
          {notice}
          {handover ? <p className="mb-3 rounded-2xl border border-teal-200 bg-teal-50 px-4 py-3 text-[13.5px] leading-6 text-teal-950" role="note">{checkerCopy(lang === "ru" ? "ru" : "en").rehab.handoverNote}</p> : null}
          <SymptomFlow lang={lang === "ru" ? "ru" : "en"} ageYears={ageYears ?? 30} value={flow} onChange={setFlow} onDone={finishFlow} />
        </div>
        <div className="lg:sticky lg:top-24">
          <GuideStage beats={beats} restartKey="intro" compact autoPlay />
        </div>
      </div>
    );
  }

  /* ───────────────────────── wizard ───────────────────────── */
  return (
    <div ref={top} className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
      <div className="rv-glass p-5 sm:p-7">
        {notice}
        <div className="mb-4 flex items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={stepIndex + 1}>
            <div className="h-full rounded-full bg-gradient-to-r from-[#0a1f3d] to-[#0db3aa] transition-[width] duration-300" style={{ width: `${((stepIndex + 1) / STEPS.length) * 100}%` }} />
          </div>
          <span className="text-xs font-bold text-slate-500">{stepIndex + 1}/{STEPS.length}</span>
        </div>

        <div key={step} className="rv-fade-up space-y-4">
          {step === "area" ? (
            <>
              <h1 className="font-heading text-2xl font-bold text-navy-800"><T en="Where is the problem?" ru="Takleef kahan hai?" /></h1>
              <p className="text-sm text-slate-600"><T en="Choose every area that bothers you." ru="Jitni jagah takleef ho sab chunein." /></p>
              <div className="grid gap-2 sm:grid-cols-2">{INTAKE_REGIONS.map((o) => <Choice key={o.id} option={o} multi on={form.regions.includes(o.id)} onClick={() => toggle("regions", o.id)} />)}</div>
            </>
          ) : null}

          {step === "history" ? (
            <>
              <h1 className="font-heading text-2xl font-bold text-navy-800"><T en="How long, and how did it start?" ru="Kitne arse se, aur kaise shuru hua?" /></h1>
              <div className="grid gap-2 sm:grid-cols-2">{INTAKE_DURATION.map((o) => <Choice key={o.id} option={o} on={form.duration === o.id} onClick={() => set("duration", o.id)} />)}</div>
              <p className="rv-label pt-1"><T en="It started…" ru="Ye shuru hua…" /></p>
              <div className="grid gap-2 sm:grid-cols-2">{INTAKE_ONSET.map((o) => <Choice key={o.id} option={o} on={form.onset === o.id} onClick={() => set("onset", o.id)} />)}</div>
            </>
          ) : null}

          {step === "pain" ? (
            <>
              <h1 className="font-heading text-2xl font-bold text-navy-800"><T en="What do you feel, and how much pain?" ru="Kya mehsoos hota hai, aur dard kitna hai?" /></h1>
              <Pain required label={<T en="Pain right now" ru="Abhi dard kitna hai" />} value={form.pain_now} onChange={(n) => set("pain_now", n)} />
              <Pain label={<T en="Worst pain in the last week (optional)" ru="Pichle hafte sab se zyada dard (zaroori nahi)" />} value={form.pain_worst} onChange={(n) => set("pain_worst", n)} />
              <p className="rv-label pt-1"><T en="What do you feel? Tap all that fit." ru="Kya mehsoos hota hai? Jo bhi ho us par tap karein." /></p>
              <div className="grid gap-2 sm:grid-cols-2">{INTAKE_SYMPTOMS.map((o) => <Choice key={o.id} option={o} multi on={form.symptoms.includes(o.id)} onClick={() => toggle("symptoms", o.id)} />)}</div>
              {form.symptoms.includes("other") ? <Line id="other_symptoms" label={<T en="Tell us about it" ru="Is ke baare mein likhein" />} value={form.other_symptoms} onChange={(v) => set("other_symptoms", v)} /> : null}
              {withChecker ? (
                <details className="rounded-2xl border border-slate-200 bg-white p-3">
                  <summary className="cursor-pointer text-[14px] font-bold text-navy-800"><T en="Does anywhere else hurt too? (optional)" ru="Kya kahin aur bhi dard hai? (zaroori nahi)" /></summary>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {INTAKE_REGIONS.filter((o) => o.id !== "multiple" && o.id !== mainRegion).map((o) => <Choice key={o.id} option={o} multi on={form.regions.includes(o.id)} onClick={() => toggleExtraArea(o.id)} />)}
                  </div>
                </details>
              ) : null}
            </>
          ) : null}

          {step === "daily" ? (
            <>
              <h1 className="font-heading text-2xl font-bold text-navy-800"><T en="Your daily life" ru="Aap ki rozana zindagi" /></h1>
              <p className="text-sm text-slate-600"><T en="Just tap. Skip anything you are not sure about." ru="Bas tap karein. Jo pata na ho wo chhor dein." /></p>
              <Chips label={<T en="What makes it worse?" ru="Kis cheez se dard barhta hai?" />} options={WORSE} on={chips.aggravating} onToggle={(en) => toggleChip("aggravating", en)} />
              <Chips label={<T en="What makes it better?" ru="Kis cheez se aaram milta hai?" />} options={BETTER} on={chips.relieving} onToggle={(en) => toggleChip("relieving", en)} />
              <Chips label={<T en="What is hard to do now?" ru="Ab kya karna mushkil hai?" />} options={HARD} on={chips.functional_limitations} onToggle={(en) => toggleChip("functional_limitations", en)} />
              <Line id="daily_more" label={<T en="Anything else? (optional)" ru="Kuch aur? (zaroori nahi)" />} value={form.functional_limitations} onChange={(v) => set("functional_limitations", v)} />
            </>
          ) : null}

          {step === "health" ? (
            <>
              <h1 className="font-heading text-2xl font-bold text-navy-800"><T en="Your health" ru="Aap ki sehat" /></h1>
              <Chips label={<T en="Any other illness?" ru="Koi aur bimari?" />} options={CONDITIONS} on={chips.medical_conditions} onToggle={(en) => toggleChip("medical_conditions", en)} />
              <Chips label={<T en="What have you tried so far?" ru="Ab tak kya ilaj kiya hai?" />} options={TREATED} on={chips.previous_treatment} onToggle={(en) => toggleChip("previous_treatment", en)} />
              <Line id="meds" label={<T en="Medicines you take (optional)" ru="Jo dawaiyan lete hain (zaroori nahi)" />} value={form.medications} onChange={(v) => set("medications", v)} />
              <Line id="cause" label={<T en="Do you know what caused it? (optional)" ru="Kya pata hai ye kis wajah se hua? (zaroori nahi)" />} value={form.possible_cause} onChange={(v) => set("possible_cause", v)} />
            </>
          ) : null}

          {step === "safety" ? (
            <>
              <h1 className="font-heading text-2xl font-bold text-navy-800"><T en="Last step: safety questions" ru="Aakhri step: safety sawal" /></h1>
              <p className="text-sm text-slate-600"><T en="Do any of these apply to you now, or since this problem started?" ru="Kya inmein se koi cheez abhi hai, ya ye masla shuru hone ke baad hui?" /></p>
              <div className="grid gap-2">
                {INTAKE_RED_FLAGS.map((o) => <Choice key={o.id} option={o} multi on={form.red_flags.includes(o.id)} onClick={() => toggle("red_flags", o.id)} />)}
                <Choice multi option={{ id: "none", label: { en: "None of these apply to me", ru: "Inmein se kuch bhi nahi" } }} on={form.no_red_flags} onClick={() => setForm((f) => ({ ...f, no_red_flags: !f.no_red_flags, red_flags: !f.no_red_flags ? [] : f.red_flags }))} />
              </div>
              <p className="rv-hint"><T en="A ‘yes’ is not a diagnosis — it only means we arrange a proper check before any exercise." ru="‘Haan’ ka matlab diagnosis nahi — bas exercise se pehle theek se check karwaya jayega." /></p>
              <Area id="own" rows={3} max={2000} label={<T en="Anything else for your physiotherapist? (optional)" ru="Physiotherapist ko kuch aur batana hai? (zaroori nahi)" />} value={form.own_words} onChange={(v) => set("own_words", v)} hint={<T en="Write in English or Urdu, however you like." ru="English ya Urdu, jaise aasan lage likhein." />} />
            </>
          ) : null}
        </div>

        {error ? <p className="rv-error mt-3" role="alert">{error === "rate" ? <T en="You have sent several assessments today. Please wait and try again tomorrow." ru="Aaj aap ne kai assessments bhej diye hain. Kal dobara koshish karein." /> : <T en="We could not send it. Please check your connection and try again." ru="Bheja nahi ja saka. Apna internet check karke dobara koshish karein." />}</p> : null}

        <div className="mt-6 flex items-center justify-between gap-3">
          <button type="button" className="rv-btn rv-btn-ghost" onClick={() => go(stepIndex - 1)} disabled={stepIndex === 0 || pending}><ArrowLeft className="h-4 w-4" aria-hidden="true" /> <T en="Back" ru="Wapis" /></button>
          {stepIndex < STEPS.length - 1 ? (
            <button type="button" className="rv-btn rv-btn-primary" onClick={() => go(stepIndex + 1)} disabled={!valid}><T en="Next" ru="Aage" /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></button>
          ) : (
            <button type="button" className="rv-btn rv-btn-primary" onClick={submit} disabled={pending || form.pain_now === null || form.regions.length === 0}><Send className="h-4 w-4" aria-hidden="true" /> {pending ? <T en="Sending…" ru="Bhej rahe hain…" /> : <T en="Send to my physiotherapist" ru="Physiotherapist ko bhejein" />}</button>
          )}
        </div>
      </div>
      <div className="lg:sticky lg:top-24">
        <GuideStage beats={beats} restartKey={step === "safety" ? "safety" : "intro"} extraTopics={step === "safety" ? [TOPIC_RED_FLAGS] : []} compact autoPlay={step === "area" || step === "safety"} />
      </div>
    </div>
  );
}
