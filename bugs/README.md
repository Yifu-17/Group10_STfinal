# Injected bugs

Each bug is one patch file (`BXX.patch`) that changes one or two lines of the
backend. Bugs are evaluated one at a time: `scripts/eval-bug.sh` applies the patch,
runs both official suites, and reverts it. Never combine patches.

The list was fixed before any results were seen. All paths are under
`backend/server/routes/api/`.

| ID | Owner | Area | Bug | Where | Expected behavior it breaks | Patch |
|---|---|---|---|---|---|---|
| B01 | 蕭乃云 | Auth | Changing the password stores it without hashing, so logging in with the new password fails | `user/index.put.ts`: drop `useHashPassword` | After updating the password, the user can log in with it | Done |
| B02 | 蕭乃云 | Auth | Login ignores the password check, so a wrong password logs in | `users/login.post.ts`: `if (match)` always true | Wrong credentials return 401 | Done |
| B03 | 彭鈺婷 | Articles | Update returns the merged data but never writes it, so a reload shows the old article | `articles/[slug]/index.put.ts`: return merged data, skip `update` | An updated article keeps its new content | Done |
| B04 | 彭鈺婷 | Articles | Pagination off-by-one, so the newest article is always skipped | `articles/index.get.ts`: `skip` = `offset + 1` | `offset=0` starts at the first article | Done |
| B05 | 彭鈺婷 | Articles | Delete returns success but does not delete | `articles/[slug]/index.delete.ts`: skip the delete call | A deleted article no longer exists | Done |
| B06 | 陳繹夫 | Permissions | Any logged-in user can edit another user's article | `articles/[slug]/index.put.ts`: remove the 403 check | Only the author can edit an article | Done |
| B07 | 陳繹夫 | Comments | Comment delete permission reversed: the author cannot delete, everyone else can | `articles/[slug]/comments/[id].delete.ts`: `!==` → `===` | Only the comment author can delete it | Done |
| B08 | 陳繹夫 | Comments | Comment list is not filtered by article, so every article shows all comments | `articles/[slug]/comments/index.get.ts`: drop the `articleId` filter | Only the article's own comments are returned | Done |
| B09 | 陳繹夫 | Favorites | Unfavorite uses `connect` instead of `disconnect`, so it does nothing | `articles/[slug]/favorite/index.delete.ts` | Unfavoriting updates the state and count | Done |
| B10 | 陳繹夫 | Favorites | The `favorited` filter matches the author, so "Favorited Articles" shows your own articles | `articles/index.get.ts`: `favorited` filter uses `author` | `?favorited=X` returns the articles X favorited | Done |

## Making a patch

Start from a clean working tree (`git status` shows nothing under `backend/`).

```bash
# 1. Edit the file to introduce the bug (one or two lines)
# 2. Save the change as a patch, then restore the file
git diff -- backend/ > bugs/B01.patch
git checkout -- backend/
# 3. Check that it applies
git apply --check bugs/B01.patch
```

Before running, start the app with the patch applied once (`git apply bugs/B01.patch`,
`scripts/start-backend.sh`, try it in the browser) to confirm the bug behaves as
described and the rest of the app still works. Revert with `git apply -R bugs/B01.patch`.

## Evaluating

```bash
scripts/eval-bug.sh baseline   # once, or after changing the app or the tests
scripts/eval-bug.sh B01        # about 3 minutes; needs port 3000 free
bun scripts/compare.ts         # all bugs → prints the matrix, writes results/matrix.md
```

A test detects a bug only if it passes in the baseline (a pass on retry counts) and
fails every attempt with the bug. Raw reports in `results/<ID>/` are not committed;
`results/matrix.md` is.

The E2E suite runs against the Angular dev server, and on a slow or busy machine a
`page.goto` can time out. Such a failure is not a detection: check the error in
`results/<ID>/e2e.log` for any unexpected detection and rerun the bug if it is a
`page.goto` timeout. Keep the machine awake during a run (`caffeinate`); a sleep
in the middle invalidates that bug's results.

## Notes on results

Final matrix: `results/matrix.md`. All 10 bugs were run on one machine, and the
official-suite columns gave the same result in two full runs (after rerunning bugs
whose runs had a `page.goto` timeout or a machine sleep).

| | E2E catches | E2E misses |
|---|---|---|
| **API catches** | B02, B03, B04, B07 | B05, B06, B09 |
| **API misses** | B08, B10 | **B01** |

- **B01** (both suites miss): `errors_auth.hurl` updates the password but only
  checks for HTTP 200; it never logs in with the new password. The E2E suite tests
  bio and image updates (`settings.spec.ts`) and login with the original password
  (`auth.spec.ts`), but never a password change. No test logs in with an updated
  password.
- **B02** (both suites catch): `errors_auth.hurl` expects 401 for a wrong password,
  and `auth.spec.ts` (`should fail login with wrong password`) expects an error
  message. Both test a wrong password directly.
