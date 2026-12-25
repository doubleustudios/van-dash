import { LEVEL, type Gem, type Level } from './level.ts';

/**
 * The rules of the game: the runner runs by itself, and one button jumps. A
 * bump carries the runner back to the last flag and costs nothing else, so
 * everybody reaches the rainbow in the end. Nothing here knows about Phaser or
 * the page. Distances are game units, and heights are above the path.
 */
export const RULES = {
  /** Units a second. */
  speed: 400,
  jump: { speed: 1000, gravity: 2630 },
  /** A jump asked for this long before landing still happens. */
  earlyMs: 170,
  /** A jump still works this long after running off an edge. */
  lateMs: 130,
  /** Half the runner's width, smaller than it looks. */
  halfWidth: 20,
  /** The part of a plant that counts, smaller than it looks. */
  plant: { halfWidth: 18, height: 36 },
  /** A runner this close to the top of a block is helped up. */
  helpUp: 45,
  /** How far into a puddle the runner sinks before the splash. */
  splash: 40,
  /** How near a gem must be to the runner's middle. */
  gem: { across: 62, up: 80, middle: 60 },
  /** The tumble after a bump, and the ride back to the flag. */
  bumpMs: 450,
  backMs: 850,
  /** The cheering after the rainbow. */
  cheerMs: 1500,
} as const;

/** How long a jump on the flat takes. */
export const JUMP_MS = (2000 * RULES.jump.speed) / RULES.jump.gravity;

export type Phase = 'running' | 'bumped' | 'back' | 'cheering' | 'over';

export interface Round {
  readonly phase: Phase;
  /** How long this phase has lasted. */
  readonly phaseMs: number;
  /** The runner's middle, and feet. */
  readonly x: number;
  readonly height: number;
  /** Units a second, upwards. */
  readonly rise: number;
  readonly onGround: boolean;
  /** How long a jump that was asked for still counts. */
  readonly wantedMs: number;
  /** How long the runner may still jump. */
  readonly mayJumpMs: number;
  readonly jumps: number;
  readonly bumps: number;
  /** Where the last bump was. */
  readonly bumpedAt: { readonly x: number; readonly height: number };
  /** Which flag the runner goes back to. */
  readonly flag: number;
  /** The ids of the gems found. */
  readonly found: readonly number[];
  readonly score: number;
}

export type Happening =
  | { readonly kind: 'jump' | 'land' | 'bump' | 'splash' | 'flag' | 'finish' }
  | { readonly kind: 'gem'; readonly gem: Gem };

export interface Step {
  readonly round: Round;
  /** What happened in this step, in order. */
  readonly happened: readonly Happening[];
}

export function startRound(): Round {
  return {
    phase: 'running',
    phaseMs: 0,
    x: 0,
    height: 0,
    rise: 0,
    onGround: true,
    wantedMs: 0,
    mayJumpMs: RULES.lateMs,
    jumps: 0,
    bumps: 0,
    bumpedAt: { x: 0, height: 0 },
    flag: 0,
    found: [],
    score: 0,
  };
}

export const isOver = (round: Round) => round.phase === 'over';
/** How far along the path, from 0 to 1. */
export const progressOf = (round: Round, level: Level = LEVEL) => Math.min(1, Math.max(0, round.x / level.length));

/** No step is longer than this, so nothing is ever jumped through. */
const SLICE_MS = 10;

/** What the round looks like `ms` later. `jump` is true once for each press. */
export function stepRound(round: Round, jump: boolean, ms: number, level: Level = LEVEL): Step {
  if (isOver(round) || ms <= 0) return { round, happened: [] };
  const happened: Happening[] = [];
  let next = jump && round.phase === 'running' ? { ...round, wantedMs: RULES.earlyMs } : round;
  for (let left = ms; left > 0 && !isOver(next); left -= SLICE_MS) {
    next = slice(next, Math.min(left, SLICE_MS), level, happened);
  }
  return { round: next, happened };
}

function slice(round: Round, ms: number, level: Level, happened: Happening[]): Round {
  const phaseMs = round.phaseMs + ms;
  switch (round.phase) {
    case 'running':
      return run({ ...round, phaseMs }, ms, level, happened);
    case 'bumped':
      return phaseMs < RULES.bumpMs ? { ...round, phaseMs } : { ...round, phase: 'back', phaseMs: 0 };
    case 'back':
      return goBack({ ...round, phaseMs }, level);
    case 'cheering':
      if (phaseMs >= RULES.cheerMs) return { ...round, phase: 'over', phaseMs: 0 };
      return { ...move(round, ms, level), phaseMs };
    case 'over':
      return round;
  }
}

