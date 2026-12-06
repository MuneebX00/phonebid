import fs from "fs";
import path from "path";
import { randomUUID } from "crypto";
import bcrypt from "bcryptjs";
import { DEFAULT_RADIUS_KM, DEFAULT_SERVICE_RADIUS_KM } from "./geo";
import type {
  AppNotification, Deal, Offer, Phone, PhoneRequest, Role, Shop,
} from "./types";

export interface UserRow {
  id: string;
  full_name: string;
  phone: string | null;
  email: string;
  password_hash: string;
  role: Role;
  created_at: string;
}

type OfferRow = Omit<Offer, "shops">;
type RequestRow = Omit<PhoneRequest, "phones">;

export interface DB {
  users: UserRow[];
  shops: Shop[];
  phones: Phone[];
  requests: RequestRow[];
  offers: OfferRow[];
  deals: Deal[];
  notifications: AppNotification[];
}

// PHONEBID_DB_PATH lets tests run against a copy instead of the real data/db.json.
const DB_PATH = process.env.PHONEBID_DB_PATH
  ? path.resolve(process.env.PHONEBID_DB_PATH)
  : path.join(process.cwd(), "data", "db.json");

export const newId = () => randomUUID();
export const now = () => new Date().toISOString();

function seed(): DB {
  const hash = bcrypt.hashSync("demo1234", 10);
  const t = now();
  const user = (full_name: string, email: string, role: Role, phone: string): UserRow => ({
    id: newId(), full_name, phone, email, password_hash: hash, role, created_at: t,
  });
  const admin = user("PhoneBid Admin", "admin@phonebid.pk", "admin", "0300 0000000");
  const ali = user("Ali Khan", "ali@demo.pk", "customer", "0300 1234567");
  const hafeez = user("Hafeez Ahmed", "hafeez@demo.pk", "shop", "0321 1111111");
  const city = user("Usman Tariq", "cityphone@demo.pk", "shop", "0322 2222222");
  const fresh = user("Bilal Shah", "newshop@demo.pk", "shop", "0333 3333333");
  const shop = (owner: UserRow, shop_name: string, address: string, status: Shop["status"], rating: number): Shop => ({
    id: newId(), owner_id: owner.id, shop_name, city: "Lahore", address, status, rating, created_at: t,
    ...demoLocationFor(owner.email, t),
  });
  const phones: [string, string][] = [
    ["Apple", "iPhone 16 Pro Max"], ["Apple", "iPhone 16"], ["Apple", "iPhone 15"],
    ["Samsung", "Galaxy S25 Ultra"], ["Samsung", "Galaxy A56"], ["Xiaomi", "Xiaomi 15"],
    ["Redmi", "Redmi Note 14 Pro"], ["Oppo", "Reno 13"], ["Vivo", "V50"], ["Realme", "Realme 14 Pro+"],
    ["Infinix", "Note 50 Pro"], ["Tecno", "Camon 40 Pro"], ["Google", "Pixel 9 Pro"], ["OnePlus", "OnePlus 13"],
  ];
  return {
    users: [admin, ali, hafeez, city, fresh],
    shops: [
      shop(hafeez, "Hafeez Mobiles", "Hall Road, Shop 12", "approved", 4.8),
      shop(city, "City Phone Hub", "Mall Road", "approved", 3.9),
      shop(fresh, "New Mobile Point", "Liberty Market", "pending", 4.2),
    ],
    phones: phones.map(([brand, model], i) => ({ id: i + 1, brand, model })),
    requests: [],
    offers: [],
    deals: [],
    notifications: [],
  };
}

function writeDb(db: DB) {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const tmp = DB_PATH + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, stripInjected, 2));
  fs.renameSync(tmp, DB_PATH);
}

export function readDb(): DB {
  if (!fs.existsSync(DB_PATH)) {
    const db = seed();
    writeDb(db);
    return db;
  }
  return normalize(JSON.parse(fs.readFileSync(DB_PATH, "utf8")) as DB);
}

