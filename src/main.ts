import Phaser from 'phaser';
import { gameConfig } from './game.config.ts';
import { createKit } from './kit/kit.ts';
import { keepOffline } from './kit/offline.ts';
import { createPhaserGame } from './kit/phaser-game.ts';
import type { Round } from './logic/dash.ts';
import { LEVEL } from './logic/level.ts';
import { addRound, pickRunner, progressSave, raiseBest } from './logic/progress.ts';
import { findRunner } from './logic/runners.ts';
import { loadPictures } from './runner-art.ts';
import { PlayScene, type PlayOptions } from './scenes/play-scene.ts';
import { sounds } from './sounds.ts';
import { theme } from './theme.ts';
import { endScreen, type Ending } from './ui/end-screen.ts';
import './ui/game.css';
import { hud } from './ui/hud.ts';
import { openPauseDialog } from './ui/pause-dialog.ts';
import { titleScreen } from './ui/title-screen.ts';

const PLAY = 'play';

/** Whether a round is under way. A paused round still is. */
let playing = false;
let game: Awaited<ReturnType<typeof createPhaserGame>> | null = null;

const kit = createKit({
  config: gameConfig,
  theme,
  sounds,
  save: progressSave,
  onPause: () => {
    if (game?.scene.isActive(PLAY)) game.scene.pause(PLAY);
  },
  // The round itself pauses the scene when it is over; leave it that way.
  onResume: () => {
    if (playing) game?.scene.resume(PLAY);
  },
});
const { screens, dialogs, readAloud, save, sound } = kit;

const pictures = await loadPictures();
game = await createPhaserGame({
  stage: kit.stage,
  width: gameConfig.width,
  height: gameConfig.height,
  backgroundColor: theme.colors.background,
  scenes: { [PLAY]: PlayScene },
});

function showTitle(): void {
  screens.show(() => {
    playing = false;
    game!.scene.stop(PLAY);
    return titleScreen({
      title: gameConfig.title,
      runner: findRunner(save.data.runner),
      bestScore: save.data.bestScore,
      kept: save.kept,
      readAloud,
      onPick: (runner) => save.update((progress) => pickRunner(progress, runner)),
      onPlay: showPlay,
    });
  });
}

function showPlay(): void {
  screens.show(() => {
    const screen = hud(() => {
      if (!playing || dialogs.isOpen || screens.changing) return;
      openPauseDialog({
        dialogs,
        readAloud,
        onLeave: () => {
          playing = false;
          dialogs.closeAll();
          showTitle();
        },
      });
    });
    const options: PlayOptions = {
      runner: findRunner(save.data.runner),
      pictures,
      events: {
        onJump: () => {
          screen.hideHint();
          sound.play('jump');
        },
        onGem: (score) => {
          screen.setScore(score);
          sound.play('collect');
        },
        onBump: () => sound.play('tryAgain'),
        onProgress: screen.setProgress,
        onFinish: () => sound.play('win'),
        onOver: showEnd,
      },
    };
    playing = true;
    game!.scene.start(PLAY, options);
    // The runner waits until the screen can be seen, and for as long as
    // anything else, such as an iPad held upright, is holding the game.
    game!.scene.pause(PLAY);
    const letGo = kit.hold.take();
    return { ...screen, onShown: letGo };
  });
}

function showEnd({ score, bumps }: Round): void {
  playing = false;
  let ending: Ending = {
    runner: findRunner(save.data.runner),
    score,
    everyGem: score >= LEVEL.gems.length,
    noBumps: bumps === 0,
    newBest: score > save.data.bestScore,
    bonus: null,
  };
  save.update((progress) => addRound(progress, score));

  screens.show(() => {
    // The end screen covers it, so there is no need to go on drawing it.
    game!.scene.stop(PLAY);
    const screen = endScreen(ending, {
      readAloud,
      onPlayAgain: showPlay,
      onHome: showTitle,
      onBonus: () =>
        kit.quiz({
          operation: 'add',
          largest: 10,
          questions: 3,
          onFinish: ({ right }) => {
            if (right === 0) return;
            const total = ending.score + right;
            ending = {
              ...ending,
              bonus: right,
              score: total,
              newBest: ending.newBest || total > save.data.bestScore,
            };
            save.update((progress) => raiseBest(progress, total));
            screen.show(ending);
            screen.focus?.focus({ preventScroll: true });
          },
        }),
    });
    return screen;
  });
}

/**
 * Draws the scene once behind the title screen. The first drawing of all takes
 * a while to get ready, and would otherwise hold up the first press of Play.
 */
function warmUp(): void {
  const nothing = () => undefined;
  const events = { onJump: nothing, onGem: nothing, onBump: nothing, onProgress: nothing, onFinish: nothing, onOver: nothing };
  game!.scene.start(PLAY, { runner: findRunner(save.data.runner), pictures, events } satisfies PlayOptions);
  game!.scene.pause(PLAY);
  game!.events.once(Phaser.Core.Events.POST_RENDER, () => {
    if (!playing) game!.scene.stop(PLAY);
  });
}

showTitle();
warmUp();
keepOffline();

// Lets the browser tests in e2e/ look inside. Left out of the real build.
if (import.meta.env.DEV || import.meta.env.MODE === 'e2e') {
  Object.assign(window, { __test: { kit, game } });
}
