# PhoneBid

**Your Phone. Multiple Shops. One Best Deal.**

PhoneBid is a reverse marketplace for mobile phones in Pakistan. A customer posts a buying request
(phone, storage, condition, PTA status, budget, city). Admin-verified shops compete by sending offers.
The customer compares offers with a **Smart Score** (price, warranty, shop rating, PTA and condition match)
plus a one-line AI explanation, then accepts the best one.

Built for Air Webathon '26.

## Stack

- Next.js (App Router, TypeScript, Tailwind CSS, lucide-react)
- Supabase: Auth (email/password), Postgres, Row Level Security, triggers and an RPC
- Groq (`llama-3.3-70b-versatile`) through one server route: `/api/explain`
- Deployed on Vercel

## Setup

1. **Create a Supabase project** at https://supabase.com.
2. **Run the schema**: Supabase Dashboard → SQL Editor → paste all of `supabase/schema.sql` → Run.
3. **Turn off email confirmation** (so signup logs you in right away for the demo):
   Authentication → Sign In / Providers → Email → turn off "Confirm email" → Save.
4. **Environment variables**: copy `.env.example` to `.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Project Settings → API)
   - `GROQ_API_KEY` (https://console.groq.com/keys). Optional: without it, the app falls back to a rule-based explanation.
5. Install and run:
   ```bash
   npm install
   npm run dev
   ```
   Open http://localhost:3000.

## Deploy to Vercel

1. Push this folder to a GitHub repository.
2. On https://vercel.com → Add New → Project → import the repository (framework: Next.js, defaults are fine).
3. Add the three environment variables from `.env.example` under Settings → Environment Variables.
4. Deploy. Then in Supabase → Authentication → URL Configuration, set **Site URL** to your Vercel URL.

### Supabase proxy (for networks that block supabase.co)

Production builds send browser Supabase traffic to `https://<your-app>/supabase/*`. `next.config.ts` rewrites
that to `NEXT_PUBLIC_SUPABASE_URL`, so the browser only talks to your Vercel domain. `npm run dev` connects directly.
Set `NEXT_PUBLIC_SUPABASE_PROXY=false` (or `true`) to override. Changing it, or the Supabase URL, needs a redeploy.

Check it after deploying (this should return JSON from Supabase, not an HTML page):

```bash
curl -i https://<your-app>.vercel.app/supabase/auth/v1/health -H "apikey: <anon key>"
```

Limits: HTTP only. Realtime WebSockets are not proxied (this app doesn't use them; it polls). OAuth and email-link
redirects still go to `*.supabase.co`. Requests count against Vercel bandwidth.

## Demo data

Sign up these accounts through the app (`/signup`), password of your choice (e.g. `demo1234`):

| Role     | Email                 | Extra fields                                   |
|----------|-----------------------|------------------------------------------------|
| Customer | `admin@phonebid.pk`   | Full name "PhoneBid Admin" (promoted below)    |
| Customer | `ali@demo.pk`         | Full name "Ali Raza", phone 0300 1234567       |
| Shop     | `hafeez@demo.pk`      | Shop name **Hafeez Mobiles**, Lahore, Hall Road |
| Shop     | `cityhub@demo.pk`     | Shop name **City Phone Hub**, Lahore, Mall Road |
| Shop     | `newmobile@demo.pk`   | Shop name **New Mobile Point**, Lahore         |

Then run `supabase/demo.sql` in the SQL Editor. It makes `admin@phonebid.pk` an admin and approves
Hafeez Mobiles (rating 4.8) and City Phone Hub (rating 3.9). New Mobile Point stays **pending** so the admin
can approve it live.

## Demo script (about 3 minutes)

1. **Admin** (`admin@phonebid.pk`) → `/admin` → filter "Pending" → **Approve "New Mobile Point"**.
2. **Customer** (`ali@demo.pk`) → **Post a request**: iPhone 16 Pro Max, 256GB, New, PTA Approved,
   budget Rs. 400,000, Lahore. All approved shops get a "New buying request" notification.
3. **City Phone Hub** (`cityhub@demo.pk`) → open the request → offer **Rs. 380,000**, New, PTA, **No Warranty**.
4. **Hafeez Mobiles** (`hafeez@demo.pk`) → open the request → offer **Rs. 385,000**, New, PTA,
   **Official warranty, 12 months**.
5. **Customer** → open the request → Hafeez is **Recommended (99/100)** vs City Phone Hub (71/100),
   with the AI reason, e.g. "Only Rs. 5,000 more than the cheapest, but 12 months official warranty and a 4.8 rating."
6. Customer → **Accept offer** → confirm. Other offers are greyed out as rejected; deal shows "Awaiting Shop Confirmation".
7. **Hafeez** → the bell shows **"Offer accepted!"** → **My Offers** → sees Ali's name and phone →
   **Confirm availability**. The customer's page now shows the deal as Confirmed.

Tip: use one normal window and one or two incognito windows to stay logged in as several users at once.

## Smart Score (`src/lib/score.ts`)

| Part            | Points | Rule                                                             |
|-----------------|--------|------------------------------------------------------------------|
| Price           | 40     | 40 × (cheapest price / this price)                               |
| Warranty        | 25     | official: 15 + min(10, months); shop: min(15, 5 + months/2); none: 0 |
| Shop rating     | 20     | rating / 5 × 20                                                  |
| PTA match       | 10     | request is "any" or equals the offer                             |
| Condition match | 5      | request is "any" or equals the offer                             |

## How the data flows

- Signup sends role and profile fields as `options.data`. The `handle_new_user` trigger creates the profile (and shop).
- Notifications and status changes are created only by database triggers and the `accept_offer` RPC.
  The frontend never inserts notifications.
- Accepting an offer calls `supabase.rpc('accept_offer', { p_offer_id })`, which accepts one offer, rejects the rest,
  closes the request, creates the deal and notifies the shops in one transaction.
- `/api/explain` is the only place the Groq key is used. It returns `{ text: "" }` on any error.

## Project structure

```
supabase/schema.sql, demo.sql
src/app/            landing, login, signup, customer/*, shop/*, admin, api/explain
src/components/     Navbar, NotificationBell, StatusBadge, PendingBanner, ui
src/lib/            supabase client, auth context + useRequireRole, useMyShop, score, labels, types
```
