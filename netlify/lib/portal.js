import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";

export const SESSION_COOKIE_NAME = "es_portal_session";
const BLOB_STORE_NAME = "portal-access";
const PARTNERS_BLOB_KEY = "allowed-emails";

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const CHALLENGE_TTL_MS = 10 * 60 * 1000; // 10 minutes

// Portal Admins can sign in AND add/remove partner emails inside /portal.
// Add extra admins anytime via Netlify env var PORTAL_ADMIN_EMAILS.
const DEFAULT_ADMIN_EMAILS = [
  "martinklazmer@elevationspine.com",
  "cgilbride@elevationspine.com",
  "marketing@elevationspine.com",
];

// Curated Partner Portal library:
// - 7 PDFs + 1 PNG hosted on Netlify (/portal-assets/..., noindex)
// - 2 HD MP4 animations hosted on Cloudinary (taboyyll)
export const PORTAL_CATALOG = [
  {
    key: "saber-c-surgical-technique",
    filename: "LBL-003-Rev-F-Saber-C-Surgical-Technique.pdf",
    viewUrl: "/portal-assets/LBL-003-Rev-F-Saber-C-Surgical-Technique.pdf",
    downloadUrl: "/portal-assets/LBL-003-Rev-F-Saber-C-Surgical-Technique.pdf",
    thumbnailUrl: "/portal-assets/thumbs/LBL-003-Rev-F-Saber-C-Surgical-Technique.jpg",
    title: "Saber-C® | AVIA™ Surgical Technique Guide",
    category: "Surgical Technique Guides",
    product: "Saber-C® | AVIA™",
    docCode: "LBL-003 Rev F",
    fileType: "PDF",
    sizeBytes: 7219598,
    description:
      "Step-by-step anterior cervical discectomy and fusion (ACDF) surgical technique guide for the Saber-C® | AVIA™ fixation system.",
  },
  {
    key: "saber-xa-surgical-technique",
    filename: "651-40002-Rev-A-Saber-XA-Surgical-Technique.pdf",
    viewUrl: "/portal-assets/651-40002-Rev-A-Saber-XA-Surgical-Technique.pdf",
    downloadUrl: "/portal-assets/651-40002-Rev-A-Saber-XA-Surgical-Technique.pdf",
    thumbnailUrl: "/portal-assets/thumbs/651-40002-Rev-A-Saber-XA-Surgical-Technique.jpg",
    title: "Saber-XA™ Surgical Technique Guide",
    category: "Surgical Technique Guides",
    product: "Saber-XA™",
    docCode: "651-40002 Rev A",
    fileType: "PDF",
    sizeBytes: 6762007,
    description:
      "Complete anterior lumbar interbody fusion (ALIF) operative technique for the Saber-XA™ expandable integrated-fixation system.",
  },
  {
    key: "saber-c-coding-guide",
    filename: "LBL-SC0125-Rev-D-Saber-C-AVIA-Coding-Guide.pdf",
    viewUrl: "/portal-assets/LBL-SC0125-Rev-D-Saber-C-AVIA-Coding-Guide.pdf",
    downloadUrl: "/portal-assets/LBL-SC0125-Rev-D-Saber-C-AVIA-Coding-Guide.pdf",
    thumbnailUrl: "/portal-assets/thumbs/LBL-SC0125-Rev-D-Saber-C-AVIA-Coding-Guide.jpg",
    title: "Saber-C® | AVIA™ Coding & Reimbursement Guide",
    category: "Coding & Reimbursement",
    product: "Saber-C® | AVIA™",
    docCode: "LBL-SC0125 Rev D",
    fileType: "PDF",
    sizeBytes: 174360,
    description:
      "CPT and ICD-10 coding reference for Saber-C® | AVIA™ cervical procedures.",
  },
  {
    key: "saber-xa-coding-guide",
    filename: "LBL-SX0001-Rev-A-Saber-XA-Coding-Guide.pdf",
    viewUrl: "/portal-assets/LBL-SX0001-Rev-A-Saber-XA-Coding-Guide.pdf",
    downloadUrl: "/portal-assets/LBL-SX0001-Rev-A-Saber-XA-Coding-Guide.pdf",
    thumbnailUrl: "/portal-assets/thumbs/LBL-SX0001-Rev-A-Saber-XA-Coding-Guide.jpg",
    title: "Saber-XA™ Coding & Reimbursement Guide",
    category: "Coding & Reimbursement",
    product: "Saber-XA™",
    docCode: "LBL-SX0001 Rev A",
    fileType: "PDF",
    sizeBytes: 184376,
    description:
      "CPT and ICD-10 coding reference for Saber-XA™ expandable ALIF procedures.",
  },
  {
    key: "saber-c-brochure",
    filename: "Saber-C-AVIA-Brochure.pdf",
    viewUrl: "/portal-assets/Saber-C-AVIA-Brochure.pdf",
    downloadUrl: "/portal-assets/Saber-C-AVIA-Brochure.pdf",
    thumbnailUrl: "/portal-assets/thumbs/Saber-C-AVIA-Brochure.jpg",
    title: "Saber-C® | AVIA™ Product Brochure",
    category: "Product Brochures",
    product: "Saber-C® | AVIA™",
    fileType: "PDF",
    sizeBytes: 2514618,
    description:
      "Clinical overview, porous titanium architecture highlights, and system specifications for Saber-C® | AVIA™.",
  },
  {
    key: "saber-xa-brochure",
    filename: "Saber-XA-Brochure.pdf",
    viewUrl: "/portal-assets/Saber-XA-Brochure.pdf",
    downloadUrl: "/portal-assets/Saber-XA-Brochure.pdf",
    thumbnailUrl: "/portal-assets/thumbs/Saber-XA-Brochure.jpg",
    title: "Saber-XA™ Product Brochure",
    category: "Product Brochures",
    product: "Saber-XA™",
    fileType: "PDF",
    sizeBytes: 1525045,
    description:
      "Product overview covering independent height and lordosis expansion and zero-profile anterior fixation.",
  },
  {
    key: "portfolio-brochure",
    filename: "Elevation-Spine-Portfolio-Brochure.pdf",
    viewUrl: "/portal-assets/Elevation-Spine-Portfolio-Brochure.pdf",
    downloadUrl: "/portal-assets/Elevation-Spine-Portfolio-Brochure.pdf",
    thumbnailUrl: "/portal-assets/thumbs/Elevation-Spine-Portfolio-Brochure.jpg",
    title: "Elevation Spine Dual-Platform Portfolio Brochure",
    category: "Product Brochures",
    product: "Portfolio",
    fileType: "PDF",
    sizeBytes: 4226810,
    description:
      "Combined cervical and lumbar portfolio brochure featuring both Saber-C® | AVIA™ and Saber-XA™.",
  },
  {
    key: "saber-c-animation",
    filename: "Saber-C-AVIA-Animation-HD.mp4",
    viewUrl:
      "https://res.cloudinary.com/taboyyll/video/upload/SaberC-FinalAnimation_na701a.mp4",
    downloadUrl:
      "https://res.cloudinary.com/taboyyll/video/upload/fl_attachment:Saber-C-AVIA-Animation-HD/SaberC-FinalAnimation_na701a.mp4",
    thumbnailUrl:
      "https://res.cloudinary.com/taboyyll/video/upload/so_8,f_auto,q_auto,w_900/SaberC-FinalAnimation_na701a.jpg",
    title: "Saber-C® | AVIA™ Porous Titanium Animation (HD)",
    category: "Videos & Renders",
    product: "Saber-C® | AVIA™",
    fileType: "MP4",
    sizeBytes: 53165438,
    description:
      "High-definition product animation highlighting the 3D-printed porous titanium interbody and integrated fixation.",
  },
  {
    key: "saber-xa-animation",
    filename: "SABER-XA-Anatomical-HD.mp4",
    viewUrl:
      "https://res.cloudinary.com/taboyyll/video/upload/v1793638822/SABER-XA_Anatomical.mp4",
    downloadUrl:
      "https://res.cloudinary.com/taboyyll/video/upload/fl_attachment:SABER-XA-Anatomical-HD/v1793638822/SABER-XA_Anatomical.mp4",
    thumbnailUrl:
      "https://res.cloudinary.com/taboyyll/video/upload/so_8,f_auto,q_auto,w_900/v1793638822/SABER-XA_Anatomical.jpg",
    title: "Saber-XA™ Anatomical Animation (HD)",
    category: "Videos & Renders",
    product: "Saber-XA™",
    fileType: "MP4",
    sizeBytes: 52212283,
    description:
      "High-definition anatomical surgical animation demonstrating Saber-XA™ insertion, expansion, and fixation.",
  },
  {
    key: "saber-xa-hero-render",
    filename: "Saber-XA-Hero-Construct.png",
    viewUrl: "/portal-assets/Saber-XA-Hero-Construct.png",
    downloadUrl: "/portal-assets/Saber-XA-Hero-Construct.png",
    thumbnailUrl: "/portal-assets/Saber-XA-Hero-Construct.png",
    title: "Saber-XA™ Hero Construct High-Res Render",
    category: "Videos & Renders",
    product: "Saber-XA™",
    fileType: "PNG",
    sizeBytes: 2974760,
    description:
      "High-resolution transparent construct render of the Saber-XA™ implant for presentations and collateral.",
  },
];

