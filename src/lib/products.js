// Maps a backend product into the shape the storefront components expect,
// and provides shared formatters. Single solid colors only (see design.md §0).
import { API_BASE } from "./api.js";

const PALETTE = [
  "#5b7cfa",
  "#1899a8",
  "#b3a074",
  "#4a2f7f",
  "#ff5a3c",
  "#7b6cf8",
  "#2ca58d",
  "#e0512f",
  "#3a5bd0",
  "#8f6bd6",
];

const TYPE_CATEGORY = {
  pdf: "Documents",
  ebook: "Documents",
  image: "Images",
  design_asset: "Images",
  video: "Video",
  audio: "Audio",
  zip: "Templates",
  template: "Templates",
  source_code: "Templates",
};

const TYPE_FORMAT = {
  pdf: ".PDF",
  ebook: ".EPUB",
  image: ".PNG",
  design_asset: ".ZIP",
  video: ".MP4",
  audio: ".WAV",
  zip: ".ZIP",
  template: ".ZIP",
  source_code: ".ZIP",
};

export function formatSize(bytes) {
  if (!bytes) return "—";
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
  if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(0)} MB`;
  if (bytes >= 1e3) return `${(bytes / 1e3).toFixed(0)} KB`;
  return `${bytes} B`;
}

export function formatMoney(price, currency = "INR") {
  const symbol = currency === "INR" ? "₹" : currency === "EUR" ? "€" : currency === "USD" ? "$" : "₹";
  const n = Number(price);
  return `${symbol}${Number.isInteger(n) ? n : n.toFixed(2)}`;
}

function extensionOf(filename) {
  if (!filename || !filename.includes(".")) return null;
  return `.${filename.split(".").pop().toUpperCase()}`;
}

// Turn a backend product (from /api/products/) into the display shape.
export function toDisplayProduct(p) {
  const files = p.files || [];
  const totalSize = files.reduce((sum, f) => sum + (f.size_bytes || 0), 0);
  const color = PALETTE[(p.id || 0) % PALETTE.length];

  // The public preview is the product's COVER image(s) — downsized copies served
  // by the backend. Downloadable files are never previewed publicly.
  const hasCover = Boolean(p.has_cover);
  // Full gallery of cover images (each an absolute preview URL).
  const covers = (p.covers || []).map((c) => `${API_BASE}${c.url}`);
  const previewUrl =
    covers[0] || (hasCover && p.slug ? `${API_BASE}/api/products/${p.slug}/preview/` : null);

  return {
    id: p.id,
    slug: p.slug,
    name: p.title,
    blurb: p.description || "",
    category: TYPE_CATEGORY[p.product_type] || "Files",
    format: extensionOf(files[0]?.filename) || TYPE_FORMAT[p.product_type] || ".ZIP",
    size: formatSize(totalSize),
    count: `${files.length} file${files.length === 1 ? "" : "s"}`,
    price: Number(p.price),
    currency: p.currency || "INR",
    creator: p.seller_name || "VELVAULT",
    color,
    hasCover,
    previewUrl,
    covers,
    files,
    product_type: p.product_type,
    // Real review data from the backend (null/0 until a product has reviews).
    rating: p.average_rating ?? null,
    reviewCount: p.review_count ?? 0,
    badge: null,
  };
}
