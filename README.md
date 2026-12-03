# Portfolio Site

Katrina Yatco's portfolio: Astro 5 + Tailwind CSS 4, a static site hosted on Cloudflare Pages.

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # → dist/
```

| What | Where |
|---|---|
| All résumé content (summary, jobs, case studies, skills, Lab suites) | `src/data/profile.ts` |
| Page sections | `src/components/*.astro` |
| Theme colors, shared styles | `src/styles/global.css` |
| Automation Lab UI (Run buttons, live status) | `src/components/LabPreview.astro` |
| Automation Lab API (`/api/lab`, `/api/run`, `/api/status`) | `worker/index.ts` |

**Cloudflare (Workers) settings:** build command `npm run build`, deploy command `npx wrangler deploy`. The output
folder (`dist/`) is set in `wrangler.jsonc`, and the Node version (22) in `.node-version`.

> Uses Astro 5 because the local Node (22.13) is below what Astro 7 requires. To upgrade later, install a newer
> Node and run `npx @astrojs/upgrade`.

## Docs

- [docs/GUIDE.md](docs/GUIDE.md): step-by-step build guide and progress
- [docs/PLAN.md](docs/PLAN.md): architecture and roadmap
- [docs/AI-LEARNING-PLAN.md](docs/AI-LEARNING-PLAN.md): 13-week AI-in-QA learning plan (incl. Playwright MCP vs CLI + skills)

## Related repositories

The Automation Lab runs suites that live in their own repositories, so each can be updated independently:

| Repo | Tech |
|---|---|
| **playwright-web-tests** | Playwright, TypeScript, Page Object Model, playwright-bdd |
| **playwright-api-tests** | Playwright `request`, zod contract schemas, playwright-bdd |
| **maestro-mobile-tests** | Maestro (native Android) |

## Automation Lab (live test runs)

The same Cloudflare Worker serves the site and a small API under `/api/*` (`worker/index.ts`):

| Endpoint | What it does |
|---|---|
| `GET /api/lab` | Which suites have a queued or running run right now? |
| `POST /api/run` | Turnstile check → **one run per suite** check → cooldown since the suite's latest GitHub run (default 1 hour) → starts the suite's GitHub workflow |
| `POST /api/cancel` | Cancels a Lab run, identified by its random run ID (push and nightly runs can't be cancelled) |
| `GET /api/status` | Live steps and log tail of a Lab run; when finished, its result (from the run's `lab-summary` annotation) and a link to that run's report |

**Parallel suites, one run per suite:** Web, API, and Mobile can run at the same time, but each suite runs one at a
time (no queueing). Before starting a run, that suite's repo is checked for queued or in-progress runs (Lab, push, or
nightly); if one exists, the request is refused and only that suite's Run button is disabled. Each card shows its
own live steps, log tail, **Cancel run** button, and result.

### ⏱ Changing the cooldown

Each suite can run **once per cooldown period** (default **1 hour**), counted from that suite's **latest GitHub run**
(a Lab run, a push, or the nightly run). It's the same for every visitor, and starting Web doesn't block API or Mobile.
The value lives in one place, **`wrangler.jsonc`**:

```jsonc
"vars": {
  "COOLDOWN_SECONDS": "3600"   // 600 = 10 min, 1800 = 30 min, 3600 = 1 hour, 7200 = 2 hours, 0 = off
}
```

1. Edit the number (in seconds) in `wrangler.jsonc`
2. Commit and push. Cloudflare redeploys in about a minute, and the new cooldown applies from then on

The visitor's message updates automatically ("You can start one web run per hour.", "…per 30 minutes.", and so on), and
each card shows one live countdown line ("⏳ One Web run per hour · next run in 59:42") until that suite's Run button re-enables.

> - Don't change it in the Cloudflare dashboard: the value in `wrangler.jsonc` overwrites it on every deploy.
> - Local development uses `COOLDOWN_SECONDS=0` from `.dev.vars` so you can test repeatedly.
> - The cooldown is read from GitHub's run history (`/api/lab` → `cooldowns`), so every visitor sees the same
>   countdown, and it can't be bypassed by switching browsers or networks.

### Local development

```bash
cp .dev.vars.example .dev.vars   # then add your GITHUB_TOKEN
npm run lab:dev                  # astro build + wrangler dev → http://localhost:8787
```

Set `LAB_MOCK=1` in `.dev.vars` to simulate runs (steps, live log, pass/fail result) without GitHub, for UI work.

### Production secrets (Cloudflare dashboard → the Worker → Settings → Variables and Secrets)

| Name | Type | Value |
|---|---|---|
| `GITHUB_TOKEN` | Secret | Fine-grained token: the 3 test repos, **Actions: Read and write** only |
| `TURNSTILE_SECRET` | Secret | Turnstile widget secret key |
| `PUBLIC_TURNSTILE_SITE_KEY` | Build variable (optional) | Overrides the public site key committed in `LabPreview.astro`; localhost always uses the test key |

Without `GITHUB_TOKEN` the site still works; the Lab shows "Live runs are being set up" with the Run buttons disabled.
