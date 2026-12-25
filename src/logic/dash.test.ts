import { describe, expect, it } from 'vitest';
import { isOver, JUMP_MS, progressOf, RULES, startRound, stepRound, type Happening, type Round } from './dash.ts';
import { edgesOf, LEVEL, type Level } from './level.ts';

const empty: Level = { length: 100_000, flags: [0], plants: [], puddles: [], blocks: [], gems: [] };

/** Plays until `until` says stop, or two minutes have gone by. */
function play(level: Level, jump: (round: Round) => boolean, until = isOver, ms = 16) {
  let round = startRound();
  const happened: Happening[] = [];
  let time = 0;
  while (!until(round) && time < 120_000) {
    const step = stepRound(round, jump(round), ms, level);
    round = step.round;
    happened.push(...step.happened);
    time += ms;
  }
  return { round, happened, time, kinds: happened.map(({ kind }) => kind) };
}

const edges = edgesOf(LEVEL);

/** A player who jumps this far before everything in the way. */
const jumpsAt = (distance: number) => (round: Round) =>
  round.onGround && edges.some((edge) => edge - round.x > 0 && edge - round.x <= distance);

describe('running and jumping', () => {
  it('runs at the same pace whatever the screen does', () => {
    for (const ms of [4, 16, 50]) {
      const { round } = play(empty, () => false, ({ x }) => x >= 2000, ms);
      expect(round.x).toBeLessThan(2000 + (RULES.speed * ms) / 1000 + 1);
    }
    expect(stepRound(startRound(), false, 1000, empty).round.x).toBeCloseTo(RULES.speed);
  });

  it('jumps once for a press, and lands', () => {
    let pressed = false;
    const { kinds, round } = play(
      empty,
      () => !pressed && (pressed = true),
      ({ x }) => x > 1000,
    );
    expect(kinds).toEqual(['jump', 'land']);
    expect(round.height).toBe(0);
  });

  it('goes as high, and takes as long, at any speed of screen', () => {
    for (const ms of [5, 16, 50]) {
      let { round } = stepRound(startRound(), true, ms, empty);
      let [top, time] = [0, ms];
      while (!round.onGround) {
        ({ round } = stepRound(round, false, ms, empty));
        top = Math.max(top, round.height);
        time += ms;
      }
      expect(top).toBeGreaterThan(175);
      expect(top).toBeLessThan(192);
      expect(Math.abs(time - JUMP_MS)).toBeLessThan(ms + 12);
    }
  });

  it('does not jump again in the air', () => {
    const { round } = play(empty, ({ x }) => x < 150, ({ x }) => x > 200);
    expect(round.jumps).toBe(1);
  });

  it('remembers a press just before landing, but not a long time before', () => {
    const pressBefore = (early: number) => {
      let { round } = stepRound(startRound(), true, JUMP_MS - early, empty);
      ({ round } = stepRound(round, true, 10, empty));
      return stepRound(round, false, 400, empty).round.jumps;
    };
    expect(pressBefore(RULES.earlyMs - 30)).toBe(2);
    expect(pressBefore(RULES.earlyMs + 100)).toBe(1);
  });

  it('can still jump just after running off an edge', () => {
    const level = { ...empty, puddles: [{ x: 400, width: 150 }] };
    const late = play(level, ({ x, jumps }) => jumps === 0 && x > 400 + 0.08 * RULES.speed, ({ x }) => x > 700);
    expect(late.round.bumps).toBe(0);
    expect(play(level, () => false, ({ bumps }) => bumps > 0).kinds).toEqual(['splash']);
  });
});

