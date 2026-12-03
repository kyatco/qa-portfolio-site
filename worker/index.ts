/**
 * Automation Lab API — runs in the same Cloudflare Worker that serves the static site.
 *
 *   GET  /api/lab                       → { suites: {suite: active run|null}, cooldowns: {suite: next-run time|null} }
 *   POST /api/run    { suite, tag, injectBug, turnstileToken } → 202 { runId } | 409 busy | 429 cooldown
 *   GET  /api/status?suite=&runId=      → progress of a Lab run, plus its result summary when finished
 *   POST /api/cancel { suite, runId }   → cancels a Lab run (only Lab runs, identified by their random runId)
 *
 * Rule: suites can run in PARALLEL, but each suite runs ONE at a time (no queueing). Before dispatching, the
 * suite's repo is checked for queued/in-progress runs (Lab runs, pushes, and nightly runs all count).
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
  /** Local development only: simulate runs without GitHub (set LAB_MOCK=1 in .dev.vars). */
  LAB_MOCK?: string;
}

type SuiteKey = 'web' | 'api' | 'mobile';

const SUITES: Record<SuiteKey, { repo: string; tags: string[]; injectBug: boolean; platforms?: string[] }> = {
  web: { repo: 'playwright-web-tests', tags: ['all', '@smoke', '@regression'], injectBug: true },
  api: { repo: 'playwright-api-tests', tags: ['all', '@smoke', '@regression'], injectBug: false },
  // First platform is the default. The workflow runs only the chosen platform's job.
  mobile: { repo: 'maestro-mobile-tests', tags: ['all', 'smoke', 'regression'], injectBug: false, platforms: ['android', 'ios', 'both'] },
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
  if (res.status === 204 || res.status === 202) return null;
  return res.json();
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

/** The queued/running run in one suite's repo, or null. */
async function findActiveRun(env: Env, suite: SuiteKey) {
  return (await suiteState(env, suite)).active;
}

/**
 * One suite's state from its GitHub run history (same answer for every visitor):
 *  - active:        the queued/running run, if any
 *  - cooldownUntil: when the next run may start = latest run's start + COOLDOWN_SECONDS (null if already allowed)
 */
async function suiteState(env: Env, suite: SuiteKey) {
  const data = (await gh(env, `${repoPath(env, suite)}/actions/workflows/${WORKFLOW}/runs?per_page=5`)) as { workflow_runs: Run[] };
  const runs = data.workflow_runs;
  const run = runs.find((r) => ACTIVE.has(r.status));
  const labId = run?.display_title.match(/^Lab run (\S+)/)?.[1] ?? null;
  const active = run
    ? {
        suite,
        status: run.status,
        url: run.html_url,
        startedAt: run.run_started_at ?? run.created_at,
        kind: labId ? 'lab' : run.event === 'schedule' ? 'nightly' : run.event === 'push' ? 'push' : run.event,
        runId: labId,
      }
    : null;
  const cooldown = cooldownSeconds(env);
  const latest = runs[0];
  const until = latest && cooldown > 0 ? Date.parse(latest.created_at) + cooldown * 1000 : 0;
  return { active, cooldownUntil: until > Date.now() ? until : null };
}

const cooldownSeconds = (env: Env) => Number(env.COOLDOWN_SECONDS ?? 3600);

/** Active run and cooldown for every suite. */
async function labState(env: Env) {
  const keys = Object.keys(SUITES) as SuiteKey[];
  const states = await Promise.all(keys.map((k) => suiteState(env, k)));
  return {
    suites: Object.fromEntries(keys.map((k, i) => [k, states[i].active])),
    cooldowns: Object.fromEntries(keys.map((k, i) => [k, states[i].cooldownUntil])),
    cooldownSeconds: cooldownSeconds(env),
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
type Job = { id: number; name: string; status: string; conclusion: string | null; html_url: string; steps?: Step[] };

const REPORT_URL: Record<SuiteKey, string> = {
  web: 'https://kyatco.github.io/playwright-web-tests/',
  api: 'https://kyatco.github.io/playwright-api-tests/',
  mobile: 'https://kyatco.github.io/maestro-mobile-tests/',
};
const HIDDEN_STEPS = /^(Set up job|Complete job|Post )/;

/** Last lines of a job's log, cleaned of timestamps, ANSI codes, and GitHub's ##[group] markers. */
async function logTail(env: Env, suite: SuiteKey, jobId: number, lines = 30): Promise<string[] | null> {
  try {
    // Redirects to a short-lived plain-text URL; may be unavailable while the job is still running.
    const res = await fetch(`https://api.github.com${repoPath(env, suite)}/actions/jobs/${jobId}/logs`, {
      headers: {
        authorization: `Bearer ${env.GITHUB_TOKEN}`,
        accept: 'application/vnd.github+json',
        'user-agent': 'qa-portfolio-lab',
      },
    });
    if (!res.ok) return null;
    const all = (await res.text())
      .split('\n')
      .map((l) => l.replace(/^\d{4}-\d\d-\d\dT[\d:.]+Z\s?/, '').replace(/\x1b\[[0-9;]*m/g, '').trimEnd());
    // Show the end of the TEST step, not the post-test housekeeping (ownership fix, summary, uploads, cleanup).
    const after = all.findIndex((l) => /^##\[group\]Run (sudo chown|node scripts\/ci-summary)/.test(l));
    let testLog = after > 0 ? all.slice(0, after) : all;
    // Mobile: the emulator shuts down inside the same step; stop at the line ci-run.sh prints after Maestro.
    const maestroEnd = testLog.findIndex((l) => /maestro exit code: \d+/.test(l));
    if (maestroEnd >= 0) testLog = testLog.slice(0, maestroEnd + 1);
    return testLog
      .filter((l) => l && !/^##\[(group|endgroup)\]|^::(add-mask|notice|error|warning)|^\[command\]/.test(l))
      .slice(-lines);
  } catch {
    return null;
  }
}

type Summary = { status?: string; passed: number; failed: number; skipped?: number; failures?: { title?: string; name?: string; error?: string }[] };
const jobLabel = (name: string) => (name === 'ios' ? 'iOS' : name === 'android' ? 'Android' : name);

/** The result summary a test job posts as a `lab-summary` annotation (null if missing or malformed). */
async function jobSummary(env: Env, suite: SuiteKey, jobId: number): Promise<Summary | null> {
  const notes = (await gh(env, `${repoPath(env, suite)}/check-runs/${jobId}/annotations`)) as Array<{ title: string; message: string }>;
  const note = notes.find((a) => a.title === 'lab-summary');
  if (!note) return null;
  try {
    return JSON.parse(note.message) as Summary;
  } catch {
    return null;
  }
}

/** Steps, log tail, report readiness, and the result summary the suite posts as a `lab-summary` annotation. */
async function runDetails(env: Env, suite: SuiteKey, run: Run) {
  const { jobs } = (await gh(env, `${repoPath(env, suite)}/actions/runs/${run.id}/jobs`)) as { jobs: Job[] };
  // Test jobs that run in this run (mobile skips the platform that wasn't chosen; "both" runs two).
  const ran = jobs.filter((j) => j.name !== 'publish-report' && j.conclusion !== 'skipped');
  // Progress follows the job still working, so a two-platform run shows the slower one.
  const testJob =
    ran.find((j) => j.status !== 'completed') ??
    ran[ran.length - 1] ??
    jobs.find((j) => j.name !== 'publish-report') ??
    jobs[0];
  const multi = ran.length > 1;
  const publishJob = jobs.find((j) => j.name === 'publish-report');
  const steps = (testJob?.steps ?? [])
    .filter((s) => !HIDDEN_STEPS.test(s.name))
    .map((s) => ({ name: s.name, status: s.status, conclusion: s.conclusion }));
  const active = steps.find((s) => s.status === 'in_progress')?.name ?? null;
  const step = active && multi ? `${jobLabel(testJob.name)}: ${active}` : active;
  const log = testJob && testJob.status !== 'queued' ? await logTail(env, suite, testJob.id) : null;

  // One summary per finished test job; a two-platform run adds them up and labels each failure.
  const summaries = (
    await Promise.all(ran.filter((j) => j.status === 'completed').map(async (j) => ({ job: j, sum: await jobSummary(env, suite, j.id) })))
  ).filter((x): x is { job: Job; sum: Summary } => x.sum !== null);
  let summary: Summary | null = null;
  if (summaries.length === 1 && !multi) summary = summaries[0].sum;
  else if (summaries.length) {
    summary = {
      status: summaries.some((x) => x.sum.status === 'failed') ? 'failed' : 'passed',
      passed: summaries.reduce((n, x) => n + (x.sum.passed ?? 0), 0),
      failed: summaries.reduce((n, x) => n + (x.sum.failed ?? 0), 0),
      skipped: summaries.reduce((n, x) => n + (x.sum.skipped ?? 0), 0),
      failures: summaries.flatMap((x) =>
        (x.sum.failures ?? []).map((f) => ({ ...f, title: `[${jobLabel(x.job.name)}] ${f.title ?? f.name ?? ''}` })),
      ),
    };
  }
  const reportReady = publishJob?.status === 'completed' && publishJob.conclusion === 'success';
  // Cache-buster: GitHub Pages caches for ~10 min, so tie the link to this run.
  // The iOS report is published under /ios/ (mobile suite).
  const reportFor = (j: Job | undefined) => `${REPORT_URL[suite]}${j?.name === 'ios' ? 'ios/' : ''}?run=${run.id}`;
  return {
    step,
    steps,
    log,
    jobUrl: testJob?.html_url ?? run.html_url,
    summary,
    reportReady,
    reportUrl: reportReady ? reportFor(multi ? ran[0] : testJob) : null,
    // Two-platform run: one report link per platform
    reports: reportReady && multi ? ran.map((j) => ({ label: jobLabel(j.name), url: reportFor(j) })) : undefined,
  };
}

/** Verifies a Turnstile token. Returns [] when OK, otherwise Turnstile's error codes (safe to show). */
async function verifyTurnstile(env: Env, token: unknown, ip: string | null): Promise<string[]> {
  if (!env.TURNSTILE_SECRET) return []; // not configured (local dev without secret)
  if (typeof token !== 'string' || !token) return ['missing-input-response'];
  const form = new FormData();
  form.append('secret', cleanSecret(env.TURNSTILE_SECRET));
  form.append('response', token);
  if (ip) form.append('remoteip', ip);
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
  const data = (await res.json()) as { success: boolean; 'error-codes'?: string[]; hostname?: string };
  if (data.success === true) return [];
  console.warn('Turnstile rejected', { codes: data['error-codes'], hostname: data.hostname });
  const codes = data['error-codes']?.length ? data['error-codes'] : ['unknown'];
  if (codes.includes('invalid-input-secret')) codes.push(...secretHints(env.TURNSTILE_SECRET));
  return codes;
}

/** Copy-paste often adds spaces, newlines, or quotes around a secret. */
const cleanSecret = (v: string) => v.trim().replace(/^["']|["']$/g, '').trim();

/** Describes what kind of value TURNSTILE_SECRET holds, without revealing it. */
function secretHints(raw: string): string[] {
  const v = cleanSecret(raw);
  const hints: string[] = [];
  if (raw !== v) hints.push('hint: had spaces/quotes (trimmed)');
  if (v === SITE_KEY) hints.push('hint: TURNSTILE_SECRET is the SITE key, use the SECRET key');
  else if (/^(github_pat_|ghp_)/.test(v)) hints.push('hint: TURNSTILE_SECRET looks like the GitHub token');
  else if (!v.startsWith('0x')) hints.push('hint: a Turnstile secret starts with 0x');
  else if (v.length < 30) hints.push(`hint: too short for a secret key (${v.length} chars)`);
  else hints.push('hint: right format, but not a valid secret for any widget; re-copy it from Turnstile');
  return hints;
}
const SITE_KEY = '0x4AAAAAAGcVit6bdWjC31a4'; // public, same as in LabPreview.astro

/** 3600 → "hour", 7200 → "2 hours", 600 → "10 minutes", 90 → "90 seconds". */
const describeDuration = (sec: number) => {
  if (sec % 3600 === 0) return sec === 3600 ? 'hour' : `${sec / 3600} hours`;
  if (sec % 60 === 0) return sec === 60 ? 'minute' : `${sec / 60} minutes`;
  return `${sec} seconds`;
};

// Cooldown: one run per suite per COOLDOWN_SECONDS, counted from the suite's latest GitHub run (see suiteState).

// ---------- handlers ----------

async function handleRun(request: Request, env: Env) {
  let body: { suite?: unknown; tag?: unknown; injectBug?: unknown; platform?: unknown; turnstileToken?: unknown };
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
  // Unknown or missing platform → the suite's default (first) platform
  const platform = cfg.platforms
    ? typeof body.platform === 'string' && cfg.platforms.includes(body.platform) ? body.platform : cfg.platforms[0]
    : undefined;

  const ip = request.headers.get('cf-connecting-ip');
  const turnstileErrors = await verifyTurnstile(env, body.turnstileToken, ip);
  if (turnstileErrors.length) {
    return json({ error: `Bot check failed (${turnstileErrors.join(', ')}). Please try again.`, codes: turnstileErrors }, 403);
  }

  const cooldown = cooldownSeconds(env);
  const { active, cooldownUntil } = await suiteState(env, suite);
  if (active) {
    return json({ error: `A ${suite} run is already in progress. Please wait for it to finish.`, busy: true, active }, 409);
  }
  if (cooldownUntil) {
    const retryAfter = Math.max(1, Math.ceil((cooldownUntil - Date.now()) / 1000));
    return json(
      { error: `You can start one ${suite} run per ${describeDuration(cooldown)}.`, retryAfter, cooldownSeconds: cooldown },
      429,
      { 'retry-after': String(retryAfter) },
    );
  }

  const runId = `${Date.now().toString(36)}${crypto.randomUUID().slice(0, 4)}`;
  const inputs: Record<string, string | boolean> = { tag, run_id: runId };
  if (cfg.injectBug) inputs.inject_bug = injectBug;
  if (platform) inputs.platform = platform;
  await gh(env, `${repoPath(env, suite)}/actions/workflows/${WORKFLOW}/dispatches`, {
    method: 'POST',
    body: JSON.stringify({ ref: 'main', inputs }),
  });

  return json({ runId, suite, tag, injectBug, platform, cooldownSeconds: cooldown }, 202);
}

async function handleCancel(request: Request, env: Env) {
  let body: { suite?: unknown; runId?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }
  const runId = typeof body.runId === 'string' ? body.runId : '';
  if (!isSuite(body.suite) || !/^[a-z0-9]{6,24}$/.test(runId)) return json({ error: 'Bad suite or runId' }, 400);
  // Only Lab runs can be cancelled, found by their random runId (pushes and nightly runs never match).
  const run = await findLabRun(env, body.suite, runId);
  if (!run) return json({ error: 'Run not found (it may not have started yet). Try again in a few seconds.' }, 404);
  if (run.status === 'completed') return json({ error: 'This run has already finished.' }, 409);
  await gh(env, `${repoPath(env, body.suite)}/actions/runs/${run.id}/cancel`, { method: 'POST' });
  return json({ cancelling: true }, 202);
}

async function handleStatus(url: URL, env: Env) {
  const suite = url.searchParams.get('suite');
  const runId = url.searchParams.get('runId') ?? '';
  if (!isSuite(suite) || !/^[a-z0-9]{6,24}$/.test(runId)) return json({ error: 'Bad suite or runId' }, 400);

  const run = await findLabRun(env, suite, runId);
  if (!run) return json({ state: 'starting' }); // dispatched; GitHub hasn't created the run yet
  const details = await runDetails(env, suite, run);
  return json({
    state: run.status === 'completed' ? 'completed' : run.status,
    conclusion: run.conclusion,
    url: run.html_url,
    startedAt: run.run_started_at ?? run.created_at,
    updatedAt: run.updated_at,
    ...details,
  });
}

// ---------- local mock (LAB_MOCK=1): simulates a run's lifecycle for UI development ----------
const MOCK_STEPS = ['Checkout', 'Build test image', 'Run Playwright (specs + BDD) in Docker', 'Fix report file ownership', 'Summary', 'Upload HTML report'];
function mockStatus(runId: string, suite: SuiteKey) {
  const [ts, flag, plat] = runId.split('_');
  const t = (Date.now() - parseInt(ts, 36)) / 1000;
  const bug = flag === 'b';
  if (t < 3) return { state: 'starting' };
  const done = t > 30;
  const active = Math.min(MOCK_STEPS.length - 1, Math.floor((t - 6) / 4));
  const steps = MOCK_STEPS.map((name, i) => ({
    name,
    status: done || i < active ? 'completed' : i === active && t >= 6 ? 'in_progress' : 'queued',
    conclusion: done || i < active ? (bug && i === 2 ? 'failure' : 'success') : null,
  }));
  const log = Array.from({ length: Math.min(30, Math.max(0, Math.floor((t - 8) * 1.5))) }, (_, i) => `  ✓  ${i + 1} [${suite}] › example.spec.ts › mock test number ${i + 1} (0.${i % 9}s)`).slice(-30);
  const base = { url: 'https://github.com/kyatco', jobUrl: 'https://github.com/kyatco', startedAt: new Date(parseInt(ts, 36) + 3000).toISOString(), steps, log, step: done ? null : steps[active]?.name };
  if (!done) return { ...base, state: t < 6 ? 'queued' : 'in_progress', conclusion: null };
  return {
    ...base,
    state: 'completed',
    conclusion: bug ? 'failure' : 'success',
    reportReady: true,
    reportUrl: `${REPORT_URL[suite]}${plat === 'ios' ? 'ios/' : ''}?run=mock`,
    reports: plat === 'both' ? [{ label: 'Android', url: `${REPORT_URL[suite]}?run=mock` }, { label: 'iOS', url: `${REPORT_URL[suite]}ios/?run=mock` }] : undefined,
    summary: bug
      ? { status: 'failed', passed: 4, failed: 2, skipped: 0, failures: [{ title: 'Products › sort by price low → high', error: 'Error: expect(received).toEqual(expected)' }, { title: 'Products › product details match the list', error: 'Error: expect(locator).toHaveText(expected) failed' }] }
      : { status: 'passed', passed: 9, failed: 0, skipped: 0, failures: [] },
  };
}
async function handleMock(request: Request, url: URL, env: Env) {
  if (url.pathname === '/api/lab') return json({ suites: { web: null, api: null, mobile: null }, cooldowns: { web: null, api: null, mobile: null }, cooldownSeconds: Number(env.COOLDOWN_SECONDS ?? 0) });
  if (url.pathname === '/api/cancel') return json({ cancelling: true }, 202);
  if (url.pathname === '/api/run' && request.method === 'POST') {
    const body = (await request.json()) as { suite?: string; injectBug?: boolean; platform?: string };
    if (!isSuite(body.suite)) return json({ error: 'Unknown suite' }, 400);
    const plat = body.suite === 'mobile' && (body.platform === 'ios' || body.platform === 'both') ? body.platform : 'android';
    return json({ runId: `${Date.now().toString(36)}_${body.injectBug ? 'b' : 'n'}_${plat}`, suite: body.suite, cooldownSeconds: Number(env.COOLDOWN_SECONDS ?? 0) }, 202);
  }
  if (url.pathname === '/api/status') {
    const suite = url.searchParams.get('suite');
    return isSuite(suite) ? json(mockStatus(url.searchParams.get('runId') ?? '', suite)) : json({ error: 'Bad suite' }, 400);
  }
  return json({ error: 'Not found' }, 404);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);

    try {
      if (env.LAB_MOCK === '1') return await handleMock(request, url, env);
      if (!env.GITHUB_TOKEN) return json({ error: 'Lab is not configured yet.' }, 503);
      if (url.pathname === '/api/lab' && request.method === 'GET') return json(await labState(env));
      if (url.pathname === '/api/cancel' && request.method === 'POST') return await handleCancel(request, env);
      if (url.pathname === '/api/run' && request.method === 'POST') return await handleRun(request, env);
      if (url.pathname === '/api/status' && request.method === 'GET') return await handleStatus(url, env);
      return json({ error: 'Not found' }, 404);
    } catch (err) {
      console.error(err);
      return json({ error: 'The Lab is temporarily unavailable.' }, 502);
    }
  },
};
