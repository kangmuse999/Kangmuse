// Entry for make.fun's "Build the best Rubik's Cube solver, 6 December 2026".
//
// Kociemba two-phase search (twophase.mjs, derived from make.fun's MIT house baseline; see LICENSE and NOTICE),
// run on six views of each cube: the cube and its inverse, each under whole-cube rotations that put the U/D, R/L
// and F/B axes in the phase-2 subgroup's place. Pass 1 caps phase 1 at 11 moves on every view (fast, and always
// finds a solution); pass 2 repeats the views without the cap, searching only for a shorter solution than the
// best so far. Every search is bounded by a node count, never the clock, so two runs answer byte for byte alike.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, FACES, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Facelet geometry: each face's normal, and the directions its rows and columns run, so a whole-cube rotation
// can be applied to a facelet string (positions move, colours are renamed to the face they now belong to).
const NORM = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1] };
const ROW = { U: [0, 0, 1], R: [0, -1, 0], F: [0, -1, 0], D: [0, 0, -1], L: [0, -1, 0], B: [0, -1, 0] };
const COL = { U: [1, 0, 0], R: [0, 0, -1], F: [1, 0, 0], D: [1, 0, 0], L: [0, 0, 1], B: [-1, 0, 0] };
const FACELETS = [];
for (const f of FACES)
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++)
      FACELETS.push({ pos: [0, 1, 2].map((i) => NORM[f][i] + ROW[f][i] * (r - 1) + COL[f][i] * (c - 1)), normal: f });
const INDEX = new Map(FACELETS.map((x, i) => [x.pos.join(',') + '|' + x.normal, i]));
const faceOf = (v) => FACES[[...FACES].findIndex((f) => NORM[f].every((x, i) => x === v[i]))];

/** The facelet string of the cube rotated by R (a function on 3-vectors), colours renamed to their new faces. */
function rotated(s, R) {
  const out = new Array(54);
  for (let i = 0; i < 54; i++) {
    const { pos, normal } = FACELETS[i];
    out[INDEX.get(R(pos).join(',') + '|' + faceOf(R(NORM[normal])))] = faceOf(R(NORM[s[i]]));
  }
  return out.join('');
}

/** A move of the rotated cube as the move of the original cube it corresponds to. */
function moveBack(m, R) {
  const g = FACES[(m / 3) | 0];
  const f = [...FACES].find((face) => faceOf(R(NORM[face])) === g);
  return FACES.indexOf(f) * 3 + (m % 3);
}

/** The inverse cube: solving it and inverting the solution solves the original. */
function inverted(cube) {
  const inv = new Cube();
  for (let i = 0; i < 8; i++) {
    inv.cp[cube.cp[i]] = i;
    inv.co[cube.cp[i]] = (3 - cube.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    inv.ep[cube.ep[i]] = i;
    inv.eo[cube.ep[i]] = cube.eo[i];
  }
  return inv;
}
const invertMoves = (moves) => moves.slice().reverse().map((m) => ((m / 3) | 0) * 3 + [2, 1, 0][m % 3]);

// Rotations putting each axis where U/D sits: identity, a quarter turn about x, a quarter turn about z.
const ROTATIONS = [(v) => v, (v) => [v[0], -v[2], v[1]], (v) => [-v[1], v[0], v[2]]];
const VIEWS = [];
for (const R of ROTATIONS) VIEWS.push({ R, inv: false });
for (const R of ROTATIONS) VIEWS.push({ R, inv: true });

const NODES_PER_VIEW = 3000000;

function solveCube(facelets) {
  let best = null;
  for (const maxPhase1 of [11, Infinity]) {
    for (const { R, inv } of VIEWS) {
      if (best !== null && best.length <= 14) return best; // at or under the lowest par: no points left to gain
      let cube = Cube.fromFacelets(rotated(facelets, R));
      if (inv) cube = inverted(cube);
      const { moves } = solve(cube, {
        maxLength: best === null ? 22 : best.length - 1,
        nodes: NODES_PER_VIEW,
        maxPhase1,
      });
      if (moves === null) continue;
      const back = (inv ? invertMoves(moves) : moves).map((m) => moveBack(m, R));
      if (best === null || back.length < best.length) best = back;
    }
  }
  if (best === null) {
    // Unreachable in practice (pass 1 always answers); the baseline's own first-solution search as a fallback.
    best = solve(Cube.fromFacelets(facelets), { maxLength: 22, first: true }).moves ?? [];
  }
  return best;
}

initTables();
for (const id of readdirSync(I).sort()) {
  const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  if (Cube.fromFacelets(facelets) === null) throw new Error(`${id}/cube.txt names no cube`);
  const moves = solveCube(facelets);
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), moves.map(moveName).join(' ') + '\n');
}
