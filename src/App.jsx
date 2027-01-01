import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updatePassword,
  deleteUser,
  signOut as fbSignOut
} from 'firebase/auth';
import {
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  doc,
  setDoc,
  addDoc,
  onSnapshot,
  collection,
  query,
  where
} from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Award,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Compass,
  Copy,
  Crown,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Flame,
  GraduationCap,
  Grid,
  Home,
  Layers,
  Lightbulb,
  Lock,
  LogOut,
  Maximize2,
  Minimize2,
  Moon,
  Play,
  QrCode,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Target,
  Trash2,
  TrendingUp,
  Trophy,
  Unlock,
  Upload,
  User,
  X,
  XCircle,
  Zap
} from 'lucide-react';
import ScoreOwlPortalEntry from './components/ScoreOwlPortalEntry';

// ============================================================================
// FIREBASE INITIALIZATION (Supports both .env and firebase-bridge.js)
// ============================================================================
const APP_ID =
  (typeof window !== 'undefined' && window.__app_id) ||
  import.meta.env?.VITE_APP_ID ||
  'scoreowl-cbt';

const getFirebaseConfig = () => {
  if (typeof window !== 'undefined' && window.__firebase_config) {
    try {
      return typeof window.__firebase_config === 'string'
        ? JSON.parse(window.__firebase_config)
        : window.__firebase_config;
    } catch (_) {}
  }
  if (import.meta.env?.VITE_FIREBASE_API_KEY) {
    return {
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
      appId: import.meta.env.VITE_FIREBASE_APP_ID,
      measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID
    };
  }
  return null;
};

let fbApp = null;
let fbAuth = null;
let fbDb = null;

try {
  const cfg = getFirebaseConfig();
  if (cfg && cfg.apiKey) {
    fbApp = getApps().length ? getApp() : initializeApp(cfg);
    fbAuth = getAuth(fbApp);
    try {
      fbDb = initializeFirestore(fbApp, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager()
        })
      });
    } catch (_) {
      fbDb = getFirestore(fbApp);
    }
  }
} catch (err) {
  console.warn('Firebase init skipped:', err);
}

// ============================================================================
// DEFAULT SETTINGS, CONSTANTS & CURATED MULTI-EXAM DATA
// ============================================================================
const DEFAULT_SETTINGS = {
  brandName: 'ScoreOwl',
  tagline: 'India’s Distraction-Free CBT Exam Simulator',
  logoUrl: '/icon-192.png',
  announcement: '',
  primaryColor: '#4F46E5',
  secondaryColor: '#7C3AED',
  accentColor: '#7E22CE',
  upiId: '9937573555@upi',
  upiNumber: '9937573555',
  merchantName: 'ScoreOwl Education',
  qrUrl: '',
  passMonthlyPrice: 149,
  passYearlyPrice: 499,
  defaultSinglePrice: 29,
  coupons: [
    { code: 'SCORE20', discountPercent: 20, active: true },
    { code: 'WELCOME50', discountPercent: 50, active: true }
  ]
};

const TARGET_EXAM_OPTIONS = [
  'RBI Assistant / Grade B',
  'IBPS PO / Clerk / SBI',
  'JEE Main & Advanced',
  'NEET UG',
  'CUET UG',
  'CBSE Class 12 Boards',
  'CBSE Class 10 Boards',
  'SSC CGL / CHSL',
  'RRB NTPC / ALP',
  'UPSC NDA / CDS',
  'CLAT UG'
];

const CATEGORIES = [
  'All',
  'Banking & RBI',
  'JEE Main',
  'NEET UG',
  'CUET UG',
  'CBSE Boards',
  'SSC & Railways',
  'Defence & Law'
];

const OFFICIAL_PORTALS = [
  { group: 'Engineering & Medical', name: 'NTA JEE Main', url: 'https://jeemain.nta.nic.in', tag: 'NTA' },
  { group: 'Engineering & Medical', name: 'NTA NEET UG', url: 'https://neet.nta.nic.in', tag: 'NTA' },
  { group: 'CUET & Boards', name: 'CUET UG Portal', url: 'https://cuet.nta.nic.in', tag: 'CUET' },
  { group: 'CUET & Boards', name: 'CBSE Academic', url: 'https://cbseacademic.nic.in', tag: 'CBSE' },
  { group: 'Banking & Finance', name: 'RBI Opportunities', url: 'https://opportunities.rbi.org.in', tag: 'RBI' },
  { group: 'Banking & Finance', name: 'IBPS Official', url: 'https://www.ibps.in', tag: 'IBPS' },
  { group: 'Banking & Finance', name: 'SBI Careers', url: 'https://sbi.co.in/web/careers', tag: 'SBI' },
  { group: 'Govt & Defence', name: 'SSC Portal', url: 'https://ssc.gov.in', tag: 'SSC' },
  { group: 'Govt & Defence', name: 'Indian Railways RRB', url: 'https://www.rrbcdg.gov.in', tag: 'RRB' },
  { group: 'Govt & Defence', name: 'UPSC Official', url: 'https://upsc.gov.in', tag: 'NDA' },
  { group: 'Govt & Defence', name: 'CLAT Consortium', url: 'https://consortiumofnlus.ac.in', tag: 'CLAT' }
];

// Deterministic question bank builder for rich 100-question built-in exams
function buildFullMockQuestions(spec) {
  const out = [];
  let qNum = 1;
  spec.forEach(({ section, count, seeds, generator }) => {
    for (let i = 0; i < count; i++) {
      if (i < seeds.length) {
        out.push({ id: `q_${qNum++}`, section, ...seeds[i] });
      } else {
        out.push({ id: `q_${qNum++}`, section, ...generator(i - seeds.length) });
      }
    }
  });
  return out;
}

const makeQuantQ = (idx) => {
  const mode = idx % 5;
  if (mode === 0) {
    const p = 1000 + (idx % 9 + 1) * 500;
    const r = (idx % 4 + 2) * 2;
    const t = (idx % 3) + 2;
    const si = (p * r * t) / 100;
    return {
      question: `Find the Simple Interest earned on ₹${p.toLocaleString('en-IN')} at ${r}% per annum for ${t} years.`,
      options: [`₹${si}`, `₹${si + 120}`, `₹${si - 80}`, `₹${si + 250}`],
      correct: 0,
      explanation: `SI = (P × R × T) / 100 = (${p} × ${r} × ${t}) / 100 = ₹${si}.`
    };
  }
  if (mode === 1) {
    const cp = 200 + (idx % 8 + 1) * 100;
    const pct = [10, 15, 20, 25][idx % 4];
    const sp = cp + (cp * pct) / 100;
    return {
      question: `An article bought for ₹${cp} is sold at a profit of ${pct}%. What is its Selling Price?`,
      options: [`₹${sp - 20}`, `₹${sp}`, `₹${sp + 30}`, `₹${sp + 50}`],
      correct: 1,
      explanation: `SP = CP × (100 + Profit%) / 100 = ${cp} × ${100 + pct}/100 = ₹${sp}.`
    };
  }
  if (mode === 2) {
    const speed = 36 + (idx % 5) * 18;
    const ms = (speed * 5) / 18;
    const time = 10 + (idx % 4) * 5;
    const len = ms * time;
    return {
      question: `A train running at ${speed} km/h crosses an electric pole in ${time} seconds. Find the length of the train.`,
      options: [`${len - 25} m`, `${len + 40} m`, `${len} m`, `${len + 15} m`],
      correct: 2,
      explanation: `Speed = ${speed} × (5/18) = ${ms} m/s. Length = Speed × Time = ${ms} × ${time} = ${len} m.`
    };
  }
  if (mode === 3) {
    const a = 12 + (idx % 4) * 6;
    const b = a * 2;
    const ans = ((a * b) / (a + b)).toFixed(1).replace(/\.0$/, '');
    return {
      question: `Pipe A fills a tank in ${a} hours and Pipe B fills it in ${b} hours. Working together, how many hours will they take?`,
      options: [`${(Number(ans) + 2).toFixed(1)} hrs`, `${(Number(ans) - 1).toFixed(1)} hrs`, `${(Number(ans) + 4).toFixed(1)} hrs`, `${ans} hrs`],
      correct: 3,
      explanation: `Combined time = (A × B) / (A + B) = (${a} × ${b}) / (${a + b}) = ${ans} hours.`
    };
  }
  const n = 5 + (idx % 7);
  const avg = 14 + (idx % 9) * 2;
  const total = n * avg;
  return {
    question: `The average of ${n} consecutive observations is ${avg}. What is their total sum?`,
    options: [`${total}`, `${total + n}`, `${total - n}`, `${total + 2 * n}`],
    correct: 0,
    explanation: `Sum = Number of observations × Average = ${n} × ${avg} = ${total}.`
  };
};

const makeReasoningQ = (idx) => {
  const mode = idx % 4;
  if (mode === 0) {
    const start = 3 + (idx % 7);
    const diff = 4 + (idx % 5);
    const s = [start, start + diff, start + 2 * diff + 2, start + 3 * diff + 6, start + 4 * diff + 12];
    const next = s[4] + diff + 8;
    return {
      question: `Find the next number in the series: ${s.join(', ')}, ?`,
      options: [`${next - 2}`, `${next}`, `${next + 4}`, `${next + 2}`],
      correct: 1,
      explanation: `Differences increase by +2 each step (${diff}, ${diff + 2}, ${diff + 4}, ${diff + 6}, ${diff + 8}). Hence ${s[4]} + ${diff + 8} = ${next}.`
    };
  }
  if (mode === 1) {
    const pairs = [
      ['CAT', 'DBU', 'DOG', 'EPH'],
      ['PEN', 'QFO', 'INK', 'JOL'],
      ['SUN', 'TVO', 'SKY', 'TLZ'],
      ['BOX', 'CPY', 'JAR', 'KBS']
    ];
    const [w1, c1, w2, c2] = pairs[idx % pairs.length];
    return {
      question: `In a certain code language, '${w1}' is written as '${c1}'. How will '${w2}' be coded in the same language?`,
      options: [c2, c2.split('').reverse().join(''), `${w2[0]}${c2.slice(1)}`, `${c2.slice(0, 2)}X`],
      correct: 0,
      explanation: `Each letter is shifted forward by +1 position in the English alphabet. Thus ${w2} → ${c2}.`
    };
  }
  if (mode === 2) {
    const east = 6 + (idx % 3) * 3;
    const north = 8 + (idx % 3) * 4;
    const hyp = Math.round(Math.hypot(east, north));
    return {
      question: `A person walks ${east} km East and then turns left and walks ${north} km North. How far is he from the starting point?`,
      options: [`${hyp + 2} km`, `${east + north} km`, `${hyp} km`, `${hyp - 2} km`],
      correct: 2,
      explanation: `Using Pythagoras theorem: √(${east}² + ${north}²) = √(${east * east + north * north}) = ${hyp} km.`
    };
  }
  const rankTop = 9 + (idx % 12);
  const rankBot = 14 + (idx % 10);
  const total = rankTop + rankBot - 1;
  return {
    question: `In a row of students, Aarav ranks ${rankTop}th from the top and ${rankBot}th from the bottom. How many students are in the class?`,
    options: [`${total + 1}`, `${total - 1}`, `${total + 2}`, `${total}`],
    correct: 3,
    explanation: `Total = Top Rank + Bottom Rank − 1 = ${rankTop} + ${rankBot} − 1 = ${total}.`
  };
};

const makeEnglishQ = (idx) => {
  const pool = [
    {
      question: 'Choose the word MOST SIMILAR in meaning to "METICULOUS":',
      options: ['Careless', 'Thorough', 'Hasty', 'Vague'],
      correct: 1,
      explanation: 'Meticulous means showing great attention to detail; very careful and thorough.'
    },
    {
      question: 'Choose the word OPPOSITE in meaning to "EPHEMERAL":',
      options: ['Permanent', 'Brief', 'Fleeting', 'Fragile'],
      correct: 0,
      explanation: 'Ephemeral means lasting for a very short time; its antonym is Permanent.'
    },
    {
      question: 'Identify the grammatically correct sentence:',
      options: [
        'Neither of the candidates have arrived yet.',
        'Neither of the candidates has arrived yet.',
        'Neither of the candidate have arrived yet.',
        'Neither of the candidates were arriving yet.'
      ],
      correct: 1,
      explanation: '"Neither of + plural noun" takes a singular verb ("has").'
    },
    {
      question: 'Select the correct meaning of the idiom "To burn the midnight oil":',
      options: [
        'To waste fuel carelessly',
        'To start an argument',
        'To work or study late into the night',
        'To celebrate a victory'
      ],
      correct: 2,
      explanation: '"Burn the midnight oil" means to read, study, or work late into the night.'
    },
    {
      question: 'Fill in the blank: Scarcely had the bell rung ___ the students rushed out.',
      options: ['than', 'then', 'when', 'while'],
      correct: 2,
      explanation: 'The correlative pair for "Scarcely / Hardly" is always "when", whereas "No sooner" pairs with "than".'
    }
  ];
  return pool[idx % pool.length];
};

const makeScienceQ = (subject, idx) => {
  const banks = {
    Physics: [
      {
        question: 'What is the SI unit of magnetic flux?',
        options: ['Tesla', 'Weber', 'Henry', 'Farad'],
        correct: 1,
        explanation: 'The SI unit of magnetic flux (Φ) is Weber (Wb), while Tesla is magnetic flux density.'
      },
      {
        question: 'A body of mass 2 kg accelerates at 5 m/s². What is the net force acting on it?',
        options: ['2.5 N', '7 N', '10 N', '20 N'],
        correct: 2,
        explanation: 'By Newton’s Second Law, F = m × a = 2 × 5 = 10 N.'
      },
      {
        question: 'Which phenomenon explains why the sky appears blue?',
        options: ['Total internal reflection', 'Rayleigh scattering', 'Diffraction', 'Polarization'],
        correct: 1,
        explanation: 'Shorter blue wavelengths scatter much more strongly (∝ 1/λ⁴) by atmospheric molecules.'
      },
      {
        question: 'Two resistors of 6 Ω and 3 Ω are connected in parallel. Their equivalent resistance is:',
        options: ['9 Ω', '4.5 Ω', '2 Ω', '1.5 Ω'],
        correct: 2,
        explanation: '1/R = 1/6 + 1/3 = 3/6 = 1/2 ⇒ R = 2 Ω.'
      }
    ],
    Chemistry: [
      {
        question: 'Which of the following is the strongest acid in aqueous solution?',
        options: ['HF', 'HCl', 'HBr', 'HI'],
        correct: 3,
        explanation: 'Down Group 17, H–X bond dissociation enthalpy decreases, making HI the strongest hydrohalic acid.'
      },
      {
        question: 'What is the hybridization of carbon in ethene (C₂H₄)?',
        options: ['sp', 'sp²', 'sp³', 'dsp²'],
        correct: 1,
        explanation: 'Each carbon in C₂H₄ forms 3 sigma bonds and 1 pi bond, corresponding to sp² hybridization.'
      },
      {
        question: 'What is the pH of a 0.001 M HCl solution at 25°C?',
        options: ['1', '2', '3', '11'],
        correct: 2,
        explanation: 'pH = −log₁₀[H⁺] = −log₁₀(10⁻³) = 3.'
      },
      {
        question: 'Which gas is evolved when zinc reacts with dilute sulphuric acid?',
        options: ['Oxygen', 'Hydrogen', 'Sulphur dioxide', 'Nitrogen'],
        correct: 1,
        explanation: 'Zn + H₂SO₄ → ZnSO₄ + H₂↑ (Hydrogen gas).'
      }
    ],
    Biology: [
      {
        question: 'Which organelle is known as the "Powerhouse of the Cell" because it synthesizes ATP via oxidative phosphorylation?',
        options: ['Golgi apparatus', 'Ribosome', 'Mitochondria', 'Lysosome'],
        correct: 2,
        explanation: 'Mitochondria carry out aerobic respiration and generate most cellular ATP.'
      },
      {
        question: 'Which blood group is known as the Universal Donor for packed red blood cells?',
        options: ['AB+', 'O−', 'O+', 'A−'],
        correct: 1,
        explanation: 'O− RBCs lack A, B, and Rh(D) antigens on their membrane, preventing agglutination.'
      },
      {
        question: 'In human DNA, Adenine (A) always pairs with Thymine (T) via:',
        options: ['Two hydrogen bonds', 'Three hydrogen bonds', 'One covalent bond', 'Disulphide bond'],
        correct: 0,
        explanation: 'Chargaff & Watson-Crick base pairing: A=T (2 H-bonds) and G≡C (3 H-bonds).'
      },
      {
        question: 'Which enzyme initiates starch digestion in the human mouth?',
        options: ['Pepsin', 'Trypsin', 'Salivary amylase', 'Lipase'],
        correct: 2,
        explanation: 'Salivary amylase (ptyalin) hydrolyzes starch into maltose at pH ~6.8.'
      }
    ],
    Maths: [
      {
        question: 'What is the derivative of sin(x²) with respect to x?',
        options: ['cos(x²)', '2x cos(x²)', '−2x cos(x²)', '2 sin(x) cos(x)'],
        correct: 1,
        explanation: 'By chain rule: d/dx [sin(x²)] = cos(x²) · d/dx(x²) = 2x cos(x²).'
      },
      {
        question: 'If log₁₀(x) = 3, what is the value of x?',
        options: ['30', '100', '1000', '300'],
        correct: 2,
        explanation: 'log₁₀(x) = 3 ⇔ x = 10³ = 1000.'
      },
      {
        question: 'The sum of the interior angles of a regular hexagon is:',
        options: ['540°', '720°', '900°', '1080°'],
        correct: 1,
        explanation: 'Sum = (n − 2) × 180° = (6 − 2) × 180° = 720°.'
      },
      {
        question: 'If det(A) = 4 for a 2×2 matrix A, then det(3A) equals:',
        options: ['12', '24', '36', '48'],
        correct: 2,
        explanation: 'For an n×n matrix, det(kA) = kⁿ det(A) = 3² × 4 = 36.'
      }
    ],
    GA: [
      {
        question: 'The Reserve Bank of India (RBI) was established on 1 April 1935 on the recommendation of which commission?',
        options: ['Simon Commission', 'Hilton Young Commission', 'Narasimham Committee', 'Kelkar Committee'],
        correct: 1,
        explanation: 'RBI was set up under the RBI Act, 1934 based on the Royal Commission on Indian Currency and Finance (Hilton Young Commission).'
      },
      {
        question: 'What is the rate at which RBI lends short-term funds to commercial banks against government securities?',
        options: ['Reverse Repo Rate', 'Repo Rate', 'CRR', 'SLR'],
        correct: 1,
        explanation: 'Repo Rate (Repurchase Option Rate) is the policy rate at which RBI injects short-term liquidity.'
      },
      {
        question: 'Which Article of the Indian Constitution abolishes Untouchability?',
        options: ['Article 14', 'Article 17', 'Article 21', 'Article 32'],
        correct: 1,
        explanation: 'Article 17 under Fundamental Rights abolishes untouchability and forbids its practice in any form.'
      },
      {
        question: 'Which Indian state has the longest coastline?',
        options: ['Maharashtra', 'Andhra Pradesh', 'Tamil Nadu', 'Gujarat'],
        correct: 3,
        explanation: 'Gujarat has the longest coastline in India (~1,600 km).'
      }
    ]
  };
  const arr = banks[subject] || banks.GA;
  return arr[idx % arr.length];
};

