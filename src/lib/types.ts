export type Role = "customer" | "shop" | "admin";
/** Matches the API: admins approve or reject (see /api/admin/shops/[id]). */
export type ShopStatus = "pending" | "approved" | "rejected";
export type RequestCondition = "new" | "used" | "open_box" | "any";
export type OfferCondition = "new" | "used" | "open_box";
export type RequestPta = "pta" | "non_pta" | "any";
export type OfferPta = "pta" | "non_pta";
export type WarrantyType = "official" | "shop" | "none";
export type RequestStatus =
  | "active" | "offers_received" | "offer_accepted" | "completed" | "cancelled" | "expired";
export type OfferStatus = "pending" | "accepted" | "rejected" | "withdrawn" | "expired" | "completed";
export type LocationMode = "gps" | "city";
export type Availability = "in_stock" | "1_2_days" | "3_7_days";
export type DealStatus = "awaiting_confirmation" | "confirmed" | "ready" | "completed" | "cancelled";

export interface Profile {
  id: string;
  full_name: string;
  phone: string | null;
  email?: string;
  role: Role;
  created_at: string;
}

export interface Shop {
  id: string;
  owner_id: string;
  shop_name: string;
  /** null until the shop provides it */
  city: string | null;
  address: string | null;
  status: ShopStatus;
  rating: number;
  created_at: string;
  latitude?: number | null;
  longitude?: number | null;
  service_radius_km?: number;
  location_updated_at?: string | null;
  /** true = test coordinates for the seeded demo shops, not a real verified location */
  location_is_demo?: boolean;
}

export interface Phone {
  id: number;
  brand: string;
  model: string;
}

export interface PhoneRequest {
  id: string;
  customer_id: string;
  phone_id: number;
  storage: string;
  condition: RequestCondition;
  pta_status: RequestPta;
  min_warranty_months: number;
  max_budget: number;
  city: string;
  notes: string | null;
  status: RequestStatus;
  created_at: string;
  location_mode?: LocationMode;
  latitude?: number | null;
  longitude?: number | null;
  search_radius_km?: number;
  area_label?: string | null;
  /** shop view only: rounded distance from the shop, never the coordinates */
  distance_km?: number | null;
  phones?: Phone | null;
}

export interface Offer {
  id: string;
  request_id: string;
  shop_id: string;
  price: number;
  condition: OfferCondition;
  pta_status: OfferPta;
  warranty_type: WarrantyType;
  warranty_months: number;
  notes: string | null;
  status: OfferStatus;
  created_at: string;
  availability?: Availability;
  shops?: (Pick<Shop, "shop_name" | "city" | "rating"> & {
    latitude?: number | null;
    longitude?: number | null;
    distance_km?: number | null;
    location_is_demo?: boolean;
  }) | null;
}

export interface Deal {
  id: string;
  request_id: string;
  offer_id: string;
  customer_id: string;
  shop_id: string;
  agreed_price: number;
  status: DealStatus;
  created_at: string;
}

export interface AppNotification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}
