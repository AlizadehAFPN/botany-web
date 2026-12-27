/** A fresh database for each test, in memory (fake-indexeddb), with the app's real schema. */
import 'fake-indexeddb/auto';

import { openDatabase, type Db } from '@/db/database';

let count = 0;

export function openTestDatabase(): Promise<Db> {
  return openDatabase(`test-${++count}`);
}
