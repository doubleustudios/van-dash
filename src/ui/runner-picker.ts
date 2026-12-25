import { button } from '../kit/parts.ts';
import { RUNNERS, runnerBeside, type Runner } from '../logic/runners.ts';
import { runnerArt } from '../runner-art.ts';
import { words } from './words.ts';

export function runnerPicture(runner: Runner): HTMLImageElement {
  const picture = document.createElement('img');
  picture.className = 'runner-picture';
  picture.src = runnerArt[runner];
  picture.alt = '';
  picture.draggable = false;
  return picture;
}

export interface RunnerPicker {
  readonly element: HTMLElement;
  /** Picks the runner this many places along the line. */
  step(places: number): void;
}

/** A line of runners to pick from. One is always picked. */
export function runnerPicker(first: Runner, onPick: (runner: Runner) => void): RunnerPicker {
  let picked = first;
  const element = document.createElement('div');
  element.className = 'runner-picker';

  const show = () => {
    for (const [runner, one] of cards) one.setAttribute('aria-pressed', String(runner === picked));
  };
  const pick = (runner: Runner) => {
    picked = runner;
    show();
    onPick(runner);
  };
  const cards = RUNNERS.map((runner) => {
    const card = button({ label: words.runners[runner], kind: 'plain', onPress: () => pick(runner) });
    card.classList.add('runner-card');
    card.prepend(runnerPicture(runner));
    return [runner, card] as const;
  });
  element.append(...cards.map(([, card]) => card));
  show();
  return { element, step: (places) => pick(runnerBeside(picked, places)) };
}
