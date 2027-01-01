import React, { useEffect, useMemo, useState } from "react";
import {
  COMPANION_APPS,
  EXAM_SCHEDULE_2027,
  TRIAL_CBT_QUESTIONS
} from "../data/examsAndApps";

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

  const [mode, setMode] = useState("login"); // "login" | "register"
  const [form, setForm] = useState({
    name: "",
    email: "",
    mobile: "",
    dob: "",
    password: ""
  });
  const [statusMsg, setStatusMsg] = useState("");

  // OTP state: email OTP + manual mobile OTP (no expiry)
  const [emailOtpSent, setEmailOtpSent] = useState("");
  const [emailOtpInput, setEmailOtpInput] = useState("");
  const [emailVerified, setEmailVerified] = useState(false);
  const [mobileOtpInput, setMobileOtpInput] = useState("");
  const [mobileVerified, setMobileVerified] = useState(false);

  // 5-question trial CBT state
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);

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
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const res = await deferredPrompt.userChoice;
    if (res.outcome === "accepted") setIsInstalled(true);
    setDeferredPrompt(null);
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setStatusMsg("");
    try {
      if (mode === "register") {
        await createUserWithEmailAndPassword(auth, form.email, form.password);
        setStatusMsg("Account created. Verify Email OTP below (5 free sets unlocked on verify).");
      } else {
        await signInWithEmailAndPassword(auth, form.email, form.password);
        setStatusMsg("Signed in.");
      }
    } catch (err) {
      setStatusMsg(err.message || "Authentication failed.");
    }
  };

  const handleGoogle = async () => {
    setStatusMsg("");
    try {
      await signInWithPopup(auth, googleProvider);
      setStatusMsg("Signed in with Google.");
    } catch (err) {
      setStatusMsg(err.message || "Google sign-in failed.");
    }
  };

  const handleForgotPassword = async () => {
    if (!form.email) {
      setStatusMsg("Enter your Email Address first to receive a reset link.");
      return;
    }
    try {
      await sendPasswordResetEmail(auth, form.email);
      setStatusMsg("Password reset email sent.");
    } catch (err) {
      setStatusMsg(err.message || "Could not send reset email.");
    }
  };

  const sendDemoEmailOtp = () => {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setEmailOtpSent(code);
    setStatusMsg(`Email OTP generated for testing: ${code} (no expiry).`);
  };

  const verifyEmailOtp = () => {
    if (emailOtpInput.trim() && emailOtpInput.trim() === emailOtpSent) {
      setEmailVerified(true);
      setStatusMsg("Email verified (+5 free sets credit).");
    } else {
      setStatusMsg("Email OTP does not match.");
    }
  };

  const verifyManualMobileOtp = () => {
    // Manual OTP issued by admin; no lapse/expiry check
    if (mobileOtpInput.trim().length >= 4) {
      setMobileVerified(true);
      setStatusMsg("Mobile manually verified (+5 free sets credit, no expiry).");
    } else {
      setStatusMsg("Enter the manual OTP code provided by admin.");
    }
  };

  const trialReport = useMemo(() => {
    let correct = 0;
    let wrong = 0;
    const bySubject = {};
    for (const q of TRIAL_CBT_QUESTIONS) {
      if (!bySubject[q.subject]) bySubject[q.subject] = { total: 0, right: 0 };
      bySubject[q.subject].total += 1;
      const picked = answers[q.id];
      if (picked === undefined) continue;
      if (picked === q.correctIndex) {
        correct += 1;
        bySubject[q.subject].right += 1;
      } else {
        wrong += 1;
      }
    }
    const attempted = correct + wrong;
    const accuracy = attempted ? Math.round((correct / attempted) * 100) : 0;
    const weakest = Object.entries(bySubject)
      .filter(([, v]) => v.right < v.total)
      .map(([k]) => k);
    const suggestion =
      weakest.length === 0
        ? "Strong baseline across all sections. Move to a 100Q timed CBT."
        : `Focus next on ${weakest.join(" & ")} using 2-pass elimination and 1-min concept cards.`;
    return { correct, wrong, attempted, accuracy, bySubject, suggestion };
  }, [answers]);

  return (
    <div className="max-w-xl mx-auto px-4 pt-3 space-y-5">
      {/* Top Bar: Install button hidden automatically when installed */}
      <header className="so-card px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img src="/pwa-192x192.png" alt="ScoreOwl" className="w-9 h-9 rounded-xl" />
          <div>
            <div className="font-bold leading-tight">ScoreOwl CBT</div>
            <div className="text-xs opacity-70">Free quota up to 20 sets</div>
          </div>
        </div>
        {!isInstalled && (
          <button
            type="button"
            onClick={handleInstallClick}
            className="px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold"
          >
            Install App
          </button>
        )}
      </header>

      {/* Auth & Profile Card */}
      <section className="so-card p-4 space-y-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setMode("login")}
            className={`flex-1 py-2 rounded-xl text-sm font-semibold border ${
              mode === "login" ? "bg-indigo-600 text-white border-indigo-600" : "border-[var(--border)]"
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => setMode("register")}
            className={`flex-1 py-2 rounded-xl text-sm font-semibold border ${
              mode === "register" ? "bg-indigo-600 text-white border-indigo-600" : "border-[var(--border)]"
            }`}
          >
            Register
          </button>
        </div>

        <button
          type="button"
          onClick={handleGoogle}
          className="w-full py-2.5 rounded-xl border border-[var(--border)] font-semibold text-sm"
        >
          Continue with Google
        </button>

        <form onSubmit={handleAuthSubmit} className="space-y-2.5">
          <input
            className="so-input"
            placeholder="Full Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required={mode === "register"}
          />
          <input
            type="email"
            className="so-input"
            placeholder="Email Address"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            required
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="tel"
              className="so-input"
              placeholder="Mobile Number"
              value={form.mobile}
              onChange={(e) => setForm({ ...form, mobile: e.target.value })}
            />
            <input
              type="date"
              className="so-input"
              aria-label="Date of Birth"
              value={form.dob}
              onChange={(e) => setForm({ ...form, dob: e.target.value })}
            />
          </div>
          <input
            type="password"
            className="so-input"
            placeholder="Password (min 6 chars)"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            required
          />
          <div className="flex items-center justify-between gap-2">
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-xl bg-indigo-600 text-white font-semibold text-sm"
            >
              {mode === "register" ? "Create Account" : "Sign In"}
            </button>
            <button
              type="button"
              onClick={handleForgotPassword}
              className="text-xs underline opacity-80 px-2"
            >
              Forgot Password
            </button>
          </div>
        </form>

        {/* OTP Verification Box (Email OTP + Deferred Manual Mobile OTP, No Expiry) */}
        <div className="pt-2 border-t border-[var(--border)] space-y-2.5">
          <div className="text-xs font-semibold uppercase tracking-wide opacity-75">
            OTP Verification (No Expiry)
          </div>
          <div className="flex gap-2">
            <input
              className="so-input flex-1"
              placeholder="Email OTP"
              value={emailOtpInput}
              onChange={(e) => setEmailOtpInput(e.target.value)}
            />
            <button
              type="button"
              onClick={sendDemoEmailOtp}
              className="px-3 rounded-xl border border-[var(--border)] text-xs font-semibold"
            >
              Send
            </button>
            <button
              type="button"
              onClick={verifyEmailOtp}
              className="px-3 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
            >
              {emailVerified ? "Verified" : "Verify"}
            </button>
          </div>
          <div className="flex gap-2">
            <input
              className="so-input flex-1"
              placeholder="Mobile Manual OTP (Admin code)"
              value={mobileOtpInput}
              onChange={(e) => setMobileOtpInput(e.target.value)}
            />
            <button
              type="button"
              onClick={verifyManualMobileOtp}
              className="px-3 rounded-xl bg-amber-600 text-white text-xs font-semibold"
            >
              {mobileVerified ? "Verified" : "Verify Mobile"}
            </button>
          </div>
        </div>

        {statusMsg && <p className="text-xs text-indigo-500 font-medium">{statusMsg}</p>}
      </section>

      {/* Bottom Portion: 5-Question Trial CBT Without Login */}
      <section className="so-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-base">Take Trial CBT (No Login)</h2>
          <span className="text-xs px-2 py-0.5 rounded-full border border-[var(--border)]">
            5 Questions
          </span>
        </div>

        {TRIAL_CBT_QUESTIONS.map((q, idx) => (
          <div key={q.id} className="p-3 rounded-xl border border-[var(--border)] space-y-2">
            <div className="text-xs opacity-70">
              Q{idx + 1} · {q.subject} · {q.topic}
            </div>
            <div className="text-sm font-medium">{q.question}</div>
            <div className="grid grid-cols-2 gap-1.5">
              {q.options.map((opt, oIdx) => {
                const active = answers[q.id] === oIdx;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setAnswers({ ...answers, [q.id]: oIdx })}
                    className={`text-left text-xs p-2 rounded-lg border ${
                      active ? "bg-indigo-600 text-white border-indigo-600" : "border-[var(--border)]"
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        <button
          type="button"
          onClick={() => setSubmitted(true)}
          className="w-full py-2.5 rounded-xl bg-slate-900 text-white dark:bg-indigo-600 font-semibold text-sm"
        >
          Submit Trial & View Analytics
        </button>

        {submitted && (
          <div className="p-3 rounded-xl border border-[var(--border)] space-y-1.5 text-xs">
            <div className="font-bold text-sm">
              Score: {trialReport.correct}/5 · Accuracy: {trialReport.accuracy}% · Wrong: {trialReport.wrong}
            </div>
            <p className="opacity-85">{trialReport.suggestion}</p>
          </div>
        )}
      </section>

      {/* Forthcoming Competitive Exam / Apply Dates */}
      <section className="so-card p-4 space-y-2.5">
        <h2 className="font-bold text-base">Forthcoming Competitive Exams (2027)</h2>
        {EXAM_SCHEDULE_2027.map((item) => (
          <a
            key={item.exam}
            href={item.officialUrl}
            target="_blank"
            rel="noreferrer"
            className="block p-3 rounded-xl border border-[var(--border)]"
          >
            <div className="flex items-center justify-between text-sm font-semibold">
              <span>{item.exam}</span>
              <span className="text-xs text-indigo-500">{item.examDate}</span>
            </div>
            <div className="text-xs opacity-75 mt-0.5">Apply: {item.applyWindow}</div>
          </a>
        ))}
      </section>

      {/* Companion PWAs with Favicons */}
      <section className="so-card p-4 space-y-2.5">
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
              <img
                src={app.favicon}
                alt={app.name}
                className="w-7 h-7 rounded-md shrink-0 bg-white"
              />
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

