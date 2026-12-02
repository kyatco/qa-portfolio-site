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
