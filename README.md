# Bench Board

A job portal demo that runs on your computer. Candidates sign up themselves; admin and super admin have their own separate sign-in.

## Start it
1. `npm install` (first time only)
2. `npm run dev`
3. Open http://localhost:3000

Data is kept in the `.data` folder. To start over, stop the app and delete `.data/db`.

## Three separate areas
- Candidates: http://localhost:3000/register, then /login. Each candidate only ever sees their own resume, matches, applications and practice.
- Admin: http://localhost:3000/admin. Sees all candidates, applications and jobs, and adds jobs.
- Super admin: http://localhost:3000/super-admin. Sees every company, account count and AI use.

Each area has its own sign-in cookie, so being signed in as a candidate never opens admin pages.

## Admin and super admin sign-in
Put these in `.env.local` (never in a chat), then restart the app:
```
ADMIN_EMAIL=
ADMIN_PASSWORD=
SUPER_ADMIN_EMAIL=
SUPER_ADMIN_PASSWORD=
```

## Show the demo
1. Register, then drag your resume onto the upload box (PDF or Word). Check the fields marked "Check this", then save.
2. The app now works on its own in the background: it searches jobs, reads what each asks for, scores them against the resume and tailors a resume for the 5 best. Home shows its progress.
3. Applications, Ready to approve: click Approve and apply. The company's form opens and fills itself (Chrome helper), with the resume made for that job attached. The student checks it and presses Submit.
4. Replies: if the student connected Gmail (asked right after the resume is saved), interview invitations, offers and rejections from those companies update the application by themselves. An interview shows "Prepare for this interview" on Home and Applications.
5. On a job page, Raise your match: the student adds skills they really have; the score goes up.
6. Interview prep: pick a waiting job to get tips for that company and 8 questions. Answer by typing or microphone (Chrome).

## Real jobs
- **Company career pages (no key needed).** Greenhouse, Lever and Ashby publish free official lists of every open job at the companies that use them. The app reads these for about 50 companies (Stripe, Airbnb, OpenAI, Notion, Spotify, Datadog and others), picks the jobs that fit each student's title, skills and country, and links straight to the company's own application page. Nothing about the student is sent. Add more companies with `JOB_BOARDS` (see `.env.example`).
- **Adzuna (optional).** Get a free key at https://developer.adzuna.com and fill `ADZUNA_APP_ID`, `ADZUNA_APP_KEY` and `ADZUNA_COUNTRY` (for example us, ca, gb, in) in `.env.local`, then restart. Only the job title, top skills and city are sent to Adzuna.
- The automatic search stays inside the 5-minute limit of online servers: it reads job ads for about 2.5 minutes, then scores and tailors; jobs not read yet are picked up on the student's next visit.

## Load the Chrome extension
1. `npm run build:extension`
2. In Chrome open `chrome://extensions` and turn on Developer mode.
3. Click Load unpacked and choose the `extension/dist` folder.
4. Sign in to the app in the same Chrome. The helper connects itself (Settings shows "installed and connected"). If it does not, Settings has a code to paste as a fallback.
5. After Approve and apply, the helper fills Greenhouse, Lever and Ashby forms by itself, only for jobs the student approved in the last 3 days. It attaches the resume made for that job and marks in orange what it is not sure about (pick lists such as Country, questions only the student can answer). It never presses Submit. It does not run on LinkedIn, Indeed or Glassdoor.
6. If the site gets its own domain name, add it to `host_permissions` and the first `content_scripts` entry in `extension/manifest.json`.

## Track replies (Gmail)
1. In Google Cloud console create a project, turn on the Gmail API, set up the OAuth consent screen (External, Testing) and add each student's Gmail as a test user (up to 100).
2. Create an OAuth client ID (Web application) with the two redirect addresses from `.env.example`.
3. Fill `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `EMAIL_TOKEN_KEY` and `CRON_SECRET` in `.env.local` and in Vercel, then redeploy.
4. Email is sorted by fixed rules on our server; no email text goes to the AI service. Only the subject line is saved.
5. More than 100 students: Google must review the app first (the Gmail read permission needs a security check).

## Keys (`.env.local`)
Never paste keys into a chat or commit them.
- AI: `AI_PROVIDER`, `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`. To switch provider, change these four lines only.
- Supabase: on this computer the app keeps its data in `.data/`. On Vercel it always uses Supabase (`DATABASE_URL`).

## Putting it online (Vercel)
Vercel's disk is read-only and wiped often, so the online app keeps its data in Supabase.
1. Supabase: Database settings, SSL Configuration, Download certificate. Save it as `supabase/ca.crt` and commit it (it is public, not a secret).
2. Put the Transaction pooler connection string (port 6543) in `DATABASE_URL` in `.env.local`, then run `npm run db:setup` once. Running it again is safe: it only adds what is new.
3. Vercel: Project, Settings, Environment Variables. Add `DATABASE_URL`, the four `AI_` keys, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD`, and the `ADZUNA_` keys if you have them. Then Redeploy.

NVIDIA's free key is for testing. Do not send real candidate data through free or trial AI endpoints.

## Checks
`npm test` runs the tests. `LIVE_AI=1 npx vitest run tests/live.test.ts` calls the real AI with made-up data.
