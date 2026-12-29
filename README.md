# Happy Nails by Ayushi — 3D Studio & Booking Platform

Interactive 3D scroll-driven nail studio, full service price list, real client lookbook, inquiry & booking system, Indian law-compliant legal pages, and mobile-first admin console backed by **Neon Postgres**.

## Local Development
```bash
npm install
npm run dev
```
> Configure `.env` (see `.env.example`) with `DATABASE_URL`, `ADMIN_PASSWORD`, and `ADMIN_SECRET`.

## Deploying to Vercel or Netlify
1. Connect this repository to **Vercel** or **Netlify** (`vercel.json` and `netlify.toml` are both pre-configured).
2. Set these Environment Variables in your hosting dashboard:
   - `DATABASE_URL` (Neon Postgres pooled connection string)
   - `ADMIN_PASSWORD` (your studio admin login password)
   - `ADMIN_SECRET` (a long random string for signing admin session cookies)
3. **Future Payment Gateway (Razorpay/UPI)**: Add `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` when ready to enable live online checkout; the database (`inquiries`, `payment_transactions`) and `/api/payment/create-order` endpoint are already structured for it.