describe('things in the way', () => {
  it('a block can be landed on, run along and run off', () => {
    const level = { ...empty, blocks: [{ x: 600, width: 500, height: 80 }] };
    const { round, kinds } = play(level, ({ x, jumps }) => jumps === 0 && x > 450, ({ x }) => x > 1000);
    expect(round.height).toBe(80);
    expect(kinds).toEqual(['jump', 'land']);
    expect(stepRound(round, false, 1000, level).round).toMatchObject({ height: 0, bumps: 0 });
  });

  it.each([
    ['plant', { plants: [{ x: 600, base: 0 }] }, 'bump'],
    ['puddle', { puddles: [{ x: 600, width: 150 }] }, 'splash'],
    ['side of a block', { blocks: [{ x: 600, width: 300, height: 80 }] }, 'bump'],
  ] as const)('running into a %s goes back to the last flag, and keeps the gems', (_name, things, kind) => {
    const gems = [{ id: 0, x: 300, height: 60 }];
    const level: Level = { ...empty, flags: [0, 200], gems, ...things };
    const bumped = play(level, () => false, ({ bumps }) => bumps > 0);
    expect(bumped.kinds).toEqual(['flag', 'gem', kind]);
    const { round } = stepRound(bumped.round, true, RULES.bumpMs + RULES.backMs + 5, level);
    expect(round).toMatchObject({ phase: 'running', score: 1, height: 0, bumps: 1, jumps: 0 });
    expect(Math.abs(round.x - 200)).toBeLessThan(10);
  });

  it('gives each gem only once', () => {
    const level: Level = { ...empty, gems: [{ id: 0, x: 300, height: 60 }], plants: [{ x: 600, base: 0 }] };
    const { round } = play(level, () => false, ({ bumps }) => bumps === 3);
    expect(round.score).toBe(1);
  });
});

describe('the level', () => {
  it('can be finished with no bumps and every gem', () => {
    const { round, kinds, time } = play(LEVEL, jumpsAt(130));
    expect(round).toMatchObject({ phase: 'over', bumps: 0, score: LEVEL.gems.length });
    expect(kinds.filter((kind) => kind === 'finish')).toHaveLength(1);
    expect(progressOf(round)).toBe(1);
    // A round of 30 to 60 seconds suits the players.
    expect(time).toBeGreaterThan(30_000);
    expect(time).toBeLessThan(60_000);
  });

  it('is kind about when to jump: there is a third of a second to choose from', () => {
    for (let distance = 40; distance <= 40 + RULES.speed / 3; distance += 10) {
      expect(play(LEVEL, jumpsAt(distance)).round.bumps, `jumping ${distance} before`).toBe(0);
    }
  });

  it.each([0, 1, 2, 3, 4])('can be finished on a slow screen when each press arrives %i frames late', (late) => {
    const coming: boolean[] = Array.from({ length: late }, () => false);
    // 50 ms is the longest step the scene ever takes.
    const press = (round: Round) => {
      coming.push(jumpsAt(140)(round) && !coming.includes(true));
      return coming.shift()!;
    };
    expect(play(LEVEL, press, isOver, 50).round).toMatchObject({ phase: 'over', bumps: 0 });
  });

  it('is finished in the end by someone who presses again and again', () => {
    let presses = 0;
    // Presses at changing times, as a child does.
    const { round } = play(LEVEL, () => (presses += 1) % 61 === 0 || presses % 37 === 0, isOver);
    expect(isOver(round)).toBe(true);
  });

  it('is not finished by someone who never presses', () => {
    const { round } = play(LEVEL, () => false);
    expect(round.phase).not.toBe('over');
    expect(round.flag).toBe(0);
    expect(round.bumps).toBeGreaterThan(10);
  });

  it('gives time to get ready after every flag, and between things', () => {
    for (const flag of LEVEL.flags) {
      const next = edges.find((edge) => edge > flag);
      if (next !== undefined) expect(next - flag, `after the flag at ${flag}`).toBeGreaterThan(450);
      const inside = LEVEL.blocks.some(({ x, width }) => flag > x - 100 && flag < x + width + 100);
      expect(inside, `the flag at ${flag} stands on the path`).toBe(false);
    }
    expect(LEVEL.flags[0]).toBe(0);
    expect([...LEVEL.flags].sort((a, b) => a - b)).toEqual([...LEVEL.flags]);
  });

  it('ends, and then nothing changes', () => {
    const { round } = play(LEVEL, jumpsAt(130));
    expect(stepRound(round, true, 16).round).toBe(round);
  });
});
