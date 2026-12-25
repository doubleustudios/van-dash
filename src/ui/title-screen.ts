import { button, row, text } from '../kit/parts.ts';
import type { Screen } from '../kit/screens.ts';
import type { Runner } from '../logic/runners.ts';
import { runnerPicker } from './runner-picker.ts';
import { words } from './words.ts';

export function titleScreen(options: {
  title: string;
  runner: Runner;
  bestScore: number;
  /** False when the browser is not keeping progress. */
  kept: boolean;
  readAloud: (words: () => string) => HTMLElement;
  onPick: (runner: Runner) => void;
  onPlay: () => void;
}): Screen {
  let { runner } = options;
  const best = options.bestScore > 0 ? words.best(options.bestScore) : null;
  const notKept = options.kept ? null : words.notKept;
  const spoken = () =>
    [options.title, words.howToPlay, words.picked(words.runners[runner]), words.controls, best, notKept]
      .filter(Boolean)
      .join(' ');

  const play = button({ label: words.play, kind: 'go', icon: 'play', onPress: options.onPlay });
  const picker = runnerPicker(runner, (picked) => {
    runner = picked;
    options.onPick(picked);
    // So that the next press of Enter plays.
    play.focus({ preventScroll: true });
  });
  // The arrow keys pick from anywhere, so a keyboard player need not find the line.
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'ArrowLeft') picker.step(-1);
    if (event.key === 'ArrowRight') picker.step(1);
  };
  window.addEventListener('keydown', onKey);

  const element = document.createElement('section');
  element.className = 'title-screen';
  element.append(
    text('h1', options.title),
    text('p', words.howToPlay),
    picker.element,
    text('p', words.controls),
    row(options.readAloud(spoken), play, best ? text('p', best, 'best') : null),
  );
  if (notKept) element.append(text('p', notKept, 'small'));
  return { element, focus: play, onLeave: () => window.removeEventListener('keydown', onKey) };
}
