/**
 * The site's way to the sync server. The browser talks only to its own address; this function
 * passes the calls on and adds the sync code, which lives in a cookie no script can read.
 *
 *   POST   /api/session        connect: checks the code with the server, then keeps it in the cookie
 *   DELETE /api/session        disconnect: forgets the code
 *   POST   /api/session/code   the code itself, for showing it when its owner asks to
 *   *      /api/v1/…           the server's own API for the connected account
 *
 * In development the same code answers from the Vite server (vite.config.ts).
 * SYNC_URL (an environment variable) points it at another server, e.g. a local Worker.
 */
import { createHash } from 'node:crypto';

const UPSTREAM = (process.env.SYNC_URL || 'https://botany-sync.morur-app.workers.dev').replace(/\/+$/, '');

/** Browsers keep a cookie 400 days at most; every sync starts that over. */
const COOKIE_AGE = 400 * 24 * 60 * 60;
const CODE_PATTERN = /^[0-9A-HJKMNP-TV-Z]{24}$/;
/** What the server accepts in one push, with some room. */
const MAX_BODY = 2_500_000;

/** The server's routes the site uses. Anything else is refused here. */
const ROUTES: readonly [method: string, path: RegExp][] = [
  ['GET', /^\/v1\/(account|pull|catalog)$/],
  ['POST', /^\/v1\/(push|enrollments|ask)$/],
  ['GET', /^\/v1\/courses\/[\w%.-]+\/versions\/\d+$/],
  ['GET', /^\/v1\/images\/[0-9a-f]{64}$/],
  ['POST', /^\/v1\/cards\/[\w%.-]+\/question$/],
];

export default {
  fetch: (request: Request) => handle(request).catch(() => problem(502, 'unreachable')),
};

async function handle(request: Request): Promise<Response> {
  const url = new URL(request.url);
  // On Vercel every /api address is rewritten to this function, with the rest of the path in `route`.
  const route = url.searchParams.get('route');
  url.searchParams.delete('route');
  const path = route === null ? url.pathname.replace(/^\/api/, '') : `/${route}`;

  if (request.method !== 'GET' && !sameOrigin(request)) return problem(403, 'cross_origin');

  if (path === '/session') {
    if (request.method === 'POST') return connect(request);
    if (request.method === 'DELETE') return json({ ok: true }, 200, { 'Set-Cookie': cookie(request, '', 0) });
    return problem(405, 'method_not_allowed');
  }

  const code = codeOf(request);
  if (!code) return problem(401, 'not_connected');
  if (path === '/session/code') return request.method === 'POST' ? json({ code }) : problem(405, 'method_not_allowed');

  if (!ROUTES.some(([method, pattern]) => method === request.method && pattern.test(path))) return problem(404, 'not_found');
  return forward(request, path + url.search, code);
}

/** Checks a code with the server and keeps it in the cookie. Answers with the account's fingerprint. */
async function connect(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => null)) as { code?: unknown } | null;
  const code = typeof body?.code === 'string' ? body.code : '';
  if (!CODE_PATTERN.test(code)) return problem(401, 'invalid_code');
  const answer = await fetch(`${UPSTREAM}/v1/account`, { headers: { Accept: 'application/json', Authorization: `Bearer ${code}` } });
  // A code the server does not know, and one that was turned off, are the same to whoever types it.
  if (answer.status === 401 || answer.status === 403) return problem(401, 'invalid_code');
  if (!answer.ok) return problem(502, 'unreachable');
  // The code cannot be worked out from this: it is 120 random bits.
  const account = createHash('sha256').update(`botany-web:${code}`).digest('hex').slice(0, 24);
  return json({ account }, 200, { 'Set-Cookie': cookie(request, code, COOKIE_AGE) });
}

async function forward(request: Request, pathAndQuery: string, code: string): Promise<Response> {
  const headers = new Headers({ Authorization: `Bearer ${code}` });
  for (const name of ['Accept', 'Content-Type']) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  let body: ArrayBuffer | undefined;
  if (request.method !== 'GET') {
    body = await request.arrayBuffer();
    if (body.byteLength > MAX_BODY) return problem(413, 'too_large');
  }
  // Closing the page, or stopping an answer, ends the call to the server too.
  const answer = await fetch(UPSTREAM + pathAndQuery, { method: request.method, headers, body, signal: request.signal });

  const out = new Headers({ 'X-Content-Type-Options': 'nosniff' });
  const type = answer.headers.get('Content-Type');
  if (type) out.set('Content-Type', type);
  const forever = answer.ok && /^\/v1\/(images|courses)\//.test(pathAndQuery);
  // `private`: kept by the reader's browser, never by a cache others share.
  out.set('Cache-Control', forever ? 'private, max-age=31536000, immutable' : 'no-store');
  if (answer.ok && pathAndQuery.startsWith('/v1/catalog')) out.set('Set-Cookie', cookie(request, code, COOKIE_AGE));
  return new Response(answer.body, { status: answer.status, headers: out });
}

/** Calls that change something, or show the code, must come from the site's own pages. */
function sameOrigin(request: Request): boolean {
  const site = request.headers.get('Sec-Fetch-Site');
  if (site) return site === 'same-origin';
  const origin = request.headers.get('Origin');
  return !!origin && new URL(origin).host === (request.headers.get('X-Forwarded-Host') ?? request.headers.get('Host'));
}

/** Plain http is only ever a computer talking to itself: there the cookie cannot ask for https. */
function isSecure(request: Request): boolean {
  return (request.headers.get('X-Forwarded-Proto') ?? new URL(request.url).protocol).startsWith('https');
}

const cookieName = (secure: boolean) => (secure ? '__Host-botany' : 'botany');

function cookie(request: Request, value: string, maxAge: number): string {
  const secure = isSecure(request);
  return `${cookieName(secure)}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}`;
}

function codeOf(request: Request): string | null {
  const name = `${cookieName(isSecure(request))}=`;
  const found = (request.headers.get('Cookie') ?? '').split(/;\s*/).find((part) => part.startsWith(name));
  const code = found?.slice(name.length) ?? '';
  return CODE_PATTERN.test(code) ? code : null;
}

function json(value: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
}

const problem = (status: number, error: string) => json({ error }, status);