const BUILTIN_MOCKS = [
  {
    id: 'builtin-rbi-assistant-100',
    title: 'RBI Assistant Prelims Full 100Q CBT Mock',
    category: 'Banking & RBI',
    isPaid: false,
    price: 0,
    positiveMark: 1,
    negativeMark: 0.25,
    durationMin: 60,
    badge: 'FREE • 100Q',
    sections: [
      { name: 'English Language', durationMin: 20 },
      { name: 'Numerical Ability', durationMin: 20 },
      { name: 'Reasoning Ability', durationMin: 20 }
    ],
    questions: buildFullMockQuestions([
      { section: 'English Language', count: 30, seeds: [], generator: makeEnglishQ },
      { section: 'Numerical Ability', count: 35, seeds: [], generator: makeQuantQ },
      { section: 'Reasoning Ability', count: 35, seeds: [], generator: makeReasoningQ }
    ])
  },
  {
    id: 'builtin-neet-ug-100',
    title: 'NEET UG 2026 Complete PCB Simulator Mock',
    category: 'NEET UG',
    isPaid: false,
    price: 0,
    positiveMark: 4,
    negativeMark: 1,
    durationMin: 90,
    badge: 'FREE • 100Q',
    sections: [
      { name: 'Biology (Botany & Zoology)', durationMin: 40 },
      { name: 'Chemistry', durationMin: 25 },
      { name: 'Physics', durationMin: 25 }
    ],
    questions: buildFullMockQuestions([
      { section: 'Biology (Botany & Zoology)', count: 50, seeds: [], generator: (i) => makeScienceQ('Biology', i) },
      { section: 'Chemistry', count: 25, seeds: [], generator: (i) => makeScienceQ('Chemistry', i) },
      { section: 'Physics', count: 25, seeds: [], generator: (i) => makeScienceQ('Physics', i) }
    ])
  },
  {
    id: 'builtin-jee-main-75',
    title: 'JEE Main 2026 NTA Pattern PCM Full Mock',
    category: 'JEE Main',
    isPaid: false,
    price: 0,
    positiveMark: 4,
    negativeMark: 1,
    durationMin: 180,
    badge: 'FREE • 75Q',
    sections: [
      { name: 'Physics', durationMin: 60 },
      { name: 'Chemistry', durationMin: 60 },
      { name: 'Mathematics', durationMin: 60 }
    ],
    questions: buildFullMockQuestions([
      { section: 'Physics', count: 25, seeds: [], generator: (i) => makeScienceQ('Physics', i) },
      { section: 'Chemistry', count: 25, seeds: [], generator: (i) => makeScienceQ('Chemistry', i) },
      { section: 'Mathematics', count: 25, seeds: [], generator: (i) => makeScienceQ('Maths', i) }
    ])
  },
  {
    id: 'builtin-ssc-cgl-100',
    title: 'SSC CGL Tier-1 All-India 100Q Free Mock',
    category: 'SSC & Railways',
    isPaid: false,
    price: 0,
    positiveMark: 2,
    negativeMark: 0.5,
    durationMin: 60,
    badge: 'FREE • 100Q',
    sections: [
      { name: 'General Intelligence', durationMin: 15 },
      { name: 'General Awareness', durationMin: 12 },
      { name: 'Quantitative Aptitude', durationMin: 20 },
      { name: 'English Comprehension', durationMin: 13 }
    ],
    questions: buildFullMockQuestions([
      { section: 'General Intelligence', count: 25, seeds: [], generator: makeReasoningQ },
      { section: 'General Awareness', count: 25, seeds: [], generator: (i) => makeScienceQ('GA', i) },
      { section: 'Quantitative Aptitude', count: 25, seeds: [], generator: makeQuantQ },
      { section: 'English Comprehension', count: 25, seeds: [], generator: makeEnglishQ }
    ])
  },
  {
    id: 'builtin-cuet-ug-50',
    title: 'CUET UG General Test + English CBT Paper',
    category: 'CUET UG',
    isPaid: false,
    price: 0,
    positiveMark: 5,
    negativeMark: 1,
    durationMin: 45,
    badge: 'FREE • 50Q',
    sections: [
      { name: 'General Test', durationMin: 25 },
      { name: 'English Language', durationMin: 20 }
    ],
    questions: buildFullMockQuestions([
      { section: 'General Test', count: 30, seeds: [], generator: (i) => (i % 2 === 0 ? makeQuantQ(i) : makeScienceQ('GA', i)) },
      { section: 'English Language', count: 20, seeds: [], generator: makeEnglishQ }
    ])
  },
  {
    id: 'builtin-cbse-12-pcm',
    title: 'CBSE Class 12 Boards Competency MCQ Sprint',
    category: 'CBSE Boards',
    isPaid: false,
    price: 0,
    positiveMark: 1,
    negativeMark: 0,
    durationMin: 45,
    badge: 'FREE • 45Q',
    sections: [
      { name: 'Physics', durationMin: 15 },
      { name: 'Chemistry', durationMin: 15 },
      { name: 'Mathematics', durationMin: 15 }
    ],
    questions: buildFullMockQuestions([
      { section: 'Physics', count: 15, seeds: [], generator: (i) => makeScienceQ('Physics', i) },
      { section: 'Chemistry', count: 15, seeds: [], generator: (i) => makeScienceQ('Chemistry', i) },
      { section: 'Mathematics', count: 15, seeds: [], generator: (i) => makeScienceQ('Maths', i) }
    ])
  },
  {
    id: 'builtin-ibps-po-pro',
    title: 'IBPS PO Prelims Rank Booster Pro Mock #1',
    category: 'Banking & RBI',
    isPaid: true,
    price: 29,
    positiveMark: 1,
    negativeMark: 0.25,
    durationMin: 60,
    badge: 'PRO • 100Q',
    sections: [
      { name: 'English Language', durationMin: 20 },
      { name: 'Quantitative Aptitude', durationMin: 20 },
      { name: 'Reasoning Ability', durationMin: 20 }
    ],
    questions: buildFullMockQuestions([
      { section: 'English Language', count: 30, seeds: [], generator: makeEnglishQ },
      { section: 'Quantitative Aptitude', count: 35, seeds: [], generator: makeQuantQ },
      { section: 'Reasoning Ability', count: 35, seeds: [], generator: makeReasoningQ }
    ])
  },
  {
    id: 'builtin-nda-clat-pro',
    title: 'UPSC NDA & CLAT Legal + GK Power Mock',
    category: 'Defence & Law',
    isPaid: true,
    price: 39,
    positiveMark: 4,
    negativeMark: 1.33,
    durationMin: 60,
    badge: 'PRO • 60Q',
    sections: [
      { name: 'General Knowledge & Polity', durationMin: 25 },
      { name: 'English & Legal Reasoning', durationMin: 20 },
      { name: 'Mathematics', durationMin: 15 }
    ],
    questions: buildFullMockQuestions([
      { section: 'General Knowledge & Polity', count: 25, seeds: [], generator: (i) => makeScienceQ('GA', i) },
      { section: 'English & Legal Reasoning', count: 20, seeds: [], generator: makeEnglishQ },
      { section: 'Mathematics', count: 15, seeds: [], generator: (i) => makeScienceQ('Maths', i) }
    ])
  }
];

// ============================================================================
// 12 INTERACTIVE INFOGRAPHICS & MNEMONICS BOARDS
// ============================================================================
const INFOGRAPHIC_BOARDS = [
  {
    id: 'mnemonics',
    title: 'Mnemonics Vault',
    subtitle: 'Instant memory hooks for GK, Science & Polity',
    gradient: 'from-indigo-600 to-violet-600',
    items: [
      { title: 'TEARS OF OLD PM', tag: 'Polity • 12 Schedules', detail: 'Territories, Emoluments, Affirmations, Rajya Sabha, Scheduled Areas, Other Scheduled Areas, Federal Lists, Official Languages, Land Reforms, Defection, Panchayats, Municipalities.' },
      { title: 'BHAJSA', tag: 'History • Mughals', detail: 'Babur → Humayun → Akbar → Jahangir → Shah Jahan → Aurangzeb (Chronological order of Great Mughals).' },
      { title: 'OIL RIG', tag: 'Chemistry • Redox', detail: 'Oxidation Is Loss of electrons; Reduction Is Gain of electrons.' },
      { title: 'KING PHILIP CAME OVER...', tag: 'Biology • Taxonomy', detail: 'Kingdom → Phylum → Class → Order → Family → Genus → Species (King Philip Came Over For Good Soup).' },
      { title: 'VIBGYOR', tag: 'Physics • Optics', detail: 'Violet (shortest λ ~400nm, max deviation) to Red (longest λ ~700nm, min deviation).' },
      { title: 'G7 Countries — JUICE GF', tag: 'Static GK', detail: 'Japan, USA, Italy, Canada, England (UK), Germany, France.' }
    ]
  },
  {
    id: 'alphabet',
    title: 'Alphabet Pairs & EJOTY',
    subtitle: 'Opposite letters + 3-step & 5-step anchors',
    gradient: 'from-emerald-600 to-teal-600',
    items: [
      { title: 'EJOTY (Multiples of 5)', tag: 'Speed Anchor', detail: 'E=5, J=10, O=15, T=20, Y=25. Find any letter’s rank in under 1 second!' },
      { title: 'CFILORUX (Multiples of 3)', tag: 'Speed Anchor', detail: 'C=3, F=6, I=9, L=12, O=15, R=18, U=21, X=24. Ideal for coding-decoding.' },
      { title: 'A↔Z • B↔Y • C↔X • D↔W', tag: 'Sum = 27', detail: 'AZad, BoY, CruX, DeW. Every opposite pair sums to 27.' },
      { title: 'E↔V • F↔U • G↔T • H↔S', tag: 'Sum = 27', detail: 'EVening, FUn, GT Road, High School.' },
      { title: 'I↔R • J↔Q • K↔P • L↔O • M↔N', tag: 'Sum = 27', detail: 'Indian Railway, Jungle Queen, Kanpur, LOve, MaN.' }
    ]
  },
  {
    id: 'fractions',
    title: 'Fraction-to-Percentage Bars',
    subtitle: 'Must-know DI & Percentage conversions',
    gradient: 'from-amber-500 to-orange-600',
    type: 'bars',
    items: [
      { title: '1/2 = 50%', pct: 50, tag: 'Base', detail: 'Half of any number; 3/2 = 150%.' },
      { title: '1/3 = 33.33%', pct: 33.33, tag: 'High-Freq', detail: '2/3 = 66.67%. Extremely common in Profit & Loss.' },
      { title: '1/4 = 25%', pct: 25, tag: 'Base', detail: '3/4 = 75%; 5/4 = 125%.' },
      { title: '1/6 = 16.67%', pct: 16.67, tag: 'DI Trap', detail: '5/6 = 83.33%. Memorize 16⅔% = 1/6 for instant SI/CI.' },
      { title: '1/7 = 14.28%', pct: 14.28, tag: 'Super Useful', detail: '2/7 = 28.56%, 3/7 = 42.84%, 4/7 = 57.12%.' },
      { title: '1/8 = 12.5%', pct: 12.5, tag: 'Banking Fav', detail: '3/8 = 37.5%, 5/8 = 62.5%, 7/8 = 87.5%.' },
      { title: '1/9 = 11.11%', pct: 11.11, tag: 'Pattern', detail: 'Multiply numerator by 11.11: 4/9 = 44.44%, 7/9 = 77.77%.' },
      { title: '1/11 = 9.09%', pct: 9.09, tag: 'Pattern', detail: 'Multiply numerator by 9.09: 3/11 = 27.27%, 5/11 = 45.45%.' },
      { title: '1/12 = 8.33%', pct: 8.33, tag: 'DI Fav', detail: '5/12 = 41.67%, 7/12 = 58.33%.' }
    ]
  },
  {
    id: 'squares',
    title: 'Squares (1–30) & Cubes (1–20)',
    subtitle: 'Tap any range to reveal exact exam values',
    gradient: 'from-fuchsia-600 to-pink-600',
    items: [
      { title: 'Squares 11² – 15²', tag: 'Daily Drill', detail: '11²=121 • 12²=144 • 13²=169 • 14²=196 • 15²=225' },
      { title: 'Squares 16² – 20²', tag: 'Daily Drill', detail: '16²=256 • 17²=289 • 18²=324 • 19²=361 • 20²=400' },
      { title: 'Squares 21² – 25²', tag: 'Mirror Pair', detail: '21²=441 • 22²=484 • 23²=529 • 24²=576 • 25²=625' },
      { title: 'Squares 26² – 30²', tag: 'High Yield', detail: '26²=676 • 27²=729 • 28²=784 • 29²=841 • 30²=900' },
      { title: 'Cubes 1³ – 10³', tag: 'Series Core', detail: '1, 8, 27, 64, 125, 216, 343, 512, 729, 1000' },
      { title: 'Cubes 11³ – 20³', tag: 'Rank Saver', detail: '11³=1331 • 12³=1728 • 13³=2197 • 14³=2744 • 15³=3375 • 16³=4096 • 17³=4913 • 18³=5832 • 19³=6859 • 20³=8000' }
    ]
  },
  {
    id: 'syllogism',
    title: 'Syllogism Venn Diagrams',
    subtitle: 'Zero-error rules for All, Some, No & Only a Few',
    gradient: 'from-rose-500 to-red-600',
    type: 'venn',
    items: [
      { title: 'All A are B', venn: 'all', tag: 'Subset', detail: 'Circle A sits completely inside B. Definite: Some B are A, Some A are B. Possibility: All B being A is possible.' },
      { title: 'Some A are B', venn: 'some', tag: 'Overlap', detail: 'Partial intersection between A and B. Neither "No A is B" nor "All A are B" is definite.' },
      { title: 'No A is B', venn: 'no', tag: 'Disjoint', detail: 'Complete separation with cross line. Definite: No B is A; Some A are not B.' },
      { title: 'Only a Few A are B', venn: 'onlyfew', tag: 'IBPS Favorite', detail: 'Means BOTH "Some A are B" AND "Some A are NOT B". So "All A can be B" is FALSE, while "All B can be A" is TRUE!' }
    ]
  },
  {
    id: 'quant',
    title: 'Quant Formula Groups',
    subtitle: 'SI/CI, Time-Speed, Algebra & Mensuration',
    gradient: 'from-blue-600 to-cyan-600',
    items: [
      { title: 'Successive % Change', tag: 'Arithmetic', detail: 'Net % = x + y + (xy)/100. Example: +20% and −20% = 20 − 20 − 4 = −4% loss.' },
      { title: 'CI − SI Difference (2 yrs)', tag: 'Banking Core', detail: 'Diff(2 yrs) = P × (R/100)². For 3 yrs: P(R/100)² × (3 + R/100).' },
      { title: 'Average Speed (Equal Dist)', tag: 'TSD', detail: 'Avg Speed = 2xy / (x + y). Never take simple (x+y)/2!' },
      { title: 'Boats & Streams', tag: 'TSD', detail: 'Downstream D = u + v; Upstream U = u − v; Still water u = (D+U)/2; Stream v = (D−U)/2.' },
      { title: 'Mensuration Quickies', tag: 'Geometry', detail: 'Equilateral Δ Area = (√3/4)a² • Sphere Vol = (4/3)πr³ • Cone CSA = πrl.' }
    ]
  },
  {
    id: 'grammar',
    title: 'Grammar Golden Rules',
    subtitle: 'Top error-spotting traps & idioms',
    gradient: 'from-violet-600 to-purple-700',
    items: [
      { title: 'No Sooner ... Than', tag: 'Conjunctions', detail: 'Always use inversion + "than": "No sooner DID he arrive THAN it rained." Never pair with "when".' },
      { title: 'Hardly / Scarcely ... When', tag: 'Conjunctions', detail: '"Hardly HAD she finished WHEN the bell rang." Never pair with "than".' },
      { title: 'Each / Every / Either / Neither', tag: 'SVA', detail: 'Always take a SINGULAR verb: "Each of the boys IS ready."' },
      { title: 'As well as / Along with', tag: 'SVA Trap', detail: 'Verb agrees with the FIRST subject: "The captain, along with his players, WAS honored."' },
      { title: 'Prefer / Senior / Junior + TO', tag: 'Preposition', detail: 'Use "to" instead of "than": "I prefer tea TO coffee." "He is senior TO me."' }
    ]
  },
  {
    id: 'banking',
    title: 'Banking & Economy Terms',
    subtitle: 'RBI Monetary Policy, Basel & Ratios',
    gradient: 'from-teal-600 to-emerald-700',
    items: [
      { title: 'Repo & Reverse Repo', tag: 'MPC Tools', detail: 'Repo: Banks borrow from RBI against G-Secs. Reverse Repo: RBI absorbs liquidity from banks.' },
      { title: 'CRR vs SLR', tag: 'Reserve Ratios', detail: 'CRR: Cash parked with RBI (0% interest). SLR: Liquid assets (Cash/Gold/G-Sec) kept by bank itself.' },
      { title: 'PCA Framework', tag: 'RBI Supervision', detail: 'Prompt Corrective Action triggered when a bank breaches thresholds in CRAR, Net NPA, or Leverage.' },
      { title: 'NPA (90-Day Rule)', tag: 'Asset Quality', detail: 'Loan where interest/principal remains overdue >90 days. Categories: Sub-standard, Doubtful, Loss.' }
    ]
  },
  {
    id: 'polity',
    title: 'Indian Polity Essentials',
    subtitle: 'Key Articles, Writs & Amendments',
    gradient: 'from-sky-600 to-indigo-700',
    items: [
      { title: '5 Writs (Art 32 & 226)', tag: 'Fundamental Rights', detail: 'Habeas Corpus (produce body), Mandamus (command), Prohibition (forbid), Certiorari (quash), Quo Warranto (by what authority).' },
      { title: '42nd Amendment (1976)', tag: 'Mini Constitution', detail: 'Added Socialist, Secular, Integrity to Preamble + Fundamental Duties (Part IV-A, Art 51A).' },
      { title: 'Emergency Articles', tag: 'Quick Trio', detail: 'Art 352: National Emergency • Art 356: President’s Rule • Art 360: Financial Emergency (never invoked).' }
    ]
  },
  {
    id: 'reasoning',
    title: 'Reasoning Shortcuts',
    subtitle: 'Clocks, Calendars, Blood Relations & Seating',
    gradient: 'from-purple-600 to-fuchsia-700',
    items: [
      { title: 'Clock Angle Formula', tag: '1-Line Formula', detail: 'Angle θ = |30H − 5.5M|. If θ > 180°, reflex angle = 360° − θ.' },
      { title: 'Inequality Priority Rule', tag: 'IBPS 5 Marks', detail: 'Priority chain: > over ≥ over = (and < over ≤ over =). Opposite signs between two elements ⇒ No definite relation.' },
      { title: 'Circular Seating Tip', tag: 'Puzzle Hack', detail: 'Facing Center: Right = Counter-Clockwise, Left = Clockwise. Facing Outside: Exact opposite!' }
    ]
  },
  {
    id: 'science',
    title: 'JEE / NEET / CBSE Key Laws',
    subtitle: 'High-yield Physics, Chemistry & Bio laws',
    gradient: 'from-cyan-600 to-blue-700',
    items: [
      { title: 'Lens & Mirror Formula', tag: 'Physics', detail: 'Mirror: 1/v + 1/u = 1/f • Lens: 1/v − 1/u = 1/f (Follow New Cartesian sign convention).' },
      { title: 'Ideal Gas & Nernst', tag: 'Chemistry', detail: 'PV = nRT • At 298K, E = E° − (0.0591/n) log Q.' },
      { title: 'Cell Cycle Checkpoints', tag: 'Biology', detail: 'G1 → S (DNA replication, 2C→4C; chromosome count stays 2n) → G2 → M phase.' }
    ]
  },
  {
    id: 'computer',
    title: 'Computer & Static GK',
    subtitle: 'OSI Layers, Shortcuts & UNESCO/Parks',
    gradient: 'from-slate-700 to-indigo-800',
    items: [
      { title: '7 OSI Layers (PDNTSPA)', tag: 'Networking', detail: 'Please Do Not Throw Sausage Pizza Away: Physical, Data Link, Network, Transport, Session, Presentation, Application.' },
      { title: 'Memory Hierarchy', tag: 'Hardware', detail: 'Fastest → Slowest: Registers → L1/L2/L3 Cache → RAM → SSD/HDD → Optical/Tape.' },
      { title: 'Key Port Numbers', tag: 'Protocols', detail: 'HTTP: 80 • HTTPS: 443 • FTP: 21 • SSH: 22 • SMTP: 25 • DNS: 53.' }
    ]
  }
];

