# Group 10 — Software Testing Final Project

We test the RealWorld Conduit app (a Medium-like blog: sign up, log in, articles,
comments, favorites, follows) with Playwright. RealWorld already ships official
test suites, so instead of rewriting them we ask:

> **How many deliberately injected bugs do the official test suites catch, and
> which new tests close the gaps?**

Plan: run the official suites on the unmodified app (baseline) → inject bugs into
the app one at a time → record which bugs each suite catches → write new
Playwright tests for the bugs that slip through → run everything in CI.

## Results

We injected 10 bugs into the backend, one at a time, and recorded which suites
catch each one (details and analysis in `bugs/README.md`):

| Bug | Official E2E | Official API | Our tests |
|---|---|---|---|
| B01 password change breaks login | missed | missed | caught |
| B02 login skips password check | caught | caught | not targeted |
| B03 article update not saved | caught | caught | caught |
| B04 pagination skips newest article | caught | caught | caught |
| B05 delete does nothing | missed | caught | caught |
| B06 anyone can edit any article | missed | caught | caught |
| B07 comment delete permission reversed | caught | caught | not targeted |
| B08 comments not filtered by article | caught | missed | caught |
| B09 unfavorite does nothing | missed | caught | caught |
| B10 "favorited" filter matches author | caught | missed | caught |
| **Detected** | **6/10** | **7/10** | **8/10** |

- Both official suites together catch 9 of 10; with our 7 tests, all 10 are caught.
- The misses follow patterns: the E2E suite checks the screen right after an
  action and never reloads or acts as a second user; the API suite uses too
  little data to expose missing filters. No test logs in with a changed password.

## Status

| Step | State |
|---|---|
| Frontend + backend running locally | Done |
| Baseline of both official suites | Done, see `BASELINE.md` |
| Bug list fixed (10 bugs, see `bugs/README.md`) | Done |
| Evaluation scripts (`eval-bug.sh`, `compare.ts`) | Done |
| Inject bugs and measure detection | Done (10 of 10); matrix in `results/matrix.md`, analysis in `bugs/README.md` |
| New tests for the gaps (`tests/e2e/`) | Done (7 tests for B01, B03, B05, B06, B08, B09, B10); third column in `results/matrix.md` |
| CI with GitHub Actions | Done, `.github/workflows/tests.yml` (unmodified app only) |
| Final report and demo | In progress (report and slides are submitted separately, not in this repo) |
| Send `upstream/` patches to RealWorld | Prepared, not yet submitted |

## Repository map

| Path | What it is |
|---|---|
| `frontend/` | [angular-realworld-example-app](https://github.com/realworld-apps/angular-realworld-example-app) (MIT, Angular, runs on :4200) |
| `frontend/realworld/` | The official [RealWorld spec repo](https://github.com/realworld-apps/realworld): the only copy in this repo |
| `frontend/realworld/specs/e2e/` | Official E2E suite (Playwright, TypeScript): tests the frontend |
| `frontend/realworld/specs/api/` | Official API suite (Hurl) + `openapi.yml`: tests the backend |
| `backend/` | [nitro-prisma-zod-realworld-example-app](https://github.com/realworld-apps/nitro-prisma-zod-realworld-example-app) (MIT, Nitro + Prisma + SQLite, runs on :3000) |
| `scripts/` | Our helper scripts (see below) |
| `BASELINE.md` | Baseline results and known failures |
| `upstream/` | Patches we plan to send to the RealWorld project |
| `bugs/` | Injected-bug patches + the bug list and how-to (`bugs/README.md`) |
| `results/` | Evaluation output; only `matrix.md` is committed |
| `tests/e2e/` | Our new Playwright tests that close the gaps (run with `frontend/playwright.ours.config.ts`) |
| `.github/workflows/tests.yml` | CI: both official suites + our tests on the unmodified app |
| `VERSIONS.txt` | Upstream commits this repo was copied from |

The upstream projects were copied in as plain folders (no submodules) so we can
inject bugs freely.

## Setup (once)

```bash
brew install bun hurl
cd backend && make setup && cd ..
cd frontend && bun install && bunx playwright install chromium && cd ..
```

## Run the tests

```bash
# Terminal 1: backend on a new, empty database (Ctrl+C to stop)
scripts/start-backend.sh

# Terminal 2: official E2E suite (seeds data, starts the frontend itself)
scripts/run-e2e.sh
cd frontend && bun run test:e2e:report      # open the HTML report

# Official API suite: restart Terminal 1 first for a fresh database
cd backend && make test-with-hurl-and-already-launched-server

# Our tests: restart Terminal 1 first for a fresh database
scripts/run-e2e.sh -c playwright.ours.config.ts
```

To use the app by hand: `cd frontend && bun run start`, then open <http://localhost:4200>.

| Script | Does |
|---|---|
| `scripts/start-backend.sh` | Starts the backend on a new SQLite file in `.testdb/` (`backend/dev.db` is not used) |
| `scripts/seed.ts` | Creates user `johndoe` + 1 article, which the E2E suite expects |
| `scripts/run-e2e.sh` | Seeds, then runs the official E2E suite against `localhost:3000` (extra args go to Playwright; `-c playwright.ours.config.ts` runs ours) |
| `scripts/eval-bug.sh <baseline\|BXX>` | Applies a bug patch, runs both official suites and our tests on fresh databases, reverts the patch; reports in `results/<ID>/` |
| `scripts/compare.ts [BXX ...]` | Compares bug runs with the baseline; prints and writes `results/matrix.md` |

## Rules for working in this repo

- **Always start the backend with `scripts/start-backend.sh` before a test run.**
  Data left by an earlier run changes results (`/api/tags` only returns the top 10
  tags, so old data hides new tags).
- **A bug counts as detected** only if a test that passes in the baseline fails
  with the bug. The 2 E2E tests that already fail in the baseline (listed in
  `BASELINE.md`) never count.
- **Inject bugs into the app (`backend/`, `frontend/src/`), not into the tests.**
  One bug per patch in `bugs/`, evaluated one at a time; never leave a patch applied
  (`git status` should show nothing under `backend/`).
- **Do not edit the official test suites**, except for the environment fixes
  listed below. Put new tests in `tests/e2e/`; they may import the official helpers.
- Tests are written in TypeScript to match the official E2E suite.
- `frontend/realworld/CLAUDE.md` and `frontend/CLAUDE.md` come from upstream and
  describe the upstream projects. Where they conflict with this README (for
  example the rule never to edit `specs/`), this README wins.

## Changes we made to the upstream code

Only these, all needed to run the suites against a local backend:

- `frontend/src/app/core/interceptors/api.interceptor.ts`: API URL points to
  `http://localhost:3000/api` instead of the public demo `https://api.realworld.show/api`.
- `frontend/realworld/specs/e2e/{error-handling,user-fetch-errors,health}.spec.ts`:
  use the `API_BASE` setting instead of a hard-coded demo URL
  (`upstream/e2e-use-api-base.patch`).
- `backend/Makefile`: API test targets use `../frontend/realworld/specs/api/`.

Removed from the copies: the duplicate spec repo in `backend/`, the spec repo's
documentation site, and the upstream `.github/` CI configs (our own CI is in `.github/workflows/`).
