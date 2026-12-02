# Step-by-Step Build Guide

Tick each step off as you go. Steps marked **(you)** need you to sign up for, approve, or click something in your
own accounts. Everything else Claude can do in the code.

---

## Phase 0: Setup ✅ (done)
- [x] Create the project folder `qa-portfolio/` with git
- [x] Set up the Astro 5 + Tailwind site in `qa-portfolio-site/`
- [x] Put all résumé content in one file: `src/data/profile.ts`

## Phase 1: Portfolio content ✅ (first version done)
- [x] Sections: Hero, About, Experience timeline, Case studies, Skills (+ "Currently learning: AI"), Lab preview, Contact, Education
- [x] Dark/light mode and phone-friendly layout
- [ ] **(you)** Review the wording in `profile.ts`. Add real numbers if you have them (e.g. "cut regression time from X h to Y h")
- [ ] **(you)** Optional: a professional photo (`public/photo.jpg`) and a PDF CV (`public/Katrina-Yatco-CV.pdf`)

## Phase 1b: Put it on GitHub and online (free)
Four separate repos, one per project, so each can be pushed and updated on its own:

| Local folder | GitHub repo (public) |
|---|---|
| `qa-portfolio-site/` | `qa-portfolio-site` |
| `playwright-web-tests/` | `playwright-web-tests` |
| `playwright-api-tests/` | `playwright-api-tests` |
| `maestro-mobile-tests/` | `maestro-mobile-tests` |

1. **(you)** On github.com, create the 4 **public** repos (empty, no README). Public repos get unlimited free Actions minutes.
2. Push each one (repeat per folder):
   ```bash
   cd qa-portfolio-site
   git remote add origin https://github.com/<your-username>/qa-portfolio-site.git
   git push -u origin main
   ```
3. **(you)** Create a free **Cloudflare** account → *Workers & Pages* → *Create* → *Import a repository* → pick `qa-portfolio-site`
4. Settings: Worker name `portfolio` (must match `name` in `wrangler.jsonc`), build command `npm run build`,
   deploy command `npx wrangler deploy`. The output folder and Node version come from `wrangler.jsonc` and `.node-version`.
5. Deploy. The site is live at `https://portfolio.katrinayatco.workers.dev` (Worker `portfolio`, account subdomain
   `katrinayatco`; both renamed from the defaults), and every `git push` redeploys it.

## Phase 2: Test suites ✅ (done: `playwright-web-tests`, `playwright-api-tests`, `maestro-mobile-tests`)
- [x] Each suite is its own git repo (own package.json, config, Dockerfile, docker-compose, README)
- [x] Playwright (TypeScript) with code-first specs + BDD features, tags `@smoke` / `@regression`
- [x] Web: 17 tests on Toolshop (Page Object Model, API-login fixture, UI ↔ API checks)
- [x] API: 24 tests (auth, products, carts, invoices, zod contract schemas, negative cases)
- [x] "Inject a bug" via network interception (`INJECT_BUG=true`): 3 defects cause 6 expected failures
- [x] Found a real defect: hosted checkout intermittently rejects valid addresses with 422 (tracked as a known issue)
- [x] Maestro: 4 flows + 2 subflows for My Demo App (syntax-checked; **not yet run on an emulator**)
- [x] BDD: Gherkin feature files (web + API, 24 scenarios) converted to Playwright specs with playwright-bdd
- [x] Docker: `Dockerfile` + `docker-compose.yml` in each Playwright repo (smoke verified in containers)
- [ ] **(you)** Install Android Studio (free), create an emulator, then run `npm run test:mobile` once to confirm the flows
- [ ] Optional: self-host Toolshop with Docker (`TARGET=local`), moved to Phase 3

## Phase 3: Run the tests in GitHub Actions
Each test repo has its own `.github/workflows/tests.yml` (push, pull request, nightly, manual "Run workflow").
- [x] Web + API: same Docker container as local, tag filter, "inject bug" (web), run-page summary, artifacts
- [x] `summary.json` per run (machine-readable result for the Lab), plus a `run_id` input so the Lab can find its run
- [x] Latest main/nightly report published to GitHub Pages (`https://kyatco.github.io/<repo>/`)
- [x] Mobile: Android emulator (KVM, cached snapshot) + Maestro, JUnit + screenshots as artifacts
- [x] Web switched to SauceDemo (Toolshop's site blocks CI IPs with a bot check); CI scripts emit failures as annotations
- [x] Lab: "AI Agent · Playwright MCP" placeholder card (planned)
- [ ] **(you)** In playwright-web-tests and playwright-api-tests: Settings → Pages → Source: **GitHub Actions**
- [ ] **(you)** Push the 3 test repos and watch the first runs (Actions tab)
- [ ] Fix anything the first mobile run finds (first time the flows run on a real emulator)
- [ ] Later (Phase 4): per-run reports in Cloudflare R2 for Lab runs

## Phase 4: The interactive Lab
> To change how often visitors can run a suite (cooldown, default 1 hour), see **README → Changing the cooldown**:
> one number, `COOLDOWN_SECONDS`, in `wrangler.jsonc`.

- [ ] `lab-api/`: a Cloudflare Worker with `/api/run`, `/api/status/:id`, `/api/progress`
- [ ] **(you)** Create a GitHub fine-grained token (actions:write on this repo only) → Worker secret
- [ ] **(you)** Create a Cloudflare **Turnstile** widget (free) → site key + secret key
- [ ] Lab UI: suite picker, Run button, live progress, "Open report"
- [ ] Rate limiting and per-suite concurrency limits

## Phase 5+: Polish and AI
- [ ] Combined Allure report, recent-runs table, code viewer
- [ ] AI features from `AI-LEARNING-PLAN.md` ("Explain this failure", AI eval suite)

---

## Run the site locally
```bash
cd qa-portfolio-site
npm install
npm run dev
```
Then open http://localhost:4321

> Note: the site uses Astro 5 because your Node version (22.13) is too old for the newest Astro.
> To upgrade later, install Node 22 LTS (latest) or 24 from nodejs.org.
