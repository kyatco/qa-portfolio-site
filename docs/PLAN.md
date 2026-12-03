# QA Portfolio + Live Automation Lab — Project Plan

**Owner:** Katrina Yatco — Lead Automation Engineer (10+ years)
**Goal:** A personal portfolio site with an interactive **Automation Lab** where visitors pick a test suite
(Web / API / Mobile), click **Run**, watch it progress, and open the report when it finishes.
**Rule:** Free tiers only — no paid plans.

---

## 1. The main constraint (and how we get around it)

Vercel and Cloudflare free tiers **can't run real browsers or Android emulators** in their serverless functions.
They have short timeouts, small bundle limits, and no KVM. Docker isn't available there either.

**Fix:** split the work in two.

| Layer | Free service | What it does |
|---|---|---|
| Portfolio UI | **Cloudflare Pages** (or Vercel Hobby) | Static site: résumé content + Automation Lab UI |
| Control API | **Cloudflare Workers** + **KV** (free) | Receives "Run" clicks, checks bot protection and rate limits, triggers runs, reports status |
| Test execution | **GitHub Actions** (unlimited minutes on a **public** repo) | Runs Playwright inside Docker and Maestro on an Android emulator |
| Report hosting | **Cloudflare R2** (10 GB free, no egress fees) or **GitHub Pages** | Stores each run's HTML report, video, and screenshots |
| Bot protection | **Cloudflare Turnstile** (free) | Stops scripts from spamming the Run button |

> The test repo must be **public** for unlimited free Actions minutes. That's fine, and good for a portfolio:
> recruiters can read your framework code.

---

## 2. Architecture

```
Visitor ──► Cloudflare Pages (Astro site)
              │  click "Run Web Suite"  (+ Turnstile token)
              ▼
         Cloudflare Worker  /api/run
              │  • verify Turnstile
              │  • rate-limit per IP (KV)   e.g. 3 runs/hour, 1 active run globally per suite
              │  • POST GitHub API → workflow_dispatch (suite=web|api|mobile, runId)
              ▼
         GitHub Actions
              ├─ web:    docker run mcr.microsoft.com/playwright  → npx playwright test --project=web
              ├─ api:    docker run  (same image)                 → npx playwright test --project=api
              └─ mobile: android-emulator-runner (KVM) + Maestro  → maestro test flows/
              │  each step POSTs progress → Worker /api/progress (shared secret)
              │  on finish: upload report → R2  /runs/<runId>/index.html
              ▼
Visitor's browser polls /api/status/<runId> every 3–5 s
   → shows step-by-step progress / live log tail
   → when done: "View Report" (iframe or new tab), plus pass/fail summary, duration, video
```

**Why poll instead of WebSockets?** Polling is simple, free, and good enough for runs that take 1–10 minutes.
A Durable Object/WebSocket upgrade can come later.

---

## 3. Expected run times (be upfront with visitors)

| Suite | Cold run time | Notes |
|---|---|---|
| API (Playwright `request`) | ~40–70 s | Most of that is runner startup and image pull |
| Web (Playwright, Chromium) | ~1.5–3 min | Docker image is cached between runs |
| Mobile (Maestro + Android emulator) | ~6–10 min | Emulator boot is the slow part; use an AVD snapshot cache |

**UX trick:** next to each Run button, show **"Latest nightly report"** that opens instantly.
A scheduled workflow runs all suites every night. Visitors get a report right away, and a live run if they
want to wait.

---

## 4. What the tests run against

### ✅ Chosen demo apps (free, checked online Dec 2026)

| Suite | Demo app | URL | Why |
|---|---|---|---|
| **Web** | **SauceDemo** (Sauce Labs) | https://www.saucedemo.com | Static practice store: login, sorting, cart, checkout. No shared backend and no bot check on CI IPs. Built-in `problem_user` powers "inject a bug". *(Switched from Toolshop on 2026-12-02: Toolshop's site serves a Cloudflare bot check to GitHub runners.)* |
| **API** | **Toolshop REST API** (same app) | https://api.practicesoftwaretesting.com, with Swagger at `/api/documentation` | Full Swagger docs, bearer-token auth, CRUD on products/carts/invoices/users. Lets API tests seed data that the web tests then check |
| **"Inject a bug" toggle** | **Toolshop – with bugs** | https://with-bugs.practicesoftwaretesting.com (+ `api-with-bugs…`) | An official buggy copy of the same app. Switching the base URL gives real, intended failures |
| **Mobile** | **Sauce Labs My Demo App (Android)** | GitHub release `v2.3.0` (Sep 2026): `mda-2.3.0-27.apk` | Native Android: login, catalog, product detail, cart, checkout, QR scanner. CI downloads the APK from the GitHub release |
| Mobile backup | Wikipedia app (Maestro samples) | `maestro download-samples` | Maestro's own sample APK and flows |
| Backups | SauceDemo (web), Restful-Booker / ReqRes (API) | saucedemo.com, restful-booker.herokuapp.com | If Toolshop is down |

