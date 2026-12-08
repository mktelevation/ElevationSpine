import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Film,
  Image as ImageIcon,
  Loader2,
  LogOut,
  Play,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { usePageMeta } from "../components/site.tsx";

interface PortalFile {
  key: string;
  filename?: string;
  thumbnailUrl?: string;
  title: string;
  category: string;
  product: string;
  docCode?: string;
  fileType: string;
  sizeBytes: number;
  description: string;
  available: boolean;
}

interface PartnerEntry {
  email: string;
  name?: string;
  addedBy?: string;
  addedAt?: string;
}

function formatBytes(bytes: number) {
  if (!bytes || bytes <= 0) return "";
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function FileIcon({ fileType }: { fileType: string }) {
  const upper = (fileType || "").toUpperCase();
  if (["MP4", "MOV", "WEBM"].includes(upper)) {
    return <Film className="w-5 h-5 text-[#0891b2]" />;
  }
  if (["PNG", "JPG", "JPEG", "SVG", "WEBP"].includes(upper)) {
    return <ImageIcon className="w-5 h-5 text-[#0891b2]" />;
  }
  return <FileText className="w-5 h-5 text-[#0891b2]" />;
}

export default function Portal() {
  usePageMeta(
    "Partner Portal | Elevation Spine",
    "Authorized partner document library for Elevation Spine distributors and representatives."
  );

  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [files, setFiles] = useState<PortalFile[]>([]);
  const [error, setError] = useState("");

  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedProduct, setSelectedProduct] = useState("All");
  const [search, setSearch] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");

  // Admin "Manage Access" modal state
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminSaving, setAdminSaving] = useState(false);
  const [adminError, setAdminError] = useState("");
  const [adminNotice, setAdminNotice] = useState("");
  const [admins, setAdmins] = useState<string[]>([]);
  const [partners, setPartners] = useState<PartnerEntry[]>([]);
  const [newEmail, setNewEmail] = useState("");
  const [newName, setNewName] = useState("");
  const [sendInvite, setSendInvite] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/.netlify/functions/portal-files", { credentials: "same-origin" })
      .then(async (res) => {
        if (res.status === 401) {
          navigate("/login", { replace: true });
          return null;
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error || "Unable to load portal documents.");
        }
        return data;
      })
      .then((data) => {
        if (!active || !data) return;
        setEmail(data.email || "");
        setIsAdmin(Boolean(data.isAdmin));
        setFiles(Array.isArray(data.files) ? data.files : []);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || "Unable to load portal documents.");
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [navigate]);

  useEffect(() => {
    document.body.style.overflow = adminOpen ? "hidden" : "unset";
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [adminOpen]);

  async function openAdminModal() {
    setAdminOpen(true);
    setAdminError("");
    setAdminNotice("");
    setAdminLoading(true);
    try {
      const res = await fetch("/.netlify/functions/portal-admin", {
        credentials: "same-origin",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAdminError(data?.error || "Could not load access list.");
        return;
      }
      setAdmins(Array.isArray(data.admins) ? data.admins : []);
      setPartners(Array.isArray(data.partners) ? data.partners : []);
    } catch {
      setAdminError("Network error while loading access list.");
    } finally {
      setAdminLoading(false);
    }
  }

  async function handleAddPartner(e: React.FormEvent) {
    e.preventDefault();
    setAdminError("");
    setAdminNotice("");
    const trimmed = newEmail.trim();
    if (!trimmed) return;

    setAdminSaving(true);
    try {
      const res = await fetch("/.netlify/functions/portal-admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          action: "add",
          email: trimmed,
          name: newName.trim(),
          sendInvite,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAdminError(data?.error || "Could not add partner.");
        return;
      }
      setPartners(Array.isArray(data.partners) ? data.partners : []);
      setNewEmail("");
      setNewName("");
      setAdminNotice(
        data.inviteSent
          ? `Access granted to ${trimmed} and welcome email sent.`
          : `Access granted to ${trimmed}. They can sign in immediately at elevationspine.com/login.`
      );
    } catch {
      setAdminError("Network error while adding partner.");
    } finally {
      setAdminSaving(false);
    }
  }

  async function handleRemovePartner(targetEmail: string) {
    setAdminError("");
    setAdminNotice("");
    setAdminSaving(true);
    try {
      const res = await fetch("/.netlify/functions/portal-admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ action: "remove", email: targetEmail }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAdminError(data?.error || "Could not remove partner.");
        return;
      }
      setPartners(Array.isArray(data.partners) ? data.partners : []);
      setAdminNotice(`Access revoked for ${targetEmail}.`);
    } catch {
      setAdminError("Network error while removing partner.");
    } finally {
      setAdminSaving(false);
    }
  }

  const categories = useMemo(() => {
    const set = new Set<string>();
    files.forEach((f) => set.add(f.category));
    return ["All", ...Array.from(set)];
  }, [files]);

  const products = useMemo(() => {
    const set = new Set<string>();
    files.forEach((f) => set.add(f.product));
    return ["All", ...Array.from(set)];
  }, [files]);

  const filteredFiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return files.filter((f) => {
      if (selectedCategory !== "All" && f.category !== selectedCategory) return false;
      if (selectedProduct !== "All" && f.product !== selectedProduct) return false;
      if (!q) return true;
      return (
        f.title.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q) ||
        (f.docCode || "").toLowerCase().includes(q) ||
        f.key.toLowerCase().includes(q)
      );
    });
  }, [files, selectedCategory, selectedProduct, search]);

  async function handleFileAction(file: PortalFile, mode: "view" | "download") {
    setActionError("");
    setBusyKey(`${file.key}:${mode}`);
    try {
      const qs = new URLSearchParams({ key: file.key, mode });
      const res = await fetch(`/.netlify/functions/portal-files?${qs.toString()}`, {
        credentials: "same-origin",
      });
      if (res.status === 401) {
        navigate("/login", { replace: true });
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.url) {
        setActionError(data?.error || "Could not generate a secure link for this file.");
        return;
      }
      if (mode === "view") {
        window.open(data.url, "_blank", "noopener,noreferrer");
      } else {
        const link = document.createElement("a");
        link.href = data.url;
        link.download = data.filename || file.key;
        document.body.appendChild(link);
        link.click();
        link.remove();
      }
    } catch {
      setActionError("Network error while fetching secure download link.");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleLogout() {
    try {
      await fetch("/.netlify/functions/portal-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ action: "logout" }),
      });
    } finally {
      navigate("/login", { replace: true });
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0e17] flex items-center justify-center px-6 pt-32 pb-20 text-white/75">
        <div className="flex items-center gap-3 text-[15px]">
          <Loader2 className="w-5 h-5 animate-spin text-[#2ac4f4]" />
          Loading Partner Portal…
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8fafc]">
      {/* Admin Manage Access Modal */}
      {adminOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
          <div
            onClick={() => setAdminOpen(false)}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Manage Partner Portal Access"
            className="relative w-full max-w-2xl bg-white rounded-[12px] shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]"
          >
            <div className="bg-[#0a0e17] text-white px-6 py-5 flex items-center justify-between gap-4 border-b border-white/10 shrink-0">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#2ac4f4] font-semibold">
                  Portal Administration
                </p>
                <h2 className="font-heading font-bold text-[22px] leading-tight">
                  Manage Partner Access
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAdminOpen(false)}
                aria-label="Close"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto overscroll-contain flex flex-col gap-6">
              {/* Add Partner Form */}
              <form
                onSubmit={handleAddPartner}
                className="rounded-[8px] bg-[#f8fafc] border border-black/[0.07] p-5 flex flex-col gap-3.5"
              >
                <div className="flex items-center gap-2 text-[#0a0e17] font-heading font-bold text-[15px]">
                  <UserPlus className="w-4 h-4 text-[#0891b2]" />
                  Grant Access to a New Partner
                </div>
                <p className="text-[13px] text-[#64748b] -mt-1">
                  Works with any email address (Gmail, distributor domains, etc.). Changes take effect immediately.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="partner@company.com"
                    className="rounded-[6px] border border-black/15 bg-white px-3.5 py-2.5 text-[14px] text-[#0a0e17] placeholder:text-[#94a3b8] focus:outline-none focus:border-[#2ac4f4]"
                  />
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Name or company (optional)"
                    className="rounded-[6px] border border-black/15 bg-white px-3.5 py-2.5 text-[14px] text-[#0a0e17] placeholder:text-[#94a3b8] focus:outline-none focus:border-[#2ac4f4]"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <label className="inline-flex items-center gap-2 text-[13px] text-[#334155] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={sendInvite}
                      onChange={(e) => setSendInvite(e.target.checked)}
                      className="rounded border-black/20 accent-[#0891b2]"
                    />
                    Send welcome email with login link
                  </label>
                  <button
                    type="submit"
                    disabled={adminSaving || !newEmail.trim()}
                    className="inline-flex items-center gap-2 rounded-[5px] bg-[#0a0e17] hover:bg-[#1e293b] text-white font-heading font-semibold text-[13px] px-4 py-2.5 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {adminSaving ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <UserPlus className="w-4 h-4" />
                    )}
                    Grant Access
                  </button>
                </div>
              </form>

              {adminError && (
                <div className="rounded-[6px] border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-800">
                  {adminError}
                </div>
              )}
              {adminNotice && (
                <div className="rounded-[6px] border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-900 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{adminNotice}</span>
                </div>
              )}

              {/* Approved Partners List */}
              <div>
                <h3 className="font-heading font-bold text-[14px] text-[#0a0e17] mb-3">
                  Approved Partners ({partners.length})
                </h3>
                {adminLoading ? (
                  <div className="py-6 flex items-center justify-center gap-2 text-[14px] text-[#64748b]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#0891b2]" />
                    Loading access list…
                  </div>
                ) : partners.length === 0 ? (
                  <div className="rounded-[8px] border border-dashed border-black/15 p-5 text-center text-[13px] text-[#64748b]">
                    No external partners added yet. Use the form above to grant access to any email address.
                  </div>
                ) : (
                  <div className="divide-y divide-black/[0.06] rounded-[8px] border border-black/[0.08] overflow-hidden">
                    {partners.map((p) => (
                      <div
                        key={p.email}
                        className="px-4 py-3 bg-white flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-[14px] font-medium text-[#0a0e17] truncate">
                            {p.email}
                          </p>
                          {p.name && (
                            <p className="text-[12px] text-[#64748b] truncate">{p.name}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={adminSaving}
                          onClick={() => handleRemovePartner(p.email)}
                          className="inline-flex items-center gap-1.5 rounded-[5px] border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-heading font-semibold text-[12px] px-3 py-1.5 transition-colors disabled:opacity-50 shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Portal Admins */}
              <div className="pt-3 border-t border-black/[0.06]">
                <h3 className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#64748b] font-semibold mb-2">
                  Portal Admins
                </h3>
                <div className="flex flex-wrap gap-2">
                  {admins.map((a) => (
                    <span
                      key={a}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#f0f9ff] border border-[#2ac4f4]/30 px-3 py-1 text-[12px] text-[#0369a1] font-medium"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      {a}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="atmos overflow-hidden text-white px-6 md:px-12 lg:px-16 pt-36 pb-16">
        <div className="max-w-[1400px] mx-auto flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
          <div>
            <p className="font-mono text-[12px] uppercase tracking-[0.18em] text-[#2ac4f4] font-semibold mb-3">
              Authorized Partner Library
            </p>
            <h1 className="font-heading font-bold text-[38px] md:text-[54px] leading-[1.05] tracking-tight mb-4">
              Partner Portal
            </h1>
            <p className="text-white/75 text-[16px] md:text-[18px] leading-relaxed max-w-2xl">
              Surgical technique guides, coding &amp; reimbursement references, product brochures, and HD media for Elevation Spine partners.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-start lg:self-end">
            {email && (
              <div className="inline-flex items-center gap-2 rounded-[6px] bg-white/[0.08] border border-white/15 px-3.5 py-2 text-[13px] text-white/85">
                <ShieldCheck className="w-4 h-4 text-[#2ac4f4] shrink-0" />
                <span>{email}</span>
              </div>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={openAdminModal}
                className="inline-flex items-center gap-2 rounded-[6px] bg-[#2ac4f4] hover:bg-[#6ecff4] px-4 py-2 text-[13px] font-heading font-bold text-[#0a0e17] transition-colors cursor-pointer"
              >
                <Users className="w-4 h-4" />
                Manage Access
              </button>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 rounded-[6px] bg-white/10 hover:bg-white/20 border border-white/15 px-4 py-2 text-[13px] font-heading font-semibold text-white transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="px-6 md:px-12 lg:px-16 py-12 md:py-16">
        <div className="max-w-[1400px] mx-auto">
          {(error || actionError) && (
            <div className="mb-8 rounded-[8px] border border-red-200 bg-red-50 px-5 py-4 text-red-800 text-[14px]">
              {error || actionError}
            </div>
          )}

          {/* Filter & Search Bar */}
          <div className="bg-white rounded-[10px] border border-black/[0.06] shadow-[0_6px_24px_rgba(0,0,0,0.03)] p-5 mb-8 flex flex-col gap-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3.5 py-2 rounded-[5px] text-[13px] font-heading font-semibold transition-colors cursor-pointer ${
                      selectedCategory === cat
                        ? "bg-[#0a0e17] text-white"
                        : "bg-[#f1f5f9] text-[#475569] hover:bg-[#e2e8f0]"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="relative w-full md:w-72 shrink-0">
                <Search className="w-4 h-4 text-[#94a3b8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search documents…"
                  className="w-full rounded-[6px] border border-black/10 bg-[#f8fafc] pl-10 pr-3.5 py-2 text-[14px] text-[#0a0e17] placeholder:text-[#94a3b8] focus:outline-none focus:border-[#2ac4f4] focus:bg-white transition-colors"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-black/[0.05]">
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#64748b] mr-1">
                System:
              </span>
              {products.map((prod) => (
                <button
                  key={prod}
                  type="button"
                  onClick={() => setSelectedProduct(prod)}
                  className={`px-3 py-1 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
                    selectedProduct === prod
                      ? "bg-[#2ac4f4]/20 text-[#0369a1] border border-[#2ac4f4]/50"
                      : "bg-transparent text-[#64748b] border border-black/10 hover:border-black/20"
                  }`}
                >
                  {prod === "All" ? "All Systems" : prod}
                </button>
              ))}
              <span className="ml-auto font-mono text-[12px] text-[#64748b]">
                {filteredFiles.length} {filteredFiles.length === 1 ? "file" : "files"}
              </span>
            </div>
          </div>

          {/* Document Grid */}
          {filteredFiles.length === 0 ? (
            <div className="bg-white rounded-[10px] border border-black/[0.06] p-12 text-center text-[#64748b]">
              No documents match your current filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredFiles.map((file) => {
                const isViewing = busyKey === `${file.key}:view`;
                const isDownloading = busyKey === `${file.key}:download`;
                const disabled = !file.available || Boolean(busyKey);
                const isVideo = ["MP4", "MOV", "WEBM"].includes((file.fileType || "").toUpperCase());
                const isImage = ["PNG", "JPG", "JPEG", "SVG", "WEBP"].includes((file.fileType || "").toUpperCase());

                return (
                  <div
                    key={file.key}
                    className="group bg-white rounded-[10px] border border-black/[0.06] shadow-[0_8px_28px_rgba(0,0,0,0.04)] hover:border-[#2ac4f4]/40 transition-colors overflow-hidden flex flex-col"
                  >
                    {/* Cover / Preview */}
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => handleFileAction(file, "view")}
                      aria-label={`Preview ${file.title}`}
                      className={`relative w-full aspect-[4/3] overflow-hidden border-b border-black/[0.06] cursor-pointer disabled:cursor-default ${
                        isImage
                          ? "bg-gradient-to-br from-[#0a0e17] via-[#0f172a] to-[#132036]"
                          : "bg-[#0a0e17]"
                      }`}
                    >
                      {file.thumbnailUrl ? (
                        <img
                          src={file.thumbnailUrl}
                          alt={file.title}
                          loading="lazy"
                          decoding="async"
                          className={`w-full h-full transition-transform duration-500 group-hover:scale-[1.03] ${
                            isImage
                              ? "object-contain p-5"
                              : isVideo
                              ? "object-cover object-center"
                              : "object-cover object-top"
                          }`}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-[#f0f9ff]">
                          <FileIcon fileType={file.fileType} />
                        </div>
                      )}

                      {isVideo && (
                        <span className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/10 transition-colors">
                          <span className="w-12 h-12 rounded-full bg-[#2ac4f4] text-[#0a0e17] flex items-center justify-center shadow-[0_6px_20px_rgba(42,196,244,0.45)] group-hover:scale-105 transition-transform">
                            <Play className="w-5 h-5 fill-current ml-0.5" />
                          </span>
                        </span>
                      )}

                      <div className="absolute top-3 right-3 flex items-center gap-1.5">
                        <span className="font-mono text-[10px] uppercase tracking-[0.12em] font-bold px-2 py-0.5 rounded bg-[#0a0e17]/80 text-white backdrop-blur-sm border border-white/15">
                          {file.fileType}
                        </span>
                        {file.sizeBytes > 0 && (
                          <span className="font-mono text-[10px] uppercase tracking-[0.08em] px-2 py-0.5 rounded bg-white/90 text-[#1e293b] backdrop-blur-sm shadow-sm">
                            {formatBytes(file.sizeBytes)}
                          </span>
                        )}
                      </div>
                    </button>

                    <div className="p-6 flex flex-col flex-grow">
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#0891b2] font-semibold">
                          {file.product}
                        </span>
                        {file.docCode && (
                          <>
                            <span className="text-[#cbd5e1]">•</span>
                            <span className="font-mono text-[11px] text-[#64748b]">
                              {file.docCode}
                            </span>
                          </>
                        )}
                      </div>

                      <h2 className="font-heading font-bold text-[#0a0e17] text-[18px] leading-snug mb-2">
                        {file.title}
                      </h2>
                      <p className="text-[#64748b] text-[14px] leading-relaxed mb-6 flex-grow">
                        {file.description}
                      </p>

                      <div className="pt-4 border-t border-black/[0.06] flex items-center gap-2.5">
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => handleFileAction(file, "view")}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-[5px] border border-black/15 bg-white hover:bg-[#f8fafc] text-[#0a0e17] font-heading font-semibold text-[13px] px-3.5 py-2.5 transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          {isViewing ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <ExternalLink className="w-4 h-4" />
                          )}
                          View
                        </button>
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => handleFileAction(file, "download")}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-[5px] bg-[#0a0e17] hover:bg-[#1e293b] text-white font-heading font-semibold text-[13px] px-3.5 py-2.5 transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          {isDownloading ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Download className="w-4 h-4" />
                          )}
                          Download
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <p className="mt-10 text-[12px] text-[#64748b] leading-relaxed">
            All materials in the Partner Portal are confidential and intended solely for authorized Elevation Spine partners and distributors.
          </p>
        </div>
      </div>
    </div>
  );
}
