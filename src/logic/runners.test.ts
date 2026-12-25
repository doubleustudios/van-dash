import { globSync } from 'node:fs';
import { basename } from 'node:path';
import { expect, it } from 'vitest';
import { findRunner, runnerBeside, RUNNERS } from './runners.ts';

it('has eight runners, each with a picture', () => {
  expect(new Set(RUNNERS).size).toBe(8);
  const pictures = globSync('src/assets/runners/*.svg').map((file) => basename(file, '.svg'));
  expect(pictures.sort()).toEqual([...RUNNERS].sort());
});

it('finds a runner, or the first when there is no such one', () => {
  for (const runner of RUNNERS) expect(findRunner(runner)).toBe(runner);
  expect(findRunner('nobody')).toBe(RUNNERS[0]);
});

it('goes along the line and round the ends', () => {
  expect(runnerBeside(RUNNERS[0], 1)).toBe(RUNNERS[1]);
  expect(runnerBeside(RUNNERS[0], -1)).toBe(RUNNERS[7]);
  expect(runnerBeside(RUNNERS[7], 1)).toBe(RUNNERS[0]);
});
