/**
 * Builds the catalog from what this browser has: every course studied, in the version sync
 * downloaded last, in the server's library order.
 */
import { Catalog } from '@/catalog/catalog';
import { getCatalog, setCatalog } from '@/catalog/store';
import { CATALOG_SCHEMA_VERSION } from '@/catalog/types';
import type { Db } from '@/db/database';

import { resolveImage } from './images';
import { loadEnrollments, loadInstalled, loadListing } from './storage';

export async function loadCatalog(db: Db): Promise<Catalog> {
  const [enrollments, installed, listing] = await Promise.all([loadEnrollments(db), loadInstalled(db), loadListing(db)]);
  const studied = new Set(enrollments.filter((e) => e.enrolled).map((e) => e.courseId));
  const order = new Map(listing.map((c, i) => [c.id, i]));
  const rank = (id: string) => order.get(id) ?? Number.MAX_SAFE_INTEGER;
  const snapshots = installed
    // A version made for another content model does not count.
    .filter((s) => studied.has(s.courseId) && s.schemaVersion === CATALOG_SCHEMA_VERSION)
    .sort((a, b) => rank(a.courseId) - rank(b.courseId) || a.courseId.localeCompare(b.courseId));
  return new Catalog(snapshots, resolveImage);
}

/** Rebuilds the catalog the screens show; returns whether it changed. */
export async function refreshCatalog(db: Db): Promise<boolean> {
  const next = await loadCatalog(db);
  if (next.key === getCatalog().key) return false;
  setCatalog(next);
  return true;
}