function run(before: Round, ms: number, level: Level, happened: Happening[]): Round {
  let round = before;
  if (round.wantedMs > 0 && round.mayJumpMs > 0) {
    round = { ...round, rise: RULES.jump.speed, onGround: false, wantedMs: 0, mayJumpMs: 0, jumps: round.jumps + 1 };
    happened.push({ kind: 'jump' });
  }
  round = move(round, ms, level);
  if (round.onGround && !before.onGround) happened.push({ kind: 'land' });

  if (round.height < -RULES.splash) return bump(round, 'splash', happened);
  if (hitsBlock(round, level) || hitsPlant(round, level)) return bump(round, 'bump', happened);

  for (const gem of level.gems) {
    if (!isNear(gem, round) || round.found.includes(gem.id)) continue;
    round = { ...round, found: [...round.found, gem.id], score: round.score + 1 };
    happened.push({ kind: 'gem', gem });
  }
  const nextFlag = level.flags[round.flag + 1];
  if (nextFlag !== undefined && round.x >= nextFlag) {
    round = { ...round, flag: round.flag + 1 };
    happened.push({ kind: 'flag' });
  }
  if (round.x >= level.length) {
    happened.push({ kind: 'finish' });
    return { ...round, phase: 'cheering', phaseMs: 0 };
  }
  return round;
}

/** Forwards, and up or down, for a moment. */
function move(round: Round, ms: number, level: Level): Round {
  const seconds = ms / 1000;
  const x = round.x + RULES.speed * seconds;
  const wantedMs = Math.max(0, round.wantedMs - ms);
  const floor = floorUnder(x, round.height, level);

  if (round.onGround && floor === round.height) {
    return { ...round, x, wantedMs, rise: 0, mayJumpMs: RULES.lateMs };
  }
  const { gravity } = RULES.jump;
  const height = round.height + round.rise * seconds - (gravity * seconds * seconds) / 2;
  const rise = round.rise - gravity * seconds;
  if (rise <= 0 && height <= floor) {
    return { ...round, x, wantedMs, height: floor, rise: 0, onGround: true, mayJumpMs: RULES.lateMs };
  }
  return { ...round, x, wantedMs, height, rise, onGround: false, mayJumpMs: Math.max(0, round.mayJumpMs - ms) };
}

const isOverBlock = (x: number, block: { x: number; width: number }) =>
  x + RULES.halfWidth > block.x && x - RULES.halfWidth < block.x + block.width;

/** The highest thing to stand on at `x` that is not far above the runner's feet. */
function floorUnder(x: number, height: number, level: Level): number {
  const tops = level.blocks
    .filter((block) => isOverBlock(x, block) && block.height <= height + RULES.helpUp)
    .map((block) => block.height);
  if (tops.length > 0) return Math.max(...tops);
  return level.puddles.some((puddle) => x > puddle.x && x < puddle.x + puddle.width) ? -Infinity : 0;
}

const hitsBlock = ({ x, height }: Round, level: Level) =>
  level.blocks.some((block) => isOverBlock(x, block) && block.height > height + RULES.helpUp);

const hitsPlant = ({ x, height }: Round, level: Level) =>
  level.plants.some(
    (plant) =>
      Math.abs(x - plant.x) < RULES.halfWidth + RULES.plant.halfWidth && height < plant.base + RULES.plant.height,
  );

const isNear = (gem: Gem, { x, height }: Round) =>
  Math.abs(gem.x - x) < RULES.gem.across && Math.abs(gem.height - height - RULES.gem.middle) < RULES.gem.up;

function bump(round: Round, kind: 'bump' | 'splash', happened: Happening[]): Round {
  happened.push({ kind });
  return {
    ...round,
    phase: 'bumped',
    phaseMs: 0,
    rise: 0,
    onGround: false,
    wantedMs: 0,
    mayJumpMs: 0,
    bumps: round.bumps + 1,
    bumpedAt: { x: round.x, height: round.height },
  };
}

/** Carried back to the flag, over the top of everything. */
function goBack(round: Round, level: Level): Round {
  const to = level.flags[round.flag]!;
  if (round.phaseMs >= RULES.backMs) {
    return { ...round, phase: 'running', phaseMs: 0, x: to, height: 0, onGround: true, mayJumpMs: RULES.lateMs };
  }
  const done = round.phaseMs / RULES.backMs;
  const eased = done * done * (3 - 2 * done);
  const { x, height } = round.bumpedAt;
  return {
    ...round,
    x: x + (to - x) * eased,
    height: height * (1 - eased) + Math.sin(done * Math.PI) * 200,
  };
}