// ─── Email allowlist & admin roles ───────────────────────────────────────────

export function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function parseEmailList(raw) {
  if (!raw || !String(raw).trim()) return [];
  return String(raw)
    .split(/[\s,;]+/)
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

export function getAdminEmails() {
  const fromEnv = parseEmailList(process.env.PORTAL_ADMIN_EMAILS);
  const merged = new Set([...DEFAULT_ADMIN_EMAILS, ...fromEnv]);
  return Array.from(merged);
}

export function isAdminEmail(email) {
  const normalized = normalizeEmail(email);
  if (!normalized) return false;
  return getAdminEmails().includes(normalized);
}

function matchesEntry(normalizedEmail, entry) {
  if (!entry) return false;
  if (entry.startsWith("*@")) {
    return normalizedEmail.endsWith(entry.slice(1));
  }
  return normalizedEmail === entry;
}

// ─── Netlify Blobs storage for dynamic partner list ──────────────────────────

function getPartnersStore() {
  return getStore({ name: BLOB_STORE_NAME, consistency: "strong" });
}

export async function readDynamicPartners() {
  try {
    const store = getPartnersStore();
    const parsed = await store.get(PARTNERS_BLOB_KEY, { type: "json" });
    if (!parsed) return [];
    const list = Array.isArray(parsed?.partners)
      ? parsed.partners
      : Array.isArray(parsed)
      ? parsed
      : [];
    return list
      .map((item) => {
        if (typeof item === "string") {
          return { email: normalizeEmail(item), name: "", addedBy: "", addedAt: "" };
        }
        return {
          email: normalizeEmail(item?.email),
          name: String(item?.name || "").trim(),
          addedBy: String(item?.addedBy || "").trim(),
          addedAt: String(item?.addedAt || "").trim(),
        };
      })
      .filter((item) => item.email);
  } catch (err) {
    console.error("Netlify Blobs read error:", err?.message || err);
    return [];
  }
}

export async function writeDynamicPartners(partners) {
  const store = getPartnersStore();
  const clean = partners
    .map((p) => ({
      email: normalizeEmail(p.email),
      name: String(p.name || "").trim(),
      addedBy: String(p.addedBy || "").trim(),
      addedAt: String(p.addedAt || new Date().toISOString()),
    }))
    .filter((p) => p.email);

  await store.setJSON(PARTNERS_BLOB_KEY, {
    updatedAt: new Date().toISOString(),
    partners: clean,
  });
  return clean;
}

export async function isEmailAllowedAsync(email) {
  const normalized = normalizeEmail(email);
  if (!normalized || !normalized.includes("@")) return false;

  // 1. Admins are always allowed
  if (isAdminEmail(normalized)) return true;

  // 2. Optional env var allowlist (supports exact emails and *@domain.com)
  const envEntries = parseEmailList(process.env.PORTAL_ALLOWED_EMAILS);
  if (envEntries.some((entry) => matchesEntry(normalized, entry))) return true;

  // 3. Dynamic partner list stored in Netlify Blobs
  const dynamicPartners = await readDynamicPartners();
  return dynamicPartners.some((p) => matchesEntry(normalized, p.email));
}

// ─── Stateless HMAC tokens & cookies ─────────────────────────────────────────

function getSigningSecret() {
  const explicit = process.env.PORTAL_AUTH_SECRET;
  if (explicit && explicit.trim().length >= 16) return explicit.trim();
  const fallback = process.env.RESEND_API_KEY;
  if (fallback) {
    return crypto
      .createHash("sha256")
      .update(`elevation-spine-portal-v1:${fallback}`)
      .digest("hex");
  }
  return null;
}

function hmacBase64Url(secret, message) {
  return crypto
    .createHmac("sha256", secret)
    .update(message)
    .digest("base64url");
}

function timingSafeEqualStr(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function createChallenge(email, code) {
  const secret = getSigningSecret();
  if (!secret) {
    throw new Error("PORTAL_AUTH_SECRET or RESEND_API_KEY is not configured.");
  }
  const normalized = normalizeEmail(email);
  const exp = Date.now() + CHALLENGE_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ email: normalized, exp })).toString("base64url");
  const sig = hmacBase64Url(secret, `otp:${normalized}:${String(code).trim()}:${exp}`);
  return `${payload}.${sig}`;
}

