# JobSpawn

*A focused job application tracker built with Angular and Supabase.*

Log applications, track follow-ups and outcomes, and see how your search is actually going without spreadsheets or guesswork. Signed-out visitors get a read-only demo; signing in gives you a private, persistent tracker.

## Features

**Three views**
- **Overview**: a plain-language summary of the search, a reply funnel, what needs attention, reply rates, weekly cadence, and a year of activity
- **Board**: drag applications between Wishlist, Applied, Screening, Interviewing, Offer, and Closed. Columns that hold several statuses (Interviewing, Offer, Closed) show a drop target for each one while you drag.
- **List**: sortable table with search, location, and status filters

**Adding applications**
- Press `N` anywhere (or click New application) and start typing: Job title is focused
- Only Job title and Company are required; status, location, and date applied default to Applied, Remote, and today
- Paste a job link and the company fills in for Greenhouse, Lever, Ashby, Workday, iCIMS, SmartRecruiters, Workable, BambooHR, and company careers sites
- One-click follow-up dates (1 week, 2 weeks, none)
- `Ctrl`/`Cmd` + `Enter` saves; Save and add another keeps status, location, and date for logging a batch

**Stats**
- Reply, interview, and offer rates (rejections count as replies)
- Typical wait for a reply (median days from applying to the last update on a replied application)
- Reply rate by location type, role category, and salary band, plus average advertised pay vs. pay at roles that replied
- This week vs. your 8-week average, weekly streak, days since you last applied
- Needs attention: overdue or upcoming follow-ups, interviews with no update in 10+ days, applications about to be marked ghosted
- Applications per week (12 weeks) and a 52-week activity calendar

**Profile and commute**
- Name, profile photo, home base, target salary, and the work styles you're open to (Edit profile in the account menu)
- Initials or your photo in the account button; first and last name are asked for at sign-up
- Hybrid and onsite applications get a commute section: one-way minutes, days in office, and a Get directions link from your home base
- Commute shows on Board cards and in the List; the Overview shows your average commute and a target-salary line on the salary chart
- Board cards flag open applications outside your preferred work styles

**Everything else**
- Accounts and private data via Supabase Auth and Row-Level Security
- Screenshots of postings in a private Supabase Storage bucket
- Auto-ghosting: open applications 30+ days old display as Ghosted (the stored status is untouched)
- Light and dark themes, CSV export, responsive down to phone width

## Tech stack

- **Frontend:** Angular 22 (standalone components, signals, zoneless)
- **Backend:** Supabase (Postgres, Auth, Storage) via `@supabase/supabase-js`; no server of its own
- **Charts:** hand-built with HTML and CSS; no charting library
- **Fonts:** Bricolage Grotesque and Public Sans, self-hosted via Fontsource
- **Tests:** Vitest via the Angular CLI test builder

## Project layout

```
src/app/
  app.ts / app.html          Shell: top bar, views, toolbar, editor drawer
  core/
    models.ts                Types and status/location constants
    analytics.ts             Ghosting, filtering, title bucketing, date helpers
    insights.ts              Overview stats: funnel, rates, breakdowns, attention queue, calendar
    *.spec.ts                Unit tests
    supabase.service.ts      Client + auth session signal
    applications.service.ts  CRUD and screenshot storage
    demo-data.ts             Signed-out demo rows
  components/                overview, board, app-table, app-editor, account-menu
supabase/schema.sql          RLS policies + screenshots bucket
```

## Setup

1. Run `supabase/schema.sql`, then `supabase/profile.sql`, in your Supabase project's SQL editor. It enables RLS on `applications` and `snapshots` and creates the private `screenshots` bucket. Your existing tables and data are reused as is.
2. Put your project URL and anon key in `src/environments/environment.ts` (Supabase dashboard > Project Settings > API). The anon key is meant to be public; RLS protects the data.
3. Install and run:

```bash
npm install
npm start        # http://localhost:4200
npm test         # unit tests
npm run build    # production build in dist/
```

## Deploying

The build is a static site, so it can go on Vercel, Netlify, Cloudflare Pages, or GitHub Pages. Output directory: `dist/application-tracker-ng/browser`. Add your deployed URL to Supabase under Authentication > URL Configuration so sign-up confirmation links point to the right place.

## Migrating from the Streamlit version

Applications carry over unchanged. Screenshots from the old app were saved to the Streamlit server's local disk and are gone after any redeploy; those rows show a placeholder and can be removed. New screenshots go to Supabase Storage.
