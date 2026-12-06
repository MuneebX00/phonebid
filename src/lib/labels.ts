export const CITIES = [
  "Lahore", "Karachi", "Islamabad", "Rawalpindi", "Faisalabad", "Multan", "Peshawar",
] as const;

export const STORAGES = ["64GB", "128GB", "256GB", "512GB", "1TB"] as const;

const CONDITION: Record<string, string> = {
  new: "New", used: "Used", open_box: "Open Box", any: "Any Condition",
};
const PTA: Record<string, string> = {
  pta: "PTA Approved", non_pta: "Non-PTA", any: "PTA or Non-PTA",
};
const WARRANTY: Record<string, string> = {
  official: "Official", shop: "Shop", none: "No Warranty",
};
const STATUS: Record<string, string> = {
  active: "Active",
  offers_received: "Offers Received",
  offer_accepted: "Offer Accepted",
  completed: "Completed",
  cancelled: "Cancelled",
  expired: "Expired",
  pending: "Pending",
  accepted: "Accepted",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
  approved: "Approved",
  suspended: "Suspended",
  awaiting_confirmation: "Awaiting Shop Confirmation",
  confirmed: "Confirmed",
  ready: "Ready for Pickup",
};

export const conditionLabel = (v: string) => CONDITION[v] ?? v;
export const ptaLabel = (v: string) => PTA[v] ?? v;
export const statusLabel = (v: string) => STATUS[v] ?? v;

export function warrantyLabel(type: string, months: number) {
  if (type === "none" || months <= 0) return type === "none" ? "No Warranty" : `${WARRANTY[type] ?? type} Warranty`;
  return `${months} month${months === 1 ? "" : "s"} ${WARRANTY[type] ?? type}`;
}

export function formatPrice(n: number) {
  return `Rs. ${Math.round(n).toLocaleString("en-PK")}`;
}

export function timeAgo(iso: string) {
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

export function phoneName(p?: { brand: string; model: string } | null) {
  if (!p) return "Phone";
  return p.model.toLowerCase().startsWith(p.brand.toLowerCase()) ? p.model : `${p.brand} ${p.model}`;
}

export const roleHome = (role: string) =>
  role === "admin" ? "/admin" : role === "shop" ? "/shop" : "/customer";

const AVAILABILITY: Record<string, string> = {
  in_stock: "In stock today",
  "1_2_days": "Available in 1-2 days",
  "3_7_days": "Available in 3-7 days",
};
export const availabilityLabel = (v?: string) => AVAILABILITY[v ?? "in_stock"] ?? v ?? "";
