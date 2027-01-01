import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { expect, type Organization, test, type User } from '../support/test';
import { unitsPage } from './units-page';

const EVERYTHING = [
  ORG_UOM.view,
  ORG_UOM.add,
  ORG_UOM.edit,
  ORG_UOM.delete,
  ORG_UOM.measures.view,
  ORG_UOM.measures.add,
  ORG_UOM.measures.edit,
  ORG_UOM.measures.delete,
  ORG_UOM.activity.view,
];
const API = '/commerce-api/org/uom';
const maund = {
  kind: 'MEASURE',
  measure: 'WEIGHT',
  name: 'Maund',
  symbol: 'md',
  uomQty: 1,
  baseUomQty: 40,
  decimals: 0,
};

// Adds units through the API, for what is there before a test begins
async function add(user: User, ...units: object[]) {
  const web = await user.web();
  for (const unit of units) {
    const reply = await web.post(API, unit);
    expect(reply.status, reply.text).toBe(201);
  }
}

const everyone = (org: Organization) => org.userWith(...EVERYTHING);

test('signs in, finds the units from the workspace, and adds a unit of the list', async ({ org, signIn }) => {
  const page = await signIn(await everyone(org));
  const units = unitsPage(page);

  await page.getByRole('button', { name: /Test organization/ }).click();
  await expect(page.getByRole('heading', { name: 'Units of Measure' })).toBeVisible();
  await units.measure('Weight').click();
  await units.unitSwitch('Gram').click();

  await expect(units.message('Gram added.')).toBeVisible();
  await expect(units.unitSwitch('Gram')).toBeChecked();
  // Gram is sized in kilogram, which came with it
  await expect(units.unitSwitch('Kilogram')).toBeChecked();
  await expect(units.measure('Weight')).toContainText('2 on');

  await page.reload();
  await units.measure('Weight').click();
  await expect(units.unitSwitch('Gram')).toBeChecked();
});

test('keeps a unit another one is sized in, and says why', async ({ org, openUnits }) => {
  const user = await everyone(org);
  await add(user, { kind: 'STANDARD', unCode: 'GRM' });
  const units = unitsPage(await openUnits(user));
  await units.measure('Weight').click();

  await units.unitSwitch('Kilogram').click();

  await expect(units.message("g are sized in kg, so it can't be removed.")).toBeVisible();
  await expect(units.unitSwitch('Kilogram')).toBeChecked();
});

test('takes a unit off again', async ({ org, openUnits }) => {
  const user = await everyone(org);
  await add(user, { kind: 'STANDARD', unCode: 'GRM' });
  const units = unitsPage(await openUnits(user));
  await units.measure('Weight').click();

  await units.unitSwitch('Gram').click();

  await expect(units.message('Gram removed.')).toBeVisible();
  await expect(units.unitSwitch('Gram')).not.toBeChecked();
});

test("adds, changes and removes a unit of the organization's own", async ({ org, openUnits }) => {
  const units = unitsPage(await openUnits(await everyone(org)));
  await units.measure('Weight').click();

  await units.button('Add Unit').click();
  // The size reads as a sentence once the unit has a name: 1 Maund = 40 kg
  await units.fill({ Name: 'Maund', Symbol: 'md', Maund: '1', kg: '40' });
  await units.finish('Add Unit');
  await expect(units.unit('Maund')).toContainText('1 md = 40 kg');
  await expect(units.unit('Maund')).toContainText('Your own');

  await units.unit('Maund').getByRole('button', { name: 'Edit' }).click();
  await units.fill({ kg: '37', Decimals: '2' });
  await units.finish('Save Changes');
  await expect(units.unit('Maund')).toContainText('1 md = 37 kg');
  await expect(units.unit('Maund')).toContainText('2 decimals');

  await units.unit('Maund').getByRole('button', { name: 'Remove' }).click();
  await units.finish('Remove');
  await expect(units.message('Maund removed.')).toBeVisible();
  await expect(units.unit('Maund')).toHaveCount(0);
});

test('says on the field what is wrong with a unit, and keeps what was typed', async ({ org, openUnits }) => {
  const units = unitsPage(await openUnits(await everyone(org)));
  await units.measure('Weight').click();
  await units.button('Add Unit').click();

  await units.press('Add Unit');
  await expect(units.dialog.getByText('Name is required')).toBeVisible();
  await expect(units.dialog.getByText('Symbol is required')).toBeVisible();
  await expect(units.dialog.getByText('Quantity is required')).toBeVisible();

  // Only the server knows that the list has this symbol
  await units.fill({ Name: 'Maund', Symbol: 'pc', kg: '40' });
  await units.press('Add Unit');
  await expect(units.field('Symbol')).toHaveAttribute('aria-invalid', 'true');
  await expect(units.field('Name')).toHaveValue('Maund');
});