const TIPS_PLAYBOOK = [
  {
    category: 'Time Management',
    title: 'The 2-Pass CBT Strategy (Never Get Stuck!)',
    badge: 'High Impact',
    summary: 'Scan and solve all 30-second sitters first before touching lengthier puzzles or calculations.',
    steps: [
      'Pass 1 (First 60% time): Attempt direct, high-confidence questions. If a question takes >45 seconds with no clear path, hit "Mark for Review" and move on immediately.',
      'Pass 2 (Last 40% time): Filter your violet Marked tiles in the palette and crack medium-length puzzles without panic.'
    ]
  },
  {
    category: 'Negative Marking',
    title: 'The 50-50 Elimination Breakeven Rule',
    badge: 'Accuracy',
    summary: 'Know mathematically when an educated guess boosts your score vs destroys it.',
    steps: [
      'In -1/4 exams (Banking, SSC, JEE/NEET +4/-1): Eliminating 2 out of 4 options gives positive expected value (+0.375 per question in +1/-0.25).',
      'Never blind-guess among 4–5 options; one wrong guess wipes out 25% of a hard-earned correct answer AND hurts percentile normalization.'
    ]
  },
  {
    category: 'Analysis Ritual',
    title: 'The 30-Minute Post-Mock Error Log',
    badge: 'Topper Habit',
    summary: 'Taking mocks without reviewing mistakes repeats the exact same score plateau.',
    steps: [
      'Open the "Mistakes" tab right after submitting every ScoreOwl mock.',
      'Tag each wrong answer as: (1) Concept Gap, (2) Silly Calculation Error, or (3) Time-Trap Rush—fix Silly Errors first for the fastest +15 mark jump.'
    ]
  },
  {
    category: 'Exam Temperament',
    title: 'Resetting Between Sectional Auto-Switches',
    badge: 'Mindset',
    summary: 'Don’t carry regret from a tough Quant section into Reasoning.',
    steps: [
      'Take one 4-second deep breath whenever a sectional timer hits 00:00 and switches.',
      'Remember: if a paper feels brutally hard for you, it is hard for everyone—stay calm and protect accuracy.'
    ]
  }
];

const DOS_DONTS_ARTICLES = [
  {
    id: 'exam-day',
    label: 'Exam Day Protocol',
    dos: [
      'Carry 2 printed copies of your Admit Card, original Govt Photo ID (exact name match), and 2 passport photos.',
      'Reach the CBT exam centre at least 45 minutes before gate closing time.',
      'Check your mouse scroll wheel, left-click responsiveness, and monitor brightness during the pre-test login check.',
      'Keep your rough sheet neat with question numbers so you can re-verify Marked questions in Pass 2.'
    ],
    donts: [
      'Do NOT wear metallic jewelry, smartwatches, rings, or heavy jackets that delay frisking.',
      'Do NOT panic if the first 3 questions look unfamiliar—skip them cleanly and build rhythm from Q4.',
      'Do NOT try a brand-new section order or radical guessing strategy on the actual exam day.'
    ]
  },
  {
    id: 'last-week',
    label: 'Final 7 Days Plan',
    dos: [
      'Take 1 full-length CBT mock at your exact exam shift timing (e.g., 9:00 AM or 2:00 PM) to sync your biological clock.',
      'Revise your Infographics & Mnemonics Vault (Squares, Fractions, Grammar Rules, Formulas) for 20 minutes daily.',
      'Sleep 7.5 hours consistently so working memory and reading comprehension stay sharp.'
    ],
    donts: [
      'Do NOT start completely untouched heavy chapters 48 hours before the exam.',
      'Do NOT compare mock percentiles in stressful Telegram groups the night before.',
      'Do NOT pull an all-nighter before exam morning—sleep deprivation causes 3× more silly errors.'
    ]
  },
  {
    id: 'cbt-interface',
    label: 'NTA / IBPS CBT Habits',
    dos: [
      'Always click "Save & Next" after selecting an option—simply clicking an option without saving or marking can leave answers unrecorded on real NTA/TCS iON terminals.',
      'Use "Mark for Review" strategically: remember that Marked & Answered (violet + green dot) IS evaluated on NTA/IBPS.',
      'Adjust font size (A+ / A−) early if reading long RC passages strains your eyes.'
    ],
    donts: [
      'Do NOT press F5, Refresh, or Backspace outside input boxes on real exam computers.',
      'Do NOT spend 4+ minutes defending your ego on a single puzzle or integration problem.'
    ]
  }
];

// ============================================================================
// UTILITY HELPERS
// ============================================================================
const fmtTime = (sec) => {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
};

const fmtDate = (ts) => {
  if (!ts) return 'Just now';
  try {
    return new Date(ts).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (_) {
    return '';
  }
};

const lsGet = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (_) {
    return fallback;
  }
};

const lsSet = (key, val) => {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch (_) {}
};

// ============================================================================
// SUB-COMPONENT: BRAND MARK
// ============================================================================
function BrandLogo({ settings, size = 36 }) {
  const [imgErr, setImgErr] = useState(false);
  useEffect(() => setImgErr(false), [settings.logoUrl]);

  if (settings.logoUrl && !imgErr) {
    return (
      <img
        src={settings.logoUrl}
        alt={settings.brandName}
        onError={() => setImgErr(true)}
        style={{ width: size, height: size }}
        className="rounded-xl object-cover shadow-sm shrink-0 bg-white"
      />
    );
  }
  return (
    <div
      style={{
        width: size,
        height: size,
        background: `linear-gradient(135deg, ${settings.primaryColor}, ${settings.secondaryColor})`
      }}
      className="rounded-xl flex items-center justify-center text-white font-black shadow-md shrink-0"
    >
      <GraduationCap className="w-5 h-5" />
    </div>
  );
}

// ============================================================================
// SUB-COMPONENT: SYLLOGISM SVG MINI VENN
// ============================================================================
function MiniVenn({ type }) {
  return (
    <svg viewBox="0 0 160 80" className="w-36 h-18 mx-auto my-2">
      {type === 'all' && (
        <>
          <circle cx="80" cy="40" r="32" fill="rgba(79,70,229,0.14)" stroke="#4F46E5" strokeWidth="2.5" />
          <circle cx="80" cy="44" r="17" fill="rgba(16,185,129,0.22)" stroke="#10B981" strokeWidth="2.5" />
          <text x="80" y="21" textAnchor="middle" fontSize="11" fontWeight="700" fill="#4F46E5">B</text>
          <text x="80" y="48" textAnchor="middle" fontSize="11" fontWeight="700" fill="#059669">A</text>
        </>
      )}
      {type === 'some' && (
        <>
          <circle cx="62" cy="40" r="26" fill="rgba(79,70,229,0.18)" stroke="#4F46E5" strokeWidth="2.5" />
          <circle cx="98" cy="40" r="26" fill="rgba(16,185,129,0.18)" stroke="#10B981" strokeWidth="2.5" />
          <text x="50" y="44" textAnchor="middle" fontSize="11" fontWeight="700" fill="#4F46E5">A</text>
          <text x="110" y="44" textAnchor="middle" fontSize="11" fontWeight="700" fill="#059669">B</text>
        </>
      )}
      {type === 'no' && (
        <>
          <circle cx="42" cy="40" r="24" fill="rgba(244,63,94,0.15)" stroke="#F43F5E" strokeWidth="2.5" />
          <circle cx="118" cy="40" r="24" fill="rgba(79,70,229,0.15)" stroke="#4F46E5" strokeWidth="2.5" />
          <line x1="68" y1="40" x2="92" y2="40" stroke="#F43F5E" strokeWidth="2.5" strokeDasharray="3 3" />
          <text x="80" y="34" textAnchor="middle" fontSize="12" fontWeight="900" fill="#F43F5E">×</text>
          <text x="42" y="44" textAnchor="middle" fontSize="11" fontWeight="700" fill="#E11D48">A</text>
          <text x="118" y="44" textAnchor="middle" fontSize="11" fontWeight="700" fill="#4F46E5">B</text>
        </>
      )}
      {type === 'onlyfew' && (
        <>
          <circle cx="62" cy="40" r="26" fill="rgba(124,58,237,0.18)" stroke="#7C3AED" strokeWidth="2.5" />
          <circle cx="98" cy="40" r="26" fill="rgba(16,185,129,0.18)" stroke="#10B981" strokeWidth="2.5" />
          <text x="48" y="44" textAnchor="middle" fontSize="11" fontWeight="700" fill="#7C3AED">A (−)</text>
          <text x="80" y="44" textAnchor="middle" fontSize="10" fontWeight="800" fill="#059669">✓</text>
          <text x="112" y="44" textAnchor="middle" fontSize="11" fontWeight="700" fill="#059669">B</text>
        </>
      )}
    </svg>
  );
}

