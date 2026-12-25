import type { Page } from '@playwright/test';
import { LEVEL } from '../src/logic/level.ts';
import { RUNNERS } from '../src/logic/runners.ts';
import { words } from '../src/ui/words.ts';
import {
  drawnRunner,
  earnPoint,
  finishRound,
  game,
  isPaused,
  playToTheRainbow,
  putRunner,
  round,
} from './game.ts';
import { colorAt, expect, named, openAndPlay, settled, test } from './site.ts';

test('can be played with only a mouse', async ({ page, site }) => {
  await page.goto(site.url('my-game'));
  await expect(page).toHaveTitle(game.title);
  await expect(page.getByRole('heading', { name: game.title })).toBeVisible();
  await named(page, words.runners.tidepop).click();
  await expect(named(page, words.runners.tidepop)).toHaveAttribute('aria-pressed', 'true');
  await named(page, words.play).click();
  await expect(named(page, words.pause)).toBeVisible();
  await settled(page);
  expect(await drawnRunner(page)).toBe('tidepop');

  await expect(page.getByText(words.hint)).toBeVisible();
  await page.mouse.click(700, 400);
  await expect.poll(async () => (await round(page)).jumps).toBe(1);
  await expect(page.getByText(words.hint)).toBeHidden();
  await earnPoint(page);
  await expect(page.getByRole('img', { name: `${words.score}: 1` })).toBeVisible();

  await finishRound(page, game.highScore);
  await expect(page.getByRole('heading', { name: words.won })).toBeVisible();
  await settled(page);
  await named(page, words.playAgain).click();
  await expect(page.getByRole('img', { name: `${words.score}: 0` })).toBeVisible();
});

test('can be played with only a keyboard', async ({ page, site }) => {
  await page.goto(site.url('my-game'));
  await expect(named(page, words.play)).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowLeft');
  await expect(named(page, words.runners.shadehog)).toHaveAttribute('aria-pressed', 'true');
  await expect(named(page, words.play)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(named(page, words.pause)).toBeVisible();
  await settled(page);
  expect(await drawnRunner(page)).toBe('shadehog');

  for (const key of ['Space', 'ArrowUp', 'w']) {
    await putRunner(page, 0, { jumps: 0 });
    await page.keyboard.press(key);
    await expect.poll(async () => (await round(page)).jumps, key).toBe(1);
  }

  // A key held down while pausing must still work afterwards.
  await putRunner(page, 0, { jumps: 0 });
  await page.keyboard.down('Space');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: words.paused })).toBeVisible();
  await expect(named(page, words.carryOn)).toBeFocused();
  await page.keyboard.up('Space');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect.poll(() => isPaused(page)).toBe(false);
  await putRunner(page, 0, { jumps: 0 });
  await page.keyboard.press('Space');
  await expect.poll(async () => (await round(page)).jumps).toBe(1);

  await finishRound(page, game.lowScore);
  await expect(page.getByRole('heading', { name: words.won })).toBeVisible();
  await settled(page);
  await expect(named(page, words.playAgain)).toBeFocused();
  await page.keyboard.press('Space');
  await expect(named(page, words.pause)).toBeVisible();
});

test('Space jumps after a button was clicked, and does not press it again', async ({ page, site }) => {
  await openAndPlay(page, site);
  await named(page, 'Turn sound off').click();
  await named(page, words.pause).click();
  await named(page, words.carryOn).click();
  await expect.poll(() => isPaused(page)).toBe(false);
  await putRunner(page, 0, { jumps: 0 });
  await page.keyboard.press('Space');
  await expect.poll(async () => (await round(page)).jumps).toBe(1);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(named(page, 'Turn sound on')).toBeVisible();
});

test('every runner can be picked and played, and is remembered', async ({ page, site }) => {
  test.setTimeout(120_000);
  await page.goto(site.url('my-game'));
  for (const [index, runner] of RUNNERS.entries()) {
    await named(page, words.runners[runner]).click();
    await named(page, words.play).click();
    await expect(named(page, words.pause)).toBeVisible();
    await settled(page);
    expect(await drawnRunner(page)).toBe(runner);
    await page.mouse.click(700, 400);
    await expect.poll(async () => (await round(page)).jumps).toBe(1);
    await finishRound(page, index);
    await expect(page.locator('.end-score img')).toHaveAttribute('src', new RegExp(`${runner}-.*svg`));
    await settled(page);
    await named(page, words.leave).click();
    await expect(named(page, words.play)).toBeVisible();
    await settled(page);
  }
  await page.reload();
  await expect(named(page, words.runners[RUNNERS.at(-1)!])).toHaveAttribute('aria-pressed', 'true');
});

