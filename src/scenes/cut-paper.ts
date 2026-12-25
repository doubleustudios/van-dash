import Phaser from 'phaser';
import { toPhaserColor } from '../kit/theme-css.ts';
import type { Runner } from '../logic/runners.ts';
import type { Pictures } from '../runner-art.ts';
import { theme } from '../theme.ts';

/** The look of the game: flat shapes with a pale edge, as if cut from paper. */
export const paper = {
  edge: toPhaserColor(theme.colors.panel),
  ink: toPhaserColor(theme.colors.ink),
  path: toPhaserColor(theme.colors.primary),
  pebble: toPhaserColor(theme.colors.pebble),
  farHill: toPhaserColor(theme.colors.farHill),
  nearHill: toPhaserColor(theme.colors.nearHill),
  block: toPhaserColor(theme.colors.block),
  plant: toPhaserColor(theme.colors.plant),
  water: toPhaserColor(theme.colors.water),
  gem: toPhaserColor(theme.colors.gem),
  flag: toPhaserColor(theme.colors.highlight),
  rainbow: [theme.colors.stop, theme.colors.highlight, theme.colors.plant, theme.colors.water].map(toPhaserColor),
} as const;

const EDGE = 6;
/** How far the path goes down, to the bottom of the screen. */
const PATH_DEPTH = 160;

const points = (...pairs: [number, number][]) => pairs.map(([x, y]) => new Phaser.Math.Vector2(x, y));

/** A shape with a pale edge. */
function cutOut(scene: Phaser.Scene, shape: Phaser.Math.Vector2[], color: number): Phaser.GameObjects.Graphics {
  const drawing = scene.add.graphics({ lineJoin: 'round' });
  drawing.lineStyle(EDGE * 2, paper.edge).strokePoints(shape, true);
  drawing.fillStyle(color).fillPoints(shape, true);
  return drawing;
}

/**
 * A row of round hills standing on `y`, longer than the screen by `period`, so
 * that it can slide and start again. It is one shape, because hills that
 * overlap would be drawn again and again on top of each other.
 */
export function hills(scene: Phaser.Scene, y: number, period: number, size: number, color: number) {
  const heightAt = (x: number) => {
    const away = Math.abs((x % period) - period / 2) / (period / 2);
    const round = (distance: number, half: number) => Math.sqrt(Math.max(0, 1 - (distance / half) ** 2));
    // A tall hill at each end of the period, and a low one in the middle.
    return Math.max(size * round(1 - away, 0.8), size * 0.62 * round(away, 0.7));
  };
  const skyline: Phaser.Math.Vector2[] = [];
  for (let x = 0; x <= 1280 + period; x += 10) skyline.push(new Phaser.Math.Vector2(x, y - heightAt(x)));
  const drawing = scene.add.graphics({ lineJoin: 'round' });
  drawing.fillStyle(color).fillPoints([...skyline, ...points([1280 + period, y], [0, y])], true);
  drawing.lineStyle(EDGE, paper.edge).strokePoints(skyline);
  return drawing;
}

export function path(scene: Phaser.Scene, y: number) {
  const drawing = scene.add.graphics();
  drawing.fillStyle(paper.path).fillRect(0, y, 1280, PATH_DEPTH);
  drawing.fillStyle(paper.edge).fillRect(0, y - EDGE / 2, 1280, EDGE);
  return drawing;
}

/** Marks on the path, so that it can be seen to move. */
export function pebbles(scene: Phaser.Scene, y: number, period: number) {
  const drawing = scene.add.graphics();
  drawing.fillStyle(paper.pebble);
  for (let start = 0; start <= 1280; start += period) {
    drawing.fillEllipse(start + 60, y + 34, 54, 14);
    drawing.fillEllipse(start + 210, y + 92, 84, 18);
    drawing.fillEllipse(start + 330, y + 46, 34, 12);
  }
  return drawing;
}

/** Stands on its own (0, 0). */
export function plant(scene: Phaser.Scene) {
  const drawing = cutOut(
    scene,
    points([-34, -5], [-42, -34], [-24, -26], [-24, -62], [-8, -44], [0, -80], [8, -44], [24, -62], [24, -26], [42, -34], [34, -5]),
    paper.plant,
  );
  for (const side of [-1, 1]) {
    drawing.fillStyle(paper.edge).fillCircle(side * 11, -20, 8);
    drawing.fillStyle(paper.ink).fillCircle(side * 11 - 2, -19, 4);
  }
  return drawing;
}

