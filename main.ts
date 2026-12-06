// Rubik's Cube solver: Kociemba two-phase search, forward + inverse, node-budgeted.
// For each cube, solve both the cube and its inverse cube; for each, take a guaranteed
// first solution (maxLength 22) and then keep searching for a strictly shorter one
// within a fixed node budget. The shorter of the two orientations wins; an inverse
// solution is inverted back (reverse order, invert each move) to solve the cube.
// Deterministic: the search counts nodes, never the clock. No randomness, no time.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** Nodes spent searching for a shorter solution, per orientation. */
const NODES = 20000000;

/** The inverse cube: cubie i sits where cubie cp[i] was, orientation negated (corners) or kept (edges). */
function inverseCube(c) {
  const cp = new Array(8);
  const co = new Array(8);
  const ep = new Array(12);
  const eo = new Array(12);
  for (let i = 0; i < 8; i++) {
    cp[c.cp[i]] = i;
    co[c.cp[i]] = (3 - c.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    ep[c.ep[i]] = i;
    eo[c.ep[i]] = c.eo[i];
  }
  return new Cube({ cp, co, ep, eo });
}

/** Invert a move list: reverse the order, invert each move (quarter <-> counter-quarter, half stays). */
function invertMoves(moves) {
  const out = new Array(moves.length);
  for (let i = 0; i < moves.length; i++) {
    const m = moves[moves.length - 1 - i];
    const f = (m / 3) | 0;
    const p = m % 3;
    out[i] = f * 3 + (p === 0 ? 2 : p === 2 ? 0 : 1);
  }
  return out;
}

/** Shortest solution found for cube c (its own orientation), or null when none fits. */
function bestFor(c) {
  const first = solve(c, { maxLength: 22, first: true });
  if (!first.moves) return null;
  const L0 = first.moves.length;
  const imp = solve(c, { maxLength: L0 - 1, nodes: NODES });
  if (imp.moves && imp.moves.length < L0) return imp.moves;
  return first.moves;
}

initTables();
for (const id of readdirSync(I).sort()) {
  const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  const fwd = bestFor(cube);
  if (!fwd) throw new Error(`${id}: no solution found`);
  let best = fwd;
  const inv = bestFor(inverseCube(cube));
  if (inv && inv.length < best.length) best = invertMoves(inv);
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), best.map(moveName).join(' ') + '\n');
}
