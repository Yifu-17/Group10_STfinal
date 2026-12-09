import { defineConfig } from '@playwright/test';
import base from './playwright.config';

/** Our gap-closing tests in ../tests/e2e, same settings as the official suite. */
export default defineConfig({
  ...base,
  testDir: '../tests/e2e',
});
