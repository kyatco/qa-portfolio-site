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
- [docs/AI-LEARNING-PLAN.md](docs/AI-LEARNING-PLAN.md): 12-week AI-in-QA learning plan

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
| `GET /api/lab` | Is any test run queued or running in any suite repo? |
| `POST /api/run` | Turnstile check → 10-min per-visitor cooldown → **one run at a time** check → starts the suite's GitHub workflow |
| `GET /api/status` | Live steps and log tail of a Lab run; when finished, its result (from the run's `lab-summary` annotation) and a link to that run's report |

**One run at a time:** before starting a run, all three test repos are checked for queued or in-progress runs (Lab,
push, or nightly). If one exists, the request is refused and every Run button is disabled until it finishes.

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
