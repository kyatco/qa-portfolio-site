/**
 * Automation Lab API — runs in the same Cloudflare Worker that serves the static site.
 *
 *   GET  /api/lab                       → { busy, active }   is any test run queued/running in any suite repo?
 *   POST /api/run    { suite, tag, injectBug, turnstileToken } → 202 { runId } | 409 busy | 429 cooldown
 *   GET  /api/status?suite=&runId=      → progress of a Lab run, plus its result summary when finished
 *
 * Rule: ONE run at a time across all suites (no queueing). Before dispatching, every suite repo is checked
 * for queued/in-progress runs (Lab runs, pushes, and nightly runs all count).
 *
 * Secrets (wrangler secret / .dev.vars): GITHUB_TOKEN (fine-grained PAT, Actions read+write on the 3 repos),
 * TURNSTILE_SECRET. Vars: GITHUB_OWNER, COOLDOWN_SECONDS.
 */

export interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  GITHUB_TOKEN: string;
  TURNSTILE_SECRET?: string;
  GITHUB_OWNER?: string;
  COOLDOWN_SECONDS?: string;
}

type SuiteKey = 'web' | 'api' | 'mobile';

const SUITES: Record<SuiteKey, { repo: string; tags: string[]; injectBug: boolean }> = {
  web: { repo: 'playwright-web-tests', tags: ['all', '@smoke', '@regression'], injectBug: true },
  api: { repo: 'playwright-api-tests', tags: ['all', '@smoke', '@regression'], injectBug: false },
  mobile: { repo: 'maestro-mobile-tests', tags: ['all', 'smoke', 'regression'], injectBug: false },
};
const WORKFLOW = 'tests.yml';
const ACTIVE = new Set(['queued', 'in_progress', 'waiting', 'requested', 'pending']);

// ---------- helpers ----------

const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
  });

const isSuite = (s: unknown): s is SuiteKey => typeof s === 'string' && s in SUITES;

