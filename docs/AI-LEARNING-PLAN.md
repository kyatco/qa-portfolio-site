# AI in QA — 13-Week Learning Plan

**For:** Katrina Yatco, a Lead Automation Engineer with no AI experience yet
**Time:** about 5–7 hours a week (weeknights plus one weekend block)
**Cost:** free. Use free courses, local models (Ollama), and free API tiers (Google Gemini, Cloudflare Workers AI, Groq).
**Rule:** each phase ends with something you **build and add to the portfolio**. Add a skill to your CV only after you have built something that proves it.

---

## The two halves of "AI in QA"

| | What it means | Why employers care |
|---|---|---|
| **A. AI for testing** | Using AI to write, maintain, fix, and analyze tests | Faster automation, less maintenance |
| **B. Testing AI** | Testing apps that *contain* AI (chatbots, RAG, agents) | A new, fast-growing skill area; few QA engineers can do it yet |

Most people learn only A. Knowing **both** sets you apart.

---

## Phase 1: Foundations (Weeks 1–2)

**Learn**
- What an LLM is: tokens, context window, temperature, why it hallucinates and gives different answers each run
- Prompt engineering basics: role, context, examples (few-shot), output format (JSON), step-by-step instructions
- Key terms: embeddings, **RAG** (retrieval-augmented generation), **agents**, tool calling, **MCP** (Model Context Protocol)

**Free resources**
- Anthropic Academy / Anthropic's prompt engineering tutorial (free)
- DeepLearning.AI short courses: *ChatGPT Prompt Engineering for Developers*, *AI for Everyone* (free to audit)
- Google's free *Prompting Essentials* / Gemini docs

**Practice (QA-flavored)**
- Use a chat AI to turn a SauceDemo or Toolshop user story into test cases, then **review them like a QA lead**. What did it miss? What did it make up?
- Generate boundary-value and equivalence-class test data for the checkout form
- Install **Ollama** and run a small local model (e.g. Llama / Qwen) on your Mac, so you can practice for free with no limits

**Portfolio output:** a blog/notes page called *"Prompt patterns I use as a QA engineer"* with 5 prompts, each showing the result before and after you improved it.

---

## Phase 2: AI as your coding partner (Weeks 3–4)

**Learn**
- AI coding assistants: **GitHub Copilot** (free tier), **Claude Code**, Cursor
- How to give the AI context: page objects, existing patterns, coding conventions (e.g. a `CLAUDE.md` / `copilot-instructions.md` file in the repo)
- How to review AI-written test code: weak assertions, hard-coded waits, flaky locators, tests that always pass

**Practice**
- Extend your SauceDemo web suite (`playwright-web-tests`) **with** an AI assistant, on a local branch. Keep a log of what it did well and where you had to correct it.
- Ask it to refactor a spec into Page Object Model and to add API-based test-data setup
- Generate Maestro YAML flows for My Demo App from a written description

**Portfolio output:** a case study, *"Building a Playwright framework with an AI pair-programmer: what worked and what I had to fix."* Hiring managers like seeing you **review** AI output critically.

---

## Phase 3: Playwright + AI agents: MCP, CLI + skills, Test Agents (Weeks 5–7)

There are three ways an AI agent can drive Playwright today. You'll try all three **on your own suites**, run them on
the same task, and measure the difference.

