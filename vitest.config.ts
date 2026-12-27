import { existsSync, globSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { defineConfig } from 'vitest/config';

// Tests against the real courses run only where the phone app's repository is beside this one.
const hasCourses = existsSync(path.join(process.env.BOTANY_APP ?? '../Botany', 'src/catalog/generated/seed'));
const needCourses = globSync('src/**/*.test.ts').filter((file) => readFileSync(file, 'utf8').includes('@/test/seed'));

export default defineConfig({
  resolve: { alias: { '@': path.join(import.meta.dirname, 'src') } },
  test: { include: ['{src,packages,api}/**/*.test.ts'], exclude: hasCourses ? [] : needCourses },
});
