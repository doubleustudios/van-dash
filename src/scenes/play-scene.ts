import Phaser from 'phaser';
import { prefersReducedMotion } from '../kit/motion.ts';
import { useGameUnits } from '../kit/phaser-game.ts';
import { isOver, JUMP_MS, progressOf, startRound, stepRound, type Happening, type Round } from '../logic/dash.ts';
import { LEVEL, type Gem } from '../logic/level.ts';
import type { Runner } from '../logic/runners.ts';
import type { Pictures } from '../runner-art.ts';
import { theme } from '../theme.ts';
import * as cut from './cut-paper.ts';

/** What the scene tells the rest of the game. */
export interface PlayEvents {
  onJump: () => void;
  onGem: (score: number) => void;
  onBump: () => void;
  onProgress: (fraction: number) => void;
  onFinish: () => void;
  onOver: (round: Round) => void;
}

export interface PlayOptions {
  runner: Runner;
  pictures: Pictures;
  events: PlayEvents;
}

/** Where the runner is on the screen, and the top of the path. */
export const VIEW = { runnerX: 300, pathY: 570, runnerSize: 148 } as const;

interface Thing {
  readonly drawing: Phaser.GameObjects.Graphics | Phaser.GameObjects.Container;
  /** The part of the path it covers, to leave out what is off the screen. */
  readonly from: number;
  readonly to: number;
}

/** Draws the round and passes input to the rules in src/logic/dash.ts. */
export class PlayScene extends Phaser.Scene {
  round: Round = startRound();
  private options!: PlayOptions;
  private pressed = false;

  /** Everything on the path. It slides, and the runner stays where they are. */
  private world!: Phaser.GameObjects.Container;
  private things: Thing[] = [];
  private gems = new Map<number, Phaser.GameObjects.Graphics>();
  private flags: ReturnType<typeof cut.flag>[] = [];
  private sliding: { drawing: Phaser.GameObjects.Graphics; period: number; speed: number }[] = [];

  /** Squashes from the feet; the picture inside turns about its middle. */
  private runner!: Phaser.GameObjects.Container;
  private picture!: Phaser.GameObjects.Image;
  private bubble!: Phaser.GameObjects.Arc;
  /** How far round a somersault is, in degrees. */
  private turned = 0;
  /** How squashed the runner is from landing, from 1 to 0. */
  private squash = 0;

  init(options: PlayOptions): void {
    this.options = options;
    this.round = startRound();
    this.pressed = false;
    this.things = [];
    this.gems.clear();
    this.flags = [];
    this.sliding = [];
    this.turned = 0;
    this.squash = 0;
  }

  create(): void {
    useGameUnits(this);
    this.cameras.main.setBackgroundColor(theme.colors.sky);
    this.drawPlace();
    this.drawLevel();
    this.drawRunner();
    this.listen();
    this.show(0);
  }

  override update(_time: number, delta: number): void {
    // A slow moment, such as another tab, must not make the runner jump ahead.
    const ms = Math.min(delta, 50);
    const step = stepRound(this.round, this.pressed, ms);
    this.pressed = false;
    this.round = step.round;
    for (const one of step.happened) this.react(one);
    this.show(ms);
    this.options.events.onProgress(progressOf(this.round));
    if (isOver(this.round)) {
      this.scene.pause();
      this.options.events.onOver(this.round);
    }
  }

