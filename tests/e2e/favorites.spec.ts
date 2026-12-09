// B09, B10: favorites are stored on the server and listed per user.
import { test, expect } from '@playwright/test';
import { favoriteArticle, unfavoriteArticle } from '../../frontend/realworld/specs/e2e/helpers/articles';
import { apiUser, apiArticle, loginWithToken } from './helpers';

test('unfavorite is kept after a reload', async ({ page, request }) => {
  const author = await apiUser(request, 'fa');
  const me = await apiUser(request, 'fb');
  const slug = await apiArticle(request, author.token, `Fav ${author.username}`);
  await loginWithToken(page, me.token);

  await page.goto(`/article/${slug}`, { waitUntil: 'load' });
  await favoriteArticle(page);
  await unfavoriteArticle(page);

  // The button flips locally, so only a reload shows what the server stored.
  await page.reload({ waitUntil: 'load' });
  const button = page.locator('app-favorite-button button').first();
  await expect(button).toContainText('Favorite Article');
  await expect(button).not.toContainText('Unfavorite');
  await expect(button).toContainText('(0)');
});

test('Favorited Posts lists what the user favorited, not what they wrote', async ({ page, request }) => {
  const other = await apiUser(request, 'fo');
  const me = await apiUser(request, 'fm');
  const mine = `Written by me ${me.username}`;
  const theirs = `Favorited by me ${other.username}`;
  await apiArticle(request, me.token, mine);
  const slug = await apiArticle(request, other.token, theirs);
  await loginWithToken(page, me.token);

  await page.goto(`/article/${slug}`, { waitUntil: 'load' });
  await favoriteArticle(page);

  await page.goto(`/profile/${me.username}/favorites`, { waitUntil: 'load' });
  await expect(page.locator('.article-preview h1', { hasText: theirs })).toBeVisible();
  await expect(page.locator('.article-preview h1', { hasText: mine })).toHaveCount(0);
});
