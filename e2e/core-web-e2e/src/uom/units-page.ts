import { expect, type Page } from '@playwright/test';

// The Units of Measure screen, in the words on it
export function unitsPage(page: Page) {
  const dialog = page.getByRole('dialog');
  return {
    dialog,
    measure: (name: string) =>
      page.getByRole('button', { name }).filter({ has: page.getByText(name, { exact: true }) }),
    unit: (name: string) => page.getByRole('row').filter({ has: page.getByText(name, { exact: true }) }),
    unitSwitch: (name: string) => page.getByRole('switch', { name: `Use ${name}`, exact: true }),
    button: (name: string) => page.getByRole('button', { name, exact: true }),
    message: (text: string) => page.getByRole('region', { name: /Notifications/ }).getByText(text),
    field: (label: string) => dialog.getByRole('textbox', { name: label, exact: true }),

    async openTab(name: 'Measures' | 'Packing Units') {
      await page.getByRole('tab', { name }).click();
    },

    // Types into the open form's fields, each by its label
    async fill(fields: Record<string, string>) {
      for (const [label, value] of Object.entries(fields)) {
        await dialog.getByRole('textbox', { name: label, exact: true }).fill(value);
      }
    },

    // Presses a button of the open form or question
    async press(name: string) {
      await dialog.getByRole('button', { name, exact: true }).click();
    },

    // Presses it, and waits for the form or question to close
    async finish(name: string) {
      await dialog.getByRole('button', { name, exact: true }).click();
      await expect(dialog).toBeHidden();
    },

    // Narrows the units to those a text finds
    async search(text: string) {
      await page.getByRole('textbox', { name: 'Search all...' }).fill(text);
    },
  };
}