export function verifyChallenge(challengeToken, email, code) {
  const secret = getSigningSecret();
  if (!secret || !challengeToken || !email || !code) return false;
  const parts = String(challengeToken).split(".");
  if (parts.length !== 2) return false;
  const [payloadB64, providedSig] = parts;
  let payload;
  try {
    payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  } catch {
    return false;
  }
  const normalized = normalizeEmail(email);
  if (!payload || payload.email !== normalized || typeof payload.exp !== "number") {
    return false;
  }
  if (Date.now() > payload.exp) return false;
  const expectedSig = hmacBase64Url(
    secret,
    `otp:${normalized}:${String(code).trim()}:${payload.exp}`
  );
  return timingSafeEqualStr(providedSig, expectedSig);
}

export function createSessionToken(email) {
  const secret = getSigningSecret();
  if (!secret) {
    throw new Error("PORTAL_AUTH_SECRET or RESEND_API_KEY is not configured.");
  }
  const normalized = normalizeEmail(email);
  const exp = Date.now() + SESSION_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ email: normalized, exp })).toString("base64url");
  const sig = hmacBase64Url(secret, `session:${payload}`);
  return `${payload}.${sig}`;
}

export async function verifySessionTokenAsync(token) {
  const secret = getSigningSecret();
  if (!secret || !token) return null;
  const parts = String(token).split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, providedSig] = parts;
  const expectedSig = hmacBase64Url(secret, `session:${payloadB64}`);
  if (!timingSafeEqualStr(providedSig, expectedSig)) return null;
  let payload;
  try {
    payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (!payload || typeof payload.email !== "string" || typeof payload.exp !== "number") {
    return null;
  }
  if (Date.now() > payload.exp) return null;
  // Re-verify allowlist on every request so removing an email revokes access immediately.
  const allowed = await isEmailAllowedAsync(payload.email);
  if (!allowed) return null;
  return {
    email: payload.email,
    exp: payload.exp,
    isAdmin: isAdminEmail(payload.email),
  };
}

export function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  for (const part of String(cookieHeader).split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) cookies[key] = decodeURIComponent(val);
  }
  return cookies;
}

export async function getSessionFromRequest(req) {
  const cookieHeader = req.headers.get("cookie") || "";
  const cookies = parseCookies(cookieHeader);
  return verifySessionTokenAsync(cookies[SESSION_COOKIE_NAME]);
}

export function isHttpsRequest(req) {
  const proto = req.headers.get("x-forwarded-proto");
  if (proto) return proto.includes("https");
  try {
    return new URL(req.url).protocol === "https:";
  } catch {
    return true;
  }
}

export function buildSessionCookie(token, isHttps) {
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    `Max-Age=${maxAge}`,
    "HttpOnly",
    "SameSite=Lax",
  ];
  if (isHttps) parts.push("Secure");
  return parts.join("; ");
}

export function buildClearSessionCookie(isHttps) {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "Max-Age=0",
    "HttpOnly",
    "SameSite=Lax",
  ];
  if (isHttps) parts.push("Secure");
  return parts.join("; ");
}

export function jsonResponse(status, body, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}
