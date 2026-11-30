import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('shell renders and has no accessibility violations', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Human Brain' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Modes' })).toBeVisible();
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test('mode switcher updates the hash and back returns', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Pathways' }).click();
  await expect(page).toHaveURL(/#m=pathways/);
  await expect(page.getByRole('button', { name: 'Pathways' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Anatomy' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('hash restores state on load', async ({ page }) => {
  await page.goto('/#m=disorders&lb=0');
  await expect(page.getByRole('button', { name: 'Disorders' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: 'Labels' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
});

test('keyboard shortcuts switch mode and theme', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard only');
  await page.goto('/');
  await page.keyboard.press('3');
  await expect(page).toHaveURL(/#m=neuron/);
  const before = await page.locator('html').getAttribute('data-theme');
  await page.keyboard.press('t');
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', before ?? '');
});

test('lab theme has no accessibility violations', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'paper');
  await page.keyboard.press('t');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'lab');
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});
