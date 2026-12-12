// B07, B08: comments belong to their article, and only their author can delete them.
import { test, expect } from '@playwright/test';
import { addComment } from '../../frontend/realworld/specs/e2e/helpers/comments';
import { apiUser, apiArticle, loginWithToken, auth, API_BASE } from './helpers';

test("comments stay on their own article", async ({ page, request }) => {
  const me = await apiUser(request, 'cm');
  const a = await apiArticle(request, me.token, `With comment ${me.username}`);
  const b = await apiArticle(request, me.token, `Without comment ${me.username}`);
  await loginWithToken(page, me.token);

  await page.goto(`/article/${a}`, { waitUntil: 'load' });
  await addComment(page, `Only on A ${me.username}`);

  await page.goto(`/article/${b}`, { waitUntil: 'load' });
  await expect(page.locator('textarea[placeholder="Write a comment..."]')).toBeVisible();
  await expect(page.locator('.card:not(.comment-form) .card-block')).toHaveCount(0);
});

test("another user cannot delete someone else's comment", async ({ page, request }) => {
  const author = await apiUser(request, 'ca');
  const other = await apiUser(request, 'co');
  const slug = await apiArticle(request, author.token, `Commented ${author.username}`);
  const text = `Keep me ${author.username}`;
  await loginWithToken(page, author.token);
  await page.goto(`/article/${slug}`, { waitUntil: 'load' });
  await addComment(page, text);

  const list = await request.get(`${API_BASE}/articles/${slug}/comments`);
  const id = (await list.json()).comments[0].id;

  // The UI hides the delete icon from other users, so the other user calls the API directly.
  const res = await request.delete(`${API_BASE}/articles/${slug}/comments/${id}`, { headers: auth(other.token) });
  expect(res.status()).toBe(403);

  await page.reload({ waitUntil: 'load' });
  await expect(page.locator('.card .card-text', { hasText: text })).toBeVisible();
});
