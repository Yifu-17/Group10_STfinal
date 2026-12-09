// B01: after changing the password, the user can log in with the new one.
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
