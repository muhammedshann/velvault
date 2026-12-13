import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { adminApi, API_BASE } from "../../lib/api.js";
import { useConfirm } from "../../context/ConfirmContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";

const TYPES = [
  ["pdf", "PDF"],
  ["ebook", "Ebook"],
  ["image", "Image"],
  ["video", "Video"],
  ["zip", "Zip / bundle"],
  ["template", "Template"],
  ["source_code", "Source code"],
  ["design_asset", "Design asset"],
  ["audio", "Audio"],
];
const STATUSES = [
  ["draft", "Draft"],
  ["published", "Published"],
  ["archived", "Archived"],
];
const SCAN_STYLE = {
  clean: "bg-mint/40 text-ink",
  pending: "bg-[#ffc24a]/25 text-ink/70",
  quarantined: "bg-coral/15 text-coral",
};

// Which file types each product type accepts (mirrors the backend rules).
const ACCEPT_BY_TYPE = {
  image: "image/*",
  video: "video/*",
  audio: "audio/*",
  pdf: ".pdf,application/pdf",
  ebook: ".epub,.mobi,.azw3,.pdf",
};
const ACCEPT_HINT = {
  image: "Only image files (PNG, JPG, GIF, WEBP…) can be uploaded.",
  video: "Only video files (MP4, MOV, MKV…) can be uploaded.",
  audio: "Only audio files (MP3, WAV, FLAC…) can be uploaded.",
  pdf: "Only PDF files can be uploaded.",
  ebook: "Only ebook files (EPUB, MOBI, PDF) can be uploaded.",
};

export default function AdminProductForm() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();

  const [form, setForm] = useState({
    title: "",
    description: "",
    price: "0",
    usd_price: "",
    currency: "INR",
    product_type: "pdf",
    status: "draft",
  });
  const [files, setFiles] = useState([]);
  const [covers, setCovers] = useState([]);
  const [productSlug, setProductSlug] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(editing);

  useEffect(() => {
    if (!editing) return;
    adminApi
      .getProduct(id)
      .then((p) => {
        setForm({
          title: p.title,
          description: p.description,
          price: String(p.price),
          usd_price: p.usd_price ?? "",
          currency: "INR",
          product_type: p.product_type,
          status: p.status,
        });
        setFiles(p.files);
        setCovers(p.covers || []);
        setProductSlug(p.slug);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id, editing]);

  const update = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const payload = { ...form, usd_price: form.usd_price === "" ? null : form.usd_price };
      if (editing) {
        await adminApi.updateProduct(id, payload);
        toast("Product saved");
        navigate("/admin/products");
      } else {
        const p = await adminApi.createProduct(payload);
        toast("Product created — now add covers and files");
        navigate(`/admin/products/${p.id}`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="font-mono text-[11px] uppercase tracking-widest text-ink/40">Loading…</p>;
  }

  return (
    <div className="max-w-3xl">
      <Link
        to="/admin/products"
        className="font-mono text-[10px] uppercase tracking-widest text-ink/45 hover:text-cobalt"
      >
        ← Products
      </Link>
      <h1 className="display-tight mt-3 text-[clamp(2rem,5vw,3.2rem)] uppercase">
        {editing ? "Edit product." : "New product."}
      </h1>

      {error && (
        <p className="mt-4 rounded-xl bg-coral/10 px-4 py-2.5 text-[13px] text-coral">{error}</p>
      )}

      <form onSubmit={save} className="mt-8 space-y-5 rounded-2xl bg-white p-6 shadow-desk sm:p-8">
        <AdminField label="Title" value={form.title} onChange={update("title")} required />
        <label className="block">
          <span className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-widest text-ink/50">
            Description
          </span>
          <textarea
            value={form.description}
            onChange={update("description")}
            rows={4}
            className="w-full rounded-2xl bg-white px-5 py-3 text-sm text-ink shadow-soft outline-none focus:ring-2 focus:ring-cobalt/25"
          />
        </label>
        <div className="grid gap-5 sm:grid-cols-2">
          <AdminField
            label="Price (₹ INR)"
            type="number"
            step="0.01"
            min="0"
            value={form.price}
            onChange={update("price")}
            required
          />
          <AdminField
            label="Price ($ USD, optional)"
            type="number"
            step="0.01"
            min="0"
            value={form.usd_price}
            onChange={update("usd_price")}
          />
        </div>
        <p className="text-sm text-ink/60">
          USD is shown to international visitors. Leave it blank to show a converted estimate.
          Checkout currently uses the INR price.
        </p>
        <div className="grid gap-5 sm:grid-cols-2">
          <AdminSelect label="Type" value={form.product_type} onChange={update("product_type")} options={TYPES} />
          <AdminSelect label="Status" value={form.status} onChange={update("status")} options={STATUSES} />
        </div>
        <p className="rounded-xl bg-cobalt/5 px-4 py-2.5 font-mono text-[10px] uppercase tracking-widest text-cobalt/80">
          To publish, a product must have at least one cover image and one file (added below).
        </p>
        <button
          type="submit"
          disabled={saving}
          className="btn-gradient rounded-full px-7 py-3 font-mono text-xs font-bold uppercase tracking-widest text-white disabled:opacity-60"
        >
          {saving ? "Saving…" : editing ? "Save changes" : "Create product →"}
        </button>
      </form>

      {editing ? (
        <>
          <CoversSection productId={id} covers={covers} setCovers={setCovers} />
          <FilesSection
            productId={id}
            productType={form.product_type}
            files={files}
            setFiles={setFiles}
          />
        </>
      ) : (
        <p className="mt-4 font-mono text-[10px] uppercase tracking-widest text-ink/35">
          Save the product first, then you can add cover images and upload files.
        </p>
      )}
    </div>
  );
}

function AdminField({ label, ...props }) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-widest text-ink/50">
        {label}
      </span>
      <input
        className="w-full rounded-full bg-white px-5 py-3 font-mono text-sm text-ink shadow-soft outline-none focus:ring-2 focus:ring-cobalt/25"
        {...props}
      />
    </label>
  );
}

