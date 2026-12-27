/** HTTP client for the sync server, through the site's own gateway (api/gateway.ts). */
import type { CourseSnapshot, ListedCourse } from '@/catalog/snapshot';
import type { ContentApi, EnrollmentChange } from '@/features/content/sync';

import { API_URL } from './config';
import type { Changes, Confirmed, PullPage, SyncApi } from './types';

export type SyncErrorKind = 'offline' | 'invalid_code' | 'server';

export class SyncError extends Error {
  readonly kind: SyncErrorKind;

  constructor(kind: SyncErrorKind, message: string) {
    super(message);
    this.name = 'SyncError';
    this.kind = kind;
  }
}

const TIMEOUT_MS = 20_000;
/** A course file can be a few hundred kilobytes. */
const COURSE_TIMEOUT_MS = 90_000;

interface RequestOptions {
  method?: 'GET' | 'POST' | 'DELETE';
  body?: unknown;
  timeout?: number;
}

async function request<T>(baseUrl: string, path: string, { method = 'GET', body, timeout = TIMEOUT_MS }: RequestOptions = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: { Accept: 'application/json', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    });
  } catch {
    throw new SyncError('offline', `Could not reach the sync server (${path})`);
  }
  if (response.status === 401) throw new SyncError('invalid_code', 'The sync code was not accepted');
  // 502–504 come from the gateway when the sync server cannot be reached from there.
  if (!response.ok) throw new SyncError('server', `Sync server answered ${response.status} (${path})`);
  try {
    return (await response.json()) as T;
  } catch {
    throw new SyncError('server', `Sync server sent an unreadable answer (${path})`);
  }
}

/**
 * Connects this browser with a sync code: the gateway checks it with the server and keeps it in
 * a cookie no script can read. Returns the account's fingerprint. Throws SyncError('invalid_code')
 * unless the server knows this code.
 */
export async function openSession(code: string, baseUrl: string = API_URL): Promise<string> {
  return (await request<{ account: string }>(baseUrl, '/session', { method: 'POST', body: { code } })).account;
}

/** Forgets the sync code in this browser. */
export async function closeSession(baseUrl: string = API_URL): Promise<void> {
  await request(baseUrl, '/session', { method: 'DELETE' });
}

/** The sync code itself, for showing it when the user asks to (to connect a phone with it). */
export async function revealCode(baseUrl: string = API_URL): Promise<string> {
  return (await request<{ code: string }>(baseUrl, '/session/code', { method: 'POST', body: {} })).code;
}

/** The server's API for the connected account: progress (SyncApi) and courses (ContentApi). */
export function syncApi(baseUrl: string = API_URL): SyncApi & ContentApi {
  return {
    push: (changes: Changes) => request<Confirmed>(baseUrl, '/v1/push', { method: 'POST', body: changes }),
    pull: (after: number) => request<PullPage>(baseUrl, `/v1/pull?after=${after}`),
    catalog: async () => (await request<{ courses: ListedCourse[] }>(baseUrl, '/v1/catalog')).courses,
    enrollments: async (change: EnrollmentChange) =>
      (await request<{ courses: ListedCourse[] }>(baseUrl, '/v1/enrollments', { method: 'POST', body: change })).courses,
    snapshot: (courseId: string, version: number) =>
      request<CourseSnapshot>(baseUrl, `/v1/courses/${encodeURIComponent(courseId)}/versions/${version}`, { timeout: COURSE_TIMEOUT_MS }),
  };
}
