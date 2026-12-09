// B08: an article only shows its own comments.
import { test, expect } from '@playwright/test';
import { addComment } from '../../frontend/realworld/specs/e2e/helpers/comments';
import { apiUser, apiArticle, loginWithToken } from './helpers';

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
