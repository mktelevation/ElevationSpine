import {
  PORTAL_CATALOG,
  getSessionFromRequest,
  jsonResponse,
} from "../lib/portal.js";

export default async function handler(req) {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204 });
  }

  if (req.method !== "GET") {
    return jsonResponse(405, { error: "Method not allowed" });
  }

  const session = await getSessionFromRequest(req);
  if (!session) {
    return jsonResponse(401, { error: "Unauthorized. Please sign in again." });
  }

  const url = new URL(req.url);
  const key = url.searchParams.get("key");
  const mode = url.searchParams.get("mode") === "view" ? "view" : "download";

  if (key) {
    const item = PORTAL_CATALOG.find((f) => f.key === key);
    if (!item) {
      return jsonResponse(404, { error: "Document not found." });
    }
    return jsonResponse(200, {
      url: mode === "view" ? item.viewUrl : item.downloadUrl,
      filename: item.filename,
    });
  }

  const files = PORTAL_CATALOG.map((item) => ({
    key: item.key,
    filename: item.filename,
    thumbnailUrl: item.thumbnailUrl,
    title: item.title,
    category: item.category,
    product: item.product,
    docCode: item.docCode,
    fileType: item.fileType,
    sizeBytes: item.sizeBytes,
    description: item.description,
    available: true,
  }));

  return jsonResponse(200, {
    email: session.email,
    isAdmin: session.isAdmin,
    files,
  });
}