async function gh(env: Env, path: string, init: RequestInit = {}) {
  const res = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${env.GITHUB_TOKEN}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      'user-agent': 'qa-portfolio-lab',
      ...(init.body ? { 'content-type': 'application/json' } : {}),
    },
  });
  if (!res.ok && res.status !== 204) {
    throw new Error(`GitHub ${init.method ?? 'GET'} ${path} → ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }
  return res.status === 204 ? null : res.json();
}

type Run = {
  id: number;
  status: string;
  conclusion: string | null;
  html_url: string;
  display_title: string;
  event: string;
  created_at: string;
  run_started_at?: string;
  updated_at: string;
};

const repoPath = (env: Env, suite: SuiteKey) => `/repos/${env.GITHUB_OWNER ?? 'kyatco'}/${SUITES[suite].repo}`;

/** The first queued/running run across all suite repos, or null. */
async function findActiveRun(env: Env) {
  const results = await Promise.all(
    (Object.keys(SUITES) as SuiteKey[]).map(async (suite) => {
      const data = (await gh(env, `${repoPath(env, suite)}/actions/runs?per_page=5`)) as { workflow_runs: Run[] };
      const run = data.workflow_runs.find((r) => ACTIVE.has(r.status));
      return run ? { suite, run } : null;
    }),
  );
  const hit = results.find(Boolean);
  if (!hit) return null;
  const labId = hit.run.display_title.match(/^Lab run (\S+)/)?.[1] ?? null;
  return {
    suite: hit.suite,
    status: hit.run.status,
    url: hit.run.html_url,
    startedAt: hit.run.run_started_at ?? hit.run.created_at,
    kind: labId ? 'lab' : hit.run.event === 'schedule' ? 'nightly' : hit.run.event === 'push' ? 'push' : hit.run.event,
    runId: labId,
  };
}

/** Find a Lab run by the run_id we gave it (the workflow's run-name is "Lab run <run_id>"). */
async function findLabRun(env: Env, suite: SuiteKey, runId: string) {
  const data = (await gh(
    env,
    `${repoPath(env, suite)}/actions/workflows/${WORKFLOW}/runs?event=workflow_dispatch&per_page=10`,
  )) as { workflow_runs: Run[] };
  return data.workflow_runs.find((r) => r.display_title === `Lab run ${runId}`) ?? null;
}

type Step = { name: string; status: string; conclusion: string | null };
type Job = { id: number; name: string; status: string; conclusion: string | null; steps?: Step[] };

/** Current step name, and the result summary the suite posts as a `lab-summary` notice annotation. */
async function runDetails(env: Env, suite: SuiteKey, run: Run) {
  const { jobs } = (await gh(env, `${repoPath(env, suite)}/actions/runs/${run.id}/jobs`)) as { jobs: Job[] };
  const testJob = jobs.find((j) => j.name !== 'publish-report') ?? jobs[0];
  const step = testJob?.steps?.find((s) => s.status === 'in_progress')?.name ?? null;

  let summary: unknown = null;
  if (run.status === 'completed' && testJob) {
    const notes = (await gh(env, `${repoPath(env, suite)}/check-runs/${testJob.id}/annotations`)) as Array<{
      title: string;
      message: string;
    }>;
    const note = notes.find((a) => a.title === 'lab-summary');
    if (note) {
      try {
        summary = JSON.parse(note.message);
      } catch {
        /* ignore malformed summary */
      }
    }
  }
  return { step, summary };
}

async function verifyTurnstile(env: Env, token: unknown, ip: string | null) {
  if (!env.TURNSTILE_SECRET) return true; // not configured (local dev without secret)
  if (typeof token !== 'string' || !token) return false;
  const form = new FormData();
  form.append('secret', env.TURNSTILE_SECRET);
  form.append('response', token);
  if (ip) form.append('remoteip', ip);
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
  const data = (await res.json()) as { success: boolean };
  return data.success === true;
}

// Per-visitor cooldown via the Cache API (per data center, no setup needed).
const cooldownKey = (ip: string) => new Request(`https://lab-cooldown.internal/${encodeURIComponent(ip)}`);

// ---------- handlers ----------

async function handleRun(request: Request, env: Env) {
  let body: { suite?: unknown; tag?: unknown; injectBug?: unknown; turnstileToken?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }
  if (!isSuite(body.suite)) return json({ error: 'Unknown suite' }, 400);
  const suite = body.suite;
  const cfg = SUITES[suite];
  const tag = typeof body.tag === 'string' && cfg.tags.includes(body.tag) ? body.tag : 'all';
  const injectBug = cfg.injectBug && body.injectBug === true;

  const ip = request.headers.get('cf-connecting-ip');
  if (!(await verifyTurnstile(env, body.turnstileToken, ip))) {
    return json({ error: 'Bot check failed. Please try again.' }, 403);
  }

  const cooldown = Number(env.COOLDOWN_SECONDS ?? 600);
  if (ip && cooldown > 0 && (await caches.default.match(cooldownKey(ip)))) {
    return json({ error: `You can start one run every ${Math.round(cooldown / 60)} minutes.` }, 429);
  }

  const active = await findActiveRun(env);
  if (active) return json({ error: 'A run is already in progress. Please wait for it to finish.', busy: true, active }, 409);

  const runId = `${Date.now().toString(36)}${crypto.randomUUID().slice(0, 4)}`;
  const inputs: Record<string, string | boolean> = { tag, run_id: runId };
  if (cfg.injectBug) inputs.inject_bug = injectBug;
  await gh(env, `${repoPath(env, suite)}/actions/workflows/${WORKFLOW}/dispatches`, {
    method: 'POST',
    body: JSON.stringify({ ref: 'main', inputs }),
  });

  if (ip && cooldown > 0) {
    await caches.default.put(
      cooldownKey(ip),
      new Response('1', { headers: { 'cache-control': `max-age=${cooldown}` } }),
    );
  }
  return json({ runId, suite, tag, injectBug }, 202);
}

async function handleStatus(url: URL, env: Env) {
  const suite = url.searchParams.get('suite');
  const runId = url.searchParams.get('runId') ?? '';
  if (!isSuite(suite) || !/^[a-z0-9]{6,20}$/.test(runId)) return json({ error: 'Bad suite or runId' }, 400);

  const run = await findLabRun(env, suite, runId);
  if (!run) return json({ state: 'starting' }); // dispatched; GitHub hasn't created the run yet
  const { step, summary } = await runDetails(env, suite, run);
  return json({
    state: run.status === 'completed' ? 'completed' : run.status,
    conclusion: run.conclusion,
    url: run.html_url,
    step,
    startedAt: run.run_started_at ?? run.created_at,
    updatedAt: run.updated_at,
    summary,
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);

    try {
      if (!env.GITHUB_TOKEN) return json({ error: 'Lab is not configured yet.' }, 503);
      if (url.pathname === '/api/lab' && request.method === 'GET') {
        const active = await findActiveRun(env);
        return json({ busy: Boolean(active), active });
      }
      if (url.pathname === '/api/run' && request.method === 'POST') return await handleRun(request, env);
      if (url.pathname === '/api/status' && request.method === 'GET') return await handleStatus(url, env);
      return json({ error: 'Not found' }, 404);
    } catch (err) {
      console.error(err);
      return json({ error: 'The Lab is temporarily unavailable.' }, 502);
    }
  },
};