export function puddle(scene: Phaser.Scene, width: number) {
  const drawing = scene.add.graphics();
  const corners = { tl: 0, tr: 0, bl: 34, br: 34 };
  drawing.fillStyle(paper.edge).fillRoundedRect(-EDGE, -EDGE / 2, width + EDGE * 2, 62 + EDGE, corners);
  drawing.fillStyle(paper.water).fillRoundedRect(0, 8, width, 54, corners);
  drawing.fillStyle(paper.edge).fillEllipse(width * 0.36, 26, width * 0.3, 7);
  drawing.fillStyle(paper.edge).fillEllipse(width * 0.66, 40, width * 0.2, 6);
  return drawing;
}

export function block(scene: Phaser.Scene, width: number, height: number) {
  const drawing = scene.add.graphics();
  drawing.fillStyle(paper.edge).fillRoundedRect(-EDGE, -height - EDGE / 2, width + EDGE * 2, height + EDGE / 2, 16);
  drawing.fillStyle(paper.block).fillRoundedRect(0, -height + EDGE / 2, width, height - EDGE / 2, 12);
  drawing.fillStyle(paper.path);
  for (let x = 36; x < width - 20; x += 72) drawing.fillCircle(x, -height + 32, 7);
  return drawing;
}

export function gem(scene: Phaser.Scene) {
  const drawing = cutOut(scene, points([-15, -22], [15, -22], [27, -5], [0, 26], [-27, -5]), paper.gem);
  drawing.fillStyle(paper.edge, 0.45).fillPoints(points([-13, -19], [13, -19], [22, -6], [-22, -6]), true);
  return drawing;
}

/** Pale until the runner gets there. `cloth` is what changes colour. */
export function flag(scene: Phaser.Scene) {
  const pole = scene.add.graphics();
  pole.fillStyle(paper.ink).fillRoundedRect(-5, -130, 10, 132, 5);
  const cloth = scene.add.triangle(5, -100, 0, 0, 0, 56, 74, 28, paper.edge).setOrigin(0, 0.5);
  cloth.setStrokeStyle(5, paper.ink).setLineJoin('round');
  return { stand: scene.add.container(0, 0, [pole, cloth]), cloth };
}

/**
 * Each colour is a thin band and not a circle or an arc, which Phaser works out
 * for every pixel of the square around it. Five of those slow the end of the run by a third.
 */
export function rainbow(scene: Phaser.Scene) {
  const drawing = scene.add.graphics();
  const outer = 335;
  const wide = 30;
  const band = (from: number, to: number, color: number) => {
    const arc = (radius: number) =>
      Array.from({ length: 49 }, (_, step) => {
        const angle = Math.PI * (1 + step / 48);
        return new Phaser.Math.Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius);
      });
    drawing.fillStyle(color).fillPoints([...arc(from), ...arc(to).reverse()], true);
  };
  const inner = outer - wide * paper.rainbow.length;
  band(outer + EDGE, inner - EDGE, paper.edge);
  paper.rainbow.forEach((color, index) => band(outer - index * wide, outer - (index + 1) * wide, color));
  return drawing;
}

/**
 * The picture of a runner with a pale edge round it, `size` game units across,
 * drawn once with a pixel for every pixel of the screen.
 */
export function runnerTexture(scene: Phaser.Scene, pictures: Pictures, runner: Runner, size: number): string {
  const pixels = Math.ceil(size * scene.cameras.main.zoomX);
  const key = `${runner}@${pixels}`;
  if (scene.textures.exists(key)) return key;
  const texture = scene.textures.createCanvas(key, pixels, pixels)!;
  const picture = pictures.get(runner);
  if (!picture) return key;
  const { context } = texture;
  const edge = (EDGE * pixels) / size;
  const inner = pixels - edge * 2;
  // Turned into pixels once, because drawing an SVG is slow.
  const drawn = document.createElement('canvas');
  drawn.width = drawn.height = Math.ceil(inner);
  drawn.getContext('2d')!.drawImage(picture, 0, 0, drawn.width, drawn.height);
  for (let turn = 0; turn < 24; turn += 1) {
    const angle = (turn / 24) * Math.PI * 2;
    context.drawImage(drawn, edge + Math.cos(angle) * edge, edge + Math.sin(angle) * edge, inner, inner);
  }
  context.globalCompositeOperation = 'source-in';
  context.fillStyle = theme.colors.panel;
  context.fillRect(0, 0, pixels, pixels);
  context.globalCompositeOperation = 'source-over';
  context.drawImage(drawn, edge, edge, inner, inner);
  texture.refresh();
  return key;
}