| | **Playwright MCP** | **Playwright CLI + skills** | **Playwright Test Agents** |
|---|---|---|---|
| What it is | An MCP server (`@playwright/mcp`) that gives the agent ~70 browser tools (`browser_navigate`, `browser_snapshot`, `browser_click`…) | A command-line tool (`@playwright/cli`, binary `playwright-cli`) plus a **skill** file that teaches the agent its commands | Planner, Generator, and Healer agent definitions added to a Playwright project |
| How the agent uses it | Calls tools; each reply includes the page's accessibility snapshot | Runs shell commands (`playwright-cli open`, `snapshot`, `click e15`); the skill loads only when needed | Agents explore the app, write a Markdown plan, generate specs, and fix failing ones |
| Token cost | Higher: tool schemas and snapshots sit in the context | Lower: short command output, skill loaded on demand | Depends on the loop underneath |
| Best for (Microsoft's guidance) | Exploratory automation, self-healing, long autonomous loops | Coding agents working in a real codebase (like your test repos) | Turning a plan into real `*.spec.ts` files, and repairing them |

### Ground rules: local only
- Work on a **local branch** (`git switch -c ai/<topic>`) in your local checkout. **Never push AI-generated changes**
  until you've reviewed the diff and the full suite passes locally (`npm test`, or Docker).
- Point agents at the demo sites (SauceDemo, Toolshop) or local services only. No real accounts, no secrets in
  prompts, and no tokens pasted into the chat.
- Keep a log in `ai-notes.md` (local, not committed): prompt, what the agent did, what you corrected, tokens and time.
- Undo anything with `git restore .` / `git switch main && git branch -D ai/<topic>`.

### Week 5: Playwright MCP (the agent drives a browser through tools)

**Set up** (check the current docs first: playwright.dev/mcp)
```bash
claude mcp add playwright -- npx @playwright/mcp@latest
```
Useful options (set in the MCP config): headless mode, browser choice, and capability groups (`--caps=testing` adds
`browser_verify_*` and `browser_generate_locator`; `--caps=devtools` adds tracing, video, and recording; `--caps=network`
adds request mocking).

**Practice in `playwright-web-tests`**
1. **Explore, don't code.** "Open SauceDemo, sign in as `problem_user`, and list everything that looks broken." Compare
   the agent's findings with your own exploratory notes.
2. **Coverage gaps.** Give it `specs/` and `features/`, ask which user flows have **no** test, and check its claims.
3. **Locators.** Use `browser_generate_locator` on 5 elements and compare them with your Page Objects in `pages/`.
4. **One new test.** Ask for one spec that **follows your Page Object pattern**. Review it for weak assertions, hard
   waits, and duplicated selectors, then run the whole suite locally.
5. **Evidence.** Turn on devtools caps and have it record a trace and video of the checkout. Open the trace with
   `npx playwright show-trace`.

### Week 6: Playwright CLI + skills (the agent runs commands)

**Set up**
```bash
npm install -g @playwright/cli@latest
```
```bash
cd playwright-web-tests && playwright-cli install --skills
```
That writes the skill to `.claude/skills/playwright-cli/` (use `-g` to install it for every project). Read its
`SKILL.md` first: it's plain Markdown, and understanding it is the "skills" part of the lesson.

**Learn the commands yourself before the agent uses them**
```bash
playwright-cli open https://www.saucedemo.com --headed
playwright-cli snapshot            # element refs like e15
playwright-cli fill e8 standard_user
playwright-cli click e15
playwright-cli recording-start     # your actions are printed as Playwright code
playwright-cli generate-locator e21
playwright-cli video-start demo.webm --size=1280x720
playwright-cli video-chapter "Checkout"
playwright-cli video-stop
playwright-cli tracing-start / tracing-stop
playwright-cli -s=checkout open https://www.saucedemo.com   # named session, keeps its state
```

**Practice**
1. **Same task as week 5, task 4** (one new spec in your POM style), but with CLI + skills instead of MCP. Fill in the
   scorecard below.
2. **Recording → test.** Use `recording-start`, click through a flow yourself, then ask the agent to turn the recorded
   code into a proper spec that uses your Page Objects and BDD steps.
3. **Debugging.** Break a test on purpose (`npm run test:bug`), run it with `npx playwright test --debug=cli`, and let
   the agent step through it (`pause-at`, `step-over`) to find the cause.
4. **A demo video for the portfolio.** Record the checkout with `video-start` and chapters. This is a 30-second clip
   for the Lab card or LinkedIn.
5. **Your own skill.** Write a small skill in `.claude/skills/` for your repo's conventions, such as "new web test":
   where Page Objects live, how BDD steps are named, which tags to use, and that `npm test` must pass. Ask for a new
   test with and without it, and compare.

### Week 7: Test Agents, healing, and mobile AI

- **Playwright Test Agents.** Set them up with `npx playwright init-agents --loop=claude` (check the docs for the
  current flags), then:
  - point the **Planner** at SauceDemo and compare its plan with your features
  - let the **Generator** write 2 tests from the plan, and review them
  - break a locator on purpose, let the **Healer** fix it, and judge the fix. Did it fix the test, or hide a real bug?
- **Maestro AI commands.** Write one flow with an AI assertion (e.g. `assertWithAI`: "the cart shows 2 items").
  Check the current docs for whether it needs a Maestro Cloud key.
- **Limits.** Discuss cost, unpredictability, and why a person still reviews every healed or generated test.

### Scorecard (MCP vs CLI + skills, same task)

| Measure | MCP | CLI + skills |
|---|---|---|
| Tokens used (Claude Code `/cost` or usage) | | |
| Time to a passing test | | |
| Followed your Page Objects / BDD style? | | |
| Locator quality (role/text vs CSS chains) | | |
| Corrections you had to make | | |
| Would you merge it as is? | | |

**Portfolio output**
- A write-up, *"Playwright MCP vs Playwright CLI + skills: the same task, measured"*, with the scorecard and what you'd
  use when.
- The demo video recorded with `playwright-cli`.
- A short *"Self-healing tests: a demo and an honest review"* section from week 7.

---

## Phase 4: AI in the CI pipeline (Weeks 8–9)

**Learn**
- Calling an LLM API from code (Node/TypeScript or Python): requests, JSON output, keeping API keys secret
- Free options: **Cloudflare Workers AI** (free daily allowance, and it fits the portfolio stack), Gemini free tier, Groq free tier
- Use cases: failure triage, flaky-test grouping, writing release notes from test results

**Practice (built straight into the portfolio Lab)**
- **"Explain this failure" button:** after a run, a Cloudflare Worker sends the failed test's error, stack trace, and step log to Workers AI. It returns a plain-English summary: likely cause (product bug, test bug, or environment), the evidence, and a suggested next step.
- A GitHub Actions step that posts an AI summary of the nightly run

**Portfolio output:** a live feature visitors can click. Turn on *"Inject a bug"*, run the suite, then click *"Explain this failure"*.

---

## Phase 5: Testing AI applications (Weeks 10–12)

This is the most valuable phase for your career.

**Learn**
- Why AI apps are hard to test: answers aren't the same every time, so you can't simply check for "exactly this text"
- **Evaluation ("evals")**: checking answers against rules and scores instead of exact matches
  - Deterministic checks: contains / doesn't contain, JSON schema, length, response time
  - **LLM-as-judge**: one model grades another model's answers (relevance, correctness, tone)
  - RAG metrics: faithfulness (does the answer stick to the source?), answer relevance, context precision
- **Tools (all free and open source):**
  - **promptfoo**: YAML-based evals, plus a red-teaming mode
  - **DeepEval**: Python, works like pytest for LLMs
  - **Ragas**: metrics for RAG apps
- **Security / red-teaming**: OWASP Top 10 for LLM Applications (prompt injection, data leakage, jailbreaks)
- Non-functional checks: latency, token cost, rate limits

**Practice: build a small AI app to test (free)**
- **"Toolshop Assistant"**: a small chatbot on Cloudflare Workers AI that answers questions using Toolshop product data (a mini RAG)
- Test suites:
  - Playwright UI tests for the chat widget
  - Playwright API tests for the `/chat` endpoint
  - promptfoo evals: correct product facts, refusing off-topic questions, no made-up prices
  - Red-team tests: prompt-injection attempts ("ignore your instructions…"), attempts to leak the system prompt
  - Use your Python skills: one DeepEval suite with hallucination and relevance metrics

**Portfolio output:** a 4th suite in the Automation Lab, **"AI / LLM Evaluation"**. Visitors run it and see an eval report (pass rates, judge scores, red-team results).

---

## Phase 6: Polish and get it noticed (Week 13)

- Update the portfolio: an **"AI in QA"** skills group, case studies, and Lab suites (see PLAN.md §13)
- Update your CV and LinkedIn with real, provable lines (examples below)
- Write 2–3 LinkedIn posts (one per project); these attract recruiters
- **Optional certifications (paid exams; take them only if an employer asks or will pay):**
  - ISTQB **CT-GenAI** (Testing with Generative AI)
  - ISTQB **CT-AI** (AI Testing)

  Their syllabi are **free to download** and make a great study checklist even if you skip the exam.

### Example CV lines (use only once they're true)
- "Built AI-assisted failure analysis into a CI test pipeline using Cloudflare Workers AI, cutting manual triage time."
- "Designed LLM evaluation and red-team suites (promptfoo, DeepEval) for a RAG chatbot, covering accuracy, hallucination, and prompt-injection risks."
- "Tested Playwright agents (planner/generator/healer) and MCP for AI-driven test creation and self-healing locators."

---

## Weekly rhythm

| Day | Activity | Time |
|---|---|---|
| 2 weeknights | Course / reading | 1 h each |
| 1 weeknight | Hands-on practice | 1–1.5 h |
| Weekend | Build the portfolio output for the phase | 2–3 h |
| Friday | Write 5 bullet notes: what I learned, what surprised me | 15 min |

## Tracker

- [ ] Phase 1: Foundations, prompt patterns page
- [ ] Phase 2: AI pair-programming case study
- [ ] Phase 3: Playwright MCP vs CLI + skills scorecard, demo video, Test Agents review
- [ ] Phase 4: "Explain this failure" live in the Lab
- [ ] Phase 5: Toolshop Assistant + AI eval suite in the Lab
- [ ] Phase 6: Portfolio, CV, and LinkedIn updated

> Tools in this area change quickly. At the start of each phase, check the official docs for current
> features and free-tier limits.