function AdminSelect({ label, options, ...props }) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-widest text-ink/50">
        {label}
      </span>
      <select
        className="w-full rounded-full bg-white px-5 py-3 font-mono text-sm text-ink shadow-soft outline-none focus:ring-2 focus:ring-cobalt/25"
        {...props}
      >
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}

function formatSize(b) {
  if (b > 1e6) return `${(b / 1e6).toFixed(1)} MB`;
  if (b > 1e3) return `${(b / 1e3).toFixed(0)} KB`;
  return `${b} B`;
}

function CoversSection({ productId, covers, setCovers }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [bust, setBust] = useState(0);
  const confirm = useConfirm();

  const refresh = async () => {
    const p = await adminApi.getProduct(productId);
    setCovers(p.covers || []);
    setBust(Date.now());
  };

  const onUpload = async (e) => {
    const chosen = Array.from(e.target.files || []);
    if (!chosen.length) return;
    setError("");
    setUploading(true);
    try {
      await adminApi.uploadCovers(productId, chosen);
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const remove = async (coverId) => {
    const ok = await confirm({
      title: "Remove cover image?",
      message: "This cover image will be removed from the product's gallery.",
      confirmLabel: "Remove",
    });
    if (!ok) return;
    try {
      await adminApi.deleteCover(coverId);
      await refresh();
    } catch (err) {
      setError(err.message);
    }
  };

  const makePrimary = async (coverId) => {
    try {
      await adminApi.setPrimaryCover(coverId);
      await refresh();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="mt-10">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl font-bold">Cover images</h2>
          <p className="font-mono text-[10px] uppercase tracking-widest text-ink/40">
            Public previews shown on the storefront — add as many as you like
          </p>
        </div>
        <label className="btn-gradient cursor-pointer rounded-full px-5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-widest text-white">
          {uploading ? "Uploading…" : "+ Add covers"}
          <input
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={onUpload}
            disabled={uploading}
          />
        </label>
      </div>

      {error && <p className="mt-3 text-[13px] text-coral">{error}</p>}

      {covers.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-white p-6 text-center text-sm text-ink/50 shadow-soft">
          No covers yet. Add one or more images buyers will see on the storefront.
        </p>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
          {covers.map((c, i) => (
            <div
              key={c.id}
              className="group relative overflow-hidden rounded-2xl bg-white p-2 shadow-soft"
            >
              <div className="relative aspect-[4/3] overflow-hidden rounded-xl">
                <img
                  src={`${API_BASE}${c.url}?t=${bust}`}
                  alt="Cover"
                  className="h-full w-full object-cover"
                />
                {i === 0 && (
                  <span className="absolute left-2 top-2 rounded-full bg-cobalt px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-widest text-white shadow-soft">
                    Primary
                  </span>
                )}
              </div>
              <div className="mt-2 flex items-center justify-between px-1">
                {i === 0 ? (
                  <span className="font-mono text-[9px] uppercase tracking-widest text-ink/35">
                    Shown first
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => makePrimary(c.id)}
                    className="font-mono text-[9px] uppercase tracking-widest text-cobalt transition-colors hover:text-ink"
                  >
                    Make primary
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => remove(c.id)}
                  className="font-mono text-[9px] uppercase tracking-widest text-ink/40 transition-colors hover:text-coral"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function FilesSection({ productId, productType, files, setFiles }) {
  const [uploading, setUploading] = useState(false);
  const [rescanningId, setRescanningId] = useState(null);
  const [error, setError] = useState("");
  const confirm = useConfirm();
  const accept = ACCEPT_BY_TYPE[productType] || "";
  const hint = ACCEPT_HINT[productType];

  // While any file is still scanning, poll for updates so the status refreshes live.
  const hasPending = files.some((f) => f.scan_status === "pending");
  useEffect(() => {
    if (!hasPending) return undefined;
    const timer = setInterval(async () => {
      try {
        const p = await adminApi.getProduct(productId);
        setFiles(p.files);
      } catch {
        /* ignore transient errors while polling */
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [hasPending, productId, setFiles]);

  const rescan = async (f) => {
    setError("");
    setRescanningId(f.id);
    try {
      const updated = await adminApi.rescanFile(f.id);
      setFiles((prev) => prev.map((x) => (x.id === f.id ? updated : x)));
    } catch (err) {
      setError(err.message);
    } finally {
      setRescanningId(null);
    }
  };

  const onUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setUploading(true);
    try {
      const created = await adminApi.uploadFile(productId, file);
      setFiles((prev) => [created, ...prev]);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const remove = async (f) => {
    const ok = await confirm({
      title: "Remove file?",
      message: `Remove "${f.filename}"? Buyers will no longer receive this file.`,
      confirmLabel: "Remove",
    });
    if (!ok) return;
    try {
      await adminApi.deleteFile(f.id);
      setFiles((prev) => prev.filter((x) => x.id !== f.id));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="mt-10">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl font-bold">Downloadable files</h2>
          <p className="font-mono text-[10px] uppercase tracking-widest text-ink/40">
            Delivered to the buyer after purchase
          </p>
        </div>
        <label className="btn-gradient cursor-pointer rounded-full px-5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-widest text-white">
          {uploading ? "Uploading…" : "+ Upload file"}
          <input
            type="file"
            accept={accept}
            className="hidden"
            onChange={onUpload}
            disabled={uploading}
          />
        </label>
      </div>

      {hint && (
        <p className="mt-2 font-mono text-[10px] uppercase tracking-widest text-cobalt/70">
          {hint}
        </p>
      )}

      {error && <p className="mt-3 text-[13px] text-coral">{error}</p>}

      {files.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-white p-6 text-center text-sm text-ink/50 shadow-soft">
          No files yet. Upload the file(s) the buyer receives after paying.
        </p>
      ) : (
        <div className="mt-4 overflow-hidden rounded-2xl bg-white shadow-soft">
          {files.map((f) => (
            <div
              key={f.id}
              className="flex flex-wrap items-center gap-3 border-b border-ink/5 px-5 py-4 last:border-b-0"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate font-mono text-sm text-ink">{f.filename}</p>
                <p className="font-mono text-[10px] uppercase tracking-widest text-ink/40">
                  {f.mimetype} · {formatSize(f.size_bytes)}
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-widest ${
                  SCAN_STYLE[f.scan_status] || "bg-ink/8 text-ink/60"
                }`}
              >
                {f.scan_status === "pending" ? "scanning…" : f.scan_status}
              </span>
              {f.scan_status === "pending" && (
                <button
                  type="button"
                  onClick={() => rescan(f)}
                  disabled={rescanningId === f.id}
                  className="font-mono text-[10px] uppercase tracking-widest text-cobalt transition-colors hover:text-ink disabled:opacity-50"
                >
                  {rescanningId === f.id ? "…" : "Rescan"}
                </button>
              )}
              <button
                type="button"
                onClick={() => remove(f)}
                className="font-mono text-[10px] uppercase tracking-widest text-ink/40 transition-colors hover:text-coral"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}

      <p className="mt-3 font-mono text-[10px] uppercase tracking-widest text-ink/35">
        Files scan automatically after upload — the status updates here live. Use “Rescan” if one stays pending.
      </p>
    </div>
  );
}
