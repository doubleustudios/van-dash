import { iconButton, progressBar, scoreCounter, text } from '../kit/parts.ts';
import type { Screen } from '../kit/screens.ts';
import { words } from './words.ts';

export interface Hud extends Screen {
  setScore(score: number): void;
  setProgress(fraction: number): void;
  /** Takes away the words that say how to jump. */
  hideHint(): void;
}

/** The gems, how far there is to go and the pause button, over the game. */
export function hud(onPause: () => void): Hud {
  const score = scoreCounter(words.score, 'gem');
  const progress = progressBar(words.progress);
  const hint = text('p', words.hint, 'hint');
  const bar = document.createElement('div');
  bar.className = 'hud-bar';
  bar.append(score.element, progress.element, iconButton({ icon: 'pause', label: words.pause, onPress: onPause }));
  const element = document.createElement('section');
  element.className = 'hud';
  element.append(bar, hint);

  // Escape or P pauses from anywhere, so a keyboard player need not find the button.
  const onKey = (event: KeyboardEvent) => {
    if (event.repeat || (event.key !== 'Escape' && event.key.toLowerCase() !== 'p')) return;
    onPause();
  };
  // A button pressed with the mouse or a finger must not keep the keyboard's
  // focus, or the next press of Space would press it again and not jump. This
  // runs before the button acts, so a dialog does not give the focus back.
  const onLetGo = () => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && !active.closest('[role=dialog]')) active.blur();
  };
  window.addEventListener('keydown', onKey);
  window.addEventListener('pointerup', onLetGo, true);
  return {
    element,
    setScore: score.set,
    setProgress: progress.set,
    hideHint: () => (hint.hidden = true),
    onLeave: () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerup', onLetGo, true);
    },
  };
}
