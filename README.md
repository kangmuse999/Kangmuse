# Rubik's Cube solver — make.fun entry

Entry for make.fun's "Build the best Rubik's Cube solver, 6 December 2026".

Kociemba's two-phase algorithm, derived from make.fun's own two-phase 1.0.0 house baseline (MIT; see `LICENSE`
and `NOTICE`, which keep the upstream cubejs attribution), with three changes:

- the search keeps going after its first solution, looking for shorter ones, bounded by a node count;
- phase 1 prunes with an extra flip × twist table and a corner-permutation lower bound;
- each cube is searched from six views (the cube and its inverse, under rotations putting each axis in the
  phase-2 subgroup's place): first with phase 1 capped at 11 moves, then uncapped, keeping the shortest
  solution found.

Deterministic: work is budgeted by search nodes, never by the clock, so repeated runs answer identically.

Run: `node main.ts` reads `/input/i001..i010/cube.txt` and writes `/output/<id>/solution.txt`
(`MAKEFUN_INPUT_DIR` / `MAKEFUN_OUTPUT_DIR` override the directories, as in the kit's starter).
