import { Q, type ExamQuestion } from "../exam-types";

/** Server-only answer key. Needs clinical review by Dr. Sajjad Raza PT before the course is promoted. */
export const questions: ExamQuestion[] = [
  Q("What is a typical protein intake for a healthy adult?", "About 0.8 g/kg/day", "0.01 g/kg/day", "8 g/kg/day", "20 g/kg/day", "Minimum for health."),
  Q("People doing strength training often need about:", "1.2 to 2.0 g/kg/day of protein", "0.1 g/kg/day", "5 g/kg/day", "None", "Training raises needs."),
  Q("A simple hydration check is:", "Pale-yellow urine", "Dry mouth only", "Dark brown urine", "No urine", "Practical check."),
  Q("MUST stands for:", "Malnutrition Universal Screening Tool", "Muscle Use Strength Test", "Meal Under Supervision Tool", "None", "MUST."),
  Q("A BMI below 18.5 scores what in MUST?", "2", "0", "1", "5", "BMI step."),
  Q("A total MUST score of 2 or more means:", "High risk; dietitian referral", "Low risk", "Routine", "No risk", "Act on risk."),
  Q("Weight loss of what percent improves knee osteoarthritis symptoms?", "About 5 to 10 percent", "0.1 percent", "90 percent", "1 percent", "Modest loss helps."),
  Q("Daily calcium for adults is usually advised at about:", "1,000 to 1,200 mg", "10 mg", "10,000 mg", "5 mg", "Mostly from food."),
  Q("Which supplement has strong evidence for strength with training?", "Creatine monohydrate", "Herbal detox tea", "Glucosamine", "Collagen", "Best supported."),
  Q("Glucosamine for knee OA shows:", "Little to no benefit", "Large benefit", "Cure", "Cartilage regrowth", "Cochrane review."),
  Q("A person with diabetes on insulin should:", "Check glucose before exercise", "Never move", "Skip food", "Double insulin", "Safety step."),
  Q("Who should plan detailed diets for kidney disease?", "A dietitian", "A gym trainer", "A stranger", "Nobody", "Scope."),
  Q("Hypoglycaemia is a glucose below:", "4.0 mmol/L", "9 mmol/L", "15 mmol/L", "20 mmol/L", "Threshold."),
  Q("Why pair resistance exercise with enough protein?", "Training without enough food can worsen muscle loss", "It is not related", "To lose bone", "To raise fever", "Energy and protein support."),
  Q("Sarcopenia is:", "Age-related loss of muscle mass and strength", "A bone disease", "A skin disease", "A lung disease", "Definition."),
  Q("What should you avoid recommending?", "Crash diets and detox plans", "Whole foods", "Water", "Sleep", "Not evidence-based."),
  Q("Refeeding syndrome is a risk when:", "Severely malnourished people restart feeding", "People drink water", "People sleep", "People walk", "Medical care needed."),
  Q("Which is a sign that needs medical review?", "Unintended weight loss", "A good appetite", "Normal weight", "Regular meals", "Red flag."),
  Q("Vitamin D testing is useful because:", "Deficiency can be corrected and excess is harmful", "It cures pain", "It is never useful", "It is a diet", "Check first."),
  Q("Stunting in children reflects:", "Chronic undernutrition", "Short sleep", "Tall parents", "Too much exercise", "Definition."),
];