  private listen(): void {
    const press = () => (this.pressed = true);
    // No capture: Space and Enter must keep working on the HTML buttons.
    const keys = this.input.keyboard!.addKeys('SPACE,UP,W', false) as Record<string, Phaser.Input.Keyboard.Key>;
    for (const key of Object.values(keys)) {
      key.on(Phaser.Input.Keyboard.Events.DOWN, (_key: unknown, event: KeyboardEvent) => {
        // Space on a button presses the button.
        if (event.key === ' ' && event.target instanceof HTMLButtonElement) return;
        press();
      });
    }
    this.input.on(Phaser.Input.Events.POINTER_DOWN, press);

    // A key let go while the game is paused is never reported.
    this.events.on(Phaser.Scenes.Events.PAUSE, this.letGo, this);
    this.game.events.on(Phaser.Core.Events.BLUR, this.letGo, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.PAUSE, this.letGo, this);
      this.game.events.off(Phaser.Core.Events.BLUR, this.letGo, this);
    });
  }

  private letGo(): void {
    this.input.keyboard?.resetKeys();
    this.pressed = false;
  }

  private react(one: Happening): void {
    const { events } = this.options;
    const { runnerX } = VIEW;
    const y = VIEW.pathY - this.round.height;
    switch (one.kind) {
      case 'jump':
        this.turned = 0;
        events.onJump();
        break;
      case 'land':
        this.squash = 1;
        this.burst(runnerX - 20, y - 6, [cut.paper.edge], 5, 60);
        break;
      case 'bump':
        events.onBump();
        this.burst(runnerX + 40, y - 50, [cut.paper.plant, cut.paper.edge], 9, 130);
        break;
      case 'splash':
        events.onBump();
        this.burst(runnerX, VIEW.pathY, [cut.paper.water, cut.paper.edge], 12, 150);
        break;
      case 'gem':
        this.collect(one.gem);
        events.onGem(this.round.score);
        break;
      case 'flag':
        this.reachFlag(this.round.flag);
        break;
      case 'finish':
        this.burst(640, 260, [...cut.paper.rainbow, cut.paper.gem], 40, 620);
        events.onFinish();
        break;
    }
  }

  /** Puts everything where the round says it is. */
  private show(ms: number): void {
    const { round } = this;
    const still = prefersReducedMotion();
    const { runnerX, pathY } = VIEW;
    // With less movement the way back is a cut and not a slide.
    const cutBack = still && round.phase === 'back';
    const x = cutBack ? LEVEL.flags[round.flag]! : round.x;
    // The view stops at the rainbow, and the runner runs on through it.
    const viewX = Math.min(x, LEVEL.length - 200);

    this.world.x = runnerX - viewX;
    for (const { drawing, from, to } of this.things) {
      drawing.visible = to > viewX - runnerX - 20 && from < viewX - runnerX + 1300;
    }
    for (const { drawing, period, speed } of this.sliding) drawing.x = -((viewX * speed) % period);
    if (!still) {
      for (const [id, gem] of this.gems) {
        if (gem.visible) gem.scaleX = 0.86 + 0.14 * Math.cos(this.time.now / 260 + id);
      }
    }

    this.runner.setPosition(runnerX + x - viewX, pathY - (cutBack ? 0 : round.height));
    this.bubble.visible = round.phase === 'back';
    if (still) return;
    this.pose(ms);
  }

  /** The pictures have no legs to move, so the whole runner hops, turns and squashes. */
  private pose(ms: number): void {
    const { round, runner, picture } = this;
    const { runnerSize } = VIEW;
    this.squash = Math.max(0, this.squash - ms / 180);
    picture.y = -runnerSize / 2;

    if (round.phase === 'bumped' || round.phase === 'back') {
      // A tumble that ends the right way up, then a gentle rock in the bubble.
      this.turned = 0;
      picture.angle = round.phase === 'bumped' ? 0 : Math.sin(round.phaseMs / 110) * 12;
      if (round.phase === 'bumped') picture.angle = -Math.min(1, round.phaseMs / 380) * 360;
      runner.setScale(1);
      return;
    }
    if (round.onGround) {
      // Finish the somersault quickly, then hop along.
      if (this.turned > 0) this.turned = this.turned + ms * 1.4 >= 360 ? 0 : this.turned + ms * 1.4;
      const pace = (round.x / 62) * Math.PI;
      const lift = Math.abs(Math.sin(pace));
      const hop = round.phase === 'cheering' ? 46 : 11;
      picture.y -= lift * hop;
      picture.angle = this.turned + Math.sin(pace) * 6;
      runner.setScale(1.04 - lift * 0.07 + this.squash * 0.16, 0.96 + lift * 0.07 - this.squash * 0.2);
      return;
    }
    // Only a jump turns; running off an edge does not.
    if (this.turned > 0 || round.rise > 0) this.turned = Math.min(360, this.turned + (ms * 360) / (JUMP_MS * 0.92));
    picture.angle = this.turned;
    const stretch = Math.min(1, Math.abs(round.rise) / 1000);
    runner.setScale(1 - stretch * 0.08, 1 + stretch * 0.1);
  }

  private collect(gem: Gem): void {
    const drawing = this.gems.get(gem.id);
    if (!drawing) return;
    this.gems.delete(gem.id);
    this.things = this.things.filter((thing) => thing.drawing !== drawing);
    if (prefersReducedMotion()) {
      drawing.destroy();
      return;
    }
    this.tweens.add({
      targets: drawing,
      y: drawing.y - 90,
      scale: 1.6,
      alpha: 0,
      duration: theme.motion.pressMs * 3,
      ease: 'Quad.easeOut',
      onComplete: () => drawing.destroy(),
    });
  }

  private reachFlag(index: number): void {
    const { stand, cloth } = this.flags[index]!;
    cloth.setFillStyle(cut.paper.flag);
    if (prefersReducedMotion()) return;
    this.tweens.add({ targets: stand, scale: { from: 1.35, to: 1 }, duration: theme.motion.screenMs, ease: 'Back.easeOut' });
  }

  /** Bits of paper that fly out and fade. */
  private burst(x: number, y: number, colors: readonly number[], count: number, reach: number): void {
    if (prefersReducedMotion()) return;
    for (let index = 0; index < count; index += 1) {
      const bit = this.add.rectangle(x, y, 14, 14, colors[index % colors.length]);
      const angle = -Math.PI * (0.05 + (0.9 * (index + 0.5)) / count);
      const far = reach * (0.5 + 0.5 * Math.abs(Math.sin(index * 2.4)));
      this.tweens.add({
        targets: bit,
        x: x + Math.cos(angle) * far,
        y: { value: y + Math.sin(angle) * far * 0.6 + reach * 0.12, ease: 'Back.easeOut' },
        angle: 200 + index * 40,
        alpha: { value: 0, ease: 'Quad.easeIn' },
        duration: 380 + reach * 1.4,
        ease: 'Quad.easeOut',
        onComplete: () => bit.destroy(),
      });
    }
  }

  private drawPlace(): void {
    const { pathY } = VIEW;
    this.add.circle(930, 250, 92, cut.paper.edge);
    const slide = (drawing: Phaser.GameObjects.Graphics, period: number, speed: number) =>
      this.sliding.push({ drawing, period, speed });
    slide(cut.hills(this, pathY, 860, 270, cut.paper.farHill), 860, 0.12);
    slide(cut.hills(this, pathY, 640, 150, cut.paper.nearHill), 640, 0.35);
    cut.path(this, pathY);
    slide(cut.pebbles(this, pathY, 420), 420, 1);
  }

  private drawLevel(): void {
    this.world = this.add.container(0, VIEW.pathY);
    const put = (drawing: Thing['drawing'], x: number, y: number, left: number, right: number) => {
      drawing.setPosition(x, y);
      this.world.add(drawing);
      this.things.push({ drawing, from: x - left, to: x + right });
    };
    put(cut.rainbow(this), LEVEL.length + 260, 0, 360, 360);
    // The first flag is the start, so it is reached already.
    this.flags = LEVEL.flags.map(() => cut.flag(this));
    this.flags.forEach(({ stand }, index) => put(stand, LEVEL.flags[index]!, 0, 60, 110));
    this.flags[0]!.cloth.setFillStyle(cut.paper.flag);
    for (const { x, width, height } of LEVEL.blocks) put(cut.block(this, width, height), x, 0, 10, width + 10);
    for (const { x, width } of LEVEL.puddles) put(cut.puddle(this, width), x, 0, 10, width + 10);
    for (const { x, base } of LEVEL.plants) put(cut.plant(this), x, -base, 60, 60);
    for (const { id, x, height } of LEVEL.gems) {
      const gem = cut.gem(this);
      put(gem, x, -height, 40, 40);
      this.gems.set(id, gem);
    }
  }

  private drawRunner(): void {
    const { runnerSize } = VIEW;
    const texture = cut.runnerTexture(this, this.options.pictures, this.options.runner, runnerSize);
    this.picture = this.add.image(0, -runnerSize / 2, texture).setDisplaySize(runnerSize, runnerSize);
    this.bubble = this.add.circle(0, -runnerSize / 2, runnerSize * 0.66, cut.paper.water, 0.4);
    this.bubble.setStrokeStyle(6, cut.paper.edge);
    this.runner = this.add.container(VIEW.runnerX, VIEW.pathY, [this.bubble, this.picture]);
  }
}
