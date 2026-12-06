# PhoneBid

**Your Phone. Multiple Shops. One Best Deal.**

A reverse marketplace for mobile phones in Pakistan. Customers post a buying request; admin-approved shops
compete with offers; the customer compares them with a **Smart Score** plus a one-line AI explanation and accepts one.

## Stack

- Next.js (App Router, TypeScript, Tailwind CSS, lucide-react)
- Data: a JSON file, `data/db.json`, read and written only by `src/lib/db.ts`. If the file is missing, it is created with seed data.
- Auth: bcryptjs password hashes plus a signed httpOnly `uid` cookie (`src/lib/auth.ts`)
- All data goes through API routes in `src/app/api/**`. Each route checks the user and role on the server.
- Groq for the AI explanation (`/api/explain`). Without a key it falls back to a rule-based sentence.



🌐 Live Website: https://phonebid.onrender.com/

## Run locally

```bash
npm install
cp .env.example .env.local   # set GROQ_API_KEY (optional) and AUTH_SECRET
npm run dev                  # http://localhost:3000
```

To reset the demo data, delete `data/db.json` and restart. It is recreated with the seed.

## Demo accounts (password `demo1234`)

| Email               | Role     | Notes                                   |
|---------------------|----------|-----------------------------------------|
| admin@phonebid.pk   | admin    |                                         |
| ali@demo.pk         | customer | Ali Khan                                |
| hafeez@demo.pk      | shop     | Hafeez Mobiles, Lahore, approved, 4.8   |
| cityphone@demo.pk   | shop     | City Phone Hub, Lahore, approved, 3.9   |
| newshop@demo.pk     | shop     | New Mobile Point, Lahore, **pending**   |

## Demo script

1. Admin → `/admin` → approve **New Mobile Point**.
2. Ali → Post a request → **Use my current location** (or *By city* → Lahore), radius 10 km: iPhone 16 Pro Max, 256GB, New, PTA, budget Rs. 400,000.
3. City Phone Hub → offers Rs. 380,000, no warranty.
4. Hafeez Mobiles → offers Rs. 385,000, 12 months official warranty.
5. Ali → Hafeez is **Recommended (~98)** vs City Phone Hub (~71), with distance badges, a map view and the AI reason → **Accept**.
6. Hafeez → bell shows **Offer accepted!** → My Offers → sees Ali's name and phone → **Confirm availability**.

## Deploy on Render

1. Push to GitHub, including `data/db.json`.
2. Render → New → **Web Service** → pick the repository.
3. Runtime **Node**. Build command `npm install && npm run build`. Start command `npm start`.
4. Environment variables: `GROQ_API_KEY`, `AUTH_SECRET` (any long random string), and optionally `GROQ_MODEL`.

Note: Render's free disk is temporary. Data added during the demo lasts until the service restarts or redeploys,
then goes back to the committed seed. For data that survives restarts, attach a Render persistent disk at `data/`.

## Smart Score (`src/lib/score.ts`)

Price 35 (35 × cheapest / price) · Warranty 25 (official 15 + min(10, months); shop min(15, 5 + months/2); none 0)
· Rating 20 (rating / 5 × 20) · PTA match 10 · Condition match 5 · Distance 5 (full marks within 1 km, falling to 0 at the search radius).

## Nearby shops (location)

- **Customer:** on *Post a request*, tap **Use my current location**. The browser asks permission and reads the location once; there is no tracking.
  Pick a radius (5/10/15/25 km) and preview nearby verified shops as a list or on a map. If permission is denied, switch to **By city**.
- **Matching** (`src/lib/geo.ts`, Haversine): a GPS request reaches approved shops within both the customer radius and the shop service radius.
  A city request reaches approved shops in that city. Only reached shops are notified, and they see the area and a rounded distance, never the customer coordinates.
  If a request has no offers, the customer can expand the radius.
- **Shops:** set the location from the dashboard (**Shop location**: click the map, use GPS, or type coordinates) plus a service radius.
  Shops without a location only see city-search requests.
- **Demo data:** the three seeded Lahore shops have approximate test coordinates (Hall Road, Mall Road, Liberty Market), flagged `location_is_demo` and labelled "demo location" in the UI.
- **Map:** Leaflet + OpenStreetMap tiles (free, no key). Browser geolocation needs HTTPS (Render provides it) or `localhost`.

## AI model

`/api/explain` tries `GROQ_MODEL` (if set), then `llama-3.3-70b-versatile`, then `openai/gpt-oss-120b`.
Groq has retired `llama-3.3-70b-versatile` for some keys.