- **B03** (both suites catch): `articles.hurl` updates an article and reads it back,
  so the old body shows up. In E2E, `should edit an existing article` fails because
  the article page loads the article from the server and shows the old title.
  (An earlier version of the patch also returned a new slug that was never stored;
  it was changed to keep the slug so the bug is only "update not saved".)
- **B04** (both suites catch, widely): skipping the newest article breaks 8 E2E
  tests and 3 Hurl files, since many tests create an article and expect to see it
  at the top of a list.
- **B05** (E2E misses): `should delete an article` checks that the title is
  `not.toBeVisible()` on the home page right after the redirect. That check passes
  at once because the article list has not loaded yet. A probe with the same steps
  showed the title is hidden right after the redirect and visible once the list
  loads. `articles.hurl` catches it by reading the article back.
- **B07**: the API suite catches both halves (`comments.hurl`, `errors_authorization.hurl`).
  The E2E suite catches only "the author cannot delete their own comment". The
  other half, "anyone can delete someone else's comment", goes unnoticed: the E2E
  test only checks that the delete button is hidden, and the frontend hides it no
  matter what the backend allows.
- **B06** (E2E misses): same pattern as B07. The frontend hides the Edit button
  from non-authors, and no E2E test tries to edit someone else's article.
  Only `errors_authorization.hurl` catches it.
- **B08** (API misses): `comments.hurl` checks that the list has exactly 1 comment,
  but when it runs no other article has comments yet, so the unfiltered list is
  still correct. E2E catches it by chance: `should display multiple comments`
  expects 3 comments and sees comments left by earlier tests.
- **B09** (E2E misses): `should unfavorite an article` exists, but the frontend's
  favorite button flips its own state (`!this.article.favorited`) without reading
  the server's answer, and the test never reloads. The page shows "Favorite"
  while the server still has the article favorited. `favorites.hurl` catches it.
- **B10** (API misses): in `favorites.hurl` the user favorites an article they wrote
  themselves, so "favorited by X" and "written by X" return the same list, and the
  checks only look at field types. E2E catches it in `should show article count on
  profile tabs`, where the user writes 2 articles and favorites 1.
- The two suites have complementary blind spots: E2E checks what the UI shows
  right after an action, while the API suite checks shapes and status codes on
  minimal data. Bugs that show up only for a second user (B06, B07), after a
  reload (B05, B09), or with more than one article in play (B08, B10) slip past
  one suite. B01 slips past both: no test logs in with a changed password.
- Gaps to close with new tests in `tests/`: B01 (both suites), B05, B06, B09 (E2E),
  B08, B10 (API).

## Our tests (`tests/e2e/`)

One Playwright test per bug, written from the expected behavior, not from the
patches. They reuse the official helpers and add what the official tests skip:
a reload, a second user, a second article, or a login after a password change.
The first 7 target the gaps; the 2 for B02 and B07 were added afterwards so that
our suite covers all 10 bugs on its own.

| Test | Target | Adds | Catches |
|---|---|---|---|
| `auth.spec.ts` › can log in with a changed password | B01 | Logs in with the new password | B01 |
| `auth.spec.ts` › cannot log in with the old password after changing it | B02 | Logs in with the old password, expects an error | B02 |
| `articles.spec.ts` › an edited article keeps its new body after a reload | B03 | Reload after edit | B03 |
| `articles.spec.ts` › a deleted article is gone after a reload | B05 | Waits for the feed to load, opens the article URL | B05 |
| `articles.spec.ts` › another user cannot edit someone else's article | B06 | Second user calls the API (the UI hides the button) | B06 |
| `comments.spec.ts` › comments stay on their own article | B08 | Second article without comments | B08 |
| `comments.spec.ts` › another user cannot delete someone else's comment | B07 | Second user calls the API (the UI hides the delete icon) | B07, B08 |
| `favorites.spec.ts` › unfavorite is kept after a reload | B09 | Reload after unfavorite | B09 |
| `favorites.spec.ts` › Favorited Posts lists what the user favorited, not what they wrote | B10 | User writes one article, favorites another's | B10, B04 |

- With our tests added, every bug is caught by at least one suite. Every bug the
  official E2E suite misses (B01, B05, B06, B09) and every bug the API suite
  misses (B01, B08, B10) is caught by one of our Playwright tests.
- The B03 test was written when B03 still looked like a gap (see the B03 note);
  it stays as a direct persistence check.
- Our 9 tests alone catch all 10 bugs.
- The B02 test does not repeat the official "wrong password" test; it checks the
  old password after a change, which pairs with the B01 test.
- The B07 test covers the half of B07 the official E2E suite misses (another
  user deleting a comment).
- Side effects: the B10 test also catches B04 (the favorites list has one
  article, and the off-by-one skips it), and the B07 test also catches B08 (the
  unfiltered list returns another article's comment, so the delete gets 404
  instead of 403).