test('a bump goes back to the last flag, and the run carries on', async ({ page, site }) => {
  await openAndPlay(page, site);
  await putRunner(page, LEVEL.plants[2]!.x - 80, { flag: 2, score: 5, bumps: 0 });
  await expect.poll(async () => (await round(page)).bumps).toBe(1);
  await expect.poll(async () => (await round(page)).phase).toBe('running');
  const after = await round(page);
  expect(after.x).toBeGreaterThanOrEqual(LEVEL.flags[2]!);
  expect(after.x).toBeLessThan(LEVEL.plants[2]!.x);
  expect(after.score).toBe(5);
});

for (const [name, jump] of [
  ['clicks', (page: Page) => page.mouse.click(700, 400)],
  ['the Space key', (page: Page) => page.keyboard.press('Space')],
] as const) {
  test(`the whole level can be finished with only ${name}`, async ({ page, site }) => {
    test.setTimeout(240_000);
    await openAndPlay(page, site);
    await playToTheRainbow(page, () => jump(page));
    await expect(page.getByRole('heading', { name: words.won })).toBeVisible();
  });
}

test('playing ten times leaves one canvas and no errors', async ({ page, site }) => {
  await openAndPlay(page, site);
  for (let time = 1; time <= 10; time += 1) {
    await finishRound(page, time);
    await expect(named(page, words.playAgain)).toBeVisible();
    await settled(page);
    await named(page, words.playAgain).click();
    await expect(named(page, words.pause)).toBeVisible();
    await settled(page);
    await expect.poll(() => isPaused(page)).toBe(false);
    expect((await round(page)).score).toBe(0);
    await expect(page.locator('canvas')).toHaveCount(1);
  }
});

test('keeps the whole game in view, undistorted, at any window size', async ({ page, site }) => {
  await openAndPlay(page, site);
  for (const [width, height] of [
    [1920, 1080],
    [1024, 576],
    [900, 900],
    [1600, 500],
    [700, 1100],
  ] as const) {
    await page.setViewportSize({ width, height });
    const canvas = page.locator('canvas');
    await expect
      .poll(async () => {
        const box = (await canvas.boundingBox())!;
        return Math.min(Math.abs(box.width - width), Math.abs(box.height - height));
      })
      .toBeLessThan(1.5);
    const box = (await canvas.boundingBox())!;
    expect(box.width / box.height).toBeCloseTo(16 / 9, 1);
    expect(box.x).toBeGreaterThanOrEqual(-0.5);
    expect(box.y).toBeGreaterThanOrEqual(-0.5);
    expect(box.x + box.width).toBeLessThanOrEqual(width + 0.5);
    expect(box.y + box.height).toBeLessThanOrEqual(height + 0.5);

    // The score sits 24 game units in from the corner of the picture.
    const score = (await page.locator('.score').boundingBox())!;
    const unit = box.width / 1280;
    expect(Math.abs(score.x - (box.x + 24 * unit))).toBeLessThan(1.5);
    expect(Math.abs(score.y - (box.y + 24 * unit))).toBeLessThan(1.5);

    // A click still reaches the game.
    await putRunner(page, 0, { jumps: 0 });
    await page.mouse.click(box.x + 700 * unit, box.y + 400 * unit);
    await expect.poll(async () => (await round(page)).jumps).toBe(1);
  }
});

test.describe('on a Retina screen', () => {
  test.use({ deviceScaleFactor: 2 });

  test('draws every pixel of the screen and still uses 1280x720 positions', async ({ page, site }) => {
    await openAndPlay(page, site);
    const size = await page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => ({
      width: canvas.width,
      height: canvas.height,
      shown: canvas.getBoundingClientRect().width,
    }));
    expect(size).toEqual({ width: 2560, height: 1440, shown: 1280 });
    // The bottom left corner of the path, which would be in the middle if positions were pixels.
    await expect.poll(() => colorAt(page, game.primarySpot.x, game.primarySpot.y)).toBe(game.primary);
  });
});
