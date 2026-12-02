# AI in QA — 12-Week Learning Plan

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
- Use a chat AI to turn a Toolshop user story into test cases, then **review them like a QA lead**. What did it miss? What did it make up?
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
- Build the Toolshop Playwright web suite (portfolio Phase 2) **with** an AI assistant. Keep a log of what it did well and where you had to correct it.
- Ask it to refactor a spec into Page Object Model and to add API-based test-data setup
- Generate Maestro YAML flows for My Demo App from a written description

**Portfolio output:** a case study, *"Building a Playwright framework with an AI pair-programmer: what worked and what I had to fix."* Hiring managers like seeing you **review** AI output critically.

---

## Phase 3: Agent-driven test automation (Weeks 5–6)

**Learn**
- **Playwright MCP**: lets an AI agent drive a real browser through Playwright
- **Playwright Test Agents** (added in Playwright 1.56, set up with `npx playwright init-agents`):
  - **Planner**: explores the app and writes a test plan
  - **Generator**: turns the plan into Playwright tests
  - **Healer**: runs failing tests and suggests fixes for broken locators
- **Maestro AI commands**: AI-based assertions (e.g. `assertWithAI`, `assertNoDefectsWithAI`). Check the current docs to see whether they need a Maestro Cloud key.
- Limits: cost, unpredictability, and why a person must still review healed tests

**Practice**
- Point the Planner at Toolshop and compare its plan with yours
- Break a locator on purpose, then let the Healer fix it, and judge the fix
- Write one Maestro flow that uses an AI assertion ("screen shows a cart with 2 items")

**Portfolio output:** a short screen recording plus a write-up, *"Self-healing tests with Playwright agents: a demo and an honest review."*

---

## Phase 4: AI in the CI pipeline (Weeks 7–8)

**Learn**
- Calling an LLM API from code (Node/TypeScript or Python): requests, JSON output, keeping API keys secret
- Free options: **Cloudflare Workers AI** (free daily allowance, and it fits the portfolio stack), Gemini free tier, Groq free tier
- Use cases: failure triage, flaky-test grouping, writing release notes from test results

**Practice (built straight into the portfolio Lab)**
- **"Explain this failure" button:** after a run, a Cloudflare Worker sends the failed test's error, stack trace, and step log to Workers AI. It returns a plain-English summary: likely cause (product bug, test bug, or environment), the evidence, and a suggested next step.
- A GitHub Actions step that posts an AI summary of the nightly run

**Portfolio output:** a live feature visitors can click. Turn on *"Inject a bug"*, run the suite, then click *"Explain this failure"*.

---

## Phase 5: Testing AI applications (Weeks 9–11)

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

## Phase 6: Polish and get it noticed (Week 12)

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
- [ ] Phase 3: Playwright agents / MCP demo
- [ ] Phase 4: "Explain this failure" live in the Lab
- [ ] Phase 5: Toolshop Assistant + AI eval suite in the Lab
- [ ] Phase 6: Portfolio, CV, and LinkedIn updated

> Tools in this area change quickly. At the start of each phase, check the official docs for current
> features and free-tier limits.
