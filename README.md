# Botany on the web

The web version of the Botany study app: course notes, spaced-repetition flashcards, written and
multiple-choice exams graded out of 20, search, and questions about the notes. It keeps the same
progress as the phone app, through the same sync server.

This repository holds the site only. Courses, cards and pictures are not in it: they come from the
sync server after someone connects with their own sync code.

## Run it

Node 22 or newer.

```sh
npm install
npm run dev          # http://localhost:5180
```

`npm run dev` talks to the live sync server. To work against another one, such as a local Worker:

```sh
SYNC_URL=http://127.0.0.1:8787 npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run build` | type check and production build in `dist/` |
| `npm test` | tests; those that need real courses run only with the app's repository beside this one (or at `BOTANY_APP`) |
| `npm run lint` | ESLint |
| `npm run icons` | picks the used icons out of Ionicons (`src/ui/icons.gen.ts`) |

## How it is put together

- **`src/pages`**: one file for each page. **`src/app`**: the frame around them (sidebar, tab bar, page header, router).
- **`src/features`**: the parts of the app (reader, flashcards, quiz, search, ask, stats, sync, …), each with its logic and its components.
- **`src/db`**: the browser's own database (IndexedDB). Everything is read from it, so the site works offline.
- **`src/ui`**: the design system: tokens for light and dark, and the shared components.
- **`packages/content-core`**: the course format, shared with the phone app.
- **`api/gateway.ts`**: the only server code. The browser talks to its own address, and this passes the calls on to the sync server. The sync code stays in an `HttpOnly` cookie that scripts cannot read.
- **`src/sw.ts`**: the service worker, which opens the site at once and without the internet.

The pages follow the phone app, in structure and in words. Four main pages answer four questions: what to
do now (`/`), where the material is (`/library`), how to test oneself (`/exams`) and how it is going
(`/progress`); everything else is under one of them. Exams belong to a course: `/course/:id/exams` has its mock
exam, practice, an exam of one's own, how its questions stand, and its results. An exam is graded out of 20;
practice only says how many were right. Multiple-choice and written questions are never added together.

`bank.ts`, `kinds.ts`, `standing.ts`, `mock.ts`, `types.ts`, `grading.ts`, `materialize.ts` and `weakness.ts` in
`src/features/quiz`, and `src/features/guide/steps.ts`, are the phone app's files unchanged, so both show the same
numbers: change them in both. All they say is worked out from the stored exams; nothing of it is saved.

Sync runs by itself: when the site opens, when its tab is come back to, and shortly after studying.

## Deploy

Vercel builds every push to `main` (`vercel.json`). No environment variables are needed; `SYNC_URL`
points the site at another sync server.

Never commit course content or credentials here: `content/`, `src/catalog/generated/` and `.env*` are ignored.

Backdrop photographs: Unsplash License.
