/**
 * Roman Urdu for the homepage "Choose your entrance" panel (names of features stay in English, like the rest of the site).
 * Links are keyed "<group>|<title>"; a missing entry simply shows the English text.
 */
export const GROUP_UR: Record<string, { kicker: string; title: string; headline: string; description: string }> = {
  learn: { kicker: "Mazboot buniyad banayein", title: "Main Student hoon", headline: "Theory ko clinical confidence mein badlein.", description: "Structured learning, real cases, quizzes aur practical skills — physiotherapy students ke liye." },
  practice: { kicker: "Clinical soch ko nikhaarein", title: "Main Physiotherapist hoon", headline: "Roz ke faislay aur behtar karein.", description: "Advanced techniques, case-based reasoning aur practising physiotherapists ke liye musalsal clinical growth." },
  professional: { kicker: "Maqsad ke saath aage barhein", title: "Workshops aur Professional Growth", headline: "Hands-on skills jo clinic mein kaam aayen.", description: "Practical workshops, CPD, research support aur professional development." },
  care: { kicker: "Agla qadam saaf", title: "Mujhe Physiotherapy chahiye", headline: "Apni condition samjhein. Sahi care payein.", description: "Aasaan rehnumai, symptom checker aur physiotherapy book karne ke saaf raaste." },
};

export const LINK_UR: Record<string, string> = {
  "learn|PNA Academia": "DPT Year 1 se 5: har core course, outline, textbooks aur lectures ke saath.",
  "learn|PNA Teacher": "Mushkil concepts step by step — checks, visuals aur Roman Urdu ke saath.",
  "learn|Clinical Skills Lab": "MMT, goniometry, neuro exam aur bohat kuch — expert lessons, 3D demos aur OSCE practice.",
  "learn|Virtual Patient": "Haqeeqi 3D patient ka muaina karein, diagnosis banayein aur OSCE score payein.",
  "learn|3D Body Explorer": "Poora 3D jism ghumayein, haddi, muscle aur nerves hatayein, hissa tap karein aur quiz khelein.",
  "learn|Notes Tutor": "Apne notes ka PDF dein aur har hissa gehrai se awaaz mein samjha hua suniye.",
  "learn|Clinical Visual Atlas": "Clinical anatomy, pathology aur rehabilitation ke visuals dekhein.",
  "learn|Manual Therapy Mastery": "Approaches, haath ki jagah, dosage, safety aur reasoning.",
  "learn|Conditions & Treatment": "Condition dhoondein, depth chunein, staged plan follow karein.",
  "learn|Books & Resources": "Practical physiotherapy books, PDFs aur study material.",
  "learn|Daily Clinical Challenge": "Roz paanch clinical sawalon se practice karein.",
  "learn|Weekly Leagues": "Lessons aur challenges se XP kamayein aur Bronze se Diamond tak chadhein.",
  "learn|Flashcard Review": "Har lesson ka spaced repetition, taake yaad rahe.",
  "learn|MSK Special Tests": "Har ahem special test kaise karein aur kaise parhein.",
  "practice|Manual Therapy Mastery": "Techniques, application, dosage aur safety dekhein.",
  "practice|Conditions & Treatment": "Assessment, staged rehab plans aur progress kab karein.",
  "practice|Clinical Skills Lab": "Assessment skills nikhaarein — MMT, ROM, neuro exam, balance aur outcome measures.",
  "practice|Virtual Patient": "Chhupi diagnosis wale 3D patients ka work-up — red flags samet.",
  "practice|Full Posture Scan (3D)": "3D skeleton par phone ke chaar views: client ki posture screen karein aur numbers dikhayein.",
  "practice|Daily Clinical Challenge": "Roz paanch sawal, points aur public leaderboards.",
  "practice|RehabVerse for Your Patients": "Apne patients ke liye home programme approve karein jo wo 3D guide ke saath karein.",
  "practice|Patient Handouts": "Printable exercise aur warning-sign sheets, English aur Roman Urdu mein.",
  "practice|Clinical Calculators": "Heart-rate zones, BMI, waist-hip, one-rep max, daily energy aur outcome change (MCID), sab ek jagah.",
  "practice|MSK Special Tests": "Har test ki technique, interpretation aur accuracy.",
  "practice|Research & Evidence Lessons": "Chhote lessons mein papers, statistics aur study designs parkhein.",
  "professional|Workshops & CPD": "Aane wali practical training ke mauqe dekhein.",
  "professional|Training Archive": "Pichli workshops aur learning activities dobara dekhein.",
  "professional|Research Support": "Research methods aur evidence-based practice seekhein.",
  "professional|Verify Certificate": "Apna PNA workshop ya training certificate verify karein.",
  "professional|About PNA": "Hamara mission, tareeqa aur approved CPD status.",
  "care|MSK Symptom Checker": "Mumkin patterns screen karein aur safety warnings pehchanein.",
  "care|Patient Care": "Physiotherapy services aur appointment ke options dekhein.",
  "care|Book an Appointment": "Physiotherapy consultation request karein.",
  "care|Request a Home Visit": "Jahan service mojood ho wahan home visit ke liye poochein.",
  "care|RehabVerse Home Rehab": "Physiotherapist ka approved programme, 3D guide ke saath, din ba din.",
  "care|Patient Handouts": "Muft printable exercises aur warning signs, English aur Roman Urdu mein.",
  "care|Health Calculators": "BMI, heart rate zones, posture screen aur mazeed.",
  "care|Home-Visit Cities": "Wo 34 shehar dekhein jahan home visit ke liye poocha ja sakta hai.",
};

export const UI_UR = {
  overline: "Chaar darwazay · ek academy",
  heading: "Apna darwaza chunein.",
  sub: "Aaj aap kaun hain, batayein — hum sab se zaroori raaste khol denge.",
  aside: "Seekhein · Practice · Barhein · Care",
  selected: "Chuna hua",
  explore: "Dekhein",
  pathway: "CHUNA HUA RAASTA",
  featured: "Khaas",
  more: "Kuch aur chahiye? Oopar se doosra raasta chunein ya search bar use karein.",
  tap: "Menu kholne ke liye oopar kisi raaste par tap karein.",
};
