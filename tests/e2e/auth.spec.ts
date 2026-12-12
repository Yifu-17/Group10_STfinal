// B01, B02: after a password change, only the new password works.
import { test, expect } from '@playwright/test';
import { register, login, logout } from '../../frontend/realworld/specs/e2e/helpers/auth';
import { updateProfile } from '../../frontend/realworld/specs/e2e/helpers/profile';
import { uniqueUser } from './helpers';

test('can log in with a changed password', async ({ page }) => {
  const user = uniqueUser('pw');
  await register(page, user.username, user.email, user.password);

  await updateProfile(page, { password: 'newpassword456' });
  await logout(page);

  await login(page, user.email, 'newpassword456');
  await expect(page.locator(`a[href="/profile/${user.username}"]`)).toBeVisible();
});

test('cannot log in with the old password after changing it', async ({ page }) => {
  const user = uniqueUser('old');
  await register(page, user.username, user.email, user.password);

  await updateProfile(page, { password: 'newpassword456' });
  await logout(page);

  await page.goto('/login', { waitUntil: 'load' });
  await page.fill('input[name="email"]', user.email);
  await page.fill('input[name="password"]', user.password);
  await page.click('button[type="submit"]');

  await expect(page.locator('.error-messages')).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.locator(`a[href="/profile/${user.username}"]`)).toHaveCount(0);
});
