import { Clock } from "lucide-react";
import type { Shop } from "@/lib/types";

export default function PendingBanner({ shop }: { shop: Shop }) {
  const text =
    shop.status === "pending"
      ? "Waiting for admin approval. You'll be able to see requests and send offers once your shop is verified."
      : shop.status === "rejected"
        ? "Your shop registration was rejected. Please contact PhoneBid support."
        : "Your shop is suspended. Bidding is disabled until an admin reactivates it.";
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-800">
      <Clock className="mt-0.5 h-5 w-5 shrink-0" />
      <div>
        <p className="font-semibold">{shop.status === "pending" ? "Waiting for admin approval" : `Shop ${shop.status}`}</p>
        <p className="mt-0.5 text-sm">{text}</p>
      </div>
    </div>
  );
}
