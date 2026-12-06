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
2. Ali → Post a request: iPhone 16 Pro Max, 256GB, New, PTA, budget Rs. 400,000, Lahore.
3. City Phone Hub → offers Rs. 380,000, no warranty.
4. Hafeez Mobiles → offers Rs. 385,000, 12 months official warranty.
5. Ali → Hafeez is **Recommended (99)** vs City Phone Hub (71), with the AI reason → **Accept**.
6. Hafeez → bell shows **Offer accepted!** → My Offers → sees Ali's name and phone → **Confirm availability**.

## Deploy on Render

1. Push to GitHub, including `data/db.json`.
2. Render → New → **Web Service** → pick the repository.
3. Runtime **Node**. Build command `npm install && npm run build`. Start command `npm start`.
4. Environment variables: `GROQ_API_KEY`, `AUTH_SECRET` (any long random string), and optionally `GROQ_MODEL`.

Note: Render's free disk is temporary. Data added during the demo lasts until the service restarts or redeploys,
then goes back to the committed seed. For data that survives restarts, attach a Render persistent disk at `data/`.

## Smart Score (`src/lib/score.ts`)

Price 40 (40 × cheapest / price) · Warranty 25 (official 15 + min(10, months); shop min(15, 5 + months/2); none 0)
· Rating 20 (rating / 5 × 20) · PTA match 10 · Condition match 5.

## AI model

`/api/explain` tries `GROQ_MODEL` (if set), then `llama-3.3-70b-versatile`, then `openai/gpt-oss-120b`.
Groq has retired `llama-3.3-70b-versatile` for some keys.
