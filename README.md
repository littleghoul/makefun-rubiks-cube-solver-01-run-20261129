# makefun-rubiks-cube-solver-01-run-20261129

[![make.fun](https://make.fun/badge/rubiks-cube-solver-01-run-20261129.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/littleghoul/makefun-rubiks-cube-solver-01-run-20261129/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/littleghoul/makefun-rubiks-cube-solver-01-run-20261129/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129)

## Offline solver

Run with Node.js 22 and its built-in modules.

    node /bot/main.ts

The entry reads the 54 facelets from each /input/i001/cube.txt through /input/i010/cube.txt in URFDLB face order. It creates the corresponding /output/<id>/solution.txt files with space-separated moves in half-turn notation.

For the local practice set, run these commands in PowerShell from the repository root.

    $env:MAKEFUN_INPUT_DIR = '.makefun-input/practice-kit/practice/input'
    $env:MAKEFUN_OUTPUT_DIR = '.makefun-input/local-check/answers'
    node main.ts

The solver builds move tables and paired breadth-first distance tables in memory once per batch. Iterative deepening first orients the pieces and places the middle-layer edges, then restores all permutations. It searches three choices of vertical axis under fixed node budgets, retaining the shortest solution found. If all three budgets expire before finding a solution, the original orientation is searched through its first solution. The solver checks the chosen sequence against the original facelets before writing it.
