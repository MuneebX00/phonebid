export type Role = "customer" | "shop" | "admin";
export type ShopStatus = "pending" | "approved" | "rejected" | "suspended";
export type RequestCondition = "new" | "used" | "open_box" | "any";
export type OfferCondition = "new" | "used" | "open_box";
export type RequestPta = "pta" | "non_pta" | "any";
export type OfferPta = "pta" | "non_pta";
export type WarrantyType = "official" | "shop" | "none";
export type RequestStatus =
  | "active" | "offers_received" | "offer_accepted" | "completed" | "cancelled" | "expired";
export type OfferStatus = "pending" | "accepted" | "rejected" | "withdrawn" | "expired" | "completed";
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
  city: string;
  address: string | null;
  status: ShopStatus;
  rating: number;
  created_at: string;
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
  shops?: Pick<Shop, "shop_name" | "city" | "rating"> | null;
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
