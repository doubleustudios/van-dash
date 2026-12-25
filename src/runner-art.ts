import goldKid from './assets/runners/gold-kid.svg?url&no-inline';
import leaderMarina from './assets/runners/leader-marina.svg?url&no-inline';
import rockMan from './assets/runners/rock-man.svg?url&no-inline';
import shadehog from './assets/runners/shadehog.svg?url&no-inline';
import splashKid from './assets/runners/splash-kid.svg?url&no-inline';
import tidepop from './assets/runners/tidepop.svg?url&no-inline';
import zappit from './assets/runners/zappit.svg?url&no-inline';
import zoomhog from './assets/runners/zoomhog.svg?url&no-inline';
import { RUNNERS, type Runner } from './logic/runners.ts';

/** Each runner's picture file. Where they came from is in src/assets/runners/SOURCES.md. */
export const runnerArt: Record<Runner, string> = {
  zoomhog,
  shadehog,
  tidepop,
  zappit,
  'rock-man': rockMan,
  'gold-kid': goldKid,
  'splash-kid': splashKid,
  'leader-marina': leaderMarina,
};

export type Pictures = ReadonlyMap<Runner, HTMLImageElement>;

/** Gets every picture ready to draw. One that does not arrive is left out. */
export async function loadPictures(): Promise<Pictures> {
  const pictures = new Map<Runner, HTMLImageElement>();
  await Promise.all(
    RUNNERS.map(
      (runner) =>
        new Promise<void>((resolve) => {
          const picture = new Image();
          picture.onload = () => {
            pictures.set(runner, picture);
            resolve();
          };
          picture.onerror = () => resolve();
          picture.src = runnerArt[runner];
        }),
    ),
  );
  return pictures;
}
