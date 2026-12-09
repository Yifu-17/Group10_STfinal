// Shared helpers for our tests. Reuses the official helpers where possible.
import { APIRequestContext, Page, expect } from '@playwright/test';
import { API_BASE } from '../../frontend/realworld/specs/e2e/helpers/config';
import { registerUserViaAPI, createArticleViaAPI } from '../../frontend/realworld/specs/e2e/helpers/api';

export { API_BASE };

let n = 0;
/** A unique user; `tag` makes failures easier to read in the database. */
export function uniqueUser(tag: string) {
  const id = `${Date.now().toString(36)}${(n++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  return { username: `${tag}${id}`, email: `${tag}${id}@example.com`, password: 'password123' };
}

/** Registers a user through the API and returns the user plus its token. */
export async function apiUser(request: APIRequestContext, tag: string) {
  const user = uniqueUser(tag);
  const token = await registerUserViaAPI(request, user);
  return { ...user, token };
}

export async function apiArticle(request: APIRequestContext, token: string, title: string) {
  return createArticleViaAPI(request, token, {
    title,
    description: `About ${title}`,
    body: `Body of ${title}`,
    tagList: [],
  });
}

/** Logs the browser in by putting the token where the Angular app keeps it. */
export async function loginWithToken(page: Page, token: string) {
  await page.goto('/', { waitUntil: 'load' });
  await page.evaluate(t => localStorage.setItem('jwtToken', t), token);
  await page.reload({ waitUntil: 'load' });
  await expect(page.locator('a[href="/settings"]')).toBeVisible();
}

export const auth = (token: string) => ({ Authorization: `Token ${token}` });
