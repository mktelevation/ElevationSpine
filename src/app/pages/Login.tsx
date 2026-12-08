import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { ArrowRight, CheckCircle2, KeyRound, Loader2, Lock, Mail, RotateCcw } from "lucide-react";
import { contactHref, usePageMeta } from "../components/site.tsx";

// The home hero loop, blurred by Cloudinary (not the browser) and scaled
// down, so the background costs ~120 KB and no GPU filter work.
const BG_LOOP =
  "https://res.cloudinary.com/taboyyll/video/upload/so_7,du_12,e_blur:200,q_auto:low,vc_auto,w_960,ac_none/Saber-C_Porous_Websiteloop_Final_sk3y6y.mp4";
const BG_POSTER =
  "https://res.cloudinary.com/taboyyll/video/upload/so_7,e_blur:200,f_auto,q_auto,w_960/Saber-C_Porous_Websiteloop_Final_sk3y6y.jpg";

export default function Login() {
  usePageMeta(
    "Partner Portal | Elevation Spine",
    "Partner Portal access for Elevation Spine distributors and sales representatives."
  );

  const navigate = useNavigate();
  const [checkingSession, setCheckingSession] = useState(true);
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [challengeToken, setChallengeToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // If the user already has a valid 7-day portal session, go straight to /portal.
  useEffect(() => {
    let active = true;
    fetch("/.netlify/functions/portal-auth", { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : { authenticated: false }))
      .then((data) => {
        if (!active) return;
        if (data?.authenticated) {
          navigate("/portal", { replace: true });
        } else {
          setCheckingSession(false);
        }
      })
      .catch(() => {
        if (active) setCheckingSession(false);
      });
    return () => {
      active = false;
    };
  }, [navigate]);

  async function handleRequestCode(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setError("");
    setNotice("");

    const trimmed = email.trim();
    if (!trimmed) {
      setError("Please enter your email address.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/.netlify/functions/portal-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ action: "request", email: trimmed }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || "Unable to send verification code. Please try again.");
        return;
      }
      setChallengeToken(data.challengeToken || "");
      setStep("code");
      setCode("");
      setNotice(`We sent a 6-digit code to ${data.email || trimmed}. Check your inbox (and spam folder).`);
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyCode(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const cleanedCode = code.replace(/\D/g, "");
    if (cleanedCode.length !== 6) {
      setError("Please enter the 6-digit verification code from your email.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/.netlify/functions/portal-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          action: "verify",
          email: email.trim(),
          code: cleanedCode,
          challengeToken,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || "Invalid or expired code. Please try again.");
        return;
      }
      navigate("/portal", { replace: true });
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative isolate min-h-screen flex items-center justify-center px-6 pt-32 pb-20 overflow-hidden bg-[#070b14]">
      {/* Blurred product loop behind a dark blue wash */}
      <video
        className="absolute inset-0 -z-20 w-full h-full object-cover scale-110"
        src={BG_LOOP}
        poster={BG_POSTER}
        autoPlay
        muted
        loop
        playsInline
        preload="none"
        aria-hidden="true"
      />
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(70%_70%_at_50%_45%,rgba(8,30,52,0.25),rgba(7,11,20,0.78))]" />
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(45%_50%_at_80%_20%,rgba(42,196,244,0.18),transparent_70%)]" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[#0a1a2e]/40 via-transparent to-[#070b14]/70" />

      <div className="w-full max-w-[480px] rounded-[12px] border border-white/15 bg-white/[0.06] backdrop-blur-xl shadow-[0_24px_64px_rgba(0,0,0,0.5)] overflow-hidden">
        <div className="h-[4px] w-full bg-[#2ac4f4]" />
        <div className="p-8 md:p-10">
          <div className="w-12 h-12 rounded-[8px] bg-[#2ac4f4]/15 border border-[#2ac4f4]/30 flex items-center justify-center mb-6">
            {step === "email" ? (
              <Lock className="w-5 h-5 text-[#2ac4f4]" />
            ) : (
              <KeyRound className="w-5 h-5 text-[#2ac4f4]" />
            )}
          </div>

          <h1 className="font-heading font-bold text-white text-[28px] md:text-[32px] tracking-tight mb-2">
            Partner Portal
          </h1>
          <p className="text-white/65 text-[15px] leading-relaxed mb-7">
            {step === "email"
              ? "Access surgical technique guides, coding guides, brochures, and product animations. Enter your approved email to receive a one-time sign-in code."
              : "Enter the 6-digit verification code sent to your email address."}
          </p>

          {checkingSession ? (
            <div className="py-10 flex items-center justify-center gap-3 text-white/70 text-[14px]">
              <Loader2 className="w-4 h-4 animate-spin text-[#2ac4f4]" />
              Checking session…
            </div>
          ) : step === "email" ? (
            <form onSubmit={handleRequestCode} className="flex flex-col gap-4">
              <div>
                <label
                  htmlFor="portal-email"
                  className="block font-mono text-[11px] uppercase tracking-[0.14em] text-white/70 mb-2"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="portal-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full rounded-[6px] bg-white/[0.08] border border-white/15 pl-10 pr-4 py-3 text-white placeholder:text-white/35 text-[15px] focus:outline-none focus:border-[#2ac4f4] focus:bg-white/[0.11] transition-colors"
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-[6px] bg-red-500/15 border border-red-400/30 px-4 py-3 text-red-200 text-[13px] leading-relaxed">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="btn-lift inline-flex items-center justify-center gap-2 bg-[#2ac4f4] text-[#0a0e17] font-heading font-bold text-[14px] px-7 py-3.5 rounded-[4px] hover:bg-[#6ecff4] shadow-[0_6px_20px_rgba(42,196,244,0.3)] disabled:opacity-60 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Sending code…
                  </>
                ) : (
                  <>
                    Send Verification Code <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <div className="pt-4 mt-2 border-t border-white/10 flex items-center justify-between gap-3 text-[13px] text-white/55">
                <span>Need partner access?</span>
                <Link
                  to={contactHref(undefined, "distributor")}
                  className="font-heading font-semibold text-[#2ac4f4] hover:text-[#6ecff4] transition-colors"
                >
                  Request access →
                </Link>
              </div>
            </form>
          ) : (
            <form onSubmit={handleVerifyCode} className="flex flex-col gap-4">
              {notice && (
                <div className="rounded-[6px] bg-[#2ac4f4]/10 border border-[#2ac4f4]/30 px-4 py-3 text-white/85 text-[13px] leading-relaxed flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#2ac4f4] shrink-0 mt-0.5" />
                  <span>{notice}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="portal-code"
                  className="block font-mono text-[11px] uppercase tracking-[0.14em] text-white/70 mb-2"
                >
                  6-Digit Code
                </label>
                <input
                  id="portal-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="000000"
                  className="w-full rounded-[6px] bg-white/[0.08] border border-white/15 px-4 py-3.5 text-center font-mono text-[24px] tracking-[0.35em] text-white placeholder:text-white/25 focus:outline-none focus:border-[#2ac4f4] focus:bg-white/[0.11] transition-colors"
                />
              </div>

              {error && (
                <div className="rounded-[6px] bg-red-500/15 border border-red-400/30 px-4 py-3 text-red-200 text-[13px] leading-relaxed">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || code.length !== 6}
                className="btn-lift inline-flex items-center justify-center gap-2 bg-[#2ac4f4] text-[#0a0e17] font-heading font-bold text-[14px] px-7 py-3.5 rounded-[4px] hover:bg-[#6ecff4] shadow-[0_6px_20px_rgba(42,196,244,0.3)] disabled:opacity-60 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Verifying…
                  </>
                ) : (
                  <>
                    Verify &amp; Open Portal <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <div className="pt-3 flex items-center justify-between gap-3 text-[13px]">
                <button
                  type="button"
                  onClick={() => {
                    setStep("email");
                    setError("");
                    setNotice("");
                  }}
                  className="text-white/60 hover:text-white transition-colors cursor-pointer"
                >
                  ← Change email
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleRequestCode()}
                  className="inline-flex items-center gap-1.5 text-[#2ac4f4] hover:text-[#6ecff4] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Resend code
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
