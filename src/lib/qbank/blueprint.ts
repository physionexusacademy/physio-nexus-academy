import type { SectionId } from "./types.ts";

/**
 * Section weights follow the PUBLISHED Saudi Commission for Health Specialties (SCFHS) Physiotherapy Specialist blueprint (150 MCQs, 3 hours, pass mark 60%; the SCFHS says the
 * distribution may differ by +/-5% and can change, so check scfhs.org.sa). DHA (Dubai) and the other Gulf authorities use the same kind of Prometric multiple-choice exam
 * (DHA: 150 MCQs, 3 hours; the pass mark is published by DHA and may change) but publish content domains, not percentages, so DHA/Gulf practice uses the same mix.
 * `areas` are the PNA Teacher lesson areas that teach each section (used to link a weak topic to the right lessons).
 */
export const SECTIONS: Array<{ id: SectionId; name: string; weight: number; areas: string[] }> = [
  { id: "kin", name: "Kinesiology, Biomechanics and Ergonomics", weight: 8, areas: ["Movement Science", "Skills · Posture & Palpation"] },
  { id: "anat", name: "Anatomy and Physiology", weight: 12, areas: ["Anatomy", "Physiology", "Biochemistry", "Pathology"] },
  { id: "cdm", name: "Clinical Decision Making and Differential Diagnosis", weight: 8, areas: ["Clinical Reasoning", "Imaging & Reports", "Skills · Neuro Exam", "Skills · Measurement", "Medicines & Safety", "Research & Evidence", "Professional Practice", "Skills · Vitals & Monitoring"] },
  { id: "agents", name: "Physical Agents (Electrotherapy and Hydrotherapy)", weight: 10, areas: ["Electrotherapy", "Skin & Wounds"] },
  { id: "ther", name: "Therapeutic Exercises and Techniques", weight: 10, areas: ["Exercise Prescription", "Manual Therapy · Joint", "Manual Therapy · Soft Tissue", "Manual Therapy · World Approaches", "Manual Therapy · Dry Needling", "Manual Therapy · Cupping", "Manual Therapy · IASTM", "Skills · Balance & Function"] },
  { id: "special", name: "Physical Therapy in Special Populations (OBGYN, Paediatrics, Geriatrics)", weight: 12, areas: ["Paediatrics", "Geriatrics", "Women's Health", "Pelvic Health"] },
  { id: "cardio", name: "Cardiopulmonary Physical Therapy", weight: 8, areas: ["Cardiorespiratory", "Emergency Care"] },
  { id: "sports", name: "Sports Physical Therapy", weight: 8, areas: ["Sports & Return to Play", "Tissue Healing", "Pain Science"] },
  { id: "neuro", name: "Neurorehabilitation", weight: 12, areas: ["Neurology", "MPhil Neuro · Parkinson's Disease", "MPhil Neuro · Multiple Sclerosis", "MPhil Neuro · Motor Control & Plasticity"] },
  { id: "msk", name: "Musculoskeletal Rehabilitation", weight: 12, areas: ["Post-operative Rehab", "MPhil MSK · Regional Conditions", "MPhil MSK · Spinal Fractures", "MPhil MSK · Scoliosis (AIS)", "MPhil MSK · Core Stability"] },
];

/** The mock exams the page offers. */
export const EXAMS = [
  { id: "scfhs", name: "SCFHS (Saudi Arabia) Physiotherapy Specialist", questions: 150, minutes: 180, pass: 60, note: "Blueprint weights as published by the SCFHS." },
  { id: "dha", name: "DHA (Dubai) Physiotherapist", questions: 150, minutes: 180, pass: 60, note: "DHA publishes content domains, not weights; same mix as SCFHS. Check the pass mark with DHA." },
  { id: "gulf", name: "Gulf quick mock (MOH UAE, DOH, QCHP, OMSB, KHA style)", questions: 100, minutes: 120, pass: 60, note: "A shorter mix for the other Gulf Prometric exams." },
] as const;
