import { statusLabel } from "@/lib/labels";

const COLORS: Record<string, string> = {
  active: "bg-blue-50 text-blue-700 ring-blue-600/20",
  offers_received: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
  offer_accepted: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  completed: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  cancelled: "bg-slate-100 text-slate-600 ring-slate-500/20",
  expired: "bg-slate-100 text-slate-600 ring-slate-500/20",
  pending: "bg-amber-50 text-amber-700 ring-amber-600/20",
  accepted: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  rejected: "bg-rose-50 text-rose-700 ring-rose-600/20",
  withdrawn: "bg-slate-100 text-slate-600 ring-slate-500/20",
  approved: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  suspended: "bg-rose-50 text-rose-700 ring-rose-600/20",
  awaiting_confirmation: "bg-amber-50 text-amber-700 ring-amber-600/20",
  confirmed: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  ready: "bg-teal-50 text-teal-700 ring-teal-600/20",
};

export default function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
        COLORS[status] ?? "bg-slate-100 text-slate-600 ring-slate-500/20"
      }`}
    >
      {statusLabel(status)}
    </span>
  );
}
