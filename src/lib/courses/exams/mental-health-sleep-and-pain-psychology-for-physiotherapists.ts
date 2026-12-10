import { Q, type ExamQuestion } from "../exam-types";

/** Server-only answer key. Needs clinical review by Dr. Sajjad Raza PT before the course is promoted. */
export const questions: ExamQuestion[] = [
  Q("What is the PHQ-9 total score range?", "0 to 27", "0 to 9", "0 to 100", "1 to 5", "Nine items scored 0 to 3."),
  Q("A common cut-off for further assessment on the PHQ-9 is:", "10 or more", "1", "27", "3", "Moderate depression and above."),
  Q("What does the GAD-7 screen for?", "Generalised anxiety", "Diabetes", "Back pain", "Sleep apnoea", "Seven items."),
  Q("A positive PHQ-9 item 9 response requires:", "A same-day safety conversation and referral", "Waiting until next month", "Only exercise advice", "Ignoring", "Safety first."),
  Q("PHQ-9 and GAD-7 are:", "Screening tools, not diagnoses", "Diagnostic scans", "Blood tests", "Treatments", "Screening only."),
  Q("Graded exposure targets:", "Specific feared movements", "Total daily steps only", "Medication timing", "Diet", "Fear hierarchy."),
  Q("Graded activity progresses by:", "Time or amount, not by pain on the day", "Pain only", "Mood only", "Random", "Time-contingent."),
  Q("The fear-avoidance loop is:", "Pain, fear, avoidance, disuse, more pain", "Rest, relief, recovery", "Sleep, food, exercise", "None", "Vlaeyen and Linton."),
  Q("Which psychological therapies give small benefits for chronic pain?", "CBT and ACT", "Bed rest", "Crystals", "Nothing", "Cochrane review."),
  Q("Defusion in ACT means:", "Noticing thoughts without being driven by them", "Fighting every thought", "Ignoring pain", "Avoiding movement", "Part of ACT."),
  Q("Good sleep advice includes:", "Regular times, a dark cool room and limiting caffeine late in the day", "Napping all day", "Screens in bed", "Alcohol to sleep", "Sleep hygiene."),
  Q("Poor sleep tends to:", "Increase pain sensitivity", "Reduce pain", "Have no effect", "Cure pain", "Sleep and pain link."),
  Q("Which benefit does exercise give for mild to moderate depression?", "It improves mood as part of care", "It replaces all treatment", "It always worsens it", "No effect", "Evidence supports exercise."),
  Q("Motivational interviewing emphasises:", "Autonomy and collaboration", "Commands", "Fear", "Blame", "Spirit of MI."),
  Q("Sedating drugs raise the risk of:", "Falls", "Faster reflexes", "Better balance", "Stronger bones", "Falls risk."),
  Q("Tricyclic antidepressants can cause:", "Dizziness on standing and drowsiness", "Weight gain only", "Improved hearing", "Bone growth", "Common effects."),
  Q("If a patient talks about wanting to die, you should:", "Stay, ask directly and contact crisis services", "Change the subject", "Promise secrecy", "Ignore", "Safety protocol."),
  Q("You should refer a patient to a psychologist when:", "There is high distress, risk or stalled progress", "Never", "For every patient", "Only on request", "Referral criteria."),
  Q("Burnout is characterised by:", "Exhaustion, cynicism and reduced effectiveness", "Only a bad day", "A cold", "Hunger", "Definition."),
  Q("Which statement about 'it's all in your head' is correct?", "It is unhelpful because pain is real", "It is accurate", "It builds trust", "It is evidence-based", "Avoid it."),
];
