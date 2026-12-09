import type { ExamQuestion } from "../exam-types";

/** Server-only answer key. Never import this from a client component. From the MPhil MSK MCQ Bank; needs clinical review by Dr. Sajjad Raza PT before the course is promoted. */
export const questions: ExamQuestion[] = [
  { q: "PIP hyperextension with DIP flexion is:", options: ["Boutonniere", "Swan-neck", "Mallet finger", "Heberden"], answer: 1, why: "See the lesson." },
  { q: "Bouchard's nodes occur at the:", options: ["DIP", "PIP", "MCP", "CMC"], answer: 1, why: "See the lesson." },
  { q: "Soleus is stretched with the knee:", options: ["Extended", "Flexed", "Hyperextended", "Locked"], answer: 1, why: "Gastrocnemius with knee extended." },
  { q: "Best exercise type to prioritise in fibromyalgia:", options: ["Aerobic", "Maximal lifting", "Plyometrics", "Bed rest"], answer: 0, why: "See the lesson." },
  { q: "Tibial nerve slider is a form of:", options: ["Muscle stretch", "Neural mobilisation", "Joint manipulation", "Taping"], answer: 1, why: "Progress sliders before tensioners." },
  { q: "Slump test is used mainly to assess:", options: ["Neural tension (sciatic)", "SIJ", "Rotator cuff", "Hip labrum"], answer: 0, why: "See the lesson." },
  { q: "Stretching of SCM, upper trapezius and levator scapulae is commonly needed in:", options: ["Forward-head posture", "Frozen shoulder only", "Tennis elbow", "Carpal tunnel"], answer: 0, why: "See the lesson." },
  { q: "SICK scapula is typical in:", options: ["Throwers", "Runners", "Cyclists", "Weightlifters only"], answer: 0, why: "See the lesson." },
  { q: "SIJ cluster is positive with at least:", options: ["1 test", "2 tests", "3 tests", "5 tests"], answer: 2, why: "See the lesson." },
  { q: "Lhermitte's sign is an electric shock sensation on neck:", options: ["Flexion", "Extension", "Rotation", "Side-bending"], answer: 0, why: "Cervical cord / myelopathy, also MS." },
  { q: "Cervicogenic headache is best identified by:", options: ["Flexion-Rotation Test", "Phalen's", "Thomas", "Lachman"], answer: 0, why: "Sharp-Purser is for atlanto-axial instability." },
  { q: "Gaenslen's test is used for:", options: ["SIJ", "Knee", "Shoulder", "Wrist"], answer: 0, why: "See the lesson." },
  { q: "Schober's test measures:", options: ["Lumbar flexion", "Cervical rotation", "Hip rotation", "Knee extension"], answer: 0, why: "See the lesson." },
  { q: "Meralgia paraesthetica causes:", options: ["Burning/numbness over the lateral thigh", "Foot drop", "Hand weakness", "Knee instability"], answer: 0, why: "See the lesson." },
  { q: "Heberden's nodes are associated with:", options: ["Hand OA", "Gout only", "Psoriasis only", "Lupus"], answer: 0, why: "See the lesson." },
  { q: "Short-arc exercise is commonly prescribed for:", options: ["Knee OA / quadriceps weakness", "Tennis elbow", "AS", "Scoliosis"], answer: 0, why: "See the lesson." },
];
