/**
 * What is in the way, and where. Distances are game units along the path from
 * the start, and heights are above the path. The runner covers 400 a second.
 */
export interface Plant {
  /** The middle of the plant. */
  readonly x: number;
  /** The height of what it grows on. */
  readonly base: number;
}
export interface Puddle {
  readonly x: number;
  readonly width: number;
}
/** Something to land on. Running into its side is a bump. */
export interface Block {
  readonly x: number;
  readonly width: number;
  readonly height: number;
}
export interface Gem {
  readonly id: number;
  readonly x: number;
  readonly height: number;
}
export interface Level {
  readonly length: number;
  /** Where the runner goes back to after a bump. The first is the start. */
  readonly flags: readonly number[];
  readonly plants: readonly Plant[];
  readonly puddles: readonly Puddle[];
  readonly blocks: readonly Block[];
  readonly gems: readonly Gem[];
}

/** Gems low enough to run through. */
const along = (...places: number[]) => places.map((x) => ({ x, height: 60 }));
/** Three gems that follow a good jump over whatever is at `x`. */
const over = (x: number, base = 0) => [
  { x: x - 95, height: base + 170 },
  { x, height: base + 235 },
  { x: x + 95, height: base + 170 },
];

const gems = [
  ...along(500, 620, 740),
  ...over(1300),
  ...over(3500),
  ...over(5200),
  ...along(5900, 6020),
  // On top of the first block, then the high step.
  { x: 7050, height: 140 },
  { x: 7200, height: 140 },
  { x: 9560, height: 220 },
  { x: 9700, height: 220 },
  ...over(10800),
  ...over(13250, 80),
  ...along(14300, 14420),
  ...over(16565, 80),
  ...along(17300, 17420, 17540),
];

export const LEVEL: Level = {
  length: 17_800,
  flags: [0, 2700, 4400, 6300, 8300, 10_200, 12_300, 14_500, 15_700],
  plants: [
    { x: 1300, base: 0 },
    { x: 2100, base: 0 },
    { x: 5200, base: 0 },
    { x: 7900, base: 0 },
    { x: 10_800, base: 0 },
    { x: 13_250, base: 80 },
    { x: 15_150, base: 0 },
  ],
  puddles: [
    { x: 3440, width: 120 },
    { x: 11_500, width: 130 },
    { x: 13_900, width: 120 },
    { x: 16_500, width: 130 },
  ],
  blocks: [
    { x: 6900, width: 480, height: 80 },
    // Two steps up.
    { x: 8950, width: 460, height: 80 },
    { x: 9410, width: 420, height: 160 },
    // A long one with a plant on it.
    { x: 12_850, width: 760, height: 80 },
    // Two with a puddle between.
    { x: 16_250, width: 250, height: 80 },
    { x: 16_630, width: 440, height: 80 },
  ],
  gems: gems.map((gem, id) => ({ id, ...gem })),
};

/** Where the runner has to be in the air by. The tests play with this. */
export function edgesOf({ plants, puddles, blocks }: Level): number[] {
  const isAfterPuddle = (block: Block) => puddles.some(({ x, width }) => x + width >= block.x && x < block.x);
  return [
    ...plants.map(({ x }) => x - 18),
    ...puddles.map(({ x }) => x),
    // One jump over a puddle also lands on the block behind it.
    ...blocks.filter((block) => !isAfterPuddle(block)).map(({ x }) => x),
  ].sort((a, b) => a - b);
}
