This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Carol live session setup

The Carol songbook uses Supabase to persist the shared song and send Realtime
updates. Apply the migrations in `supabase/migrations/` to the Supabase project
before starting the application. They create the initial `christmas-2026`
session, read-only viewer access, leader login rate-limiting, live reactions,
and their Realtime publication. Additional session keys are created on first
use.

Set these variables in local `.env.local` and in the Vercel project settings:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser Realtime access; database writes remain denied by RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only API access; never expose or commit this value |
| `CAROL_LEADER_PIN` | Secret of at least 8 characters used to enter leader mode |
| `CAROL_LEADER_COOKIE_SECRET` | Random secret of at least 32 characters for signing the HttpOnly leader cookie |
| `NEXT_PUBLIC_CAROL_SESSION_KEY` | Shared session key; defaults to `christmas-2026` |

Use the same session key in all environments that should share a Carol session.
Redeploy on Vercel after setting production variables. The service-role key and
cookie-signing secret are server-only.

Append `?admin=kidu` to `/carol` to reveal the leader sign-in control. This
parameter only hides the control from the default page; it is public and does
not grant leader access. The server still requires the configured leader PIN.

Run `npm run test:carol` for recommendation tests and `npm run build` before
deployment. To verify synchronization, open the Carol route in two independent
browsers, authenticate one as leader, and select a song; the viewer should
follow it and should not be able to change the shared song. While a song is
live, viewers can send one love, smile, or laughing reaction per song; the
leader can send reactions freely and prompt everyone to sing the song once more.
