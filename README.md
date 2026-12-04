# The Mudroom

The Mudroom is 4 Pottery's community space, at mudroom.4pottery.ca: a shared log of pottery projects (every glaze layer and firing, with photos) so potters can see what others made with the glazes and clay they already have.

The product spec lives in the "The Mudroom — V1 Product Spec" doc.

## Status

**Milestone 1: Foundation** (this branch)

- Installable web app (add to home screen on iPhone/Android)
- Sign up / sign in with email and password; Google and Apple sign-in ready to switch on
- Username picked at sign-up (or on a welcome step after Google/Apple sign-in)
- Password reset by email
- Settings: profile photo (location data stripped), username, display name, bio
- Home page: welcome, member count, recent members, gallery placeholder; How it works page
- 4 Pottery branding: logo, colours and fonts from 4pottery.ca
- Public profile pages at `/u/<username>`

Next: milestone 2, the glaze and clay catalog and collections.

## Tech

- [Next.js](https://nextjs.org) 16 (App Router) + TypeScript + Tailwind CSS
- [Supabase](https://supabase.com): Postgres database, sign-in, photo storage
- Hosting: [Vercel](https://vercel.com)

## Run it on your computer

Needs Node.js 20+ and Docker (for a local Supabase).

```bash
npm install
npx supabase start          # local database, auth and storage
cp .env.example .env.local  # then paste the URL and publishable key it printed
npm run dev
```

Open http://localhost:3000. Emails sent locally (confirmation, password reset) appear at http://127.0.0.1:54324.

## Put it online

### 1. Supabase (database and accounts)

1. Create a free project at [supabase.com](https://supabase.com).
2. Apply the database setup in `supabase/migrations/`: either run `npx supabase link` then `npx supabase db push`, or paste each file into the SQL editor in order.
3. **Authentication → URL Configuration**: set Site URL to your live address (e.g. `https://mudroom.4pottery.ca`) and add `https://<your address>/**` to Redirect URLs.
4. **Project Settings → API**: copy the project URL and the publishable (or anon) key.

### 2. Vercel (hosting)

1. Import this GitHub repo at [vercel.com/new](https://vercel.com/new).
2. Add the environment variables from `.env.example`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `NEXT_PUBLIC_SITE_URL` (your live address)
   - `NEXT_PUBLIC_AUTH_PROVIDERS` (leave empty until Google/Apple are set up)
3. Deploy. Every push to `main` redeploys.

### 3. Google and Apple sign-in (optional)

- **Google**: create an OAuth client in Google Cloud, then enable Google under Supabase **Authentication → Providers**. Add `google` to `NEXT_PUBLIC_AUTH_PROVIDERS`.
- **Apple**: needs an Apple Developer account (about $99/year). Enable Apple in Supabase the same way, then add `apple`.

Buttons only appear for providers listed in `NEXT_PUBLIC_AUTH_PROVIDERS`.

## Project layout

```
src/app/                 pages and routes
  auth/actions.ts        sign-up, sign-in, profile and settings actions
  auth/callback/         return point for email links and Google/Apple
src/components/          shared UI
src/lib/supabase/        Supabase clients (browser, server, proxy)
src/lib/image.ts         resizes photos and strips location data before upload
src/proxy.ts             keeps sessions fresh; guards signed-in-only pages
supabase/migrations/     database tables, security rules and storage
```
