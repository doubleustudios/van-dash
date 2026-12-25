import type { Page } from '@playwright/test';
import { gameConfig } from '../src/game.config.ts';
import { RULES, type Round } from '../src/logic/dash.ts';
import { edgesOf, LEVEL } from '../src/logic/level.ts';
import type { PlayScene } from '../src/scenes/play-scene.ts';
import { theme } from '../src/theme.ts';
import { words } from '../src/ui/words.ts';

/**
 * What the browser tests need to know about this game. The rules are in
 * play.spec.ts and ipad.spec.ts; the other tests are about the shared parts.
 */
export const game = {
  ...gameConfig,
  /** Two scores to finish with. Every round is won. */
  highScore: 21,
  lowScore: 8,
  /** Words on the title screen that the test of new versions can change. */
  titleWords: words.howToPlay,
  /** What the end screen says about a score. */
  scoreWords: (score: number) => words.found(score),
  /** A place on the path, which is drawn in the primary colour. */
  primarySpot: { x: 100, y: 708 },
  primary: theme.colors.primary,
} as const;

interface TestWindow {
  __test: {
    game: { scene: { getScene(name: string): PlayScene; isPaused(name: string): boolean } };
  };
}

/** The round being played, straight from the scene. */
export const round = (page: Page) =>
  page.evaluate(() => (window as unknown as TestWindow).__test.game.scene.getScene('play').round);

export const isPaused = (page: Page) =>
  page.evaluate(() => (window as unknown as TestWindow).__test.game.scene.isPaused('play'));

/** Puts the runner on the path at `x`, with anything else about the round. */
export const putRunner = (page: Page, x: number, more: Partial<Round> = {}) =>
  page.evaluate(
    (values) => {
      const scene = (window as unknown as TestWindow).__test.game.scene.getScene('play');
      scene.round = { ...scene.round, phase: 'running', phaseMs: 0, height: 0, rise: 0, onGround: true, ...values };
    },
    { x, ...more },
  );

/** Puts the runner one step from the rainbow. */
export const reachRainbow = (page: Page) =>
  putRunner(page, LEVEL.length - 10, { flag: LEVEL.flags.length - 1 });

/** Skips to the last moment of the round, with this score. */
export const finishRound = (page: Page, score: number) =>
  putRunner(page, LEVEL.length + 500, { score, phase: 'cheering', phaseMs: RULES.cheerMs - 60 });

/** Puts the runner one moment away from the first gem, with none found and no others left. */
export const earnPoint = (page: Page) => {
  const [first, ...others] = LEVEL.gems;
  return putRunner(page, first!.x - 100, { score: 0, flag: 0, found: others.map(({ id }) => id) });
};

/** Puts the runner one moment away from a plant. */
export const bumpIntoPlant = (page: Page) => putRunner(page, LEVEL.plants[0]!.x - 100, { flag: 0 });

/** Whose picture the scene is showing. */
export const drawnRunner = (page: Page) =>
  page.evaluate(() => {
    const scene = (window as unknown as TestWindow).__test.game.scene.getScene('play');
    const holders = scene.children.list as unknown as { list?: { type: string; texture: { key: string } }[] }[];
    return holders.flatMap(({ list }) => list ?? []).find(({ type }) => type === 'Image')?.texture.key.split('@')[0];
  });

/**
 * Plays from where the runner is to the rainbow, calling `jump` a little
 * before everything in the way, and again after a bump. `jump` is a real key,
 * click or tap. With no graphics card the game runs slowly, so this waits for
 * the rainbow and not for a time.
 */
export async function playToTheRainbow(page: Page, jump: () => Promise<void>): Promise<void> {
  const next = async () => {
    const seen = await page.waitForFunction(
      (edges) => {
        const { round } = (window as unknown as TestWindow).__test.game.scene.getScene('play');
        if (round.phase === 'cheering' || round.phase === 'over') return 'rainbow';
        const near = edges.some((edge) => edge > round.x && edge - round.x < 140);
        return round.phase === 'running' && round.onGround && near ? 'jump' : false;
      },
      edgesOf(LEVEL),
      { timeout: 60_000 },
    );
    return seen.jsonValue();
  };
  while ((await next()) === 'jump') await jump();
}
