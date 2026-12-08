import crypto from "node:crypto";
import {
  buildClearSessionCookie,
  buildSessionCookie,
  createChallenge,
  createSessionToken,
  getSessionFromRequest,
  isEmailAllowedAsync,
  isHttpsRequest,
  jsonResponse,
  normalizeEmail,
  verifyChallenge,
} from "../lib/portal.js";

function buildCodeEmailHtml(code) {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background: #f1f5f9; margin: 0; padding: 24px; color: #0f172a; }
    .card { max-width: 520px; margin: 0 auto; background: #ffffff; border-radius: 10px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 6px 24px rgba(0,0,0,0.06); }
    .header { background: #0a0e17; padding: 28px 32px; border-bottom: 3px solid #2ac4f4; }
    .header p { margin: 0 0 6px; font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: #2ac4f4; font-weight: 700; font-family: monospace; }
    .header h1 { margin: 0; font-size: 20px; color: #ffffff; font-weight: 700; }
    .body { padding: 32px; }
    .code-box { margin: 24px 0; padding: 20px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; text-align: center; }
    .code { font-family: 'Courier New', Courier, monospace; font-size: 34px; font-weight: 700; letter-spacing: 0.28em; color: #0a0e17; }
    .muted { font-size: 13px; color: #64748b; line-height: 1.6; margin: 0; }
    .footer { padding: 18px 32px; background: #f8fafc; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b; text-align: center; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <p>Elevation Spine</p>
      <h1>Partner Portal Verification Code</h1>
    </div>
    <div class="body">
      <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#334155;">
        Enter the 6-digit verification code below to sign in to the Elevation Spine Partner Portal:
      </p>
      <div class="code-box">
        <div class="code">${code}</div>
      </div>
      <p class="muted">
        This code expires in <strong>10 minutes</strong>. If you did not request access to the Partner Portal, you can safely ignore this email.
      </p>
    </div>
    <div class="footer">
      Elevation Spine, Inc. &middot; Monterey, California
    </div>
  </div>
</body>
</html>`;
}

export default async function handler(req) {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204 });
  }

  // GET: check active session
  if (req.method === "GET") {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return jsonResponse(200, { authenticated: false });
    }
    return jsonResponse(200, {
      authenticated: true,
      email: session.email,
      isAdmin: session.isAdmin,
    });
  }

  if (req.method !== "POST") {
    return jsonResponse(405, { error: "Method not allowed" });
  }

  let body = {};
  try {
    body = await req.json();
  } catch {
    return jsonResponse(400, { error: "Invalid JSON request body" });
  }

  const action = String(body.action || "").trim().toLowerCase();
  const isHttps = isHttpsRequest(req);

  // ── Logout ────────────────────────────────────────────────────────────────
  if (action === "logout") {
    return jsonResponse(
      200,
      { ok: true },
      { "Set-Cookie": buildClearSessionCookie(isHttps) }
    );
  }

  // ── Request 6-digit code ──────────────────────────────────────────────────
  if (action === "request") {
    const email = normalizeEmail(body.email);
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonResponse(400, { error: "Please enter a valid email address." });
    }

    const allowed = await isEmailAllowedAsync(email);
    if (!allowed) {
      return jsonResponse(403, {
        error:
          "This email is not on the approved Partner Portal list. Please contact Elevation Spine or use Request Access below.",
      });
    }

    const resendKey = process.env.RESEND_API_KEY;
    if (!resendKey) {
      return jsonResponse(500, {
        error: "Email delivery is not configured yet (missing RESEND_API_KEY).",
      });
    }

    const fromEmail =
      process.env.RESEND_FROM_EMAIL || "Elevation Spine <onboarding@resend.dev>";

    const code = String(crypto.randomInt(100000, 1000000));
    let challengeToken;
    try {
      challengeToken = createChallenge(email, code);
    } catch (err) {
      return jsonResponse(500, { error: err.message });
    }

    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [email],
          subject: `${code} is your Elevation Spine Partner Portal code`,
          html: buildCodeEmailHtml(code),
          text: `Your Elevation Spine Partner Portal verification code is: ${code}\n\nThis code expires in 10 minutes.`,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        console.error("Resend OTP error:", res.status, data);
        const detail =
          data?.message && String(data.message).includes("verify a domain")
            ? "Resend sender domain is not verified yet. Please verify elevationspine.com in Resend and set RESEND_FROM_EMAIL in Netlify."
            : "We could not send the verification email. Please try again or contact support.";
        return jsonResponse(502, { error: detail });
      }

      return jsonResponse(200, { ok: true, email, challengeToken });
    } catch (err) {
      console.error("Resend network error:", err);
      return jsonResponse(502, {
        error: "Failed to reach email service. Please try again.",
      });
    }
  }

  // ── Verify 6-digit code ───────────────────────────────────────────────────
  if (action === "verify") {
    const email = normalizeEmail(body.email);
    const code = String(body.code || "").replace(/\s+/g, "");
    const challengeToken = body.challengeToken;

    if (!email || !code || !challengeToken) {
      return jsonResponse(400, { error: "Please enter the 6-digit code from your email." });
    }

    const allowed = await isEmailAllowedAsync(email);
    if (!allowed) {
      return jsonResponse(403, { error: "This email is no longer authorized." });
    }

    const valid = verifyChallenge(challengeToken, email, code);
    if (!valid) {
      return jsonResponse(401, {
        error: "Invalid or expired code. Please check the 6-digit code or request a new one.",
      });
    }

    const sessionToken = createSessionToken(email);
    return jsonResponse(
      200,
      { ok: true, email },
      { "Set-Cookie": buildSessionCookie(sessionToken, isHttps) }
    );
  }

  return jsonResponse(400, { error: "Unknown action" });
}
