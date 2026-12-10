import { Q, type ExamQuestion } from "../exam-types";

/** Server-only answer key. Needs clinical review by Dr. Sajjad Raza PT before the course is promoted. */
export const questions: ExamQuestion[] = [
  Q("Which manoeuvre treats posterior canal BPPV?", "Epley manoeuvre", "Lachman test", "Phalen test", "Thomas test", "Epley repositions canaliths."),
  Q("Which test confirms posterior canal BPPV?", "Dix-Hallpike", "Finkelstein", "Allen", "Lachman", "It provokes vertigo and nystagmus."),
  Q("BPPV vertigo typically lasts:", "Under a minute with head position change", "Several hours", "Several days", "Weeks", "Brief positional."),
  Q("Vestibular neuritis causes:", "Days of severe vertigo without hearing loss", "Brief positional vertigo", "Hearing loss only", "Headache only", "Typical pattern."),
  Q("Meniere's disease features include:", "Episodic vertigo, fluctuating hearing loss, tinnitus and fullness", "A single brief spin", "Only headache", "Only neck pain", "Diagnostic criteria."),
  Q("What does x1 viewing exercise train?", "Gaze stability during head movement", "Grip strength", "Breathing", "Hip extension", "VOR adaptation."),
  Q("Mild brief dizziness during vestibular exercise is:", "Expected", "A reason to stop forever", "A fracture", "A stroke", "It drives adaptation."),
  Q("Which finding suggests a central cause?", "Direction-changing nystagmus", "One-direction nystagmus with fixation suppression", "Brief positional vertigo", "Mild nausea", "HINTS."),
  Q("New vertigo with headache and inability to walk needs:", "Emergency assessment", "Vestibular exercises", "Epley", "Rest and review", "Possible stroke."),
  Q("Sudden hearing loss with dizziness needs:", "Urgent medical review", "Gaze exercises", "Massage", "Ignoring", "Red flag."),
  Q("Which drugs commonly cause dizziness on standing?", "Tricyclics and BP drugs", "Vitamin C", "Calcium", "Paracetamol", "Postural hypotension."),
  Q("Orthostatic hypotension is a drop of at least:", "20 mmHg systolic or 10 mmHg diastolic on standing", "2 mmHg", "100 mmHg", "Any change", "Definition."),
  Q("Which exercise component builds balance?", "Progressing from wide to narrow base and firm to soft surfaces", "Lying flat", "Avoiding movement", "Heavy lifting only", "Balance progression."),
  Q("Why avoid telling patients to avoid head movement?", "Avoidance prolongs dizziness", "It cures dizziness", "It strengthens bone", "It is a rule", "Compensation needs challenge."),
  Q("Which structure senses head rotation?", "Semicircular canals", "Cochlea", "Retina", "Tongue", "Canals detect rotation."),
  Q("Which structure senses linear acceleration and gravity?", "Otolith organs", "Semicircular canals", "Cochlea", "Optic nerve", "Utricle and saccule."),
  Q("The vestibulo-ocular reflex stabilises:", "Gaze during head movement", "Grip", "Breathing", "Digestion", "VOR."),
  Q("Which of these is a stroke warning with dizziness?", "Slurred speech or facial droop", "Mild nausea", "Mild tiredness", "Dry mouth", "Call emergency."),
  Q("What should be recorded in a dizziness history?", "Onset, duration, triggers, hearing change, headache and falls", "Favourite colour", "Shoe size", "Nothing", "Key details."),
  Q("For BPPV, repeated Epley treatment:", "Can be done if the test remains positive", "Is never allowed", "Is harmful", "Is a drug", "Repeat as needed."),
];
