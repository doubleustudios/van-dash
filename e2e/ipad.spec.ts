import type { Page } from '@playwright/test';
import { words } from '../src/ui/words.ts';
import { earnPoint, finishRound, game, isPaused, playToTheRainbow, round } from './game.ts';
import { expect, named, settled, test } from './site.ts';

const turn = async (page: Page) => {
  const { width, height } = page.viewportSize()!;
  await page.setViewportSize({ width: height, height: width });
};

test('can be played with only touch', async ({ page, site }) => {
  await page.goto(site.url('my-game'));
  await named(page, words.runners['splash-kid']).tap();
  await expect(named(page, words.runners['splash-kid'])).toHaveAttribute('aria-pressed', 'true');
  await named(page, words.play).tap();
  await expect(named(page, words.pause)).toBeVisible();
  await settled(page);

  await page.touchscreen.tap(700, 400);
  await expect.poll(async () => (await round(page)).jumps).toBe(1);
  await earnPoint(page);
  await expect(page.getByRole('img', { name: `${words.score}: 1` })).toBeVisible();

  await named(page, words.pause).tap();
  await expect(page.getByRole('dialog', { name: words.paused })).toBeVisible();
  await named(page, words.carryOn).tap();
  await finishRound(page, game.highScore);
  await expect(page.getByRole('heading', { name: words.won })).toBeVisible();
  await settled(page);
  await named(page, words.playAgain).tap();
  await expect(named(page, words.pause)).toBeVisible();
});

test('the whole level can be finished with only taps', async ({ page, site }) => {
  test.setTimeout(240_000);
  await page.goto(site.url('my-game'));
  await named(page, words.play).tap();
  await expect(named(page, words.pause)).toBeVisible();
  await playToTheRainbow(page, () => page.touchscreen.tap(400, 300));
  await expect(page.getByRole('heading', { name: words.won })).toBeVisible();
});

test('asks to be turned when held upright, and carries on where it was', async ({ page, site }) => {
  await page.goto(site.url('my-game'));
  await named(page, words.play).tap();
  await expect(named(page, words.pause)).toBeVisible();
  await settled(page);
  await expect.poll(() => isPaused(page)).toBe(false);

  const message = page.getByText('Please turn your screen sideways to play.');
  await turn(page);
  await expect(message).toBeVisible();
  expect(await isPaused(page)).toBe(true);
  const before = await round(page);
  await page.waitForTimeout(400);
  expect(await round(page)).toEqual(before);

  await turn(page);
  await expect(message).toBeHidden();
  await expect.poll(async () => (await round(page)).x).toBeGreaterThan(before.x);
  expect(await isPaused(page)).toBe(false);
});

test('waits when it is opened upright', async ({ page, site }) => {
  await turn(page);
  await page.goto(site.url('my-game'));
  await expect(page.getByText('Please turn your screen sideways to play.')).toBeVisible();
  await turn(page);
  await named(page, words.play).tap();
  await expect(named(page, words.pause)).toBeVisible();
  await settled(page);
  await expect.poll(() => isPaused(page)).toBe(false);
});
