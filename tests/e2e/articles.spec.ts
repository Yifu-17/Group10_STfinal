// B03, B05, B06: article changes must be persisted, and only by the author.
import { test, expect } from '@playwright/test';
import { editArticle, deleteArticle } from '../../frontend/realworld/specs/e2e/helpers/articles';
import { apiUser, apiArticle, loginWithToken, auth, API_BASE } from './helpers';

test('an edited article keeps its new body after a reload', async ({ page, request }) => {
  const me = await apiUser(request, 'ed');
  const slug = await apiArticle(request, me.token, `Edit me ${me.username}`);
  await loginWithToken(page, me.token);

  await editArticle(page, slug, { body: 'The edited body' });
  await page.reload({ waitUntil: 'load' });
  await expect(page.locator('.article-content')).toContainText('The edited body');
});

test('a deleted article is gone after a reload', async ({ page, request }) => {
  const me = await apiUser(request, 'del');
  const title = `Delete me ${me.username}`;
  const slug = await apiArticle(request, me.token, title);
  await loginWithToken(page, me.token);

  await page.goto(`/article/${slug}`, { waitUntil: 'load' });
  await expect(page.locator('h1', { hasText: title })).toBeVisible();
  await deleteArticle(page);

  // Unlike the official test, wait for the feed to finish loading before checking.
  await page.click('a:has-text("Global Feed")');
  await expect(page.locator('.article-preview h1').first()).toBeVisible();
  await expect(page.locator('.article-preview h1', { hasText: title })).toHaveCount(0);

  await page.goto(`/article/${slug}`, { waitUntil: 'load' });
  await expect(page.locator('h1', { hasText: title })).toHaveCount(0);
});

test("another user cannot edit someone else's article", async ({ page, request }) => {
  const author = await apiUser(request, 'own');
  const other = await apiUser(request, 'oth');
  const title = `Mine ${author.username}`;
  const slug = await apiArticle(request, author.token, title);

  // The UI hides the Edit button, so the other user calls the API directly.
  const res = await request.put(`${API_BASE}/articles/${slug}`, {
    headers: auth(other.token),
    data: { article: { body: 'Hijacked body' } },
  });
  expect(res.status()).toBe(403);

  await loginWithToken(page, author.token);
  await page.goto(`/article/${slug}`, { waitUntil: 'load' });
  await expect(page.locator('.article-content')).toContainText(`Body of ${title}`);
  await expect(page.locator('.article-content')).not.toContainText('Hijacked');
});