test("adds a measure of the organization's own, renames it, and removes it once it is empty", async ({
  org,
  openUnits,
}) => {
  const units = unitsPage(await openUnits(await everyone(org)));

  await units.button('Add Measure').click();
  await expect(units.field('Name')).toBeFocused();
  await units.fill({ Name: 'Hardness', 'Unit Name': 'Shore', Symbol: 'Sh' });
  await units.finish('Add Measure');
  await expect(units.unit('Shore')).toBeVisible();
  await expect(units.button('Remove').first()).toBeDisabled();

  await units.button('Rename').click();
  await units.fill({ Name: 'Toughness' });
  await units.finish('Save Changes');
  await expect(units.measure('Toughness')).toBeVisible();

  await units.unit('Shore').getByRole('button', { name: 'Remove' }).click();
  await units.finish('Remove');
  await expect(units.unit('Shore')).toHaveCount(0);
  await units.button('Remove').click();
  await units.finish('Remove');
  await expect(units.measure('Toughness')).toHaveCount(0);
});

test('sizes a packing unit in another one', async ({ org, openUnits }) => {
  const page = await openUnits(await everyone(org));
  const units = unitsPage(page);
  await units.openTab('Packing Units');

  await units.unitSwitch('Dozen').click();
  await expect(units.unitSwitch('Piece')).toBeChecked();

  await units.button('Add Packing Unit').click();
  await units.fill({ Name: 'Score', Symbol: 'score' });
  await units.dialog.getByRole('combobox', { name: 'Always a Number Of' }).click();
  await page.getByRole('option', { name: /Piece/ }).click();
  await units.fill({ pc: '20' });
  await units.finish('Add Packing Unit');
  await units.search('score');
  await expect(units.unit('Score')).toContainText('1 score = 20 pc');
});

test('finds a measure and a unit by name', async ({ org, openUnits }) => {
  const page = await openUnits(await everyone(org));
  const units = unitsPage(page);

  await page.getByRole('searchbox', { name: 'Search measures...' }).fill('press');
  await expect(units.measure('Weight')).toHaveCount(0);
  await units.measure('Pressure').click();
  await units.search('pascal');

  await expect(units.unit('Pascal')).toBeVisible();
  await expect(units.unit('Bar')).toHaveCount(0);
});

test('shows who did what in a drawer over the whole page', async ({ org, openUnits }) => {
  const user = await everyone(org);
  await add(user, maund);
  const page = await openUnits(user);
  const units = unitsPage(page);

  await units.button('Activity').click();

  await expect(units.dialog.getByText(/Maund/).first()).toBeVisible();
  await expect(units.dialog.getByText(/Test/).first()).toBeVisible();
  // Once it has slid in, it reaches from the top of the screen, over the top bar, to the bottom, along the right edge
  const screen = page.viewportSize() ?? { width: 0, height: 0 };
  await expect
    .poll(() => units.dialog.boundingBox())
    .toEqual({ x: screen.width - 640, y: 0, width: 640, height: screen.height });

  await page.keyboard.press('Escape');
  await expect(units.dialog).toBeHidden();
  await expect(page).toHaveURL(/\/uom$/);
});

test('lets someone who may only look change nothing', async ({ org, openUnits }) => {
  await add(await everyone(org), maund);
  const page = await openUnits(await org.userWith(ORG_UOM.view, ORG_UOM.measures.view));
  const units = unitsPage(page);
  await units.measure('Weight').click();

  await expect(units.unit('Maund')).toBeVisible();
  await expect(units.button('Add Unit')).toHaveCount(0);
  await expect(units.button('Add Measure')).toHaveCount(0);
  await expect(units.button('Activity')).toHaveCount(0);
  await expect(units.unit('Maund').getByRole('button')).toHaveCount(0);
  await expect(page.getByRole('switch')).toHaveCount(0);
});

test('shows what someone else changes without reloading', async ({ org, openUnits }) => {
  const other = await everyone(org);
  const units = unitsPage(await openUnits(await org.userWith(ORG_UOM.view, ORG_UOM.measures.view)));
  await units.measure('Weight').click();
  await expect(units.unit('Gram')).toBeVisible();
  await expect(units.unit('Maund')).toHaveCount(0);

  await add(other, maund);

  await expect(units.unit('Maund')).toBeVisible();
});
