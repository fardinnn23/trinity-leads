# Trinity Leads — Live Setup Guide (GitHub + Supabase + Vercel)

**Important:** GitHub Pages alone cannot hide API keys or call Google Places safely. Pushing this repo to a **private GitHub repo** and deploying it on **Vercel (free tier)** keeps your `GOOGLE_PLACES_API_KEY` and Supabase keys 100% hidden on the server.

## 1. Set up Supabase (Database)
1. Go to [supabase.com](https://supabase.com) and create a free project.
2. Open **SQL Editor → New Query**, paste the contents of `supabase_schema.sql`, and click **Run**.
3. Go to **Project Settings → API** and copy:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `service_role` secret key → `SUPABASE_SERVICE_ROLE_KEY`

## 2. Enable Google Places API (New)
1. In Google Cloud Console, enable **Places API (New)** on your project with billing active.
2. Restrict your API key to **Places API (New)** and set a daily quota limit.
3. Because your key was shared in chat earlier, consider rotating it before going live.

## 3. Push to a Private GitHub Repository
```bash
git init
git add .
git commit -m "Initial Trinity Leads app"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/trinity-leads.git
git push -u origin main
```
*(`.env.local` is already ignored by `.gitignore` so secrets never get uploaded.)*

## 4. Deploy on Vercel (2 Minutes)
1. Go to [vercel.com](https://vercel.com), sign in with GitHub, and click **Add New → Project**.
2. Select your private `trinity-leads` repo.
3. Under **Environment Variables**, add:
   - `GOOGLE_PLACES_API_KEY`
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `APP_PASSCODE` (choose your login password)
   - `GEMINI_API_KEY` (optional — enables AI summaries & uniform guesses)
4. Click **Deploy**. Open your live URL on your phone or desktop!

## Local Testing (Optional)
```bash
cp .env.example .env.local   # fill in your keys
npm install
npm run dev
```
