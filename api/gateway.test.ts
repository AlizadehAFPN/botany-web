import { afterEach, describe, expect, it, vi } from 'vitest';

import gateway from './gateway';

const CODE = '0123456789ABCDEFGHJKMNPQ';
const SITE = 'https://botany.test';

/** The sync server, as far as the gateway sees it: what it was asked, and what it answers. */
function upstream(answer: (path: string) => Response = () => Response.json({ ok: true })) {
  const calls: { path: string; method: string; authorization: string | null }[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const { pathname, search } = new URL(url);
    calls.push({ path: pathname + search, method: init.method ?? 'GET', authorization: new Headers(init.headers).get('Authorization') });
    return answer(pathname);
  });
  return calls;
}
afterEach(() => vi.unstubAllGlobals());

function call(path: string, { cookie = `__Host-botany=${CODE}`, headers = {}, ...init }: RequestInit & { cookie?: string; headers?: Record<string, string> } = {}) {
  return gateway.fetch(
    new Request(`${SITE}/api${path}`, { ...init, headers: { 'Sec-Fetch-Site': 'same-origin', ...(cookie ? { Cookie: cookie } : {}), ...headers } }),
  );
}

describe('connecting', () => {
  it('checks the code with the server and keeps it where scripts cannot read it', async () => {
    const calls = upstream();
    const r = await call('/session', { method: 'POST', body: JSON.stringify({ code: CODE }), cookie: '' });
    expect(r.status).toBe(200);
    expect(calls).toEqual([{ path: '/v1/account', method: 'GET', authorization: `Bearer ${CODE}` }]);
    const set = r.headers.get('Set-Cookie')!;
    for (const part of [`__Host-botany=${CODE}`, 'HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/']) expect(set).toContain(part);
    const body = await r.text();
    expect(JSON.parse(body).account).toMatch(/^[0-9a-f]{24}$/);
    expect(body).not.toContain(CODE);
  });

  it('keeps nothing when the server does not take the code, or it is no code at all', async () => {
    const calls = upstream(() => Response.json({ error: 'invalid_code' }, { status: 401 }));
    for (const code of [CODE, 'x', undefined]) {
      const r = await call('/session', { method: 'POST', body: JSON.stringify({ code }), cookie: '' });
      expect(r.status).toBe(401);
      expect(r.headers.get('Set-Cookie')).toBeNull();
    }
    expect(calls).toHaveLength(1);
  });

  it('forgets the code', async () => {
    const r = await call('/session', { method: 'DELETE' });
    expect(r.headers.get('Set-Cookie')).toContain('Max-Age=0');
  });

  it('says so when the server cannot be reached', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('down')));
    expect((await call('/v1/catalog')).status).toBe(502);
  });
});

describe('passing calls on', () => {
  it('adds the code, and keeps the rest of the address', async () => {
    const calls = upstream();
    expect((await call('/v1/pull?after=12')).status).toBe(200);
    // As Vercel rewrites it.
    await gateway.fetch(new Request(`${SITE}/api/gateway?route=v1/pull&after=13`, { headers: { Cookie: `__Host-botany=${CODE}` } }));
    expect(calls.map((c) => [c.path, c.authorization])).toEqual([
      ['/v1/pull?after=12', `Bearer ${CODE}`],
      ['/v1/pull?after=13', `Bearer ${CODE}`],
    ]);
  });

  it('asks for a connection first', async () => {
    const calls = upstream();
    expect((await call('/v1/catalog', { cookie: '' })).status).toBe(401);
    expect(calls).toEqual([]);
  });

  it('reaches only the routes the site uses', async () => {
    const calls = upstream();
    for (const path of ['/admin/v1/courses', '/v1/../admin/v1/courses', '/v1/%2e%2e/admin', '/v1/courses/../../admin/versions/1', '/v2/pull']) {
      expect((await call(path)).status, path).toBe(404);
    }
    expect((await call('/v1/account', { method: 'POST', body: '{}' })).status).toBe(404);
    expect(calls).toEqual([]);
  });

  it('refuses a change asked for by another site', async () => {
    const calls = upstream();
    for (const headers of [{ 'Sec-Fetch-Site': 'cross-site' }, { 'Sec-Fetch-Site': '', Origin: 'https://evil.test' }] as Record<string, string>[]) {
      expect((await call('/v1/push', { method: 'POST', body: '{}', headers })).status).toBe(403);
      expect((await call('/session/code', { method: 'POST', headers })).status).toBe(403);
    }
    expect(calls).toEqual([]);
  });

  it('lets only the reader’s own browser keep what never changes', async () => {
    upstream();
    expect((await call(`/v1/images/${'a'.repeat(64)}`)).headers.get('Cache-Control')).toBe('private, max-age=31536000, immutable');
    expect((await call('/v1/pull?after=0')).headers.get('Cache-Control')).toBe('no-store');
  });
});
