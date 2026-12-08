# Benchmarks

How fast this toolchain's programs are, on ten machine and system combinations, against Nitrile (the Clean community's
package manager, with its own builds of the Clean compiler) and GHC (the main Haskell compiler). The full tables,
per program and per machine, are on the **[benchmark page](https://dvanarkel.github.io/clean-dva/benchmarks.html)**.

These numbers were measured with **release 0.8** (packages 20261209, 2026-12-09), with its defaults:
inlining before strictness analysis, the new strictness analyser, tail recursion modulo context,
list-literal fusion and deep returns. GHC didn't change, so its times are from its earlier run
(GHC 9.14.1, 2026-12-04).

## The programs

80 programs, each written in Clean and in Haskell, taking its size from the command line and printing
a result both versions must agree on:

- 33 from the Computer Language Benchmarks Game archive (Revised BSD licence);
- 13 hand ports of nofib's imaginary set and 14 of nofib's spectral and hartel programs;
- 7 "fairness" pairs, and programs for big integers, threads, regular expressions and a spell checker.

Six of the original pairs do different work in the two languages (`sieve`, `fasta`, `knucleotide`,
`pidigits`, `revcomp`, `methcall`): GHC's `sieve` is floated out into a constant and run once, for
example. Their fair versions (`sieve2`, `fasta2`, `fasta3`, `knucleotide2`, `pidigits2`, `revcomp2`,
`methcall2`) are used instead, and the page leaves the originals' GHC times out. Some programs mostly measure libraries rather than compilers: the big-integer ones against
GHC's GMP, the thread ones, and the regular-expression ones.

## The machines

| machine | how |
|---|---|
| Apple M4, macOS 26 | native arm64 |
| Linux arm64, glibc and musl | containers on the M4 (musl: the plain `linux_arm64` package; glibc: `linux_arm64_glibc`) |
| Windows arm64 | a Windows on Arm laptop |
| MacBook Pro 2020, Intel Core i7 | native x86-64 |
| Intel N150 mini PC, Windows 11 | native x86-64 |
| Linux x86-64, glibc and musl; macOS x86-64 | Rosetta 2 on the M4 (musl: the plain `linux_x64` package; glibc: `linux_x64_glibc`) |
| Windows x86-64 | Prism emulation on the laptop |

Emulated x86-64 is fine for comparing columns on one machine, not machines with each other, and it
has quirks of its own (code layout, return prediction), so x86-64 surprises are checked on the two
native Intel machines.

## How we time

- The same sources and arguments in every column; the Clean columns (ours, Nitrile) with the same heap
  and stack settings (`-h 512m -s 32m`).
- Wall-clock time, best of 2-3 runs per program, the programs and columns run in turn so that load
  changes hit all of them alike.
- The base column is our toolchain **without array index checks** (`clm -nci`), which is Nitrile's
  default; our default (`-ci`) keeps index checks on, so a wrong array index stops the program with
  an error.
- Geometric means (the average of the time ratios, multiplied rather than added) over the programs
  that run at least 0.05 s.
- Nitrile: its newest base packages (Linux and Windows x86-64; it has no macOS or arm64 build).
  GHC 9.14.1 with `-O2` and its default run-time settings (not on Windows arm64). Both sides could be
  tuned per program (GHC with options such as `-fllvm` or a larger allocation area, `+RTS -A`; ours
  with `-h`, `-hoist` or `-fusion_literals`); the tables use the same settings for every program.

## Results (release 0.8)

Geometric mean of each column's time over the base (below 1 is faster than the base), over the 75
programs that run at least 0.05 s; the last column is 0.7's time over 0.8's, both with their defaults:

| machine | ours (`-ci`, default) | Nitrile | GHC | 0.8 against 0.7 |
|---|---|---|---|---|
| Linux x64 glibc (Rosetta) | 1.05 | 1.25 | 2.69 | 1.21 |
| Linux x64 musl (Rosetta) | 1.04 | - | 2.88 | 1.22 |
| Windows x64 (Prism) | 1.03 | 1.14 | 2.71 | 1.11 |
| macOS x64 (Rosetta) | 1.02 | - | 3.01 | 1.17 |
| macOS x64, Intel i7 | 1.01 | - | 2.63 | 1.11 |
| Windows x64, Intel N150 | 1.01 | 1.14 | 2.75 | 1.13 |
| macOS arm64, M4 | 1.03 | - | 2.70 | 1.17 |
| Linux arm64 glibc | 1.01 | - | 2.34 | 1.23 |
| Linux arm64 musl | 1.02 | - | 2.41 | 1.21 |
| Windows arm64 | 1.01 | - | - | 1.24 |

In short: 0.8 is 11-24% faster than 0.7 on every machine; GHC takes 2.3-3 times our time on the
geometric mean; Nitrile's Clean compilers take 11-19% longer than ours with our defaults (14-25% longer
without index checks, Nitrile's own setting) where they run; index checks cost 1-5%.

Known in 0.8, fixed in the coming 0.8.1: on the Intel N150 three programs with little live data
(methcall, threadring, chameneosredux) are 2-3x slower than in 0.7, because the collector keeps at
least 1 MB of heap; `clm -gcm` avoids it.

## Where GHC is faster, and why

GHC wins some programs. Each was looked at with profiles, the generated assembly and GHC's Core:

| program | GHC's time / ours | why |
|---|---|---|
| gen_regexps | 0.32-0.67 | an inner list-comprehension generator recomputed for every outer element; GHC shares it. `clm -hoist`: about 2.5x faster, level with GHC. |
| bernouilli | 0.50-0.73 | big-integer arithmetic against GMP: our add and multiply loops do one limb at a time. |
| sumcol | 0.49-0.92 | one C library call per number read; GHC parses a ByteString. Reading in 64 KB blocks in Clean matches GHC. |
| solid, sched | 0.68-0.95 | GHC inlines small functions (selectors, wrappers) and specialises on known function arguments before strictness analysis; ours allocates thunks for some of them. |
| kahan, nsievebits, parstof | 0.68-0.95 | calls GHC inlines; shift counts that x86-64 wants in one register. |

No longer GHC wins in 0.8: integrate (GHC now takes 1.9-5x our time: imported bodies and list-literal
fusion are defaults), ackermann (deep returns are the default: GHC 1.5-3.6x), digits_of_e2 (about even).

## Other measurements

- **Generational collector** (`clm -gen`, opt-in): within 1-2% of the default collector's time on the
  geometric mean of the programs; integrate in 0.41 of the time, bernouilli 0.80; small programs use
  more memory, which is why it is not the default yet.
- **Fusion and cross-module inlining**: over 65 programs, `-bodies` makes the geometric mean about 3%
  faster (integrate, genfft, fannkuchredux 30-40%); list-literal fusion another 4%. Both are defaults
  in 0.8.
- **WebAssembly**: compiled (`-target wasm32_wasi`, under wasmtime) about 2.4x native time over 20
  programs; loops over arrays and Reals about 1.2x, mandelbrot at native speed; the slowest are
  call- and allocation-heavy programs. The WebAssembly interpreter (`-target wasm32_bc`) is about 31x
  native.