**Use Docker to run Toolshop yourself in CI (optional, good showcase).** The Toolshop repo
(`testsmith-io/practice-software-testing`) includes `docker-compose.yml` files. A GitHub Actions run can start a
private copy of Toolshop with `docker compose up` and test against it. That means:
- no load on the public site
- no shared-database clashes (the public database is shared by everyone, so never put real personal data there)
- a strong Docker story for the portfolio

Visitor runs use the self-hosted copy. The public URL is the fallback.

**Domain:** the free `katrina-yatco.pages.dev` (or similar) on Cloudflare Pages. A custom domain is optional and can be added later.

> Licensing note: Sauce Labs' repo has no explicit license. Download the APK in CI from their release instead of
> committing it to your repo. Toolshop has a LICENSE file in its repo; check it before copying any code.

### Later: your own demo app (Phase 5, optional)

Don't point visitor-triggered runs at real company systems, and don't hammer third-party sites.

**Recommended: build your own small "System Under Test" (SUT).** This shows end-to-end ownership:
- **Demo web app**: a small fintech-style app (login, accounts, transfer funds, transaction history). Host it on Cloudflare Pages.
- **Demo REST API**: a Cloudflare Worker with `/auth`, `/accounts`, `/transfers`, plus validation errors and edge cases. Host it on Workers + D1 (free).
- **Demo Android app**: a simple APK (Expo/React Native or Flutter) using the same API, built once in CI and stored as a release asset.

**Fallback / phase 1:** public practice targets such as saucedemo.com (web), restful-booker (API), and the
open-source Sauce Labs *my-demo-app-android* APK (mobile). Swap to your own SUT later.

This mirrors your real work: fintech flows, API contract tests, WireMock-style mocking, and web/mobile
end-to-end coverage.

---

## 5. Test suites to showcase

### Web — Playwright + TypeScript
- Page Object Model + fixtures, data-driven tests, tagging (`@smoke`, `@regression`)
- Optional BDD layer (playwright-bdd) to reflect your iRely framework experience
- Visual comparison (`toHaveScreenshot`), accessibility check (`@axe-core/playwright`)
- Trace + video on failure, HTML report

### API — Playwright `request`
- CRUD + auth token flow, negative tests, schema validation (zod/ajv)
- Contract tests between the demo app and API
- Mocking dependent services (Playwright `route` or a WireMock container in Docker Compose, a nice nod to your current role)
- A Python utility for test-data generation (shows your Python skills)

### Mobile — Maestro (native Android)
- YAML flows: login → view balance → transfer → verify history
- `maestro test --format junit` + screenshots + `maestro record` video
- An end-to-end flow where the **API seeds data and Maestro verifies it in the app** (your cross-layer story)

### Visitor choices in the Lab
- Pick a suite (Web / API / Mobile / All)
- Pick a tag (Smoke ~5 tests / Full regression)
- Optional: **"Break it on purpose"** toggle, which runs with a bug flag so visitors see a real failure, trace, and screenshot. Great for demos.

Visitors only choose from **preset options**. They never send code, so there's no arbitrary execution.

---

## 6. Docker

```
# (superseded: each test project now has its own Dockerfile + root docker-compose.yml)
docker/
  playwright.Dockerfile     FROM mcr.microsoft.com/playwright:v1.x-jammy  (web + api)
  docker-compose.yml        services: tests, wiremock, (optional) local SUT
  android.Dockerfile        optional – see note
```
- **Web/API:** fully Dockerized. The same `docker compose run tests --project=web` command works on your laptop and in CI. That's the "works anywhere" story.
- **Mobile:** an Android emulator inside Docker needs KVM. GitHub's Ubuntu runners now expose KVM, so either:
  - **A (recommended, reliable):** `reactivecircus/android-emulator-runner` directly on the runner, Maestro installed by script
  - **B (show-off):** `budtmo/docker-android` container with `--device /dev/kvm`, Maestro connects via adb

  Start with A and add B as a stretch goal.

---

## 7. Reports

| Suite | Native output | Shown in portfolio |
|---|---|---|
| Web / API | Playwright HTML report (+ traces, videos) | Embedded iframe from R2 |
| Mobile | Maestro JUnit XML + screenshots + mp4 | Custom summary page generated in CI from JUnit (small Node script) |
| All | — | Optional **Allure** report combining all three (allure-playwright + JUnit import) |

