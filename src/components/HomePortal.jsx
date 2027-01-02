import React, { useEffect, useMemo, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import {
  COMPANION_APPS,
  EXAM_SCHEDULE_2027,
  TRIAL_CBT_20_QUESTIONS
} from "../data/examsAndApps";

const SUBJECTS = ["English", "GK", "Quant", "Reasoning"];

export default function HomePortal({
  auth,
  googleProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail
}) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);

  // Auth & standby fix
  const [activeUser, setActiveUser] = useState(null);
  const [tab, setTab] = useState("login"); // "login" | "register"
  const [loginId, setLoginId] = useState(""); // email or mobile (*)
  const [password, setPassword] = useState("");
  const [regForm, setRegForm] = useState({ name: "", email: "", mobile: "", dob: "", password: "" });
  const [statusMsg, setStatusMsg] = useState("");

  // OTP state (email + manual non-expiring mobile)
  const [showOtpBox, setShowOtpBox] = useState(false);
  const [emailOtpSent, setEmailOtpSent] = useState("");
  const [emailOtpInput, setEmailOtpInput] = useState("");
  const [emailVerified, setEmailVerified] = useState(false);
  const [mobileOtpInput, setMobileOtpInput] = useState("");
  const [mobileVerified, setMobileVerified] = useState(false);

  // 20-Q Trial CBT modal state
  const [trialStage, setTrialStage] = useState("idle"); // "idle" | "instructions" | "exam" | "result"
  const [qIdx, setQIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [marked, setMarked] = useState({});
  const [agreeRules, setAgreeRules] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;
    setIsInstalled(standalone);

    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    const unsub = auth
      ? onAuthStateChanged(auth, (u) => {
          setActiveUser(u || null);
        })
      : () => {};

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
      unsub();
    };
  }, [auth]);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") setIsInstalled(true);
    setDeferredPrompt(null);
  };

  const handleShortLogin = async (e) => {
    e.preventDefault();
    setStatusMsg("");
    const id = loginId.trim();
    if (!id.includes("@")) {
      setStatusMsg("Use your registered email with password to sign in (or verify mobile via OTP).");
      return;
    }
    try {
      await signInWithEmailAndPassword(auth, id, password);
      setStatusMsg("Signed in. Redirecting to ScoreOwl CBT...");
    } catch (err) {
      setStatusMsg(err.message || "Sign in failed.");
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setStatusMsg("");
    try {
      await createUserWithEmailAndPassword(auth, regForm.email.trim(), regForm.password);
      setShowOtpBox(true);
      setStatusMsg("Registered. Verify Email OTP (+5 sets) and Mobile OTP (+5 sets, no expiry).");
    } catch (err) {
      setStatusMsg(err.message || "Registration failed.");
    }
  };

  const handleGoogle = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      setStatusMsg("Signed in with Google.");
    } catch (err) {
      setStatusMsg(err.message || "Google sign-in failed.");
    }
  };

  const handleForgotPassword = async () => {
    const targetEmail = (tab === "login" ? loginId : regForm.email).trim();
    if (!targetEmail.includes("@")) {
      setStatusMsg("Enter your Email Address first to reset password.");
      return;
    }
    try {
      await sendPasswordResetEmail(auth, targetEmail);
      setStatusMsg("Password reset email sent.");
    } catch (err) {
      setStatusMsg(err.message || "Could not send reset email.");
    }
  };

  const sendEmailOtp = () => {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setEmailOtpSent(code);
    setStatusMsg(`Demo Email OTP: ${code} (no expiry; wire Apps Script/email sender for prod).`);
  };

  const verifyEmailOtp = () => {
    if (emailOtpInput.trim() && emailOtpInput.trim() === emailOtpSent) {
      setEmailVerified(true);
      setStatusMsg("Email verified (+5 free sets).");
    } else {
      setStatusMsg("Email OTP does not match.");
    }
  };

  const verifyMobileOtp = () => {
    if (mobileOtpInput.trim().length >= 4) {
      setMobileVerified(true);
      setStatusMsg("Mobile verified manually (+5 free sets, no expiry).");
    } else {
      setStatusMsg("Enter admin manual mobile OTP.");
    }
  };

  const trialAnalytics = useMemo(() => {
    const rows = SUBJECTS.map((sub) => {
      const qs = TRIAL_CBT_20_QUESTIONS.filter((q) => q.subject === sub);
      let correct = 0;
      let wrong = 0;
      let skipped = 0;
      for (const q of qs) {
        const picked = answers[q.id];
        if (picked === undefined) skipped += 1;
        else if (picked === q.correctIndex) correct += 1;
        else wrong += 1;
      }
      const score = Number((correct * 1 - wrong * 0.25).toFixed(2));
      return { sub, total: qs.length, correct, wrong, skipped, score };
    });
    const totalCorrect = rows.reduce((a, r) => a + r.correct, 0);
    const totalWrong = rows.reduce((a, r) => a + r.wrong, 0);
    const totalSkipped = rows.reduce((a, r) => a + r.skipped, 0);
    const netScore = Number((totalCorrect * 1 - totalWrong * 0.25).toFixed(2));
    const attempted = totalCorrect + totalWrong;
    const accuracy = attempted ? Math.round((totalCorrect / attempted) * 100) : 0;
    const weakest = rows.filter((r) => r.wrong > 0 || r.skipped >= 2).map((r) => r.sub);
    const advice =
      weakest.length === 0
        ? "High accuracy across all 4 sections. Move to a full 100Q CBT."
        : `Prioritize ${weakest.join(", ")} with 2-pass elimination before attempting paid sets.`;
    return { rows, totalCorrect, totalWrong, totalSkipped, netScore, accuracy, advice };
  }, [answers]);

  const currentQ = TRIAL_CBT_20_QUESTIONS[qIdx];

  return (
    <div className="max-w-xl mx-auto px-4 pt-3 space-y-4">
      {/* Top Install Header (hides when installed) */}
      <header className="so-card px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img src="/pwa-192x192.png" alt="ScoreOwl" className="w-9 h-9 rounded-xl" />
          <div>
            <div className="font-bold leading-tight">ScoreOwl CBT</div>
            <div className="text-xs opacity-70">Free up to 20 sets</div>
          </div>
        </div>
        {!isInstalled && (
          <button
            type="button"
            onClick={handleInstall}
            className="px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold"
          >
            Install App
          </button>
        )}
      </header>

      {/* Standby Banner + Continue Button (fixes frozen "Logged In" screen) */}
      {activeUser && (
        <div className="so-card p-3.5 flex items-center justify-between gap-2 border-emerald-500">
          <div className="text-xs">
            <div className="font-bold text-emerald-600">Logged In</div>
            <div className="opacity-75 truncate">{activeUser.email}</div>
          </div>
          <button
            type="button"
            onClick={() => {
              const url = new URL(window.location.href);
              url.searchParams.delete("portal");
              window.location.replace(url.toString());
            }}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
          >
            Open CBT App →
          </button>
        </div>
      )}

      {/* Auth Card: Short Login OR Full Register */}
      <section className="so-card p-4 space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setTab("login")}
            className={`py-2 rounded-xl text-sm font-semibold border ${
              tab === "login" ? "bg-indigo-600 text-white border-indigo-600" : "border-[var(--border)]"
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("register");
              setShowOtpBox(true);
            }}
            className={`py-2 rounded-xl text-sm font-semibold border ${
              tab === "register" ? "bg-indigo-600 text-white border-indigo-600" : "border-[var(--border)]"
            }`}
          >
            Register
          </button>
        </div>

        <button
          type="button"
          onClick={handleGoogle}
          className="w-full py-2.5 rounded-xl border border-[var(--border)] text-sm font-semibold"
        >
          Continue with Google
        </button>

        {tab === "login" ? (
          <form onSubmit={handleShortLogin} className="space-y-2.5">
            <input
              className="so-input"
              placeholder="Email or Mobile *"
              value={loginId}
              onChange={(e) => setLoginId(e.target.value)}
              required
            />
            <input
              type="password"
              className="so-input"
              placeholder="Password *"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <div className="flex items-center justify-between text-xs">
              <span className={!mobileVerified ? "otp-blink text-amber-600 font-semibold" : "text-emerald-600 font-semibold"}>
                {mobileVerified ? "Mobile Verified" : "Mobile Pending OTP"}
              </span>
              <button type="button" onClick={handleForgotPassword} className="underline opacity-80">
                Forgot Password
              </button>
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold">
              Sign In
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="space-y-2.5">
            <input
              className="so-input"
              placeholder="Full Name *"
              value={regForm.name}
              onChange={(e) => setRegForm({ ...regForm, name: e.target.value })}
              required
            />
            <div className="flex gap-2">
              <input
                type="email"
                className="so-input flex-1"
                placeholder="Email *"
                value={regForm.email}
                onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                required
              />
              <button
                type="button"
                onClick={() => setShowOtpBox((v) => !v)}
                className="px-3 rounded-xl border border-[var(--border)] text-xs font-semibold shrink-0"
              >
                OTP →
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="tel"
                className="so-input"
                placeholder="Mobile *"
                value={regForm.mobile}
                onChange={(e) => setRegForm({ ...regForm, mobile: e.target.value })}
                required
              />
              <input
                type="date"
                className="so-input"
                value={regForm.dob}
                onChange={(e) => setRegForm({ ...regForm, dob: e.target.value })}
                required
              />
            </div>
            <input
              type="password"
              className="so-input"
              placeholder="Password (min 6 chars) *"
              value={regForm.password}
              onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
              required
            />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold">
              Create Account
            </button>
          </form>
        )}

        {showOtpBox && (
          <div className="pt-2 border-t border-[var(--border)] space-y-2 text-xs">
            <div className="flex gap-2">
              <input
                className="so-input flex-1"
                placeholder="Email OTP"
                value={emailOtpInput}
                onChange={(e) => setEmailOtpInput(e.target.value)}
              />
              <button type="button" onClick={sendEmailOtp} className="px-3 rounded-xl border border-[var(--border)] font-semibold">
                Send
              </button>
              <button type="button" onClick={verifyEmailOtp} className="px-3 rounded-xl bg-emerald-600 text-white font-semibold">
                {emailVerified ? "OK" : "Verify"}
              </button>
            </div>
            <div className="flex gap-2">
              <input
                className="so-input flex-1"
                placeholder="Mobile Manual OTP (No expiry)"
                value={mobileOtpInput}
                onChange={(e) => setMobileOtpInput(e.target.value)}
              />
              <button type="button" onClick={verifyMobileOtp} className="px-3 rounded-xl bg-amber-600 text-white font-semibold">
                {mobileVerified ? "OK" : "Verify"}
              </button>
            </div>
          </div>
        )}

        {statusMsg && <p className="text-xs text-indigo-600 font-medium">{statusMsg}</p>}
      </section>

      {/* Trial CBT Box (20Q: 5 Eng, 5 GK, 5 Quant, 5 Reasoning) */}
      <section className="so-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-bold text-base">Trial CBT (No Login)</h2>
            <p className="text-xs opacity-70">20 Qs: 5 Eng, 5 GK, 5 Quant, 5 Reasoning</p>
          </div>
          {trialStage === "idle" && (
            <button
              type="button"
              onClick={() => setTrialStage("instructions")}
              className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold"
            >
              &lt;START&gt;
            </button>
          )}
        </div>

        {trialStage === "instructions" && (
          <div className="p-3 rounded-xl border border-[var(--border)] space-y-2.5 text-xs">
            <div className="font-bold">Marking Scheme & Instructions</div>
            <ul className="list-disc pl-4 space-y-1 opacity-85">
              <li>+1 for correct, −0.25 for wrong, 0 for skipped.</li>
              <li>Use Mark for Review and Save &amp; Next to navigate all 20 questions.</li>
            </ul>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={agreeRules} onChange={(e) => setAgreeRules(e.target.checked)} />
              <span>I accept the CBT rules.</span>
            </label>
            <button
              type="button"
              disabled={!agreeRules}
              onClick={() => {
                setQIdx(0);
                setTrialStage("exam");
              }}
              className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-bold disabled:opacity-40"
            >
              Start 20-Q Trial CBT
            </button>
          </div>
        )}

        {trialStage === "exam" && currentQ && (
          <div className="p-3 rounded-xl border border-[var(--border)] space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span>Q{qIdx + 1}/20 · {currentQ.subject} ({currentQ.topic})</span>
              <span className="text-indigo-600">{marked[currentQ.id] ? "Marked" : "+1 / -0.25"}</span>
            </div>
            <p className="text-sm font-medium">{currentQ.question}</p>
            <div className="grid grid-cols-2 gap-2">
              {currentQ.options.map((opt, idx) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setAnswers({ ...answers, [currentQ.id]: idx })}
                  className={`p-2 rounded-lg border text-left text-xs ${
                    answers[currentQ.id] === idx ? "bg-indigo-600 text-white border-indigo-600" : "border-[var(--border)]"
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 text-xs font-semibold">
              <button
                type="button"
                disabled={qIdx === 0}
                onClick={() => setQIdx((i) => Math.max(0, i - 1))}
                className="px-3 py-2 rounded-xl border border-[var(--border)] disabled:opacity-40"
              >
                Prev
              </button>
              <button
                type="button"
                onClick={() => setMarked({ ...marked, [currentQ.id]: !marked[currentQ.id] })}
                className="px-3 py-2 rounded-xl border border-violet-500 text-violet-600"
              >
                Mark for Review
              </button>
              {qIdx < TRIAL_CBT_20_QUESTIONS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setQIdx((i) => i + 1)}
                  className="flex-1 py-2 rounded-xl bg-indigo-600 text-white"
                >
                  Save &amp; Next
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setTrialStage("result")}
                  className="flex-1 py-2 rounded-xl bg-emerald-600 text-white"
                >
                  Submit Trial CBT
                </button>
              )}
            </div>
          </div>
        )}

        {trialStage === "result" && (
          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-xl border border-[var(--border)] flex items-center justify-between">
              <div>
                <div className="font-bold text-sm">Net Score: {trialAnalytics.netScore}</div>
                <div className="opacity-75">
                  Correct {trialAnalytics.totalCorrect} · Wrong {trialAnalytics.totalWrong} · Skipped {trialAnalytics.totalSkipped} · Acc {trialAnalytics.accuracy}%
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAnswers({});
                  setMarked({});
                  setTrialStage("idle");
                }}
                className="px-3 py-1.5 rounded-lg border border-[var(--border)] font-semibold"
              >
                Retry
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[var(--border)]">
                    <th className="py-1.5">Subject</th>
                    <th className="py-1.5">Right</th>
                    <th className="py-1.5">Wrong</th>
                    <th className="py-1.5">Skip</th>
                    <th className="py-1.5">Score</th>
                  </tr>
                </thead>
                <tbody>
                  {trialAnalytics.rows.map((r) => (
                    <tr key={r.sub} className="border-b border-[var(--border)]">
                      <td className="py-1.5 font-semibold">{r.sub}</td>
                      <td className="py-1.5 text-emerald-600">{r.correct}</td>
                      <td className="py-1.5 text-rose-600">{r.wrong}</td>
                      <td className="py-1.5">{r.skipped}</td>
                      <td className="py-1.5 font-bold">{r.score}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40">{trialAnalytics.advice}</p>
          </div>
        )}
      </section>

      {/* Forthcoming Competitives (Tabular) */}
      <section className="so-card p-4 space-y-2">
        <h2 className="font-bold text-base">Forthcoming Competitive Exams (2027)</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--border)] text-left">
                <th className="py-2">Exam</th>
                <th className="py-2">Apply Date</th>
                <th className="py-2">Exam Date</th>
              </tr>
            </thead>
            <tbody>
              {EXAM_SCHEDULE_2027.map((row) => (
                <tr
                  key={row.exam}
                  onClick={() => window.open(row.officialUrl, "_blank", "noopener,noreferrer")}
                  className="border-b border-[var(--border)] cursor-pointer hover:bg-indigo-500/10"
                >
                  <td className="py-2 font-semibold text-indigo-600 underline">{row.exam}</td>
                  <td className="py-2">{row.applyDate}</td>
                  <td className="py-2">{row.examDate}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Companion PWAs (Only ArthaNiti & Dukaan School Ki) */}
      <section className="so-card p-4 space-y-2">
        <h2 className="font-bold text-base">Companion PWAs</h2>
        <div className="grid grid-cols-2 gap-2.5">
          {COMPANION_APPS.map((app) => (
            <a
              key={app.id}
              href={app.url}
              target="_blank"
              rel="noreferrer"
              className="p-3 rounded-xl border border-[var(--border)] flex items-center gap-2.5"
            >
              <img src={app.favicon} alt={app.name} className="w-7 h-7 rounded-md bg-white shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">{app.name}</div>
                <div className="text-[11px] opacity-70 truncate">{app.subtitle}</div>
              </div>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
