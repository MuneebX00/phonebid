import fs from "fs";
import path from "path";
import { randomUUID } from "crypto";
import bcrypt from "bcryptjs";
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

const DB_PATH = path.join(process.cwd(), "data", "db.json");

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
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_PATH);
}

export function readDb(): DB {
  if (!fs.existsSync(DB_PATH)) {
    const db = seed();
    writeDb(db);
    return db;
  }
  return JSON.parse(fs.readFileSync(DB_PATH, "utf8")) as DB;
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
