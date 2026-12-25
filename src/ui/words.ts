import type { Runner } from '../logic/runners.ts';

const gems = (count: number) => (count === 1 ? '1 gem' : `${count} gems`);

/** Every word this game shows, apart from its title and the shared kit's. */
export const words = {
  runners: {
    zoomhog: 'Zoomhog',
    shadehog: 'Shadehog',
    tidepop: 'Tidepop',
    zappit: 'Zappit',
    'rock-man': 'Rock Man',
    'gold-kid': 'The Gold Kid',
    'splash-kid': 'Splash Kid',
    'leader-marina': 'Leader Marina',
  } satisfies Record<Runner, string>,
  howToPlay: 'Pick a runner, then dash to the rainbow!',
  controls: 'Tap, click or press Space to jump over plants and puddles.',
  picked: (name: string) => `You picked ${name}.`,
  best: (score: number) => `Best: ${gems(score)}`,
  notKept: 'Your best score can’t be kept on this device today, but you can still play.',
  play: 'Play',
  hint: 'Tap, click or press Space to jump!',
  score: 'Gems found',
  progress: 'How far you have run',
  pause: 'Pause',
  paused: 'Game paused',
  pausedHelp: 'Take a rest. Your runner is waiting for you.',
  carryOn: 'Keep running',
  leave: 'Pick a runner',
  won: 'You did it!',
  found: (count: number) => `You found ${gems(count)}.`,
  everyGem: 'Wow! You found every gem on the path!',
  noBumps: 'Wow! You didn’t bump into anything!',
  moreGems: 'Can you find even more next time?',
  newBest: 'That’s your best score ever!',
  playAgain: 'Play again',
  bonus: 'Maths bonus',
  bonusDone: (count: number) => `The bonus gave you ${gems(count)} extra.`,
} as const;
