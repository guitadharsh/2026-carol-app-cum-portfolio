<p align="center">
  <a href="https://adharshd.in">
    <img src="./public/assets/images/og-image.png" alt="Adharsh D portfolio preview" width="100%" />
  </a>
</p>

<h1 align="center">Adharsh D — Portfolio & Carol Songbook</h1>

<p align="center">
  A personal portfolio and Malayalam Christmas carol songbook, built with care
  for design, music, and the details in between.
</p>

<p align="center">
  <a href="https://adharshd.in">Visit the portfolio</a>
  &nbsp;·&nbsp;
  <a href="https://adharshd.in/carol">Open the Carol songbook</a>
</p>

<p align="center">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-black?logo=next.js" />
  <img alt="React" src="https://img.shields.io/badge/React-19-149eca?logo=react&amp;logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&amp;logoColor=white" />
  <img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind_CSS-4-06b6d4?logo=tailwindcss&amp;logoColor=white" />
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-Postgres-3ecf8e?logo=supabase&amp;logoColor=white" />
</p>

## About

This project brings together two experiences:

- **A modern personal portfolio** with full-screen, scroll-snapped sections for
  the home page, about, experience, and contact.
- **Carol Songbook**, a searchable Malayalam songbook with public suggestions
  and admin-reviewed shared edits.

The portfolio is live at [adharshd.in](https://adharshd.in).

## Features

### Portfolio

- Responsive, full-height sections with smooth scrolling and Framer Motion
  transitions.
- A personal home page with a resume link and Malayalam text.
- An interactive experience carousel with detail views.
- A music player and seasonal visual effects on portfolio pages.

### Carol Songbook

- Search Malayalam carol titles and read lyrics in the Chilanka typeface.
- The songbook is cached in browser storage for fast and offline use, then
  refreshed from Supabase when the cache is a day old. Admin sync fetches the
  latest songbook and updates that browser's cache.
- Open song suggestions in a compact dialog so the song list stays in view.
- Let visitors suggest lyric corrections or new songs for admin review; approved
  changes publish to the shared songbook.
- New-song suggestions include a human-readable URL slug, so approved songs can
  be found by searching that slug.
- Admins can edit song titles, lyrics, and URL slugs.

## Tech Stack

| Area | Tools |
| --- | --- |
| Framework | Next.js App Router, React, TypeScript |
| Styling & motion | Tailwind CSS, Framer Motion |
| Songbook | Supabase Postgres and RPC |
| Fonts | Geist, EB Garamond, Chilanka |
| Contact | EmailJS |

## Run Locally

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Create `.env.local` in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_publishable_key
SUPABASE_SERVICE_ROLE_KEY=your_server_only_service_role_key
CAROL_LEADER_PIN=choose_a_secret_at_least_8_characters
CAROL_LEADER_COOKIE_SECRET=use_a_random_secret_at_least_32_characters
```

Never expose or commit the service-role key or cookie secret. Configure the
same variables in Vercel for production, then redeploy.

### 3. Apply the Supabase migrations

These SQL files are database migrations; deploying the Next.js app does not run
them automatically. Keep them in the repository as the schema history. In the
Supabase SQL Editor, run each migration once, in chronological order, using a
new query for each file:

1. `20261203000000_create_carol_sessions.sql`
2. `20261204000000_add_carol_live_reactions.sql`
3. `20261204013000_add_carol_force_follow.sql`
4. `20261204020000_allow_five_carol_reactions.sql`
5. `20261204030000_add_carol_emotion_reactions.sql`
6. `20261205010000_add_carol_song_overrides.sql`
7. `20261205020000_add_carol_song_edit_suggestions.sql`
8. `20261205030000_add_carol_new_song_suggestions.sql`
9. `20261205040000_limit_carol_suggestions_to_two_minutes.sql`
10. `20261206000000_support_carol_song_slug_changes.sql`

The early migrations remain in the repository as schema history; the app no
longer uses Carol Live sessions, broadcasts, or reactions. The songbook still
uses the login rate-limit RPC and suggestion/approval tables. Migration 10 adds
safe song-slug renames, saves new-song suggestion slugs, and keeps pending
corrections attached to renamed songs. Run migration 10 before deploying this
version. If the first nine migrations are already applied, run only migration
10. If setting up a new database, run all files in order. A successful
migration may report “Success. No rows returned.”

Do not delete migrations or rerun ones already applied. To automate schema
updates during deployment, this project would need Supabase CLI migration
tracking and a deployment workflow; neither is configured here. Manually run
migrations are not automatically applied by Vercel deployments.

### 4. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Carol Admin Access

- Open `/carol?admin=kidu` to reveal the admin sign-in controls.
- Enter the configured `CAROL_LEADER_PIN` to manage songs and review
  suggestions. Admin changes are saved in Supabase and shared with visitors.

The `admin=kidu` query parameter only reveals the sign-in interface; it is
public and does **not** grant admin access. The server verifies the PIN-backed
HttpOnly cookie for admin actions.

## Useful Commands

```bash
npm run dev          # Start the local development server
npm run build        # Create a production build
npm run test:carol   # Run Carol song recommendation tests
```

## Project Structure

```text
app/                    Portfolio pages and Carol routes
components/             Reusable UI, music, and Carol components
lib/carol/              Carol songbook and admin helpers
public/assets/          Images and seasonal media
supabase/migrations/    Database schema and RPC migrations
```
