export const COMPANION_APPS = [
  {
    id: "arthaniti",
    name: "ArthaNiti",
    subtitle: "Pay Matrix, Pension & Calculators",
    url: "https://arthaniti-in.github.io/arthaniti/",
    favicon: "https://arthaniti-in.github.io/arthaniti/favicon.ico"
  },
  {
    id: "dukaan-school-ki",
    name: "Dukaan School Ki",
    subtitle: "KV & DAV Uniforms Store",
    url: "https://dukaan-school-ki.web.app/",
    favicon: "https://dukaan-school-ki.web.app/favicon.ico"
  }
];

export const EXAM_SCHEDULE_2027 = [
  {
    exam: "JEE Main Session 2",
    applyDate: "5 Jan – 3 Feb 2027",
    examDate: "2–7 Apr 2027",
    officialUrl: "https://jeemain.nta.nic.in"
  },
  {
    exam: "UPSC NDA & NA (I)",
    applyDate: "Check UPSC portal",
    examDate: "11 Apr 2027",
    officialUrl: "https://upsc.gov.in"
  },
  {
    exam: "NEET-UG",
    applyDate: "Feb – Mar 2027 (exp.)",
    examDate: "2 May 2027",
    officialUrl: "https://exams.nta.ac.in/NEET"
  },
  {
    exam: "UPSC CSE Prelims",
    applyDate: "Closes 2 Feb 2027",
    examDate: "23 May 2027",
    officialUrl: "https://upsc.gov.in"
  },
  {
    exam: "CUET-UG",
    applyDate: "Feb – Mar 2027 (exp.)",
    examDate: "May – Jun 2027",
    officialUrl: "https://exams.nta.ac.in/CUET-UG"
  }
];

export const TRIAL_CBT_20_QUESTIONS = [
  // English (5)
  { id: "e1", subject: "English", topic: "SVA", question: "Each of the candidates ____ submitted the form.", options: ["have", "has", "are", "were"], correctIndex: 1, explanation: "'Each of + plural noun' takes a singular verb ('has')." },
  { id: "e2", subject: "English", topic: "Synonyms", question: "Choose the closest synonym for 'METICULOUS':", options: ["Careless", "Thorough", "Hasty", "Vague"], correctIndex: 1, explanation: "Meticulous means showing great attention to detail." },
  { id: "e3", subject: "English", topic: "Antonyms", question: "Choose the opposite of 'EPHEMERAL':", options: ["Brief", "Fleeting", "Permanent", "Fragile"], correctIndex: 2, explanation: "Ephemeral is short-lived; its opposite is permanent." },
  { id: "e4", subject: "English", topic: "Idioms", question: "'Burn the midnight oil' means:", options: ["Waste fuel", "Study/work late", "Argue loudly", "Quit early"], correctIndex: 1, explanation: "Standard idiom for working or studying late into the night." },
  { id: "e5", subject: "English", topic: "Conjunctions", question: "No sooner did he arrive ____ it rained.", options: ["when", "then", "than", "while"], correctIndex: 2, explanation: "'No sooner' always pairs with 'than'." },

  // GK (5)
  { id: "g1", subject: "GK", topic: "Polity", question: "Which body conducts UPSC Civil Services & NDA exams?", options: ["NTA", "UPSC", "SSC", "IBPS"], correctIndex: 1, explanation: "Union Public Service Commission (UPSC)." },
  { id: "g2", subject: "GK", topic: "Banking", question: "RBI was established on 1 April 1935 under which Act?", options: ["RBI Act, 1934", "Banking Act, 1949", "SEBI Act, 1992", "Finance Act, 1935"], correctIndex: 0, explanation: "Reserve Bank of India Act, 1934." },
  { id: "g3", subject: "GK", topic: "Polity", question: "Which Article abolishes Untouchability?", options: ["Article 14", "Article 17", "Article 21", "Article 32"], correctIndex: 1, explanation: "Article 17 abolishes untouchability." },
  { id: "g4", subject: "GK", topic: "Geography", question: "Which Indian state has the longest coastline?", options: ["Maharashtra", "Odisha", "Gujarat", "Tamil Nadu"], correctIndex: 2, explanation: "Gujarat has India's longest coastline." },
  { id: "g5", subject: "GK", topic: "Economy", question: "Short-term rate at which RBI lends to banks against G-Secs:", options: ["CRR", "SLR", "Repo Rate", "Bank Rate"], correctIndex: 2, explanation: "Repo Rate is the policy lending rate." },

  // Quant (5)
  { id: "q1", subject: "Quant", topic: "Percentages", question: "72% of 150 is:", options: ["96", "102", "108", "114"], correctIndex: 2, explanation: "0.72 × 150 = 108." },
  { id: "q2", subject: "Quant", topic: "Ratio", question: "If A:B = 3:5 and B:C = 5:8, then A:C is:", options: ["3:8", "5:8", "3:5", "8:3"], correctIndex: 0, explanation: "B is common at 5, so A:C = 3:8." },
  { id: "q3", subject: "Quant", topic: "Simple Interest", question: "SI on ₹2,000 at 10% p.a. for 2 years is:", options: ["₹200", "₹400", "₹420", "₹500"], correctIndex: 1, explanation: "SI = (2000 × 10 × 2) / 100 = ₹400." },
  { id: "q4", subject: "Quant", topic: "Speed", question: "72 km/h in m/s is:", options: ["15 m/s", "18 m/s", "20 m/s", "24 m/s"], correctIndex: 2, explanation: "72 × (5/18) = 20 m/s." },
  { id: "q5", subject: "Quant", topic: "Profit & Loss", question: "CP ₹500 sold at 20% profit gives SP:", options: ["₹550", "₹600", "₹620", "₹650"], correctIndex: 1, explanation: "500 × 1.2 = ₹600." },

  // Reasoning (5)
  { id: "r1", subject: "Reasoning", topic: "Series", question: "Next in 4, 9, 19, 39, 79, ?:", options: ["119", "139", "159", "169"], correctIndex: 2, explanation: "Each term is (prev × 2) + 1: 79 × 2 + 1 = 159." },
  { id: "r2", subject: "Reasoning", topic: "Coding", question: "If CAT → DBU, then DOG → ?", options: ["EPH", "EOF", "DPH", "EPI"], correctIndex: 0, explanation: "Each letter shifts +1 forward." },
  { id: "r3", subject: "Reasoning", topic: "Ranking", question: "Rank 9th from top & 14th from bottom. Total students?", options: ["21", "22", "23", "24"], correctIndex: 1, explanation: "9 + 14 − 1 = 22." },
  { id: "r4", subject: "Reasoning", topic: "Direction", question: "6 km East then 8 km North. Distance from start?", options: ["14 km", "12 km", "10 km", "8 km"], correctIndex: 2, explanation: "√(6² + 8²) = 10 km." },
  { id: "r5", subject: "Reasoning", topic: "Series", question: "Next in 2, 6, 12, 20, 30, ?:", options: ["36", "40", "42", "44"], correctIndex: 2, explanation: "Differences are +4, +6, +8, +10, +12 → 42." }
];
