import { Q, type ExamQuestion } from "../exam-types";

/** Server-only answer key. Needs clinical review by Dr. Sajjad Raza PT before the course is promoted. */
export const questions: ExamQuestion[] = [
  Q("Nociplastic pain is:", "Pain from altered pain processing without clear tissue damage", "Pain from a fracture", "Pain from infection", "Pain from a tumour", "It involves central processing."),
  Q("Central sensitisation means:", "The nervous system amplifies pain signals", "Tissue is torn", "The bone is infected", "Muscles are weak", "It explains persistent pain."),
  Q("Fear-avoidance leads to:", "Avoiding movement and disability", "Better fitness", "Faster healing", "No change", "Beliefs shape behaviour."),
  Q("Pacing helps by:", "Breaking the boom-bust cycle", "Increasing flare-ups", "Stopping activity", "Using more drugs", "Steady activity builds tolerance."),
  Q("Poor sleep tends to:", "Increase pain sensitivity", "Reduce pain", "Cure pain", "Have no effect", "Sleep and pain interact."),
  Q("Which database is free and focuses on physiotherapy trials?", "PEDro", "A shopping site", "Social media", "A news app", "It rates trial quality."),
  Q("A Cochrane review is:", "A systematic review with a standard method", "A single patient story", "An advert", "A personal blog", "It is rigorous."),
  Q("Which is generally the strongest design?", "Systematic review of randomised trials", "Expert opinion", "Single case", "Anecdote", "Hierarchy of evidence."),
  Q("The hierarchy of evidence can mislead when:", "A high-level study is poor quality or irrelevant", "Studies are well designed", "The question is clear", "The sample is large", "Quality matters."),
  Q("A p-value of 0.03 means:", "Results this extreme would be unlikely if there were no effect", "The treatment works for sure", "The effect is large", "The study is perfect", "A p-value is not proof."),
  Q("A confidence interval shows:", "The range of plausible effect sizes", "The sample age", "The price", "The sponsor", "It reflects precision."),
  Q("The minimal clinically important difference is:", "The smallest change patients value", "The largest change possible", "A p-value", "A sample size", "It guides interpretation."),
  Q("A floor effect means:", "Many patients score at the lowest end so change cannot be seen", "Scores are high", "Everyone improves", "The test is perfect", "It limits measurement."),
  Q("Choosing a statistical test depends on:", "The data type, groups and distribution", "The researcher's mood", "The journal", "The weather", "A simple map helps."),
  Q("Random allocation reduces:", "Selection bias", "Ageing", "Cost", "Weather", "It balances groups."),
  Q("Blinding reduces:", "Bias from expectations", "Cost", "Sample size", "Age", "It protects results."),
  Q("Evidence-based practice combines:", "Best evidence, clinical expertise and patient values", "Only evidence", "Only opinion", "Only habit", "Three elements."),
  Q("A good clinical question uses:", "PICO", "Guesswork", "A slogan", "An advert", "It structures the search."),
  Q("Pain education should be:", "Clear, honest and reassuring", "Frightening", "Technical only", "Avoided", "Good explanation reduces fear."),
  Q("Persistent pain management usually includes:", "Education, graded activity and sleep and stress care", "Bed rest only", "Opioids only", "Scans only", "A biopsychosocial approach."),
];