The Worker stores per-run metadata in KV (`status`, `passed`, `failed`, `duration`, `reportUrl`, `createdAt`).
A **"Recent runs"** table on the Lab page shows visitor activity as social proof.
Old reports are deleted after 7 days (R2 lifecycle rule) so storage stays under the free limit.

---

## 8. Abuse and cost protection (important, since it's public)

- **Suites in parallel, one run per suite (decided 2026-12-02, revised same day).** Before dispatching, the Lab Worker
  checks that suite's repo for a queued or in-progress run (Lab, push, or nightly). If one exists it refuses (HTTP 409)
  and only that suite's Run button is disabled. No queueing. Visitors can cancel their own Lab runs (by run ID).

- Turnstile on every Run click
- KV rate limit: max 3 runs per IP per hour and a daily global cap (e.g. 50 runs)
- GitHub Actions `concurrency: group: lab-${{ inputs.suite }}` so only one run per suite at a time; extra clicks queue or get a "busy, view the latest report" message
- Fine-grained GitHub token with **only** `actions:write` on the one test repo, stored as a Worker secret
- Progress callback endpoint protected by an HMAC shared secret
- Job `timeout-minutes` (web 10, api 5, mobile 20)

---

## 9. Portfolio content (from your résumé)

**Pages/sections**
1. **Hero**: "Katrina Yatco — Lead Automation Engineer", 10+ yrs, fintech · ERP · banking · government. Buttons: *Try my Automation Lab*, *Download CV*, LinkedIn.
2. **About / Summary**: your professional summary.
3. **Experience timeline**
   - Quality Engineer — Encora / Coforge (Oct 2025 – Present): fintech APIs, WireMock, Python utilities, contract/integration/E2E, Maestro mobile E2E
   - Lead Automation Engineer — iRely Philippines (Sep 2018 – Sep 2025): QA Lead → Automation; led the TestComplete → Playwright migration; Playwright + Appium BDD framework; Docker + Azure DevOps CI/CD; mentoring
   - Automation QA Tester — Pointwest (Feb 2012 – Sep 2018): Selenium (Java), TestComplete, Postman/SOAP UI, banking/fraud/retail/government projects, team lead
4. **Highlights / case studies** (2–3 cards, each problem → approach → impact)
   - Migrating TestComplete → Playwright
   - Web ↔ Android cross-platform E2E (Playwright + Appium)
   - Service virtualization with WireMock for fintech
5. **Skills matrix**, grouped: Automation (Playwright, Appium, Maestro, Selenium, TestComplete) · Languages (TS, JS, Python, Java) · API (REST, Postman, SOAP UI, WireMock) · DevOps (Docker, Azure DevOps, GitHub Actions) · Data (MySQL, Oracle) · Tools (JIRA, Confluence, TFS, HP QC)
6. **Automation Lab** (the interactive pane, below)
7. **Education**: BS Electronics & Communication Engineering, Universidad de Manila
8. **Contact**: email + LinkedIn (consider leaving the phone number off the public site)

Ideas to add later if you have the numbers: metrics such as "% regression time saved after the Playwright
migration" or "# engineers mentored". Recruiters love numbers.

### Automation Lab UI (wireframe)
```
┌────────────── Automation Lab ──────────────────────────────┐
│ [ Web ] [ API ] [ Mobile ] [ All ]     Tag: (•) Smoke ( ) Full│
│ [ ] Inject a bug (see a failure)                             │
│ [ Turnstile ]           [ ▶ Run tests ]   Latest nightly ↗   │
├──────────────────────────────────────────────────────────────┤
│ ● Queued → ● Starting container → ● Running (12/18) → ○ Done │
│ ┌ live log ────────────────────────────────────────────────┐ │
│ │ ✓ login.spec.ts › valid user can log in (1.2s)           │ │
│ │ ✓ transfer.spec.ts › transfer updates balance (2.4s)     │ │
│ └──────────────────────────────────────────────────────────┘ │
│ Result: 17 passed · 1 failed · 2m 14s   [ Open report ]      │
│ [ code viewer: show the spec that just ran (from GitHub) ]   │
└──────────────────────────────────────────────────────────────┘
```

---

## 10. Tech stack

| Concern | Choice | Why |
|---|---|---|
| Site | **Astro** + Tailwind (React islands for the Lab) | Fast static content, interactive only where needed, free on CF Pages |
| API | Cloudflare Worker (Hono) | Free 100k req/day, KV/R2 bindings |
| Tests | Playwright (TS), Maestro (YAML), Python helpers | Matches your résumé |
| CI | GitHub Actions | Free on a public repo, has KVM for Android |
| Storage | R2 (reports), KV (run state) | Free tiers |

