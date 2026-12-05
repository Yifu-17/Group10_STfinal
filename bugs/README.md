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
| B03 | 彭鈺婷 | Articles | Update returns the merged data but never writes it, so a reload shows the old article | `articles/[slug]/index.put.ts`: return merged data, skip `update` | An updated article keeps its new content | To do |
| B04 | 彭鈺婷 | Articles | Pagination off-by-one, so the newest article is always skipped | `articles/index.get.ts`: `skip` = `offset + 1` | `offset=0` starts at the first article | To do |
| B05 | 彭鈺婷 | Articles | Delete returns success but does not delete | `articles/[slug]/index.delete.ts`: skip the delete call | A deleted article no longer exists | To do |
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

A test detects a bug only if it passes in the baseline and fails with the bug.
Raw reports in `results/<ID>/` are not committed; `results/matrix.md` is.

## Notes on results
- **B01** (both suites miss): `errors_auth.hurl` tests password updates but only checks for HTTP 200 when a valid password is submitted. It never attempts to log in with the new password. The E2E suite tests bio and image updates in `settings.spec.ts` and login with the original password in `auth.spec.ts`, but does not test password changes. Neither suite verifies that the updated password can be used to log in.
- **B02** (both suites catch): The API suite (`errors_auth.hurl`) expects HTTP 401 when logging in with an incorrect password, but the backend returns a successful login response. The E2E suite (`auth.spec.ts`, `should fail login with wrong password`) fails because the expected error message is not displayed. Both suites catch the bug because they explicitly test login with an incorrect password.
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
  reload (B09), or with more than one article in play (B08, B10) slip past one suite.
