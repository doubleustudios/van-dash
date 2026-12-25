import { icon } from '../kit/icons.ts';
import { button, panel, row, text } from '../kit/parts.ts';
import type { Screen } from '../kit/screens.ts';
import type { Runner } from '../logic/runners.ts';
import { runnerPicture } from './runner-picker.ts';
import { words } from './words.ts';

export interface Ending {
  runner: Runner;
  score: number;
  /** Whether every gem on the path was found. */
  everyGem: boolean;
  noBumps: boolean;
  newBest: boolean;
  /** Gems from the maths bonus, or null when it has not been played. */
  bonus: number | null;
}

export interface EndScreen extends Screen {
  show(ending: Ending): void;
}

/** One kind thing to say about the run. */
function praise({ everyGem, noBumps }: Ending): string {
  if (everyGem) return words.everyGem;
  return noBumps ? words.noBumps : words.moreGems;
}

export function endScreen(
  first: Ending,
  options: {
    readAloud: (words: () => string) => HTMLElement;
    onPlayAgain: () => void;
    onHome: () => void;
    onBonus: () => void;
  },
): EndScreen {
  let spoken = '';
  const box = panel();
  const element = document.createElement('section');
  element.className = 'end-screen';
  element.append(box);

  const again = button({ label: words.playAgain, kind: 'go', icon: 'again', onPress: options.onPlayAgain });
  const bonus = button({ label: words.bonus, icon: 'gem', onPress: options.onBonus });
  const home = button({ label: words.leave, kind: 'plain', icon: 'home', onPress: options.onHome });
  const readAloud = options.readAloud(() => spoken);

  const show = (ending: Ending) => {
    const lines = [
      ending.bonus === null ? praise(ending) : words.bonusDone(ending.bonus),
      ending.newBest ? words.newBest : null,
    ].filter((line) => line !== null);
    spoken = [words.won, words.found(ending.score), ...lines].join(' ');

    const count = document.createElement('div');
    count.className = 'end-score';
    count.append(runnerPicture(ending.runner), icon('gem'), String(ending.score));
    count.setAttribute('role', 'img');
    count.setAttribute('aria-label', words.found(ending.score));
    bonus.hidden = ending.bonus !== null;
    box.replaceChildren(
      text('h2', words.won),
      count,
      ...lines.map((line) => text('p', line)),
      row(readAloud, again, bonus),
      home,
    );
  };
  show(first);
  return { element, focus: again, show };
}
