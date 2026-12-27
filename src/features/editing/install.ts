/**
 * After an edit is published: this browser makes the same change to its own copy of the course,
 * so the new question shows at once without downloading the course again. That is only done when
 * it has exactly the version the edit was made on; otherwise the caller syncs, which downloads
 * the new version.
 */
import { write, type Db } from '@/db/database';
import { installCourse, setListedVersion } from '@/features/content/storage';

import { snapshotWithCardFront } from '../../../packages/content-core/src/snapshotEdit';
import type { QuestionEdit } from './api';

/**
 * Installs the version the edit published, made from the copy here. Returns false when the copy
 * is not the version the edit was made on (a sync brings the new one).
 */
export async function installQuestionEdit(db: Db, courseId: string, edit: QuestionEdit): Promise<boolean> {
  const published = edit.version;
  if (!published) return true;
  return write(db, async (tx) => {
    const have = (await tx.objectStore('course_content').get(courseId))?.snapshot;
    if (have && have.version >= published.version) return true;
    if (!have || have.version !== edit.base.version || have.contentHash !== edit.base.contentHash) return false;
    await installCourse(tx, snapshotWithCardFront(have, edit.card.id, edit.card.front, published));
    await setListedVersion(tx, courseId, published);
    return true;
  });
}
