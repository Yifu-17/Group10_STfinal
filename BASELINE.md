# Baseline (unmodified app)

Environment: macOS (arm64), Bun 1.4.5, Hurl 8.1.0, Chromium (Playwright), versions in `VERSIONS.txt`.
Each suite ran on its own fresh database (`scripts/start-backend.sh`).

## Results

| Suite | Result |
|---|---|
| Official E2E (Playwright, `@security` excluded) | 124 tests: **122 passed, 2 failed** |
| Official API (Hurl) | 13 files / 157 requests: **all passed** |

When judging injected bugs, a bug counts as detected only if a test that passes
here fails on the buggy version. The 2 failing tests below are excluded.

## The 2 E2E tests that fail on the unmodified app

Both failed in every run (4 runs).

1. **`comments.spec.ts:105` — should require login to post comment.**
   Defect in the test: the locator `a[href="/login"]` matches two links (the navbar
   "Sign in" and the one above the comment box), so Playwright's strict mode fails.
   It would also fail against the public demo backend.

2. **`user-fetch-errors.spec.ts:137` — persist token across reloads in unavailable mode.**
   The two "spec-compliant" backends behave differently. With an invalid token, the
   local Nitro backend answers `GET /api/articles` with 401, while the public demo
   backend answers 200. The frontend logs out on 401 and clears the token, so the test
   fails. The API spec only says "Auth is optional" for this endpoint and does not
   define what happens with an invalid token.

## Problems found while setting up (fixed for our runs)

| Problem | Effect | What we did |
|---|---|---|
| 3 spec files hard-code `https://api.realworld.show/api` and ignore `API_BASE` | 20 tests fail against any local backend (their mocks never match) | Use `API_BASE`; `upstream/e2e-use-api-base.patch` |
| Tests assume the demo backend's seeded user `johndoe` | `social.spec.ts` follow/profile/feed tests fail | `scripts/seed.ts` creates johndoe + 1 article |
| Tests leave data behind and depend on database state | On a reused database, `navigation.spec.ts:139` (popular tags) and `tags.hurl` fail, since `/api/tags` returns only the top 10 tags | Fresh database per run (`scripts/start-backend.sh`) |

Before these fixes the first run had 99 passed, 24 failed, 1 flaky.