---

## 11. Repositories (one per project)

Four separate GitHub repos, so each technology can be updated, pushed, or replaced independently:

```
qa-portfolio-site/        Astro site + Lab UI (Cloudflare Pages); later also lab-api/ (Worker) and docs/
playwright-web-tests/     features/ (Gherkin), steps/, specs/, pages/, support/, Dockerfile, .github/workflows/
playwright-api-tests/     features/, steps/, specs/, src/ (client + zod schemas), Dockerfile, .github/workflows/
maestro-mobile-tests/     flows/, scripts/get-apk.sh, .github/workflows/ (Android emulator job)
```

- Each test repo owns a `lab-run.yml` (workflow_dispatch: tag, runId, injectBug) and a `nightly.yml`.
- The Lab Worker (in qa-portfolio-site) picks the repo by suite (`web` → playwright-web-tests, etc.) and calls
  that repo's `workflow_dispatch`. One fine-grained GitHub token scoped to the 3 test repos (actions:write).
- All test repos must be **public** for unlimited free Actions minutes.

---

## 12. Phased roadmap

| Phase | Deliverable | Est. |
|---|---|---|
| **0. Setup** | Repo, Astro skeleton, CF Pages deploy, domain (free `*.pages.dev`) | 0.5 day |
| **1. Portfolio content** | Hero, experience timeline, skills, case studies, contact, responsive + dark mode | 2–3 days |
| **2. Test suites (local)** | Playwright web + API against practice targets, Maestro flows on local emulator, Docker compose working locally | 3–4 days |
| **3. CI execution** | `lab-run.yml` running each suite in GitHub Actions, reports uploaded to R2, nightly workflow | 2–3 days |
| **4. Lab API + UI** | Worker (run/status/progress), Turnstile, rate limiting, Lab pane with progress + report viewer | 3–4 days |
| **5. Own SUT** | Demo fintech web app + API + Android APK, tests repointed, "inject bug" flag | 4–6 days |
| **6. Polish** | Allure combined report, recent-runs table, code viewer, SEO, analytics (CF Web Analytics, free) | 2 days |
| **7. AI in QA** | "Explain this failure" (Workers AI), Toolshop Assistant + AI eval suite, AI case studies (see §13 and `AI-LEARNING-PLAN.md`) | built alongside the 13-week learning plan |

**MVP = Phases 0–4** (portfolio + live Web/API/Mobile runs against practice targets).

---

## 13. AI in QA (portfolio additions)

Built step by step while following [`AI-LEARNING-PLAN.md`](AI-LEARNING-PLAN.md). Each item goes live only once it's built.

| Addition | Where on the site | Learning phase |
|---|---|---|
| **"AI in QA" skills group** (prompting, Playwright MCP/agents, LLM evals, red-teaming) | Skills matrix | added one by one as you learn them |
| **"Explain this failure" button**: Cloudflare Workers AI summarizes the failed test's error and steps into likely cause + next step | Automation Lab, after each run | Phase 4 |
| **AI / LLM Evaluation suite**: a 4th Lab suite testing a small "Toolshop Assistant" chatbot (promptfoo + DeepEval: accuracy, hallucination, prompt injection) | Automation Lab tab "AI" | Phase 5 |
| **Toolshop Assistant** demo chatbot (Workers AI + Toolshop product data, mini RAG) | `ai-assistant/` (a Worker) | Phase 5 |
| **Case studies / blog posts**: prompt patterns for QA, AI pair-programming review, self-healing tests with Playwright agents | "Writing" / "AI Lab" section | Phases 1–3 |

Repo additions:
```
ai-assistant/             Worker: /chat endpoint (Workers AI + product data)
lab-api/       + /api/explain/<runId>   failure summary via Workers AI
ai-evals/                 promptfooconfig.yaml, red-team config, deepeval (Python)
.github/workflows/lab-run.yml  + suite=ai
```

Cost guard: Workers AI has a free daily allowance. Cache each run's explanation in KV so it's generated only once,
and include the AI suite in the same rate limits as the other suites.

---

## 14. Decisions to confirm before we start

1. **Hosting:** Cloudflare (Pages + Workers + R2 + KV in one place, recommended) or Vercel for the site?
2. ~~Test target~~ → **Decided:** Toolshop (web + API, plus the with-bugs copy) and Sauce Labs My Demo App (Android). Own app is optional later.
3. **Existing scripts:** do you have Playwright/Maestro scripts to bring in, or should we write new showcase suites?
4. ~~Domain~~ → **Decided:** free `*.pages.dev` subdomain.
5. **Public contact info:** show email + LinkedIn only (recommended), or the phone number too?
