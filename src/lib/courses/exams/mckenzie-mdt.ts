import { Q, type ExamQuestion } from "../exam-types";

/** Server-only answer key. Needs clinical review by Dr. Sajjad Raza PT before the course is promoted. */
export const questions: ExamQuestion[] = [
  Q("MDT stands for:", "Mechanical Diagnosis and Therapy", "Manual Dynamic Treatment", "Muscle Disorder Therapy", "Movement Disease Test", "It is the McKenzie method."),
  Q("The commonest MDT syndrome in low back pain is:", "Derangement", "Dysfunction", "Postural syndrome", "Other", "Derangement is the commonest."),
  Q("Pain only at end range, consistently, from shortened tissue is:", "Dysfunction", "Derangement", "Postural syndrome", "Centralisation", "Dysfunction produces end-range pain."),
  Q("Pain only from sustained end-range postures with normal movement is:", "Postural syndrome", "Dysfunction", "Derangement", "Other", "Posture, not movement, provokes it."),
  Q("A directional preference is:", "A direction that improves symptoms or range", "A direction that always hurts", "The patient's walking direction", "A type of grade", "It guides treatment."),
  Q("Centralisation means:", "Referred pain moves toward the spine", "Pain moves away from the spine", "Pain disappears forever", "Pain moves to the head", "It is a good sign."),
  Q("Peripheralisation means:", "Pain moves away from the spine", "Pain moves toward the spine", "Pain stops", "Pain is mild", "It suggests the wrong direction; stop."),
  Q("The first force in the progression is:", "Patient-generated", "Clinician thrust", "Surgery", "Traction machine", "The patient starts."),
  Q("MDT assessment uses:", "Repeated end-range movements and the response", "Only X-rays", "Only blood tests", "A single static posture", "The response guides classification."),
  Q("Which exercise is part of the extension series?", "Prone press-up", "Knee-to-chest", "Sit-up", "Squat jump", "Extension progresses from prone lying."),
  Q("A flexion exercise is:", "Lying knee-to-chest", "Prone press-up", "Standing extension", "Prone lying", "Used for a flexion preference."),
  Q("A typical extension dose in acute symptoms is:", "8 to 12 reps every 2 to 3 hours", "1 rep per week", "500 reps at once", "None", "Frequent, short sets with response checks."),
  Q("A lateral shift should be:", "Corrected before extension", "Ignored", "Treated with sit-ups", "Left alone for a month", "It may limit extension."),
  Q("If pain peripheralises during an exercise:", "Stop and reassess", "Do more repetitions", "Add overpressure", "Ignore it", "Wrong direction or too much force."),
  Q("Which red flag means urgent referral?", "Bladder or bowel change with saddle numbness", "Pain worse after sitting", "Stiffness in the morning", "A tight hamstring", "Possible cauda equina syndrome."),
  Q("A common neck movement in MDT is:", "Retraction", "Neck circles with force", "Holding the breath", "Jumping", "Chin tuck, sometimes with extension."),
  Q("A fair summary of the MDT evidence is:", "Promising but varied, with small to moderate effects in some groups", "Proven to cure all back pain", "Proven useless", "Never studied", "Present it as one good option."),
  Q("Why plan for the first warning of symptoms?", "To act early and avoid a full episode", "To avoid all movement", "To skip review", "To replace exercise", "Early simple action helps."),
  Q("'Other' in MDT includes:", "Serious pathology and non-mechanical problems", "Only posture problems", "Only sports injuries", "Only children", "These need medical review."),
  Q("Why does training matter for MDT?", "Classification and reading the response depend on skill", "It does not matter", "It is only for marketing", "It changes the patient's age", "Better training improves reliability."),
];
