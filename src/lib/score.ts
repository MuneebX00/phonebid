import { formatPrice } from "./labels";

export interface ScorableOffer {
  price: number;
  condition: string;
  pta_status: string;
  warranty_type: string;
  warranty_months: number;
  rating: number;
  shop_name?: string;
  /** km from the customer; null when unknown (city search or shop without a location) */
  distance_km?: number | null;
}

export interface ScoreBreakdown {
  price: number;
  warranty: number;
  rating: number;
  pta: number;
  condition: number;
  distance: number;
}

export type Scored<T extends ScorableOffer> = T & { score: number; breakdown: ScoreBreakdown };

export const SCORE_MAX: ScoreBreakdown = { price: 35, warranty: 25, rating: 20, pta: 10, condition: 5, distance: 5 };

/** 5 points within 1 km, falling linearly to 0 at the search radius; 0 when distance is unknown. */
export function distancePoints(km: number | null | undefined, radiusKm = 10) {
  if (km === null || km === undefined || !Number.isFinite(km)) return 0;
  if (km <= 1) return 5;
  return Math.max(0, 5 * (1 - (km - 1) / Math.max(1, radiusKm - 1)));
}

export function warrantyPoints(type: string, months: number) {
  if (type === "official") return 15 + Math.min(10, months);
  if (type === "shop") return Math.min(15, 5 + months / 2);
  return 0;
}

/** Pure smart-score: 35 price + 25 warranty + 20 rating + 10 PTA match + 5 condition match + 5 distance. */
export function scoreOffers<T extends ScorableOffer>(
  offers: T[],
  request: { pta_status: string; condition: string; search_radius_km?: number }
): Scored<T>[] {
  if (offers.length === 0) return [];
  const cheapest = Math.min(...offers.map((o) => o.price));
  return offers
    .map((o) => {
      const breakdown: ScoreBreakdown = {
        price: 35 * (cheapest / o.price),
        warranty: warrantyPoints(o.warranty_type, o.warranty_months),
        rating: (Number(o.rating) / 5) * 20,
        pta: request.pta_status === "any" || request.pta_status === o.pta_status ? 10 : 0,
        condition: request.condition === "any" || request.condition === o.condition ? 5 : 0,
        distance: distancePoints(o.distance_km, request.search_radius_km ?? 10),
      };
      const total =
        breakdown.price + breakdown.warranty + breakdown.rating + breakdown.pta + breakdown.condition + breakdown.distance;
      return { ...o, score: Math.round(total), breakdown };
    })
    .sort((a, b) => b.score - a.score || a.price - b.price);
}

function warrantyPhrase(o: ScorableOffer) {
  if (o.warranty_type === "none" || o.warranty_months <= 0) {
    return o.warranty_type === "official" ? "official warranty" : o.warranty_type === "shop" ? "shop warranty" : "";
  }
  return `${o.warranty_months} months ${o.warranty_type} warranty`;
}

/** Rule-based one-liner used when the AI explanation is unavailable. */
export function fallbackExplanation<T extends ScorableOffer>(scored: Scored<T>[]): string {
  if (scored.length === 0) return "";
  const top = scored[0];
  const cheapest = Math.min(...scored.map((o) => o.price));
  const w = warrantyPhrase(top);
  const rating = `a ${Number(top.rating).toFixed(1)} shop rating`;
  const near = top.distance_km != null ? `, just ${top.distance_km < 1 ? "under 1" : Math.round(top.distance_km * 10) / 10} km away` : "";
  const perks = (w ? `${w} and ${rating}` : rating) + near;
  if (scored.length === 1) return `Only offer so far: ${formatPrice(top.price)} with ${perks}.`;
  if (top.price <= cheapest) return `Best overall: the lowest price at ${formatPrice(top.price)}, plus ${perks}.`;
  return `Best overall: ${formatPrice(top.price - cheapest)} more than the cheapest, but ${perks}.`;
}
