import type { SaveDefinition } from '../kit/save.ts';
import { RUNNERS, type Runner } from './runners.ts';

/** What this game remembers between visits. */
export interface Progress {
  bestScore: number;
  roundsPlayed: number;
  /** Who was picked last. Read it with `findRunner`. */
  runner: string;
}

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0;

export const progressSave: SaveDefinition<Progress> = {
  version: 1,
  defaults: () => ({ bestScore: 0, roundsPlayed: 0, runner: RUNNERS[0] }),
  validate: (data): data is Progress =>
    typeof data === 'object' &&
    data !== null &&
    'bestScore' in data &&
    isCount(data.bestScore) &&
    'roundsPlayed' in data &&
    isCount(data.roundsPlayed) &&
    'runner' in data &&
    typeof data.runner === 'string',
  migrations: {},
};

export const pickRunner = (progress: Progress, runner: Runner): Progress => ({ ...progress, runner });

/** Counts a finished round, and keeps the score if it is the best so far. */
export const addRound = (progress: Progress, score: number): Progress => ({
  ...raiseBest(progress, score),
  roundsPlayed: progress.roundsPlayed + 1,
});

/** Raises the best score, for points earned after the round. */
export const raiseBest = (progress: Progress, score: number): Progress => ({
  ...progress,
  bestScore: Math.max(progress.bestScore, score),
});