/**
 * DEMO DATA: approximate test coordinates for the three ORIGINAL SEEDED shop accounts
 * (Hall Road, Mall Road, Liberty Market in Lahore), keyed by the seeded owner email, never by
 * shop name. Flagged location_is_demo. Every other shop starts without coordinates.
 */
const DEMO_SHOP_LOCATIONS: Record<string, { latitude: number; longitude: number }> = {
  "hafeez@demo.pk": { latitude: 31.5686, longitude: 74.3175 },
  "cityphone@demo.pk": { latitude: 31.556, longitude: 74.331 },
  "newshop@demo.pk": { latitude: 31.5108, longitude: 74.3449 },
};

/** Location fields every shop record carries. */
export const EMPTY_SHOP_LOCATION = {
  latitude: null,
  longitude: null,
  service_radius_km: DEFAULT_SERVICE_RADIUS_KM,
  location_updated_at: null,
  location_is_demo: false,
} satisfies Partial<Shop>;

function demoLocationFor(ownerEmail: string | undefined, updatedAt: string | null): Partial<Shop> {
  const loc = ownerEmail ? DEMO_SHOP_LOCATIONS[ownerEmail] : undefined;
  if (!loc) return { ...EMPTY_SHOP_LOCATION };
  return { ...EMPTY_SHOP_LOCATION, ...loc, location_updated_at: updatedAt, location_is_demo: true };
}

/**
 * Read-time defaults for fields added after a db.json was created.
 * They are applied IN MEMORY only and remembered here, so writeDb() strips them again:
 * the file on disk only changes for records a route explicitly creates or updates.
 */
const injected = new WeakMap<object, Map<string, unknown>>();

function inject(obj: object, key: string, value: unknown) {
  const o = obj as Record<string, unknown>;
  if (o[key] !== undefined) return;
  o[key] = value;
  let m = injected.get(obj);
  if (!m) injected.set(obj, (m = new Map()));
  m.set(key, value);
}

/** Call after an explicit update so every field of this record is persisted as-is. */
export function persistAll(obj: object) {
  injected.delete(obj);
}

function stripInjected(this: unknown, _key: string, value: unknown) {
  if (value && typeof value === "object") {
    const m = injected.get(value);
    if (m) {
      const copy = { ...(value as Record<string, unknown>) };
      // drop a default only if the route did not change it
      m.forEach((v, k) => { if (Object.is(copy[k], v)) delete copy[k]; });
      return copy;
    }
  }
  return value;
}

function normalize(db: DB): DB {
  const emailOf = new Map(db.users.map((u) => [u.id, u.email]));
  db.shops.forEach((s) => {
    if (s.latitude === undefined) {
      const loc = demoLocationFor(emailOf.get(s.owner_id), null);
      Object.entries(loc).forEach(([k, v]) => inject(s, k, v));
    }
    inject(s, "service_radius_km", DEFAULT_SERVICE_RADIUS_KM);
    inject(s, "location_updated_at", null);
    inject(s, "location_is_demo", false);
  });
  db.requests.forEach((r) => {
    inject(r, "location_mode", "city");
    inject(r, "search_radius_km", DEFAULT_RADIUS_KM);
  });
  db.offers.forEach((o) => inject(o, "availability", "in_stock"));
  return db;
}

/** Synchronous read-modify-write: no other request can interleave inside fn. */
export function updateDb<T>(fn: (db: DB) => T): T {
  const db = readDb();
  const result = fn(db);
  writeDb(db);
  return result;
}

export function notify(db: DB, user_id: string, title: string, message: string) {
  db.notifications.push({ id: newId(), user_id, title, message, is_read: false, created_at: now() });
}

export const publicUser = (u: UserRow) => ({
  id: u.id, full_name: u.full_name, phone: u.phone, email: u.email, role: u.role, created_at: u.created_at,
});

export const rs = (n: number) => `Rs. ${Math.round(n).toLocaleString("en-PK")}`;
export const phoneLabel = (db: DB, phoneId: number) => {
  const p = db.phones.find((x) => x.id === phoneId);
  if (!p) return "Phone";
  return p.model.toLowerCase().startsWith(p.brand.toLowerCase()) ? p.model : `${p.brand} ${p.model}`;
};
