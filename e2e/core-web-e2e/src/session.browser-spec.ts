import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { expect, test } from './support/test';
import { unitsPage } from './uom/units-page';

// The access token lasts 15 minutes and is refreshed after 12
const UNTIL_REFRESH_MS = 12 * 60_000 + 5_000;

test('a tab keeps working after another tab refreshed the session', async ({ org, openUnits }) => {
  const page = await openUnits(await org.userWith(ORG_UOM.view, ORG_UOM.measures.view));
  const units = unitsPage(page);
  await expect(units.measure('Volume')).toBeVisible();

  const other = await page.context().newPage();
  await other.clock.install();
  await other.goto(page.url());
  await expect(unitsPage(other).measure('Volume')).toBeVisible();
  const refreshed = other.waitForResponse((response) => response.url().includes('/auth/refresh-tokens'));
  await other.clock.fastForward(UNTIL_REFRESH_MS);
  expect((await refreshed).ok()).toBe(true);

  const refused: string[] = [];
  page.on('response', (response) => {
    if (response.status() === 401) refused.push(response.url());
  });
  await units.measure('Volume').click();
  await expect(page.getByText('Litre', { exact: true }).first()).toBeVisible();

  expect(refused).toEqual([]);
});

test('the workspace and the screens it loads share one token, refreshed once', async ({ org, openUnits }) => {
  const page = await openUnits(await org.userWith(ORG_UOM.view, ORG_UOM.measures.view));
  const asked: string[] = [];
  page.on('request', (request) => {
    if (/access-token|refresh-tokens/.test(request.url())) asked.push(new URL(request.url()).pathname);
  });
  await page.clock.install();
  await page.reload();
  const units = unitsPage(page);
  await expect(units.measure('Volume')).toBeVisible();
  expect(asked.filter((path) => path.includes('refresh-tokens'))).toEqual([]);
  const whileOpening = asked.length;

  const refreshed = page.waitForResponse((response) => response.url().includes('/auth/refresh-tokens'));
  await page.clock.fastForward(UNTIL_REFRESH_MS);
  await refreshed;
  await units.measure('Volume').click();
  await expect(page.getByText('Litre', { exact: true }).first()).toBeVisible();

  expect(whileOpening).toBe(0);
  expect(asked).toEqual(['/api/auth/refresh-tokens']);
});
