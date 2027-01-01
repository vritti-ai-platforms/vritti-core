import { test as base, expect, type Page } from '@playwright/test';
import { newOrganization } from '../../../core-server-e2e/src/support/organization';

export type Organization = Awaited<ReturnType<typeof newOrganization>>;
export type User = Awaited<ReturnType<Organization['userWith']>>;

interface Fixtures {
  // An organization no other test sees
  org: Organization;
  // Signs a user in through the sign-in page, and lands them in their workspace
  signIn(user: User): Promise<Page>;
  // Signs a user in and opens the units
  openUnits(user: User): Promise<Page>;
}

export const test = base.extend<Fixtures>({
  // Every organization's address leads to the web server of this run, and counts as a secure one, as https does
  launchOptions: async ({ launchOptions }, use) => {
    await use({
      ...launchOptions,
      args: [
        `--host-resolver-rules=MAP *.vritti.test 127.0.0.1:${process.env.E2E_WEB_PORT}`,
        '--unsafely-treat-insecure-origin-as-secure=http://*.vritti.test',
      ],
    });
  },
  // biome-ignore lint/correctness/noEmptyPattern: Playwright reads what a fixture needs from this pattern
  org: async ({}, use) => use(await newOrganization()),
  signIn: async ({ page }, use) => {
    await use(async ({ credentials }) => {
      const { email, password, subdomain } = credentials;
      await page.goto(`http://${subdomain}.vritti.test/login`);
      await page.getByRole('textbox', { name: 'Email' }).fill(email);
      await page.getByRole('textbox', { name: 'Password' }).fill(password);
      await page.getByRole('button', { name: 'Sign in' }).click();
      await expect(page.getByRole('heading', { name: 'Sign in' })).toBeHidden();
      return page;
    });
  },
  openUnits: async ({ org, signIn }, use) => {
    await use(async (user) => {
      const page = await signIn(user);
      await page.goto(new URL(`/org/${org.id}/uom`, page.url()).href);
      return page;
    });
  },
});

export { expect };
