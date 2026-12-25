/** Who can be picked, in the order they are shown. They all run and jump the same. */
export const RUNNERS = [
  'zoomhog',
  'shadehog',
  'tidepop',
  'zappit',
  'rock-man',
  'gold-kid',
  'splash-kid',
  'leader-marina',
] as const;

export type Runner = (typeof RUNNERS)[number];

/** The runner with this id, or the first when there is none, such as one taken out of the game. */
export const findRunner = (id: string): Runner => RUNNERS.find((runner) => runner === id) ?? RUNNERS[0];

/** The runner `steps` places along the line, going round at the ends. */
export function runnerBeside(runner: Runner, steps: number): Runner {
  const place = RUNNERS.indexOf(runner) + steps;
  return RUNNERS[((place % RUNNERS.length) + RUNNERS.length) % RUNNERS.length]!;
}
