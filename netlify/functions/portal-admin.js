import {
  getAdminEmails,
  getSessionFromRequest,
  jsonResponse,
  normalizeEmail,
  readDynamicPartners,
  writeDynamicPartners,
} from "../lib/portal.js";

function buildWelcomeEmailHtml(name, email) {
  const greeting = name ? `Hi ${name},` : "Hello,";
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background: #f1f5f9; margin: 0; padding: 24px; color: #0f172a; }
    .card { max-width: 540px; margin: 0 auto; background: #ffffff; border-radius: 10px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 6px 24px rgba(0,0,0,0.06); }
    .header { background: #0a0e17; padding: 28px 32px; border-bottom: 3px solid #2ac4f4; }
    .header p { margin: 0 0 6px; font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: #2ac4f4; font-weight: 700; font-family: monospace; }
    .header h1 { margin: 0; font-size: 20px; color: #ffffff; font-weight: 700; }
    .body { padding: 32px; font-size: 15px; line-height: 1.65; color: #334155; }
    .btn { display: inline-block; margin: 20px 0; padding: 13px 26px; background: #2ac4f4; color: #0a0e17 !important; text-decoration: none; font-weight: 700; border-radius: 5px; font-size: 14px; }
    .steps { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px 20px; margin: 16px 0; font-size: 14px; }
    .steps ol { margin: 6px 0 0; padding-left: 18px; }
    .steps li { margin-bottom: 6px; }
    .footer { padding: 18px 32px; background: #f8fafc; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b; text-align: center; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <p>Elevation Spine</p>
      <h1>You Have Partner Portal Access</h1>
    </div>
    <div class="body">
      <p style="margin-top:0;">${greeting}</p>
      <p>
        You have been granted access to the <strong>Elevation Spine Partner Portal</strong>, where you can view and download surgical technique guides, coding guides, brochures, and product animations.
      </p>
      <a class="btn" href="https://elevationspine.com/login">Open Partner Portal &rarr;</a>
      <div class="steps">
        <strong>How to sign in:</strong>
        <ol>
          <li>Visit <a href="https://elevationspine.com/login" style="color:#0284c7;">elevationspine.com/login</a>.</li>
          <li>Enter your approved email address: <strong>${email}</strong>.</li>
          <li>Enter the 6-digit verification code emailed to your inbox (no password required).</li>
        </ol>
      </div>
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

  const session = await getSessionFromRequest(req);
  if (!session) {
    return jsonResponse(401, { error: "Unauthorized. Please sign in again." });
  }
  if (!session.isAdmin) {
    return jsonResponse(403, { error: "Admin access required." });
  }

  const admins = getAdminEmails();

  if (req.method === "GET") {
    const partners = await readDynamicPartners();
    return jsonResponse(200, { admins, partners });
  }

  if (req.method !== "POST") {
    return jsonResponse(405, { error: "Method not allowed" });
  }

  let body = {};
  try {
    body = await req.json();
  } catch {
    return jsonResponse(400, { error: "Invalid JSON request body." });
  }

  const action = String(body.action || "").trim().toLowerCase();

  // ── Add partner email ─────────────────────────────────────────────────────
  if (action === "add") {
    const email = normalizeEmail(body.email);
    const name = String(body.name || "").trim().slice(0, 120);
    const sendInvite = Boolean(body.sendInvite);

    const isWildcard = email.startsWith("*@") && email.length > 4 && email.includes(".");
    const isStandardEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    if (!email || (!isStandardEmail && !isWildcard)) {
      return jsonResponse(400, {
        error: "Enter a valid email address (or domain rule like *@company.com).",
      });
    }

    if (admins.includes(email)) {
      return jsonResponse(400, { error: "This email already has permanent admin access." });
    }

    const current = await readDynamicPartners();
    const filtered = current.filter((p) => p.email !== email);
    const updated = [
      {
        email,
        name,
        addedBy: session.email,
        addedAt: new Date().toISOString(),
      },
      ...filtered,
    ];

    try {
      await writeDynamicPartners(updated);
    } catch (err) {
      console.error("Netlify Blobs write error:", err);
      return jsonResponse(502, {
        error: "Could not save partner list to Netlify Blobs. Please try again.",
      });
    }

    let inviteSent = false;
    if (sendInvite && isStandardEmail && process.env.RESEND_API_KEY) {
      const fromEmail =
        process.env.RESEND_FROM_EMAIL || "Elevation Spine <onboarding@resend.dev>";
      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: fromEmail,
            to: [email],
            subject: "Your Elevation Spine Partner Portal Access",
            html: buildWelcomeEmailHtml(name, email),
            text: `You have been granted access to the Elevation Spine Partner Portal.\n\nSign in at https://elevationspine.com/login using ${email} to receive a 6-digit login code.`,
          }),
        });
        inviteSent = res.ok;
      } catch (err) {
        console.error("Welcome email error:", err);
      }
    }

    return jsonResponse(200, { ok: true, partners: updated, inviteSent });
  }

  // ── Remove partner email ──────────────────────────────────────────────────
  if (action === "remove") {
    const email = normalizeEmail(body.email);
    if (!email) {
      return jsonResponse(400, { error: "Email is required." });
    }

    const current = await readDynamicPartners();
    const updated = current.filter((p) => p.email !== email);

    try {
      await writeDynamicPartners(updated);
    } catch (err) {
      console.error("Netlify Blobs write error:", err);
      return jsonResponse(502, {
        error: "Could not update partner list in Netlify Blobs. Please try again.",
      });
    }

    return jsonResponse(200, { ok: true, partners: updated });
  }

  return jsonResponse(400, { error: "Unknown action." });
}
