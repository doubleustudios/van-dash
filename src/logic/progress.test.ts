import { expect, it } from 'vitest';
import { openSave } from '../kit/save.ts';
import { addRound, pickRunner, progressSave, raiseBest } from './progress.ts';

it('keeps the best score, not the latest, and who was picked', () => {
  const picked = pickRunner(progressSave.defaults(), 'zappit');
  const after = addRound(addRound(picked, 12), 5);
  expect(after).toEqual({ bestScore: 12, roundsPlayed: 2, runner: 'zappit' });
  expect(raiseBest(after, 14)).toEqual({ bestScore: 14, roundsPlayed: 2, runner: 'zappit' });
});

it('is there after closing and opening the game', () => {
  openSave('game', progressSave, localStorage).update((progress) => addRound(pickRunner(progress, 'tidepop'), 9));
  const save = openSave('game', progressSave, localStorage);
  expect(save.status).toBe('loaded');
  expect(save.data).toEqual({ bestScore: 9, roundsPlayed: 1, runner: 'tidepop' });
});
