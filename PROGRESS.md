# Progress

## Step 1: setup and app shell (partly done)
- Built: design colours and type, left menu, login preview, dashboard, candidates, candidate page, jobs, Match Spectrum, fake data.
- Tested: type check, production build, screens checked in the browser.
- Missing: Supabase connection and loading the fake data into it, top-bar search and user menu.
- Preview scores use plain skill-name matching, not AI.

## Step 2: roles and isolation (database part only)
- Built: 22 tables with security rules.
- Tested: 10 isolation and role tests on an in-memory Postgres with a stand-in for Supabase logins. Not yet run on real Supabase.
- Missing: sign-in, invites, file storage rules, audit log writing.
- Founder: create a Supabase development project and fill `.env.local`.

## Supabase connection (in progress)
- Founder added keys; the web address and secret key are accepted.
- `npm run db:setup` is ready: creates tables, loads made-up data, checks isolation, rolls back on failure.
- Founder: save the Supabase database certificate as `supabase/ca.crt`. No tables exist yet.

## Local demo (upload, tailor, export, extension, applications, dashboard)
- Built: resume upload and review, add job, AI tailoring with no-invented-facts checks, PDF and DOCX, extension, practice form, applications, CSV, dashboard. Data stored on this computer.
- Tested: automated tests, real AI parse and tailor, and in the browser: tailor, downloads, log applied, upload parse, extension server calls, filling the practice form, dashboard.
- Not yet tested: the extension loaded in real Chrome, and real job sites (form samples in tests are hand-written).
- Not built: sign-in and roles, bulk import, job source pulls, AI matching, contacts, interview prep, team, companies, search, date filters, AI test page.
- Founder: load the extension and try the practice form.

## Candidate accounts, new design, interview prep, admin areas
- Built: candidate register and sign-in; resume upload fills the profile; home with scores; jobs sorted by match; tailoring; applications; interview prep with typed or spoken answers, feedback and a report; separate admin and super admin areas with sign-in from `.env.local`; new green design.
- Separation: every candidate page and action reads the signed-in candidate from the cookie, never from the address bar. Downloads, CSV export and the extension check who owns the data.
- Tested: 39 automated tests, including candidates seeing only their own rows. In the browser: register, upload and auto-fill, home, tailoring, log applied, interview feedback and report, admin overview and candidate detail, super admin overview, and a candidate being refused the admin pages and CSV.
- Not yet tested: the microphone (the test browser has none), the extension with a candidate code in real Chrome.
- Founder: add the admin and super admin email and password to `.env.local`, then restart.

## Automatic job search and apply (student approves)
- Built: drag and drop upload; background search on Adzuna after each resume save and once a day; AI reads job requirements 8 ads at a time; scoring that also finds skills used in resume bullets; tailored resumes for the 5 best matches; Ready to approve list (approve opens the company page and logs it, or skip); "I have this" buttons that raise the match only with skills the student confirms; interview prep tips per company; clearer Settings page for the Chrome helper.
- Tested: 46 automated tests. In the browser with sample jobs: search ran by itself and tailored 4 resumes, approve moved a job to Applied, adding a real skill raised a match from 88 to 100, company tips and questions generated.
- Not yet tested: real Adzuna results (needs the key), the full Approve, fill and submit loop on a real company site.
- Final Submit stays with the student for now; full auto-submit can be revisited later.
- Founder: get a free Adzuna key and fill the three ADZUNA lines in `.env.local`.