// ============================================================================
// MAIN STUDENT PWA COMPONENT
// ============================================================================
export default function App() {
  // Theme (Light / Calm Solid Dark)
  const [darkMode, setDarkMode] = useState(() => lsGet('scoreowl_dark', false));

  // Global Admin-Synced Settings
  const [settings, setSettings] = useState(() => ({
    ...DEFAULT_SETTINGS,
    ...lsGet('scoreowl_settings_cache', {})
  }));

  // Auth & User Profile
  const [cloudUser, setCloudUser] = useState(null);
  const [authReady, setAuthReady] = useState(!fbAuth);
  const [profile, setProfile] = useState(() => lsGet('scoreowl_profile', null));
  const [entitlements, setEntitlements] = useState({ isPro: false, unlockedMocks: [] });

  // Auth Screen UI State
  const [entryView, setEntryView] = useState('landing'); // 'landing' | 'auth'
  const [authTab, setAuthTab] = useState('signin'); // 'signin' | 'register'
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [miniPreviewAns, setMiniPreviewAns] = useState(null);
  const [authForm, setAuthForm] = useState({
    fullName: '',
    email: '',
    mobile: '',
    gender: 'Prefer not to say',
    dob: '',
    targetExam: TARGET_EXAM_OPTIONS[0],
    password: ''
  });

  // Navigation & Subviews
  const [activeTab, setActiveTab] = useState('home'); // home | mocks | infographics | tips | dos | profile
  const [subView, setSubView] = useState(null);
  // subView: null | { type: 'instructions', mock } | { type: 'exam', mock } | { type: 'results', attempt } | { type: 'board', board }

  // Mocks, History & Payments
  const [cloudMocks, setCloudMocks] = useState([]);
  const [history, setHistory] = useState(() => lsGet('scoreowl_history', []));
  const [myPayments, setMyPayments] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [mockSearch, setMockSearch] = useState('');

  // UPI Checkout Modal State
  const [checkoutModal, setCheckoutModal] = useState(null); // { plan: 'single'|'monthly'|'yearly', mock? }
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [utrInput, setUtrInput] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);

  // PWA Install Prompt
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [showInstallBanner, setShowInstallBanner] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  // Exam Engine State
  const [agreeRules, setAgreeRules] = useState(false);
  const [examState, setExamState] = useState(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [confirmModal, setConfirmModal] = useState(null); // 'nextSection' | 'submit' | 'exit'
  const [fontSizeLarge, setFontSizeLarge] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Results / Analysis State
  const [analysisViewMode, setAnalysisViewMode] = useState('cards'); // 'cards' | 'table'
  const [solSectionFilter, setSolSectionFilter] = useState('All');
  const [solStatusFilter, setSolStatusFilter] = useState('wrong'); // wrong | correct | skipped | all
  const [solVisibleCount, setSolVisibleCount] = useState(25);
  const [qJumpOpen, setQJumpOpen] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  // Study Boards / Articles State
  const [expandedCards, setExpandedCards] = useState({});
  const [expandedTips, setExpandedTips] = useState({ 0: true });
  const [activeArticleId, setActiveArticleId] = useState(DOS_DONTS_ARTICLES[0].id);

  // Profile Edit State
  const [profileForm, setProfileForm] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  // Toast
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const showToast = useCallback((msg, type = 'info') => {
    setToast({ msg, type });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  // ============================================================================
  // SYNC DARK MODE, DYNAMIC BRAND CSS VARS, PWA INSTALL & SCROLL-TO-TOP
  // ============================================================================
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    lsSet('scoreowl_dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--brand-primary', settings.primaryColor || '#4F46E5');
    root.style.setProperty('--brand-secondary', settings.secondaryColor || '#7C3AED');
    root.style.setProperty('--brand-accent', settings.accentColor || '#7E22CE');
    document.title = `${settings.brandName || 'ScoreOwl'} — CBT Exam Simulator`;
  }, [settings]);

  useEffect(() => {
    const standalone =
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      window.navigator?.standalone === true;
    setIsStandalone(standalone);

    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      if (!standalone && !lsGet('scoreowl_install_dismissed', false)) {
        setShowInstallBanner(true);
      }
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    const onScroll = () => setShowScrollTop(window.scrollY > 320);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  // Auto Scroll-to-Top on route / view / article / exam question change
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeTab, subView?.type, subView?.board?.id, activeArticleId, examState?.currentSectionIdx, examState?.currentQIdx]);

  // Smart Mobile / Browser Back-Button Interception
  useEffect(() => {
    const onPopState = () => {
      if (subView?.type === 'exam') {
        window.history.pushState({ view: 'exam' }, '');
        setConfirmModal('submit');
        return;
      }
      if (subView?.type === 'results') {
        setSubView(null);
        setActiveTab('mocks');
        return;
      }
      if (subView?.type === 'instructions') {
        setSubView(null);
        return;
      }
      if (subView?.type === 'board') {
        setSubView(null);
        setActiveTab('infographics');
        return;
      }
      if (activeTab !== 'home') {
        setActiveTab('home');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [subView, activeTab]);

  const navigateTab = (tab) => {
    window.history.pushState({ tab }, '');
    setSubView(null);
    setActiveTab(tab);
  };

  const openSubView = (sv) => {
    window.history.pushState({ subView: sv.type }, '');
    setSubView(sv);
  };

  // ============================================================================
  // FIREBASE LIVE LISTENERS (AUTH, SETTINGS, MOCKS, ENTITLEMENTS, HISTORY, PAYMENTS)
  // ============================================================================
  useEffect(() => {
    if (!fbAuth) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(fbAuth, (user) => {
      setCloudUser(user || null);
      if (user) {
        setProfile((prev) => {
          const merged = {
            uid: user.uid,
            fullName: prev?.fullName || user.displayName || user.email?.split('@')[0] || 'Student',
            email: user.email || prev?.email || '',
            mobile: prev?.mobile || '',
            gender: prev?.gender || 'Prefer not to say',
            dob: prev?.dob || '',
            qualification: prev?.qualification || '',
            targetExam: prev?.targetExam || TARGET_EXAM_OPTIONS[0],
            city: prev?.city || '',
            photoUrl: prev?.photoUrl || user.photoURL || ''
          };
          lsSet('scoreowl_profile', merged);
          return merged;
        });
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Sync Global Settings (Logo, Colors, Pricing, UPI, Coupons)
  useEffect(() => {
    if (!fbDb) return;
    const ref = doc(fbDb, 'artifacts', APP_ID, 'public', 'data', 'settings', 'global');
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const merged = { ...DEFAULT_SETTINGS, ...snap.data() };
          setSettings(merged);
          lsSet('scoreowl_settings_cache', merged);
        }
      },
      () => {}
    );
    return () => unsub();
  }, []);

  // Sync Live Published Mocks from Admin Excel Importer
  useEffect(() => {
    if (!fbDb) return;
    const ref = collection(fbDb, 'artifacts', APP_ID, 'public', 'data', 'mocks');
    const unsub = onSnapshot(
      ref,
      (snap) => {
        const list = [];
        snap.forEach((d) => {
          const data = d.data();
          if (Array.isArray(data.questions) && data.questions.length > 0) {
            list.push({ id: d.id, ...data });
          }
        });
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setCloudMocks(list);
      },
      () => {}
    );
    return () => unsub();
  }, []);

  // Sync Logged-In Student Profile, Entitlements (Pass Pro / Unlocked Mocks), History & Scoped Payments
  useEffect(() => {
    if (!fbDb || !cloudUser) return;

    const studentRef = doc(fbDb, 'artifacts', APP_ID, 'public', 'data', 'students', cloudUser.uid);
    const unsubStudent = onSnapshot(
      studentRef,
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setEntitlements({
            isPro: Boolean(d.isPro),
            unlockedMocks: Array.isArray(d.unlockedMocks) ? d.unlockedMocks : []
          });
        }
      },
      () => {}
    );

    const privProfileRef = doc(fbDb, 'artifacts', APP_ID, 'users', cloudUser.uid, 'profile', 'main');
    const unsubProfile = onSnapshot(
      privProfileRef,
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setProfile((prev) => {
            const next = { ...(prev || {}), ...d, uid: cloudUser.uid };
            lsSet('scoreowl_profile', next);
            return next;
          });
        }
      },
      () => {}
    );

    const histRef = collection(fbDb, 'artifacts', APP_ID, 'users', cloudUser.uid, 'history');
    const unsubHist = onSnapshot(
      histRef,
      (snap) => {
        const items = [];
        snap.forEach((d) => items.push({ id: d.id, ...d.data() }));
        items.sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0));
        if (items.length) {
          setHistory(items);
          lsSet('scoreowl_history', items);
        }
      },
      () => {}
    );

    // Patch A: Strictly scoped Payments Query
    const payQuery = query(
      collection(fbDb, 'artifacts', APP_ID, 'public', 'data', 'payments'),
      where('uid', '==', cloudUser.uid)
    );
    const unsubPay = onSnapshot(
      payQuery,
      (snap) => {
        const mine = [];
        snap.forEach((d) => mine.push({ id: d.id, ...d.data() }));
        mine.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setMyPayments(mine);
      },
      () => {}
    );

    return () => {
      unsubStudent();
      unsubProfile();
      unsubHist();
      unsubPay();
    };
  }, [cloudUser]);

  // Keep profile edit form synced when opening Profile tab
  useEffect(() => {
    if (profile && !profileForm) {
      setProfileForm({ ...profile });
    }
  }, [profile, profileForm]);

  // ============================================================================
  // PROFILE SAVE, AUTH HANDLERS & ENTITLEMENTS
  // ============================================================================
  const saveProfile = async (nextProfile, overrideUid = null) => {
    const uid = overrideUid || cloudUser?.uid || nextProfile.uid;
    const clean = { ...nextProfile, uid, updatedAt: Date.now() };
    setProfile(clean);
    setProfileForm(clean);
    lsSet('scoreowl_profile', clean);

    if (fbDb && uid) {
      try {
        await setDoc(
          doc(fbDb, 'artifacts', APP_ID, 'users', uid, 'profile', 'main'),
          clean,
          { merge: true }
        );
        // Respect security rules: preserve live isPro status without ever self-promoting
        await setDoc(
          doc(fbDb, 'artifacts', APP_ID, 'public', 'data', 'students', uid),
          {
            uid,
            fullName: clean.fullName || 'Student',
            email: clean.email || '',
            mobile: clean.mobile || '',
            targetExam: clean.targetExam || TARGET_EXAM_OPTIONS[0],
            city: clean.city || '',
            isPro: Boolean(entitlements.isPro),
            updatedAt: Date.now()
          },
          { merge: true }
        );
      } catch (err) {
        console.warn('Profile sync note:', err?.message);
      }
    }
  };

  // Patch A: Real Firebase Email/Password Auth
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    const email = authForm.email.trim();
    const password = authForm.password.trim();

    if (!email || password.length < 6) {
      setAuthError('Enter a valid email and a password of at least 6 characters.');
      return;
    }
    if (authTab === 'register' && !authForm.fullName.trim()) {
      setAuthError('Please enter your full name.');
      return;
    }
    if (!fbAuth) {
      setAuthError('App configuration is not ready yet. Please reload.');
      return;
    }

    setAuthBusy(true);
    try {
      const cred =
        authTab === 'register'
          ? await createUserWithEmailAndPassword(fbAuth, email, password)
          : await signInWithEmailAndPassword(fbAuth, email, password);

      const nextProfile = {
        uid: cred.user.uid,
        fullName:
          authTab === 'register'
            ? authForm.fullName.trim()
            : cred.user.displayName || profile?.fullName || email.split('@')[0],
        email: cred.user.email || email,
        mobile: authForm.mobile.trim() || profile?.mobile || '',
        gender: authForm.gender || 'Prefer not to say',
        dob: authForm.dob || '',
        targetExam: authForm.targetExam || TARGET_EXAM_OPTIONS[0],
        qualification: profile?.qualification || '',
        city: profile?.city || '',
        photoUrl: cred.user.photoURL || ''
      };
      await saveProfile(nextProfile, cred.user.uid);
      setActiveTab('home');
      setSubView(null);
      showToast(`Welcome to ${settings.brandName}!`, 'success');
    } catch (err) {
      setAuthError(err?.message?.replace('Firebase: ', '') || 'Sign in failed. Please check your credentials.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    setAuthError('');
    if (!fbAuth) {
      setAuthError('App configuration is not ready yet.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await signInWithPopup(fbAuth, new GoogleAuthProvider());
      const nextProfile = {
        uid: res.user.uid,
        fullName: res.user.displayName || res.user.email?.split('@')[0] || 'Student',
        email: res.user.email || '',
        mobile: profile?.mobile || '',
        gender: profile?.gender || 'Prefer not to say',
        dob: profile?.dob || '',
        targetExam: profile?.targetExam || TARGET_EXAM_OPTIONS[0],
        qualification: profile?.qualification || '',
        city: profile?.city || '',
        photoUrl: res.user.photoURL || ''
      };
      await saveProfile(nextProfile, res.user.uid);
      setActiveTab('home');
      setSubView(null);
      showToast(`Welcome, ${nextProfile.fullName}!`, 'success');
    } catch (err) {
      setAuthError(err?.message?.replace('Firebase: ', '') || 'Google sign-in cancelled.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    try {
      if (fbAuth) await fbSignOut(fbAuth);
    } catch (_) {}
    setCloudUser(null);
    setProfile(null);
    setProfileForm(null);
    setEntitlements({ isPro: false, unlockedMocks: [] });
    setMyPayments([]);
    localStorage.removeItem('scoreowl_profile');
    setEntryView('landing');
    showToast('Signed out cleanly.', 'info');
  };

  const handleDeleteAccount = async () => {
    try {
      if (fbAuth?.currentUser) {
        await deleteUser(fbAuth.currentUser);
      }
      localStorage.removeItem('scoreowl_profile');
      localStorage.removeItem('scoreowl_history');
      setCloudUser(null);
      setProfile(null);
      setHistory([]);
      setDeleteModalOpen(false);
      setEntryView('landing');
      showToast('Account deleted.', 'info');
    } catch (err) {
      showToast('Please sign in again before deleting your account.', 'error');
      setDeleteModalOpen(false);
    }
  };

  // ============================================================================
  // ALL MOCKS & UNLOCK CHECK
  // ============================================================================
  const allMocks = useMemo(() => {
    const map = new Map();
    cloudMocks.forEach((m) => map.set(m.id, m));
    BUILTIN_MOCKS.forEach((m) => {
      if (!map.has(m.id)) map.set(m.id, m);
    });
    return Array.from(map.values());
  }, [cloudMocks]);

  const isMockUnlocked = useCallback(
    (mock) => {
      if (!mock.isPaid) return true;
      if (entitlements.isPro) return true;
      if (entitlements.unlockedMocks.includes(mock.id)) return true;
      const approved = myPayments.some(
        (p) =>
          p.status === 'approved' &&
          (p.planType === 'monthly' || p.planType === 'yearly' || p.mockId === mock.id)
      );
      return approved;
    },
    [entitlements, myPayments]
  );

  const filteredMocks = useMemo(() => {
    return allMocks.filter((m) => {
      const catOk = selectedCategory === 'All' || m.category === selectedCategory;
      const q = mockSearch.trim().toLowerCase();
      const searchOk =
        !q || m.title.toLowerCase().includes(q) || (m.category || '').toLowerCase().includes(q);
      return catOk && searchOk;
    });
  }, [allMocks, selectedCategory, mockSearch]);

  // ============================================================================
  // KPI STATS
  // ============================================================================
  const kpis = useMemo(() => {
    if (!history.length) return { bestScore: '—', avgAcc: '0%', totalTests: 0 };
    const best = Math.max(...history.map((h) => Number(h.score || 0)));
    const avg = Math.round(
      history.reduce((acc, h) => acc + Number(h.accuracy || 0), 0) / history.length
    );
    return {
      bestScore: Number.isInteger(best) ? best : best.toFixed(2),
      avgAcc: `${avg}%`,
      totalTests: history.length
    };
  }, [history]);

  // ============================================================================
  // UPI CHECKOUT LOGIC
  // ============================================================================
  const openCheckout = (plan, mock = null) => {
    setCheckoutModal({ plan, mock });
    setCouponInput('');
    setAppliedCoupon(null);
    setUtrInput('');
  };

  const checkoutPricing = useMemo(() => {
    if (!checkoutModal) return { base: 0, discount: 0, final: 0 };
    const base =
      checkoutModal.plan === 'yearly'
        ? Number(settings.passYearlyPrice || 499)
        : checkoutModal.plan === 'monthly'
        ? Number(settings.passMonthlyPrice || 149)
        : Number(checkoutModal.mock?.price || settings.defaultSinglePrice || 29);
    const pct = appliedCoupon ? Number(appliedCoupon.discountPercent || 0) : 0;
    const discount = Math.round((base * pct) / 100);
    return { base, discount, final: Math.max(1, base - discount) };
  }, [checkoutModal, settings, appliedCoupon]);

  const applyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    const found = (settings.coupons || []).find(
      (c) => c.active !== false && String(c.code || '').toUpperCase() === code
    );
    if (!found) {
      showToast('Invalid or expired coupon code.', 'error');
      return;
    }
    setAppliedCoupon(found);
    showToast(`Coupon ${found.code} applied (${found.discountPercent}% off)!`, 'success');
  };

  const handleSubmitUtr = async (e) => {
    e.preventDefault();
    const cleanUtr = utrInput.trim();
    if (cleanUtr.length < 8) {
      showToast('Please enter a valid 12-digit UPI UTR / Reference number.', 'error');
      return;
    }
    if (!cloudUser || !fbDb) {
      showToast('Please sign in first to submit payment.', 'error');
      return;
    }
    setSubmittingOrder(true);
    try {
      await addDoc(collection(fbDb, 'artifacts', APP_ID, 'public', 'data', 'payments'), {
        uid: cloudUser.uid,
        studentName: profile?.fullName || 'Student',
        studentEmail: profile?.email || cloudUser.email || '',
        studentMobile: profile?.mobile || '',
        planType: checkoutModal.plan,
        mockId: checkoutModal.mock?.id || '',
        mockTitle:
          checkoutModal.plan === 'single'
            ? checkoutModal.mock?.title || 'Single Question Paper'
            : checkoutModal.plan === 'yearly'
            ? 'Pass Pro Yearly'
            : 'Pass Pro Monthly',
        amount: checkoutPricing.final,
        originalAmount: checkoutPricing.base,
        couponCode: appliedCoupon?.code || '',
        utr: cleanUtr,
        upiId: settings.upiId || '9937573555@upi',
        status: 'pending',
        createdAt: Date.now()
      });
      setCheckoutModal(null);
      showToast('Payment submitted! Unlocks automatically once verified.', 'success');
    } catch (err) {
      showToast(err?.message || 'Could not submit payment. Try again.', 'error');
    } finally {
      setSubmittingOrder(false);
    }
  };

  // ============================================================================
  // CBT EXAM ENGINE
  // ============================================================================
  const launchInstructions = (mock) => {
    if (!isMockUnlocked(mock)) {
      openCheckout('single', mock);
      return;
    }
    setAgreeRules(false);
    openSubView({ type: 'instructions', mock });
  };

  const startExamNow = (mock) => {
    const grouped = [];
    const declaredSections =
      Array.isArray(mock.sections) && mock.sections.length
        ? mock.sections
        : Array.from(new Set(mock.questions.map((q) => q.section || 'General'))).map((name) => ({
            name,
            durationMin: Math.max(
              5,
              Math.round((mock.durationMin || 60) / Math.max(1, new Set(mock.questions.map((q) => q.section || 'General')).size))
            )
          }));

    declaredSections.forEach((sec) => {
      const qs = mock.questions.filter((q) => (q.section || 'General') === sec.name);
      if (qs.length) {
        grouped.push({
          name: sec.name,
          durationSec: Math.max(60, Math.round((sec.durationMin || 20) * 60)),
          questions: qs
        });
      }
    });

    // Catch any questions whose section wasn't in declaredSections
    const coveredIds = new Set(grouped.flatMap((g) => g.questions.map((q) => q.id)));
    const extras = mock.questions.filter((q) => !coveredIds.has(q.id));
    if (extras.length) {
      grouped.push({ name: 'General', durationSec: 1200, questions: extras });
    }

    const firstQId = grouped[0]?.questions[0]?.id;
    setExamState({
      mock,
      sections: grouped,
      currentSectionIdx: 0,
      currentQIdx: 0,
      secRemainingSec: grouped[0]?.durationSec || 1200,
      answers: {}, // { [qId]: optionIdx }
      marked: {}, // { [qId]: true }
      visited: firstQId ? { [firstQId]: true } : {},
      timeSpent: {}, // { [qId]: seconds }
      startedAt: Date.now()
    });
    setConfirmModal(null);
    setPaletteOpen(false);
    openSubView({ type: 'exam', mock });
  };

  const finishAndGradeExam = useCallback(
    async (stateSnapshot) => {
      if (!stateSnapshot) return;
      const { mock, sections, answers, timeSpent, startedAt } = stateSnapshot;
      const pos = Number(mock.positiveMark ?? 1);
      const neg = Number(mock.negativeMark ?? 0.25);

      let correct = 0;
      let wrong = 0;
      let skipped = 0;
      let totalTimeSec = 0;

      const sectionBreakdown = [];
      const detailed = [];

      sections.forEach((sec) => {
        let sC = 0;
        let sW = 0;
        let sS = 0;
        let sTime = 0;

        sec.questions.forEach((q, idxInSec) => {
          const userAns = answers[q.id];
          const spent = timeSpent[q.id] || 0;
          sTime += spent;
          totalTimeSec += spent;

          let status = 'skipped';
          if (userAns === undefined || userAns === null) {
            skipped++;
            sS++;
          } else if (userAns === q.correct) {
            correct++;
            sC++;
            status = 'correct';
          } else {
            wrong++;
            sW++;
            status = 'wrong';
          }

          detailed.push({
            id: q.id,
            qNum: detailed.length + 1,
            idxInSec: idxInSec + 1,
            section: sec.name,
            question: q.question,
            options: q.options,
            correct: q.correct,
            userAns: userAns ?? null,
            status,
            timeSec: spent,
            explanation: q.explanation || 'Review the core concept for this question.'
          });
        });

        const sScore = Number((sC * pos - sW * neg).toFixed(2));
        const sMax = Number((sec.questions.length * pos).toFixed(2));
        const sAtt = sC + sW;
        const sAcc = sAtt ? Math.round((sC / sAtt) * 100) : 0;
        sectionBreakdown.push({
          name: sec.name,
          total: sec.questions.length,
          correct: sC,
          wrong: sW,
          skipped: sS,
          score: sScore,
          maxScore: sMax,
          accuracy: sAcc,
          timeSec: sTime
        });
      });

      const score = Number((correct * pos - wrong * neg).toFixed(2));
      const maxScore = Number((detailed.length * pos).toFixed(2));
      const attempted = correct + wrong;
      const accuracy = attempted ? Math.round((correct / attempted) * 100) : 0;
      const negativeLost = Number((wrong * neg).toFixed(2));

      const attempt = {
        id: `att_${Date.now()}`,
        mockId: mock.id,
        mockTitle: mock.title,
        category: mock.category || 'General',
        positiveMark: pos,
        negativeMark: neg,
        totalQuestions: detailed.length,
        correct,
        wrong,
        skipped,
        score,
        maxScore,
        accuracy,
        negativeLost,
        totalTimeSec: totalTimeSec || Math.max(1, Math.round((Date.now() - startedAt) / 1000)),
        completedAt: Date.now(),
        sectionBreakdown,
        detailed
      };

      const updatedHistory = [attempt, ...history].slice(0, 40);
      setHistory(updatedHistory);
      lsSet('scoreowl_history', updatedHistory);

      if (fbDb && cloudUser) {
        try {
          await setDoc(
            doc(fbDb, 'artifacts', APP_ID, 'users', cloudUser.uid, 'history', attempt.id),
            attempt
          );
        } catch (err) {
          console.warn('History sync warning:', err?.message);
        }
      }

      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
        setIsFullscreen(false);
      }

      setExamState(null);
      setConfirmModal(null);
      setSolSectionFilter('All');
      setSolStatusFilter(wrong > 0 ? 'wrong' : 'all');
      setSolVisibleCount(25);
      openSubView({ type: 'results', attempt });
      showToast('Exam submitted! Full section-wise analysis ready.', 'success');
    },
    [history, cloudUser, showToast]
  );

  // Live 1-Second Exam Timer (Section Countdown + Per-Question Timer)
  const examStateRef = useRef(examState);
  examStateRef.current = examState;

  useEffect(() => {
    if (subView?.type !== 'exam' || !examState) return;
    const interval = setInterval(() => {
      setExamState((prev) => {
        if (!prev) return prev;
        const sec = prev.sections[prev.currentSectionIdx];
        const q = sec?.questions[prev.currentQIdx];
        const nextTimeSpent = q
          ? { ...prev.timeSpent, [q.id]: (prev.timeSpent[q.id] || 0) + 1 }
          : prev.timeSpent;

        if (prev.secRemainingSec <= 1) {
          // Auto-advance to next section or submit exam
          if (prev.currentSectionIdx + 1 < prev.sections.length) {
            const nextSecIdx = prev.currentSectionIdx + 1;
            const nextFirstQ = prev.sections[nextSecIdx]?.questions[0]?.id;
            showToast(`Time up! Switched to ${prev.sections[nextSecIdx].name}.`, 'info');
            return {
              ...prev,
              currentSectionIdx: nextSecIdx,
              currentQIdx: 0,
              secRemainingSec: prev.sections[nextSecIdx].durationSec,
              visited: nextFirstQ ? { ...prev.visited, [nextFirstQ]: true } : prev.visited,
              timeSpent: nextTimeSpent
            };
          } else {
            clearInterval(interval);
            setTimeout(() => finishAndGradeExam({ ...prev, timeSpent: nextTimeSpent }), 0);
            return { ...prev, secRemainingSec: 0, timeSpent: nextTimeSpent };
          }
        }

        return {
          ...prev,
          secRemainingSec: prev.secRemainingSec - 1,
          timeSpent: nextTimeSpent
        };
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [subView?.type, Boolean(examState), finishAndGradeExam, showToast]);

  const currentSec = examState ? examState.sections[examState.currentSectionIdx] : null;
  const currentQ = currentSec ? currentSec.questions[examState.currentQIdx] : null;

  // Compute 5-state stats for current section (used in Desktop Palette, Mobile Bottom Sheet, & Confirmation Modal)
  const sectionFiveStates = useMemo(() => {
    if (!examState || !currentSec) {
      return { answered: 0, skipped: 0, markedAnswered: 0, markedUnattempted: 0, notVisited: 0 };
    }
    let answered = 0;
    let skipped = 0;
    let markedAnswered = 0;
    let markedUnattempted = 0;
    let notVisited = 0;

    currentSec.questions.forEach((q) => {
      const hasAns = examState.answers[q.id] !== undefined;
      const isMarked = Boolean(examState.marked[q.id]);
      const isVisited = Boolean(examState.visited[q.id]);

      if (isMarked && hasAns) markedAnswered++;
      else if (isMarked && !hasAns) markedUnattempted++;
      else if (hasAns) answered++;
      else if (isVisited) skipped++;
      else notVisited++;
    });

    return { answered, skipped, markedAnswered, markedUnattempted, notVisited };
  }, [examState, currentSec]);

  const jumpToQuestion = (idx) => {
    setExamState((prev) => {
      if (!prev) return prev;
      const q = prev.sections[prev.currentSectionIdx]?.questions[idx];
      if (!q) return prev;
      return {
        ...prev,
        currentQIdx: idx,
        visited: { ...prev.visited, [q.id]: true }
      };
    });
    setPaletteOpen(false);
  };

  // Tap selected option again to deselect (no Clear button needed)
  const toggleOption = (optIdx) => {
    if (!currentQ) return;
    setExamState((prev) => {
      const existing = prev.answers[currentQ.id];
      const nextAns = { ...prev.answers };
      if (existing === optIdx) delete nextAns[currentQ.id];
      else nextAns[currentQ.id] = optIdx;
      return { ...prev, answers: nextAns, visited: { ...prev.visited, [currentQ.id]: true } };
    });
  };

  const toggleMarkForReview = () => {
    if (!currentQ) return;
    setExamState((prev) => {
      const nextMarked = { ...prev.marked };
      if (nextMarked[currentQ.id]) delete nextMarked[currentQ.id];
      else nextMarked[currentQ.id] = true;
      return { ...prev, marked: nextMarked };
    });
  };

  const handleSaveAndNext = () => {
    if (!examState || !currentSec) return;
    if (examState.currentQIdx + 1 < currentSec.questions.length) {
      jumpToQuestion(examState.currentQIdx + 1);
    } else {
      const isLastSec = examState.currentSectionIdx + 1 >= examState.sections.length;
      setConfirmModal(isLastSec ? 'submit' : 'nextSection');
    }
  };

  const advanceToNextSection = () => {
    setExamState((prev) => {
      if (!prev) return prev;
      const nextIdx = prev.currentSectionIdx + 1;
      if (nextIdx >= prev.sections.length) return prev;
      const firstQ = prev.sections[nextIdx].questions[0]?.id;
      return {
        ...prev,
        currentSectionIdx: nextIdx,
        currentQIdx: 0,
        secRemainingSec: prev.sections[nextIdx].durationSec,
        visited: firstQ ? { ...prev.visited, [firstQ]: true } : prev.visited
      };
    });
    setConfirmModal(null);
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  // ============================================================================
  // PWA INSTALL TRIGGER
  // ============================================================================
  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        showToast(`${settings.brandName} installed on your device!`, 'success');
        setShowInstallBanner(false);
      }
      setDeferredPrompt(null);
    } else {
      setInstallModalOpen(true);
    }
  };

  // ============================================================================
  // PROFILE SAVE HANDLER
  // ============================================================================
  const handleProfileSave = async (e) => {
    e.preventDefault();
    if (!profileForm) return;
    setSavingProfile(true);
    try {
      await saveProfile(profileForm);
      if (newPassword.trim()) {
        if (newPassword.trim().length < 6) {
          showToast('New password must be at least 6 characters.', 'error');
        } else if (fbAuth?.currentUser) {
          await updatePassword(fbAuth.currentUser, newPassword.trim());
          setNewPassword('');
        }
      }
      showToast('Profile saved.', 'success');
    } catch (err) {
      showToast(err?.message?.replace('Firebase: ', '') || 'Saved locally.', 'info');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setProfileForm((p) => ({ ...(p || {}), photoUrl: String(reader.result || '') }));
    };
    reader.readAsDataURL(file);
  };

  // ============================================================================
  // SHARED INLINE STYLES & ANIMATIONS
  // ============================================================================
  const globalStyles = (
    <style>{`
      :root {
        --brand-primary: ${settings.primaryColor || '#4F46E5'};
        --brand-secondary: ${settings.secondaryColor || '#7C3AED'};
        --brand-accent: ${settings.accentColor || '#7E22CE'};
      }
      .brand-gradient {
        background-image: linear-gradient(135deg, var(--brand-primary), var(--brand-secondary), var(--brand-accent));
      }
      .brand-text-gradient {
        background-image: linear-gradient(135deg, var(--brand-primary), var(--brand-secondary), var(--brand-accent));
        -webkit-background-clip: text;
        background-clip: text;
        color: transparent;
        display: inline;
      }
      .light-dot-bg {
        background-image: radial-gradient(rgba(148, 163, 184, 0.22) 1px, transparent 1px);
        background-size: 24px 24px;
      }
      .dark .light-dot-bg {
        background-image: none !important;
      }
      @keyframes fadeUp {
        from { opacity: 0; transform: translateY(12px); }
        to { opacity: 1; transform: translateY(0); }
      }
      @keyframes slideUpSheet {
        from { transform: translateY(100%); }
        to { transform: translateY(0); }
      }
      @keyframes floatSlow {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-6px); }
      }
      .anim-fade-up { animation: fadeUp 0.28s cubic-bezier(0.2, 0, 0, 1) both; }
      .anim-sheet { animation: slideUpSheet 0.26s cubic-bezier(0.2, 0, 0, 1) both; }
      .anim-float { animation: floatSlow 3.5s ease-in-out infinite; }
      .safe-top { padding-top: env(safe-area-inset-top); }
      .safe-bottom { padding-bottom: env(safe-area-inset-bottom); }
    `}</style>
  );

  // ============================================================================
  // LOADING GATE
  // ============================================================================
  if (!authReady) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        {globalStyles}
        <div className="flex flex-col items-center gap-3 anim-fade-up">
          <BrandLogo settings={settings} size={56} />
          <p className="text-sm font-bold text-slate-500 dark:text-slate-400">
            Loading {settings.brandName}...
          </p>
        </div>
      </div>
    );
  }

  // ============================================================================
  // UNAUTHENTICATED VIEW: LANDING PAGE + CLEAN AUTH SCREEN
  // ============================================================================
  if (!cloudUser) {
    return (
      <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 light-dot-bg text-slate-900 dark:text-white flex flex-col">
        {globalStyles}

        {/* Top Bar */}
        <header className="sticky top-0 z-30 safe-top bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
            <button
              onClick={() => setEntryView('landing')}
              className="flex items-center gap-2.5 text-left"
            >
              <BrandLogo settings={settings} size={36} />
              <div>
                <div className="font-black tracking-tight text-lg leading-none">{settings.brandName}</div>
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  CBT Exam Simulator
                </div>
              </div>
            </button>

            <div className="flex items-center gap-2">
              {!isStandalone && (
                <button
                  onClick={handleInstallClick}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 active:scale-95 transition"
                >
                  <Download className="w-3.5 h-3.5" /> Install App
                </button>
              )}
              <button
                onClick={() => setDarkMode((d) => !d)}
                className="w-10 h-10 rounded-xl flex items-center justify-center border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 active:scale-95 transition"
                aria-label="Toggle theme"
              >
                {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
              </button>
              <button
                onClick={() => {
                  setAuthTab('signin');
                  setEntryView('auth');
                }}
                className="px-4 py-2.5 rounded-xl text-xs font-extrabold text-white brand-gradient shadow-md active:scale-95 transition"
              >
                Sign In
              </button>
            </div>
          </div>
        </header>

        {entryView === 'landing' ? (
          <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-10 sm:py-16 grid lg:grid-cols-2 gap-10 items-center">
            <div className="space-y-6 anim-fade-up">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-xs font-extrabold">
                <Sparkles className="w-3.5 h-3.5" /> NTA & IBPS Pattern • 100% Distraction-Free
              </div>

              <h1 className="text-4xl sm:text-5xl font-black tracking-tight leading-[1.1]">
                Welcome to the smarter way to{' '}
                <span className="brand-text-gradient">practice & rank higher.</span>
              </h1>

              <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                Full-length 100-question FREE CBT mocks for <strong>RBI, IBPS, JEE Main, NEET UG, CUET, CBSE & SSC</strong> with exact sectional timers, 5-state palettes, deep section-wise analytics, and 12 visual revision boards.
              </p>

              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  onClick={() => {
                    setAuthTab('register');
                    setEntryView('auth');
                  }}
                  className="px-6 py-3.5 rounded-2xl text-sm font-extrabold text-white brand-gradient shadow-lg shadow-indigo-500/25 flex items-center gap-2 active:scale-95 transition"
                >
                  Start Practicing Free <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={handleInstallClick}
                  className="px-5 py-3.5 rounded-2xl text-sm font-extrabold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 flex items-center gap-2 active:scale-95 transition"
                >
                  <Smartphone className="w-4 h-4 text-indigo-500" /> Install App Now
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-4">
                {[
                  { label: 'Free Full Mocks', val: '100Q CBT' },
                  { label: 'Exam Streams', val: '8+ Exams' },
                  { label: 'Visual Boards', val: '12 Vaults' }
                ].map((s) => (
                  <div
                    key={s.label}
                    className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                  >
                    <div className="font-mono font-black text-lg text-indigo-600 dark:text-indigo-400">{s.val}</div>
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">{s.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Interactive Live Mini CBT Question Preview */}
            <div className="anim-fade-up">
              <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl shadow-slate-900/5 overflow-hidden">
                <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="text-xs font-extrabold tracking-wide">LIVE CBT PREVIEW</span>
                  </div>
                  <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300">
                    19:42
                  </span>
                </div>

                <div className="p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-extrabold px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300">
                      Q1 • Quantitative Aptitude
                    </span>
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">+1 / −0.25</span>
                  </div>

                  <p className="text-sm sm:text-base font-semibold leading-relaxed">
                    A train running at 72 km/h crosses an electric pole in 15 seconds. What is the length of the train?
                  </p>

                  <div className="space-y-2.5">
                    {['250 metres', '300 metres', '320 metres', '360 metres'].map((opt, idx) => {
                      const picked = miniPreviewAns === idx;
                      const isRight = idx === 1;
                      let cls =
                        'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:border-indigo-400';
                      if (miniPreviewAns !== null) {
                        if (isRight) cls = 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-700 dark:text-emerald-300';
                        else if (picked) cls = 'bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-700 dark:text-rose-300';
                      }
                      return (
                        <button
                          key={opt}
                          onClick={() => setMiniPreviewAns(idx)}
                          className={`w-full text-left px-4 py-3 rounded-2xl border text-sm font-semibold flex items-center gap-3 active:scale-[0.98] transition ${cls}`}
                        >
                          <span className="w-7 h-7 rounded-full border border-current/30 flex items-center justify-center font-mono text-xs font-bold shrink-0">
                            {String.fromCharCode(65 + idx)}
                          </span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>

                  {miniPreviewAns !== null && (
                    <div className="p-3.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-xs text-slate-700 dark:text-slate-200 anim-fade-up">
                      <strong>Solution:</strong> Speed = 72 × (5/18) = 20 m/s. Length = 20 × 15 = <strong>300 metres</strong>.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </main>
        ) : (
          <main className="flex-1 flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-xl anim-fade-up">
              <div className="text-center mb-6">
                <div className="flex justify-center mb-3">
                  <BrandLogo settings={settings} size={48} />
                </div>
                <h2 className="text-2xl font-black tracking-tight">
                  {authTab === 'signin' ? 'Welcome back' : `Join ${settings.brandName}`}
                </h2>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
                  Your tests, analytics & study progress stay safely synced.
                </p>
              </div>

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={authBusy}
                className="w-full py-3 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 text-sm font-extrabold flex items-center justify-center gap-2.5 active:scale-95 transition"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                  <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z" />
                  <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z" />
                  <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
                </svg>
                Continue with Google
              </button>

              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                <span className="text-[11px] font-bold uppercase text-slate-400">or email</span>
                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              </div>

              <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 mb-4">
                {['signin', 'register'].map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setAuthTab(tab);
                      setAuthError('');
                    }}
                    className={`py-2 rounded-lg text-xs font-extrabold transition ${
                      authTab === tab
                        ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                        : 'text-slate-500'
                    }`}
                  >
                    {tab === 'signin' ? 'Sign In' : 'Create Account'}
                  </button>
                ))}
              </div>

              {authError && (
                <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-600 dark:text-rose-300">
                  {authError}
                </div>
              )}

              <form onSubmit={handleAuthSubmit} className="space-y-3">
                {authTab === 'register' && (
                  <>
                    <input
                      type="text"
                      placeholder="Full Name *"
                      value={authForm.fullName}
                      onChange={(e) => setAuthForm({ ...authForm, fullName: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-indigo-500"
                    />
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        type="tel"
                        placeholder="Mobile Number"
                        value={authForm.mobile}
                        onChange={(e) => setAuthForm({ ...authForm, mobile: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-indigo-500"
                      />
                      <input
                        type="date"
                        value={authForm.dob}
                        onChange={(e) => setAuthForm({ ...authForm, dob: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <select
                        value={authForm.gender}
                        onChange={(e) => setAuthForm({ ...authForm, gender: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-indigo-500"
                      >
                        <option>Prefer not to say</option>
                        <option>Male</option>
                        <option>Female</option>
                        <option>Other</option>
                      </select>
                      <select
                        value={authForm.targetExam}
                        onChange={(e) => setAuthForm({ ...authForm, targetExam: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-indigo-500"
                      >
                        {TARGET_EXAM_OPTIONS.map((ex) => (
                          <option key={ex}>{ex}</option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                <input
                  type="email"
                  required
                  placeholder="Email Address *"
                  value={authForm.email}
                  onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-indigo-500"
                />

                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    placeholder="Password (min 6 chars) *"
                    value={authForm.password}
                    onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full py-3 rounded-xl text-sm font-extrabold text-white brand-gradient shadow-lg shadow-indigo-500/20 active:scale-95 transition disabled:opacity-60"
                >
                  {authBusy
                    ? 'Please wait...'
                    : authTab === 'signin'
                    ? 'Sign In'
                    : 'Create Free Account'}
                </button>
              </form>
            </div>
          </main>
        )}

        {/* Install Guide Modal */}
        {installModalOpen && (
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 anim-fade-up">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-black">Install {settings.brandName} App</h3>
                <button onClick={() => setInstallModalOpen(false)} className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800">
                  <div className="font-extrabold text-slate-900 dark:text-white mb-1">Android (Chrome)</div>
                  Tap the <strong>⋮ menu</strong> at top-right → tap <strong>Install App</strong> or <strong>Add to Home Screen</strong>.
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800">
                  <div className="font-extrabold text-slate-900 dark:text-white mb-1">iPhone / iPad (Safari)</div>
                  Tap the <strong>Share icon</strong> at the bottom → scroll down and tap <strong>Add to Home Screen</strong>.
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800">
                  <div className="font-extrabold text-slate-900 dark:text-white mb-1">Desktop (Chrome / Edge)</div>
                  Click the <strong>Install App</strong> icon inside the right side of your browser’s address bar.
                </div>
              </div>
              <button
                onClick={() => setInstallModalOpen(false)}
                className="w-full py-2.5 rounded-xl text-xs font-extrabold text-white brand-gradient"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ============================================================================
  // ACTIVE CBT EXAM ENGINE (FULL-VIEWPORT DISTRACTION-FREE WORKSPACE)
  // ============================================================================
  if (subView?.type === 'exam' && examState && currentSec && currentQ) {
    const isLowTime = examState.secRemainingSec < 120;
    const progressPct = Math.round(((examState.currentQIdx + 1) / currentSec.questions.length) * 100);
    const isLastSection = examState.currentSectionIdx + 1 >= examState.sections.length;
    const isLastQInSec = examState.currentQIdx + 1 >= currentSec.questions.length;

    const renderPaletteGrid = () => (
      <div className="space-y-4">
        {/* 5-State Legend with Live Counts */}
        <div className="grid grid-cols-2 gap-2 text-[11px] font-bold">
          <div className="flex items-center gap-2 p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300">
            <span className="w-5 h-5 rounded-md bg-emerald-500 text-white flex items-center justify-center font-mono text-[10px]">
              {sectionFiveStates.answered}
            </span>
            Answered
          </div>
          <div className="flex items-center gap-2 p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300">
            <span className="w-5 h-5 rounded-md bg-rose-500 text-white flex items-center justify-center font-mono text-[10px]">
              {sectionFiveStates.skipped}
            </span>
            Skipped
          </div>
          <div className="flex items-center gap-2 p-2 rounded-xl bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300">
            <span className="relative w-5 h-5 rounded-md bg-violet-600 text-white flex items-center justify-center font-mono text-[10px]">
              {sectionFiveStates.markedAnswered}
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-white dark:border-slate-900" />
            </span>
            Marked & Ans
          </div>
          <div className="flex items-center gap-2 p-2 rounded-xl bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300">
            <span className="w-5 h-5 rounded-md bg-violet-600 text-white flex items-center justify-center font-mono text-[10px]">
              {sectionFiveStates.markedUnattempted}
            </span>
            Marked
          </div>
          <div className="col-span-2 flex items-center gap-2 p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            <span className="w-5 h-5 rounded-md bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 flex items-center justify-center font-mono text-[10px]">
              {sectionFiveStates.notVisited}
            </span>
            Not Visited
          </div>
        </div>

        {/* Question Tiles */}
        <div className="grid grid-cols-5 gap-2">
          {currentSec.questions.map((q, idx) => {
            const hasAns = examState.answers[q.id] !== undefined;
            const isMarked = Boolean(examState.marked[q.id]);
            const isVisited = Boolean(examState.visited[q.id]);
            const isCurrent = idx === examState.currentQIdx;

            let tileCls =
              'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700';
            if (isMarked && hasAns) tileCls = 'bg-violet-600 text-white border-violet-600';
            else if (isMarked) tileCls = 'bg-violet-600 text-white border-violet-600';
            else if (hasAns) tileCls = 'bg-emerald-500 text-white border-emerald-500';
            else if (isVisited) tileCls = 'bg-rose-500 text-white border-rose-500';

            return (
              <button
                key={q.id}
                onClick={() => jumpToQuestion(idx)}
                className={`relative h-11 rounded-xl border font-mono text-xs font-extrabold transition active:scale-95 ${tileCls} ${
                  isCurrent ? 'ring-2 ring-offset-2 ring-indigo-500 dark:ring-offset-slate-900' : ''
                }`}
              >
                {idx + 1}
                {isMarked && hasAns && (
                  <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-emerald-400 border-2 border-white dark:border-slate-900" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    );

    return (
      <div className="h-dvh flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white overflow-hidden">
        {globalStyles}

        {/* Persistent Deep Slate Focused Top Header (NO distracting answered count!) */}
        <header className="safe-top bg-slate-900 text-white shrink-0">
          <div className="px-3 sm:px-5 h-15 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                onClick={() => setConfirmModal('submit')}
                className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center shrink-0 active:scale-95 transition"
                aria-label="Submit or exit exam"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <div className="font-extrabold text-sm truncate">{examState.mock.title}</div>
                <div className="text-[11px] font-bold text-indigo-300 truncate">
                  {currentSec.name}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Per-Question Timer */}
              <div className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-800 text-slate-300 font-mono text-xs font-bold">
                <Clock className="w-3.5 h-3.5" />
                {fmtTime(examState.timeSpent[currentQ.id] || 0)}
              </div>

              {/* Sectional Countdown */}
              <div
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono text-xs sm:text-sm font-black ${
                  isLowTime
                    ? 'bg-rose-600 text-white animate-pulse'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                {fmtTime(examState.secRemainingSec)}
              </div>

              {/* Font Toggle */}
              <button
                onClick={() => setFontSizeLarge((f) => !f)}
                className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-extrabold active:scale-95 transition"
              >
                {fontSizeLarge ? 'A−' : 'A+'}
              </button>

              {/* Fullscreen Toggle */}
              <button
                onClick={toggleFullscreen}
                className="hidden sm:flex w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 items-center justify-center active:scale-95 transition"
                aria-label="Toggle fullscreen"
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>

              {/* Mobile Palette Trigger */}
              <button
                onClick={() => setPaletteOpen(true)}
                className="lg:hidden px-2.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-extrabold flex items-center gap-1 active:scale-95 transition"
              >
                <Grid className="w-3.5 h-3.5" /> Palette
              </button>
            </div>
          </div>

          {/* Thin Gradient Progress Bar */}
          <div className="h-1 w-full bg-slate-800">
            <div
              className="h-full brand-gradient transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </header>

        {/* Main 2-Column Split Workspace */}
        <div className="flex-1 flex overflow-hidden">
          {/* Left Reading & Solving Pane */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            <div className="max-w-3xl mx-auto space-y-5 anim-fade-up" key={currentQ.id}>
              <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-7 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-4 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-extrabold px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300">
                      Q{examState.currentQIdx + 1} / {currentSec.questions.length}
                    </span>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {currentSec.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-xs font-bold">
                    <span className="text-emerald-600 dark:text-emerald-400">+{examState.mock.positiveMark ?? 1}</span>
                    <span className="text-rose-500">−{examState.mock.negativeMark ?? 0.25}</span>
                    <span className="sm:hidden text-slate-400">{fmtTime(examState.timeSpent[currentQ.id] || 0)}</span>
                  </div>
                </div>

                <p
                  className={`font-semibold leading-relaxed text-slate-900 dark:text-slate-100 whitespace-pre-line ${
                    fontSizeLarge ? 'text-lg' : 'text-[15px] sm:text-base'
                  }`}
                >
                  {currentQ.question}
                </p>

                {/* Options (Tap selected option again to deselect) */}
                <div className="mt-6 space-y-3">
                  {currentQ.options.map((opt, idx) => {
                    const selected = examState.answers[currentQ.id] === idx;
                    return (
                      <button
                        key={idx}
                        onClick={() => toggleOption(idx)}
                        className={`w-full min-h-12 text-left px-4 py-3.5 rounded-2xl border flex items-start gap-3.5 active:scale-[0.98] transition ${
                          selected
                            ? 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-500 text-indigo-900 dark:text-indigo-100 shadow-sm'
                            : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-600'
                        }`}
                      >
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center font-mono text-xs font-extrabold shrink-0 mt-0.5 ${
                            selected
                              ? 'bg-indigo-600 text-white'
                              : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span className={`leading-relaxed font-medium ${fontSizeLarge ? 'text-base' : 'text-sm sm:text-[15px]'}`}>
                          {opt}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <p className="mt-4 text-[11px] font-semibold text-slate-400">
                  Tip: Tap your selected option again to deselect it.
                </p>
              </div>
            </div>
          </div>

          {/* Right Desktop Question Palette Sidebar */}
          <aside className="hidden lg:flex w-80 flex-col border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 overflow-y-auto shrink-0">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-black">Question Palette</h3>
              <span className="text-[11px] font-bold text-slate-400">
                Sec {examState.currentSectionIdx + 1}/{examState.sections.length}
              </span>
            </div>
            {renderPaletteGrid()}
          </aside>
        </div>

        {/* Sticky Exam Footer Controls */}
        <footer className="safe-bottom bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-slate-200 dark:border-slate-800 px-3 sm:px-6 py-3 shrink-0">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                disabled={examState.currentQIdx === 0}
                onClick={() => jumpToQuestion(examState.currentQIdx - 1)}
                className="min-h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-extrabold disabled:opacity-40 active:scale-95 transition"
              >
                Prev
              </button>
              <button
                onClick={toggleMarkForReview}
                className={`min-h-11 px-3.5 rounded-xl text-xs font-extrabold border active:scale-95 transition ${
                  examState.marked[currentQ.id]
                    ? 'bg-violet-600 text-white border-violet-600'
                    : 'bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-800'
                }`}
              >
                {examState.marked[currentQ.id] ? 'Unmark' : 'Mark for Review'}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setConfirmModal(isLastSection ? 'submit' : 'nextSection')}
                className="min-h-11 px-3.5 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-extrabold active:scale-95 transition"
              >
                {isLastSection ? 'Submit' : 'Next Section'}
              </button>
              <button
                onClick={handleSaveAndNext}
                className="min-h-11 px-5 rounded-xl text-xs font-extrabold text-white brand-gradient shadow-md active:scale-95 transition"
              >
                {isLastQInSec ? (isLastSection ? 'Finish' : 'Next Sec →') : 'Save & Next'}
              </button>
            </div>
          </div>
        </footer>

        {/* Mobile Slide-Up Bottom Sheet Palette */}
        {paletteOpen && (
          <div className="fixed inset-0 z-50 lg:hidden bg-slate-950/60 backdrop-blur-sm flex items-end">
            <div className="w-full max-h-[82dvh] rounded-t-3xl bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 p-5 overflow-y-auto anim-sheet safe-bottom">
              <div className="w-12 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mb-4" />
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-black">{currentSec.name}</h3>
                  <p className="text-xs text-slate-500">Tap any number to jump immediately</p>
                </div>
                <button
                  onClick={() => setPaletteOpen(false)}
                  className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {renderPaletteGrid()}
            </div>
          </div>
        )}

        {/* Next Section / Submit Confirmation Modal — ALWAYS shows ALL 5 states on Mobile & Desktop */}
        {confirmModal && (
          <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5 anim-fade-up">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-lg font-black">
                    {confirmModal === 'nextSection'
                      ? `Move to ${examState.sections[examState.currentSectionIdx + 1]?.name}?`
                      : 'Submit Exam Now?'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Current section summary ({currentSec.name}) — once you proceed, you cannot return to this section.
                  </p>
                </div>
                <button
                  onClick={() => setConfirmModal(null)}
                  className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-center">
                <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                  <div className="font-mono text-xl font-black text-emerald-600 dark:text-emerald-400">
                    {sectionFiveStates.answered}
                  </div>
                  <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Answered</div>
                </div>
                <div className="p-3 rounded-2xl bg-violet-50 dark:bg-violet-950/40 border border-violet-200 dark:border-violet-800">
                  <div className="font-mono text-xl font-black text-violet-600 dark:text-violet-400">
                    {sectionFiveStates.markedAnswered}
                  </div>
                  <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Marked & Ans</div>
                </div>
                <div className="p-3 rounded-2xl bg-violet-50 dark:bg-violet-950/40 border border-violet-200 dark:border-violet-800">
                  <div className="font-mono text-xl font-black text-violet-600 dark:text-violet-400">
                    {sectionFiveStates.markedUnattempted}
                  </div>
                  <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Marked Only</div>
                </div>
                <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800">
                  <div className="font-mono text-xl font-black text-rose-600 dark:text-rose-400">
                    {sectionFiveStates.skipped}
                  </div>
                  <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Skipped</div>
                </div>
                <div className="col-span-2 sm:col-span-2 p-3 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <div className="font-mono text-xl font-black text-slate-700 dark:text-slate-200">
                    {sectionFiveStates.notVisited}
                  </div>
                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Not Visited</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setConfirmModal(null)}
                  className="py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-extrabold active:scale-95 transition"
                >
                  Resume Test
                </button>
                <button
                  onClick={() =>
                    confirmModal === 'nextSection'
                      ? advanceToNextSection()
                      : finishAndGradeExam(examState)
                  }
                  className="py-3 rounded-xl text-xs font-extrabold text-white brand-gradient active:scale-95 transition"
                >
                  {confirmModal === 'nextSection' ? 'Proceed to Next Section' : 'Confirm & Submit'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ============================================================================
  // AUTHENTICATED APP SHELL (DESKTOP SIDEBAR + MOBILE TOP/BOTTOM NAV)
  // ============================================================================
  const NAV_ITEMS = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'mocks', label: 'Mocks', icon: Target },
    { id: 'infographics', label: 'Vault', icon: Layers },
    { id: 'tips', label: 'Tips', icon: Lightbulb },
    { id: 'dos', label: "Do's", icon: ShieldCheck },
    { id: 'profile', label: 'Profile', icon: User }
  ];

  // Results helper computations (only when viewing results)
  const renderResultsView = () => {
    const att = subView.attempt;
    const pct = att.maxScore > 0 ? Math.max(0, Math.min(100, Math.round((att.score / att.maxScore) * 100))) : 0;
    const ringRadius = 46;
    const ringCirc = 2 * Math.PI * ringRadius;
    const ringOffset = ringCirc - (pct / 100) * ringCirc;

    // Speed vs Accuracy Quadrant (threshold 45s)
    const quad = { superfastRight: 0, overtimeRight: 0, rushedWrong: 0, trapWrong: 0 };
    (att.detailed || []).forEach((q) => {
      if (q.status === 'correct') {
        if ((q.timeSec || 0) <= 45) quad.superfastRight++;
        else quad.overtimeRight++;
      } else if (q.status === 'wrong') {
        if ((q.timeSec || 0) <= 30) quad.rushedWrong++;
        else quad.trapWrong++;
      }
    });

    const sectionNames = ['All', ...(att.sectionBreakdown || []).map((s) => s.name)];
    const filteredSolutions = (att.detailed || []).filter((q) => {
      const secOk = solSectionFilter === 'All' || q.section === solSectionFilter;
      const stOk = solStatusFilter === 'all' || q.status === solStatusFilter;
      return secOk && stOk;
    });

    const mockObj = allMocks.find((m) => m.id === att.mockId);

    const getSectionTag = (s) => {
      if (s.correct + s.wrong === 0) return { label: 'Unattempted', cls: 'bg-slate-100 dark:bg-slate-800 text-slate-500' };
      if (s.accuracy >= 80) return { label: 'Stronghold', cls: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300' };
      if (s.wrong >= 4 && s.accuracy < 60) return { label: 'High Negative Risk', cls: 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300' };
      if (s.timeSec / Math.max(1, s.correct + s.wrong) > 60) return { label: 'Speed Bottleneck', cls: 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300' };
      return { label: 'Needs Polish', cls: 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300' };
    };

    return (
      <div className="space-y-6 anim-fade-up pb-12">
        {/* Sticky No-Scroll-Back Action Header */}
        <div className="sticky top-14 lg:top-0 z-20 -mx-4 px-4 py-3 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <button
            onClick={() => navigateTab('mocks')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-extrabold hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Mocks
          </button>

          <div className="flex items-center gap-1.5 overflow-x-auto">
            {[
              { id: 'res-overview', label: 'Overview' },
              { id: 'res-sections', label: 'Sections' },
              { id: 'res-solutions', label: 'Solutions' }
            ].map((lnk) => (
              <a
                key={lnk.id}
                href={`#${lnk.id}`}
                className="px-3 py-1.5 rounded-full text-[11px] font-extrabold bg-slate-100 dark:bg-slate-800 hover:bg-indigo-100 dark:hover:bg-indigo-950 text-slate-700 dark:text-slate-200 transition"
              >
                {lnk.label}
              </a>
            ))}
            {mockObj && (
              <button
                onClick={() => launchInstructions(mockObj)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-extrabold text-white brand-gradient active:scale-95 transition"
              >
                <RotateCcw className="w-3 h-3" /> Re-attempt
              </button>
            )}
          </div>
        </div>

        {/* Hero Scorecard Banner with Animated SVG Ring */}
        <section id="res-overview" className="rounded-3xl brand-gradient text-white p-6 sm:p-8 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-[11px] font-extrabold uppercase tracking-wider">
                {att.category} • {fmtDate(att.completedAt)}
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight">{att.mockTitle}</h1>
              <div className="flex flex-wrap gap-2 pt-1 font-mono text-xs font-bold">
                <span className="px-3 py-1.5 rounded-full bg-emerald-500/25 border border-emerald-300/30">
                  Correct: {att.correct}
                </span>
                <span className="px-3 py-1.5 rounded-full bg-rose-500/25 border border-rose-300/30">
                  Wrong: {att.wrong}
                </span>
                <span className="px-3 py-1.5 rounded-full bg-white/15">
                  Skipped: {att.skipped}
                </span>
                <span className="px-3 py-1.5 rounded-full bg-white/15">
                  Time: {fmtTime(att.totalTimeSec)}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-5 shrink-0">
              <div className="relative w-28 h-28 flex items-center justify-center">
                <svg className="w-28 h-28 -rotate-90" viewBox="0 0 112 112">
                  <circle cx="56" cy="56" r={ringRadius} stroke="rgba(255,255,255,0.2)" strokeWidth="10" fill="none" />
                  <circle
                    cx="56"
                    cy="56"
                    r={ringRadius}
                    stroke="#34D399"
                    strokeWidth="10"
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={ringCirc}
                    strokeDashoffset={ringOffset}
                    style={{ transition: 'stroke-dashoffset 0.9s ease-out' }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center font-mono">
                  <span className="text-xl font-black">{att.score}</span>
                  <span className="text-[10px] opacity-80">/ {att.maxScore}</span>
                </div>
              </div>
              <div>
                <div className="font-mono text-3xl font-black">{att.accuracy}%</div>
                <div className="text-xs font-bold opacity-85">Accuracy</div>
              </div>
            </div>
          </div>
        </section>

        {/* Negative Marking Impact & Speed-vs-Accuracy Quadrant */}
        <div className="grid lg:grid-cols-3 gap-4">
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between">
            <div>
              <div className="text-xs font-extrabold uppercase text-rose-500 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" /> Negative Marking Impact
              </div>
              <div className="font-mono text-3xl font-black mt-2 text-rose-600 dark:text-rose-400">
                −{att.negativeLost ?? 0} pts
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Without negative guesses, your score would have been{' '}
                <strong className="font-mono text-slate-900 dark:text-white">
                  {Number((att.score + (att.negativeLost || 0)).toFixed(2))}
                </strong>.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold">
              <span className="text-slate-500">Avg Time / Attempted Q</span>
              <span className="font-mono">
                {fmtTime(Math.round(att.totalTimeSec / Math.max(1, att.correct + att.wrong)))}
              </span>
            </div>
          </div>

          <div className="lg:col-span-2 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
            <div className="text-xs font-extrabold uppercase text-indigo-600 dark:text-indigo-400 mb-3 flex items-center gap-1.5">
              <Zap className="w-4 h-4" /> Speed vs. Accuracy Quadrant
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Superfast & Right', sub: '≤ 45s correct', val: quad.superfastRight, cls: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' },
                { label: 'Overtime & Right', sub: '> 45s correct', val: quad.overtimeRight, cls: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800' },
                { label: 'Rushed Mistakes', sub: '≤ 30s wrong', val: quad.rushedWrong, cls: 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800' },
                { label: 'Time-Trap Errors', sub: '> 30s wrong', val: quad.trapWrong, cls: 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800' }
              ].map((q) => (
                <div key={q.label} className={`p-3.5 rounded-2xl border ${q.cls}`}>
                  <div className="font-mono text-2xl font-black">{q.val}</div>
                  <div className="text-xs font-extrabold mt-0.5">{q.label}</div>
                  <div className="text-[10px] opacity-75 font-semibold">{q.sub}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Section-Wise Analysis Board (Cards / Table Toggle) */}
        <section id="res-sections" className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-black">Section-Wise Performance Analysis</h2>
              <p className="text-xs text-slate-500">Tap any section to filter its solutions below</p>
            </div>
            <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              {['cards', 'table'].map((m) => (
                <button
                  key={m}
                  onClick={() => setAnalysisViewMode(m)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold capitalize transition ${
                    analysisViewMode === m
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {analysisViewMode === 'cards' ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {(att.sectionBreakdown || []).map((sec) => {
                const tag = getSectionTag(sec);
                const cPct = (sec.correct / Math.max(1, sec.total)) * 100;
                const wPct = (sec.wrong / Math.max(1, sec.total)) * 100;
                const sPct = (sec.skipped / Math.max(1, sec.total)) * 100;
                return (
                  <button
                    key={sec.name}
                    onClick={() => {
                      setSolSectionFilter(sec.name);
                      document.getElementById('res-solutions')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="text-left p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 space-y-3 active:scale-[0.98] transition"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-extrabold text-sm">{sec.name}</div>
                      <span className="font-mono text-xs font-black text-indigo-600 dark:text-indigo-400 shrink-0">
                        {sec.score}/{sec.maxScore}
                      </span>
                    </div>

                    {/* 3-Segment Stacked Bar */}
                    <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-slate-200 dark:bg-slate-700">
                      <div style={{ width: `${cPct}%` }} className="bg-emerald-500 transition-all duration-700" />
                      <div style={{ width: `${wPct}%` }} className="bg-rose-500 transition-all duration-700" />
                      <div style={{ width: `${sPct}%` }} className="bg-slate-300 dark:bg-slate-600 transition-all duration-700" />
                    </div>

                    <div className="grid grid-cols-4 gap-1.5 font-mono text-[11px] font-extrabold text-center">
                      <div className="py-1 rounded-lg bg-emerald-100/80 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">{sec.correct}✓</div>
                      <div className="py-1 rounded-lg bg-rose-100/80 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300">{sec.wrong}×</div>
                      <div className="py-1 rounded-lg bg-slate-200/70 dark:bg-slate-700 text-slate-600 dark:text-slate-300">{sec.skipped}–</div>
                      <div className="py-1 rounded-lg bg-indigo-100/80 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300">{sec.accuracy}%</div>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full ${tag.cls}`}>{tag.label}</span>
                      <span className="font-mono text-[11px] text-slate-400">{fmtTime(sec.timeSec)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase">
                    <th className="py-2.5 pr-3">Section</th>
                    <th className="py-2.5 px-2">Score</th>
                    <th className="py-2.5 px-2">Correct</th>
                    <th className="py-2.5 px-2">Wrong</th>
                    <th className="py-2.5 px-2">Skipped</th>
                    <th className="py-2.5 px-2">Accuracy</th>
                    <th className="py-2.5 pl-2">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                  {(att.sectionBreakdown || []).map((sec) => (
                    <tr key={sec.name} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 pr-3 font-sans font-bold">{sec.name}</td>
                      <td className="py-3 px-2 font-black text-indigo-600 dark:text-indigo-400">{sec.score}/{sec.maxScore}</td>
                      <td className="py-3 px-2 text-emerald-600">{sec.correct}</td>
                      <td className="py-3 px-2 text-rose-500">{sec.wrong}</td>
                      <td className="py-3 px-2 text-slate-500">{sec.skipped}</td>
                      <td className="py-3 px-2 font-bold">{sec.accuracy}%</td>
                      <td className="py-3 pl-2 text-slate-500">{fmtTime(sec.timeSec)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Sticky Detailed Solutions Explorer */}
        <section id="res-solutions" className="space-y-4">
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-black">Detailed Solutions ({filteredSolutions.length})</h2>
              <button
                onClick={() => setQJumpOpen((o) => !o)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-extrabold flex items-center gap-1.5"
              >
                <Grid className="w-3.5 h-3.5" /> Quick Q-Jump
              </button>
            </div>

            {/* Section Filter Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {sectionNames.map((secName) => (
                <button
                  key={secName}
                  onClick={() => {
                    setSolSectionFilter(secName);
                    setSolVisibleCount(25);
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap transition ${
                    solSectionFilter === secName
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {secName}
                </button>
              ))}
            </div>

            {/* Status Filter Chips */}
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'wrong', label: `Mistakes (${att.wrong})` },
                { id: 'correct', label: `Correct (${att.correct})` },
                { id: 'skipped', label: `Skipped (${att.skipped})` },
                { id: 'all', label: `All (${att.totalQuestions})` }
              ].map((st) => (
                <button
                  key={st.id}
                  onClick={() => {
                    setSolStatusFilter(st.id);
                    setSolVisibleCount(25);
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition ${
                    solStatusFilter === st.id
                      ? 'text-white brand-gradient shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            {/* Collapsible Quick Q-Jump Strip */}
            {qJumpOpen && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-1.5">
                {filteredSolutions.map((q) => (
                  <a
                    key={q.id}
                    href={`#sol-${q.id}`}
                    onClick={() => setSolVisibleCount(filteredSolutions.length)}
                    className={`w-8 h-8 rounded-lg font-mono text-[11px] font-extrabold flex items-center justify-center ${
                      q.status === 'correct'
                        ? 'bg-emerald-500 text-white'
                        : q.status === 'wrong'
                        ? 'bg-rose-500 text-white'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {q.qNum}
                  </a>
                ))}
              </div>
            )}
          </div>

          {filteredSolutions.length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center text-sm font-semibold text-slate-500">
              No questions in this filter. Switch status or section above!
            </div>
          ) : (
            <div className="space-y-4">
              {filteredSolutions.slice(0, solVisibleCount).map((q) => (
                <div
                  key={q.id}
                  id={`sol-${q.id}`}
                  className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-extrabold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800">
                        Q{q.qNum}
                      </span>
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">{q.section}</span>
                    </div>
                    <span
                      className={`font-mono text-xs font-extrabold px-3 py-1 rounded-full ${
                        q.status === 'correct'
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                          : q.status === 'wrong'
                          ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                      }`}
                    >
                      {q.status === 'correct' ? 'Correct' : q.status === 'wrong' ? 'Wrong' : 'Skipped'} • {fmtTime(q.timeSec)}
                    </span>
                  </div>

                  <p className="text-sm sm:text-[15px] font-semibold leading-relaxed">{q.question}</p>

                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {q.options.map((opt, idx) => {
                      const isCorrect = idx === q.correct;
                      const isUserWrong = idx === q.userAns && !isCorrect;
                      let cls = 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700';
                      if (isCorrect) cls = 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-800 dark:text-emerald-300 font-bold';
                      else if (isUserWrong) cls = 'bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-700 dark:text-rose-300 font-bold';
                      return (
                        <div key={idx} className={`px-3.5 py-2.5 rounded-2xl border text-xs sm:text-sm flex items-center gap-2 ${cls}`}>
                          <span className="font-mono font-extrabold">{String.fromCharCode(65 + idx)}.</span>
                          <span>{opt}</span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="p-3.5 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200/70 dark:border-indigo-900 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                    <strong className="text-indigo-600 dark:text-indigo-400">Explanation: </strong>
                    {q.explanation}
                  </div>
                </div>
              ))}

              {filteredSolutions.length > solVisibleCount && (
                <button
                  onClick={() => setSolVisibleCount((c) => c + 25)}
                  className="w-full py-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-extrabold hover:border-indigo-400 transition"
                >
                  Load More Questions ({filteredSolutions.length - solVisibleCount} remaining)
                </button>
              )}
            </div>
          )}
        </section>
      </div>
    );
  };

  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 light-dot-bg text-slate-900 dark:text-white flex">
      {globalStyles}

      {/* Persistent Deep Slate Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 flex-col bg-slate-900 text-white fixed inset-y-0 left-0 z-30 border-r border-slate-800">
        <div className="p-5 flex items-center gap-3 border-b border-slate-800">
          <BrandLogo settings={settings} size={40} />
          <div className="min-w-0">
            <div className="font-black tracking-tight text-lg truncate">{settings.brandName}</div>
            <div className="text-[11px] font-semibold text-slate-400 truncate">
              {entitlements.isPro ? 'Pass Pro Active' : 'Student Workspace'}
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id && !subView;
            return (
              <button
                key={item.id}
                onClick={() => navigateTab(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-extrabold transition active:scale-95 ${
                  active
                    ? 'brand-gradient text-white shadow-lg shadow-indigo-500/20'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 space-y-2.5 border-t border-slate-800">
          {!entitlements.isPro && (
            <button
              onClick={() => openCheckout('yearly')}
              className="w-full p-3 rounded-2xl bg-linear-to-r from-amber-500/20 to-orange-500/20 border border-amber-500/30 text-left hover:border-amber-400 transition"
            >
              <div className="flex items-center gap-1.5 text-xs font-black text-amber-300">
                <Crown className="w-4 h-4" /> Unlock Pass Pro
              </div>
              <div className="text-[11px] text-slate-300 mt-0.5">
                All Paid Mocks • ₹{settings.passYearlyPrice}/yr
              </div>
            </button>
          )}

          {!isStandalone && (
            <button
              onClick={handleInstallClick}
              className="w-full py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-extrabold flex items-center justify-center gap-2 transition"
            >
              <Download className="w-4 h-4 text-indigo-400" /> Install App Now
            </button>
          )}

          <button
            onClick={() => setDarkMode((d) => !d)}
            className="w-full py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-extrabold flex items-center justify-center gap-2 transition"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-300" />}
            {darkMode ? 'Light Mode' : 'Dark Mode'}
          </button>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Compact Glassmorphic Mobile Header */}
        <header className="lg:hidden sticky top-0 z-30 safe-top bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border-b border-slate-200 dark:border-slate-800">
          <div className="px-4 h-14 flex items-center justify-between">
            <button onClick={() => navigateTab('home')} className="flex items-center gap-2">
              <BrandLogo settings={settings} size={32} />
              <span className="font-black tracking-tight text-base">{settings.brandName}</span>
            </button>

            <div className="flex items-center gap-2">
              {!isStandalone && (
                <button
                  onClick={handleInstallClick}
                  className="px-2.5 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300 text-[11px] font-extrabold flex items-center gap-1 active:scale-95 transition"
                >
                  <Download className="w-3.5 h-3.5" /> Install
                </button>
              )}
              <button
                onClick={() => setDarkMode((d) => !d)}
                className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center active:scale-95 transition"
              >
                {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
              </button>
            </div>
          </div>
        </header>

        {/* Live Admin Announcement Banner */}
        {settings.announcement && (
          <div className="brand-gradient text-white text-xs font-extrabold text-center py-2 px-4">
            {settings.announcement}
          </div>
        )}

        {/* Main Viewport */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-5 pb-24 lg:pb-10">
          {/* SUBVIEW: PRE-EXAM INSTRUCTIONS */}
          {subView?.type === 'instructions' && (
            <div className="max-w-3xl mx-auto space-y-5 anim-fade-up">
              <button
                onClick={() => setSubView(null)}
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-500 hover:text-indigo-600"
              >
                <ArrowLeft className="w-4 h-4" /> Back to Mocks
              </button>

              <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
                <div className="brand-gradient text-white p-6">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/15">
                    {subView.mock.category}
                  </span>
                  <h1 className="text-2xl font-black mt-2">{subView.mock.title}</h1>
                  <div className="flex flex-wrap gap-3 mt-4 font-mono text-xs font-bold">
                    <span className="px-3 py-1 rounded-full bg-white/15">{subView.mock.questions.length} Questions</span>
                    <span className="px-3 py-1 rounded-full bg-white/15">{subView.mock.durationMin || 60} Mins</span>
                    <span className="px-3 py-1 rounded-full bg-white/15">
                      +{subView.mock.positiveMark ?? 1} / −{subView.mock.negativeMark ?? 0.25}
                    </span>
                  </div>
                </div>

                <div className="p-6 space-y-5">
                  <div>
                    <h3 className="text-sm font-black mb-2.5">Sectional Breakdown</h3>
                    <div className="grid sm:grid-cols-3 gap-2.5">
                      {(subView.mock.sections || []).map((s) => {
                        const cnt = subView.mock.questions.filter((q) => (q.section || 'General') === s.name).length;
                        return (
                          <div key={s.name} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                            <div className="text-xs font-extrabold truncate">{s.name}</div>
                            <div className="font-mono text-xs text-indigo-600 dark:text-indigo-400 font-bold mt-1">
                              {cnt} Qs • {s.durationMin}m
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-sm font-black mb-2">CBT Exam Instructions</h3>
                    <ul className="space-y-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 list-disc pl-5">
                      <li>Each section has its own countdown timer. At <strong>00:00</strong>, it auto-advances to the next section or submits the test.</li>
                      <li>Tap an option to select it; tap the same selected option again to deselect it.</li>
                      <li>Questions marked <strong>Marked & Answered</strong> (Violet with Emerald dot) ARE evaluated during grading.</li>
                      <li>Use the Question Palette anytime to jump directly to any question in your active section.</li>
                    </ul>
                  </div>

                  <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={agreeRules}
                      onChange={(e) => setAgreeRules(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-indigo-600"
                    />
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      I have read and understood all instructions and am ready to begin the timed CBT exam.
                    </span>
                  </label>

                  <button
                    disabled={!agreeRules}
                    onClick={() => startExamNow(subView.mock)}
                    className="w-full py-3.5 rounded-2xl text-sm font-extrabold text-white brand-gradient shadow-lg disabled:opacity-40 active:scale-95 transition flex items-center justify-center gap-2"
                  >
                    <Play className="w-4 h-4" /> Start Exam Now
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SUBVIEW: RESULTS & DEEP ANALYSIS */}
          {subView?.type === 'results' && renderResultsView()}

          {/* SUBVIEW: INFOGRAPHIC BOARD DETAIL */}
          {subView?.type === 'board' && (
            <div className="space-y-5 anim-fade-up">
              <button
                onClick={() => setSubView(null)}
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-500 hover:text-indigo-600"
              >
                <ArrowLeft className="w-4 h-4" /> Back to Revision Vault
              </button>

              <div className={`rounded-3xl bg-linear-to-r ${subView.board.gradient} text-white p-6 shadow-lg`}>
                <h1 className="text-2xl font-black">{subView.board.title}</h1>
                <p className="text-xs sm:text-sm opacity-90 mt-1">{subView.board.subtitle} • Tap any card to expand.</p>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {subView.board.items.map((item, i) => {
                  const key = `${subView.board.id}_${i}`;
                  const open = Boolean(expandedCards[key]);
                  return (
                    <button
                      key={key}
                      onClick={() => setExpandedCards((p) => ({ ...p, [key]: !p[key] }))}
                      className="text-left p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 active:scale-[0.98] transition space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300">
                          {item.tag}
                        </span>
                        <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
                      </div>
                      <div className="font-black text-base">{item.title}</div>

                      {subView.board.type === 'bars' && (
                        <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-linear-to-r from-amber-500 to-orange-600 rounded-full"
                            style={{ width: `${item.pct}%` }}
                          />
                        </div>
                      )}

                      {subView.board.type === 'venn' && <MiniVenn type={item.venn} />}

                      {open ? (
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed pt-2 border-t border-slate-100 dark:border-slate-800 anim-fade-up">
                          {item.detail}
                        </p>
                      ) : (
                        <p className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                          Tap to reveal exam trick & example →
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB: HOME HUB */}
          {!subView && activeTab === 'home' && (
            <div className="space-y-6 anim-fade-up">
              {/* Greeting Hero */}
              <div className="rounded-3xl brand-gradient text-white p-6 sm:p-8 shadow-xl relative overflow-hidden">
                <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                  <div>
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-[11px] font-extrabold mb-2">
                      <Target className="w-3.5 h-3.5" /> {profile?.targetExam || TARGET_EXAM_OPTIONS[0]}
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                      Hello, {profile?.fullName?.split(' ')[0] || 'Aspirant'}!
                    </h1>
                    <p className="text-xs sm:text-sm opacity-90 mt-1 max-w-lg">
                      Ready to sharpen your speed and accuracy on real NTA & IBPS exam conditions?
                    </p>
                  </div>
                  <button
                    onClick={() => navigateTab('mocks')}
                    className="px-6 py-3.5 rounded-2xl bg-white text-indigo-700 text-sm font-black shadow-lg active:scale-95 transition flex items-center justify-center gap-2 shrink-0"
                  >
                    <Play className="w-4 h-4 fill-current" /> Open CBT Portal
                  </button>
                </div>
              </div>

              {/* 3-Card KPI Summary */}
              <div className="grid grid-cols-3 gap-3 sm:gap-4">
                {[
                  { label: 'Best Score', val: kpis.bestScore, icon: Trophy, color: 'text-amber-500' },
                  { label: 'Avg Accuracy', val: kpis.avgAcc, icon: TrendingUp, color: 'text-emerald-500' },
                  { label: 'Tests Taken', val: kpis.totalTests, icon: Award, color: 'text-indigo-500' }
                ].map((k) => {
                  const Icon = k.icon;
                  return (
                    <div
                      key={k.label}
                      className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                    >
                      <Icon className={`w-5 h-5 ${k.color} mb-2`} />
                      <div className="font-mono text-xl sm:text-2xl font-black">{k.val}</div>
                      <div className="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400">{k.label}</div>
                    </div>
                  );
                })}
              </div>

              {/* Quick Access Study Cards */}
              <div className="grid sm:grid-cols-3 gap-4">
                {[
                  { tab: 'infographics', title: 'Infographics & Mnemonics', desc: '12 interactive visual revision boards', icon: Layers, grad: 'from-indigo-600 to-violet-600' },
                  { tab: 'tips', title: 'Tips & Tricks Playbook', desc: '2-Pass CBT & negative marking tactics', icon: Lightbulb, grad: 'from-amber-500 to-orange-600' },
                  { tab: 'dos', title: "Do's & Don'ts Guides", desc: 'Exam-day & final-week checklists', icon: ShieldCheck, grad: 'from-emerald-600 to-teal-600' }
                ].map((c) => {
                  const Icon = c.icon;
                  return (
                    <button
                      key={c.tab}
                      onClick={() => navigateTab(c.tab)}
                      className="text-left p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 active:scale-[0.98] transition group"
                    >
                      <div className={`w-11 h-11 rounded-2xl bg-linear-to-br ${c.grad} text-white flex items-center justify-center mb-3 shadow-md`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="font-black text-base flex items-center justify-between">
                        {c.title}
                        <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-1 transition" />
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{c.desc}</p>
                    </button>
                  );
                })}
              </div>

              {/* Official Exam Portals */}
              <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-black">Official Exam Portals</h2>
                  <span className="text-xs font-bold text-slate-400">Verified Links</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                  {OFFICIAL_PORTALS.map((p) => (
                    <a
                      key={p.name}
                      href={p.url}
                      target="_blank"
                      rel="noreferrer"
                      className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 flex items-center justify-between gap-2 transition"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold truncate">{p.name}</div>
                        <div className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400">{p.tag}</div>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB: CBT MOCKS PORTAL & PAST PERFORMANCE ANALYTICS */}
          {!subView && activeTab === 'mocks' && (
            <div className="space-y-6 anim-fade-up">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-black tracking-tight">CBT Mocks Portal</h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Full-length free & premium mocks synced live
                  </p>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search mocks..."
                    value={mockSearch}
                    onChange={(e) => setMockSearch(e.target.value)}
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Scrollable Category Filter Tabs */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-4 py-2 rounded-full text-xs font-extrabold whitespace-nowrap transition active:scale-95 ${
                      selectedCategory === cat
                        ? 'text-white brand-gradient shadow-md'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Mock Cards Grid */}
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredMocks.map((mock) => {
                  const unlocked = isMockUnlocked(mock);
                  return (
                    <div
                      key={mock.id}
                      className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4 hover:border-indigo-400 transition"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300">
                            {mock.category || 'General'}
                          </span>
                          {unlocked ? (
                            <span className="text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                              {mock.isPaid ? 'UNLOCKED' : 'FREE'}
                            </span>
                          ) : (
                            <span className="font-mono text-[11px] font-black px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center gap-1">
                              <Lock className="w-3 h-3" /> ₹{mock.price || settings.defaultSinglePrice}
                            </span>
                          )}
                        </div>

                        <h3 className="font-black text-base leading-snug">{mock.title}</h3>

                        <div className="flex flex-wrap gap-2 font-mono text-[11px] font-bold text-slate-500 dark:text-slate-400">
                          <span>{mock.questions.length} Qs</span>
                          <span>•</span>
                          <span>{mock.durationMin || 60} mins</span>
                          <span>•</span>
                          <span>+{mock.positiveMark ?? 1} / −{mock.negativeMark ?? 0.25}</span>
                        </div>
                      </div>

                      <button
                        onClick={() => launchInstructions(mock)}
                        className={`w-full py-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 active:scale-95 transition ${
                          unlocked
                            ? 'text-white brand-gradient shadow-md'
                            : 'bg-amber-500 hover:bg-amber-600 text-white'
                        }`}
                      >
                        {unlocked ? (
                          <>
                            <Play className="w-3.5 h-3.5 fill-current" /> Launch Mock
                          </>
                        ) : (
                          <>
                            <Unlock className="w-3.5 h-3.5" /> Unlock for ₹{mock.price || settings.defaultSinglePrice}
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Performance History & Recent Score Trend Bar Chart */}
              <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-black">Past Performance & Score Trend</h2>
                    <p className="text-xs text-slate-500">Tap any bar or past attempt to reopen full analysis</p>
                  </div>
                  <BarChart3 className="w-5 h-5 text-indigo-500" />
                </div>

                {history.length === 0 ? (
                  <div className="p-8 text-center rounded-2xl bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-500">
                    Complete your first mock above to unlock your live score trend chart!
                  </div>
                ) : (
                  <>
                    {/* Last 8 Attempts Interactive Bar Chart */}
                    <div className="grid grid-cols-8 gap-2 items-end h-36 pt-4 px-2 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
                      {history
                        .slice(0, 8)
                        .reverse()
                        .map((att) => {
                          const hPct = Math.max(12, Math.min(100, att.accuracy || 15));
                          return (
                            <button
                              key={att.id}
                              onClick={() => openSubView({ type: 'results', attempt: att })}
                              title={`${att.mockTitle}: ${att.score} (${att.accuracy}%)`}
                              className="flex flex-col items-center gap-1.5 h-full justify-end group"
                            >
                              <span className="font-mono text-[10px] font-black text-indigo-600 dark:text-indigo-400">
                                {att.accuracy}%
                              </span>
                              <div
                                style={{ height: `${hPct}%` }}
                                className="w-full max-w-8.5 rounded-t-xl brand-gradient group-hover:opacity-85 transition-all"
                              />
                              <span className="font-mono text-[9px] text-slate-400 truncate w-full text-center">
                                {att.score}
                              </span>
                            </button>
                          );
                        })}
                    </div>

                    {/* Attempts List */}
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {history.map((att) => (
                        <button
                          key={att.id}
                          onClick={() => openSubView({ type: 'results', attempt: att })}
                          className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 px-2 rounded-xl transition"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-extrabold truncate">{att.mockTitle}</div>
                            <div className="text-[11px] font-semibold text-slate-500">{fmtDate(att.completedAt)}</div>
                          </div>
                          <div className="flex items-center gap-3 shrink-0 font-mono">
                            <div className="text-right">
                              <div className="text-sm font-black text-indigo-600 dark:text-indigo-400">
                                {att.score}/{att.maxScore}
                              </div>
                              <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                                {att.accuracy}% acc
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-400" />
                          </div>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* TAB: VISUAL INFOGRAPHICS & MNEMONICS VAULT */}
          {!subView && activeTab === 'infographics' && (
            <div className="space-y-5 anim-fade-up">
              <div>
                <h1 className="text-2xl font-black tracking-tight">Infographics & Mnemonics Vault</h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  12 interactive high-yield study boards — open any board and tap cards to test recall.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {INFOGRAPHIC_BOARDS.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => openSubView({ type: 'board', board: b })}
                    className="text-left rounded-3xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 active:scale-[0.98] transition shadow-sm"
                  >
                    <div className={`h-24 bg-linear-to-r ${b.gradient} p-5 flex items-end justify-between text-white`}>
                      <span className="font-black text-lg leading-tight">{b.title}</span>
                      <span className="font-mono text-xs font-extrabold px-2.5 py-1 rounded-full bg-white/20">
                        {b.items.length}
                      </span>
                    </div>
                    <div className="p-4 flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">{b.subtitle}</p>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* TAB: TIPS & TRICKS PLAYBOOK */}
          {!subView && activeTab === 'tips' && (
            <div className="space-y-5 anim-fade-up max-w-4xl">
              <div>
                <h1 className="text-2xl font-black tracking-tight">Tips & Tricks Playbook</h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tap any strategy card to reveal proven CBT exam tactics.
                </p>
              </div>
              <div className="space-y-3">
                {TIPS_PLAYBOOK.map((t, idx) => {
                  const open = Boolean(expandedTips[idx]);
                  return (
                    <button
                      key={t.title}
                      onClick={() => setExpandedTips((p) => ({ ...p, [idx]: !p[idx] }))}
                      className="w-full text-left p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 transition space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                            {t.category}
                          </span>
                          <span className="text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300">
                            {t.badge}
                          </span>
                        </div>
                        <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
                      </div>
                      <h3 className="font-black text-base">{t.title}</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{t.summary}</p>
                      {open && (
                        <ul className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs sm:text-sm text-slate-700 dark:text-slate-200 list-disc pl-5 anim-fade-up">
                          {t.steps.map((s) => (
                            <li key={s}>{s}</li>
                          ))}
                        </ul>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB: DO'S & DON'TS */}
          {!subView && activeTab === 'dos' && (
            <div className="space-y-5 anim-fade-up max-w-4xl">
              <div>
                <h1 className="text-2xl font-black tracking-tight">Exam-Day Do's & Don'ts</h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Switch topics below to review essential CBT rules.
                </p>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {DOS_DONTS_ARTICLES.map((art) => (
                  <button
                    key={art.id}
                    onClick={() => setActiveArticleId(art.id)}
                    className={`px-4 py-2 rounded-full text-xs font-extrabold whitespace-nowrap transition ${
                      activeArticleId === art.id
                        ? 'text-white brand-gradient shadow-md'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {art.label}
                  </button>
                ))}
              </div>

              {(() => {
                const art = DOS_DONTS_ARTICLES.find((a) => a.id === activeArticleId) || DOS_DONTS_ARTICLES[0];
                return (
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="rounded-3xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900 p-5 space-y-3">
                      <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-black text-base">
                        <CheckCircle2 className="w-5 h-5" /> Essential Do's
                      </div>
                      <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                        {art.dos.map((d) => (
                          <li key={d} className="flex items-start gap-2">
                            <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                            <span>{d}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-3xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900 p-5 space-y-3">
                      <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-black text-base">
                        <XCircle className="w-5 h-5" /> Strict Don'ts
                      </div>
                      <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                        {art.donts.map((d) => (
                          <li key={d} className="flex items-start gap-2">
                            <X className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                            <span>{d}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* TAB: CANDIDATE PROFILE + MY PASS & ORDERS */}
          {!subView && activeTab === 'profile' && profileForm && (
            <div className="space-y-6 anim-fade-up max-w-4xl">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-black tracking-tight">Candidate Profile</h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Manage your profile details, Pass Pro status, and payment orders
                  </p>
                </div>
                <button
                  onClick={handleSignOut}
                  className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-extrabold flex items-center gap-1.5 active:scale-95 transition"
                >
                  <LogOut className="w-3.5 h-3.5" /> Sign Out
                </button>
              </div>

              {/* My Pass & Live UPI Orders */}
              <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl brand-gradient text-white flex items-center justify-center">
                      <Crown className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-black text-base">
                        {entitlements.isPro ? 'Pass Pro Active' : 'Free Plan'}
                      </div>
                      <div className="text-xs text-slate-500">
                        {entitlements.isPro
                          ? 'All premium question papers are unlocked for you.'
                          : 'Upgrade anytime via instant UPI to unlock all Pro papers.'}
                      </div>
                    </div>
                  </div>
                  {!entitlements.isPro && (
                    <button
                      onClick={() => openCheckout('yearly')}
                      className="px-4 py-2.5 rounded-xl text-xs font-extrabold text-white brand-gradient active:scale-95 transition"
                    >
                      Get Pass Pro (₹{settings.passYearlyPrice}/yr)
                    </button>
                  )}
                </div>

                {myPayments.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    <div className="text-xs font-extrabold text-slate-500 uppercase">Recent UPI Orders</div>
                    {myPayments.map((p) => (
                      <div
                        key={p.id}
                        className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="font-extrabold">{p.mockTitle}</div>
                          <div className="font-mono text-[11px] text-slate-500">
                            UTR: {p.utr} • ₹{p.amount} • {fmtDate(p.createdAt)}
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold capitalize ${
                            p.status === 'approved'
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                              : p.status === 'rejected'
                              ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                              : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {p.status === 'pending' ? 'Pending Verification' : p.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Editable Profile Form (All Fields Unlocked) */}
              <form
                onSubmit={handleProfileSave}
                className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5"
              >
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl overflow-hidden bg-indigo-100 dark:bg-indigo-950 flex items-center justify-center shrink-0">
                    {profileForm.photoUrl ? (
                      <img src={profileForm.photoUrl} alt="Profile" className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-7 h-7 text-indigo-600 dark:text-indigo-400" />
                    )}
                  </div>
                  <label className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5" /> Change Photo
                    <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                  </label>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  {[
                    { key: 'fullName', label: 'Full Name', type: 'text' },
                    { key: 'mobile', label: 'Mobile Number', type: 'tel' },
                    { key: 'dob', label: 'Date of Birth', type: 'date' },
                    { key: 'email', label: 'Email Address', type: 'email' },
                    { key: 'qualification', label: 'Qualification', type: 'text' },
                    { key: 'city', label: 'City / State', type: 'text' }
                  ].map((f) => (
                    <label key={f.key} className="block space-y-1.5">
                      <span className="text-xs font-extrabold text-slate-600 dark:text-slate-300">{f.label}</span>
                      <input
                        type={f.type}
                        value={profileForm[f.key] || ''}
                        onChange={(e) => setProfileForm({ ...profileForm, [f.key]: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-indigo-500"
                      />
                    </label>
                  ))}

                  <label className="block space-y-1.5">
                    <span className="text-xs font-extrabold text-slate-600 dark:text-slate-300">Gender</span>
                    <select
                      value={profileForm.gender || 'Prefer not to say'}
                      onChange={(e) => setProfileForm({ ...profileForm, gender: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-indigo-500"
                    >
                      <option>Prefer not to say</option>
                      <option>Male</option>
                      <option>Female</option>
                      <option>Other</option>
                    </select>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-extrabold text-slate-600 dark:text-slate-300">Target Exam</span>
                    <select
                      value={profileForm.targetExam || TARGET_EXAM_OPTIONS[0]}
                      onChange={(e) => setProfileForm({ ...profileForm, targetExam: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-indigo-500"
                    >
                      {TARGET_EXAM_OPTIONS.map((ex) => (
                        <option key={ex}>{ex}</option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-extrabold text-slate-600 dark:text-slate-300">
                    New Password (optional)
                  </span>
                  <input
                    type="password"
                    placeholder="Leave blank to keep current password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-indigo-500"
                  />
                </label>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="px-6 py-3 rounded-xl text-xs font-extrabold text-white brand-gradient shadow-md active:scale-95 transition flex items-center gap-2"
                  >
                    <Save className="w-4 h-4" /> {savingProfile ? 'Saving...' : 'Save Changes'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteModalOpen(true)}
                    className="px-4 py-2.5 rounded-xl text-xs font-extrabold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete Account
                  </button>
                </div>
              </form>
            </div>
          )}
        </main>

        {/* Mobile Fixed Bottom Navigation Bar */}
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 safe-bottom bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-slate-200 dark:border-slate-800">
          <div className="grid grid-cols-6 h-16">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id && !subView;
              return (
                <button
                  key={item.id}
                  onClick={() => navigateTab(item.id)}
                  className={`flex flex-col items-center justify-center gap-1 text-[10px] font-extrabold transition ${
                    active ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Floating Scroll-To-Top Button */}
      {showScrollTop && (
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-20 lg:bottom-6 right-4 z-30 w-11 h-11 rounded-2xl brand-gradient text-white shadow-lg flex items-center justify-center active:scale-95 transition"
          aria-label="Scroll to top"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
      )}

      {/* Mobile PWA Slide-Up Install Banner */}
      {showInstallBanner && !isStandalone && (
        <div className="fixed bottom-20 lg:bottom-6 left-4 right-16 sm:right-auto sm:max-w-sm z-40 rounded-2xl bg-slate-900 text-white p-4 shadow-2xl border border-slate-700 flex items-center justify-between gap-3 anim-fade-up">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo settings={settings} size={36} />
            <div className="min-w-0">
              <div className="text-xs font-black truncate">Install {settings.brandName} App</div>
              <div className="text-[11px] text-slate-300 truncate">Offline mocks & fullscreen CBT</div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={handleInstallClick}
              className="px-3 py-1.5 rounded-xl text-[11px] font-extrabold brand-gradient"
            >
              Install
            </button>
            <button
              onClick={() => {
                setShowInstallBanner(false);
                lsSet('scoreowl_install_dismissed', true);
              }}
              className="p-1 text-slate-400"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* UPI CHECKOUT & QR MODAL */}
      {checkoutModal && (() => {
        const upiId = settings.upiId || '9937573555@upi';
        const upiLink = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
          settings.merchantName || settings.brandName
        )}&am=${checkoutPricing.final}&cu=INR&tn=${encodeURIComponent(
          checkoutModal.mock?.title || 'ScoreOwl Pass Pro'
        )}`;
        const qrImgSrc =
          settings.qrUrl ||
          `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(upiLink)}`;

        return (
          <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
            <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 my-auto anim-fade-up">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-black">Instant UPI Unlock</h3>
                  <p className="text-xs text-slate-500">Scan QR or pay via any UPI app</p>
                </div>
                <button onClick={() => setCheckoutModal(null)} className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Plan Switcher */}
              <div className="grid grid-cols-3 gap-2">
                {checkoutModal.mock && (
                  <button
                    onClick={() => setCheckoutModal({ ...checkoutModal, plan: 'single' })}
                    className={`p-2.5 rounded-2xl border text-center transition ${
                      checkoutModal.plan === 'single'
                        ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <div className="text-[10px] font-extrabold text-slate-500">This Paper</div>
                    <div className="font-mono text-sm font-black">₹{checkoutModal.mock.price || settings.defaultSinglePrice}</div>
                  </button>
                )}
                <button
                  onClick={() => setCheckoutModal({ ...checkoutModal, plan: 'monthly' })}
                  className={`p-2.5 rounded-2xl border text-center transition ${
                    checkoutModal.plan === 'monthly'
                      ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="text-[10px] font-extrabold text-slate-500">Pro Monthly</div>
                  <div className="font-mono text-sm font-black">₹{settings.passMonthlyPrice}</div>
                </button>
                <button
                  onClick={() => setCheckoutModal({ ...checkoutModal, plan: 'yearly' })}
                  className={`p-2.5 rounded-2xl border text-center transition ${
                    checkoutModal.plan === 'yearly'
                      ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="text-[10px] font-extrabold text-emerald-600">Best Value</div>
                  <div className="font-mono text-sm font-black">₹{settings.passYearlyPrice}/yr</div>
                </button>
              </div>

              {/* Coupon Input */}
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Coupon code (e.g. SCORE20)"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs uppercase outline-none"
                />
                <button
                  type="button"
                  onClick={applyCoupon}
                  className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-extrabold"
                >
                  Apply
                </button>
              </div>

              {/* QR & UPI Copy */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-center space-y-3">
                <img
                  src={qrImgSrc}
                  alt="UPI QR"
                  className="w-40 h-40 mx-auto rounded-2xl bg-white p-2 shadow-sm object-contain"
                />
                <div className="font-mono text-2xl font-black text-indigo-600 dark:text-indigo-400">
                  ₹{checkoutPricing.final}
                  {checkoutPricing.discount > 0 && (
                    <span className="ml-2 text-xs line-through text-slate-400">₹{checkoutPricing.base}</span>
                  )}
                </div>
                <div className="flex items-center justify-center gap-2">
                  <span className="font-mono text-xs font-bold px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    {upiId}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(upiId);
                      showToast('UPI ID copied!', 'success');
                    }}
                    className="p-2 rounded-lg bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
                <a
                  href={upiLink}
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold text-indigo-600 dark:text-indigo-400 underline"
                >
                  <QrCode className="w-3.5 h-3.5" /> Open UPI App Directly
                </a>
              </div>

              <form onSubmit={handleSubmitUtr} className="space-y-3">
                <input
                  type="text"
                  required
                  placeholder="Enter 12-digit UTR / Transaction ID *"
                  value={utrInput}
                  onChange={(e) => setUtrInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs outline-none focus:border-indigo-500"
                />
                <button
                  type="submit"
                  disabled={submittingOrder}
                  className="w-full py-3 rounded-xl text-xs font-extrabold text-white brand-gradient shadow-md active:scale-95 transition disabled:opacity-50"
                >
                  {submittingOrder ? 'Submitting...' : 'Submit UTR for Verification'}
                </button>
              </form>
            </div>
          </div>
        );
      })()}

      {/* Delete Account Confirmation Modal */}
      {deleteModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 anim-fade-up">
            <h3 className="text-lg font-black text-rose-600">Delete Account?</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              This permanently removes your login access and local exam history. This action cannot be undone.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => setDeleteModalOpen(false)}
                className="py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-extrabold"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteAccount}
                className="py-2.5 rounded-xl bg-rose-600 text-white text-xs font-extrabold"
              >
                Delete Forever
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Install Guide Modal */}
      {installModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 anim-fade-up">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black">Install {settings.brandName} App</h3>
              <button onClick={() => setInstallModalOpen(false)} className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800">
                <div className="font-extrabold text-slate-900 dark:text-white mb-1">Android (Chrome)</div>
                Tap <strong>⋮ menu</strong> → <strong>Install App</strong> or <strong>Add to Home Screen</strong>.
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800">
                <div className="font-extrabold text-slate-900 dark:text-white mb-1">iPhone / iPad (Safari)</div>
                Tap the <strong>Share icon</strong> → <strong>Add to Home Screen</strong>.
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800">
                <div className="font-extrabold text-slate-900 dark:text-white mb-1">PC / Mac (Chrome or Edge)</div>
                Click the <strong>Install</strong> icon inside the right edge of the address bar.
              </div>
            </div>
            <button
              onClick={() => setInstallModalOpen(false)}
              className="w-full py-2.5 rounded-xl text-xs font-extrabold text-white brand-gradient"
            >
              Got It
            </button>
          </div>
        </div>
      )}

      {/* Floating Glassmorphic Toast */}
      {toast && (
        <div className="fixed top-4 right-4 z-60 max-w-xs px-4 py-3 rounded-2xl bg-slate-900/95 text-white text-xs font-extrabold shadow-2xl border border-slate-700 backdrop-blur-xl anim-fade-up flex items-center gap-2">
          <span
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              toast.type === 'success'
                ? 'bg-emerald-400'
                : toast.type === 'error'
                ? 'bg-rose-400'
                : 'bg-indigo-400'
            }`}
          />
          <span>{toast.msg}</span>
        </div>
      )}
    </div>
  );
}
