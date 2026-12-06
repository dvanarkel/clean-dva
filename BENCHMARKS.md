# Benchmarks

How fast this toolchain's programs are, on ten machine and system combinations, against Nitrile (the Clean community's
package manager, with its own builds of the Clean compiler) and GHC (the main Haskell compiler). The full tables,
per program and per machine, are on the **[benchmark page](https://dvanarkel.github.io/clean-dva/benchmarks.html)**.

These numbers were measured with **release 0.7** (packages 20261206, 2026-12-06), with its defaults:
cross-module inlining with `-bodies`, more strictness analysis, and the code generator's changes
(mandelbrot's loop, big-integer carry chains, BMI2 shifts on x86-64). GHC didn't change, so
its times are from its earlier run (GHC 9.14.1, 2026-12-04).

## The programs

77 programs, each written in Clean and in Haskell, taking its size from the command line and printing
a result both versions must agree on:

- 33 from the Computer Language Benchmarks Game archive (Revised BSD licence);
- 13 hand ports of nofib's imaginary set and 14 of nofib's spectral and hartel programs;
- 4 "fairness" pairs, and programs for big integers, threads, regular expressions and a spell checker.

Three of the original pairs do different work in the two languages (`sieve`, `fasta`, `knucleotide`):
GHC's `sieve` is floated out into a constant and run once, for example. Their fair versions
(`sieve2`, `fasta2`, `fasta3`, `knucleotide2`) are used instead, and the page leaves the originals' GHC
times out. Some programs mostly measure libraries rather than compilers: the big-integer ones against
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

## Results (release 0.7)

Geometric mean of each column's time over the base (below 1 is faster than the base):

| machine | ours (`-ci`, default) | Nitrile | GHC |
|---|---|---|---|
| Linux x64 glibc (Rosetta) | 1.12 | 1.12 | 2.23 |
| Linux x64 musl (Rosetta) | 1.10 | - | 2.26 |
| Windows x64 (Prism) | 1.06 | 1.10 | 2.37 |
| macOS x64 (Rosetta) | 1.03 | - | 2.35 |
| macOS x64, Intel i7 | 1.02 | - | 2.21 |
| Windows x64, Intel N150 | 1.02 | 1.09 | 2.31 |
| macOS arm64, M4 | 1.01 | - | 2.11 |
| Linux arm64 glibc | 1.02 | - | 1.83 |
| Linux arm64 musl | 1.03 | - | 1.80 |
| Windows arm64 | 1.04 | - | - |

In short: GHC takes about twice our time on the geometric mean; we are on a par with Nitrile or
faster where it runs (9-12% faster with the same settings, without index checks); index checks cost 1-4% on real hardware (up to 12% under Rosetta).
0.7 is 1-5% faster than the preview before it (20261205) on the same machines.

## Where GHC is faster, and why

GHC wins some programs. Each was looked at with profiles, the generated assembly and GHC's Core:

| program | GHC's time / ours | why |
|---|---|---|
| integrate | 0.28-0.54 | 90% is `sum` over a 9-element list literal, much of it garbage collection. Cross-module inlining (`-bodies`, the default since 0.7) and list-literal fusion (an optional compiler setting, `-fusion_literals`) take it from 1.29 to 0.17 s (GHC 0.36). |
| gen_regexps | 0.32-0.62 | an inner list-comprehension generator recomputed for every outer element; GHC shares it. `clm -hoist`: 0.139 -> 0.069 s (GHC 0.052). |
| sumcol | 0.24-0.63 | one C library call per number read; GHC parses a ByteString. Reading in 64 KB blocks in Clean matches GHC. |
| revcomp, methcall | 0.29-0.95 | the two programs differ (buffering, static dispatch through a type class); with the Clean program written the same way, Clean is even or faster (methcall 0.25 s vs GHC 0.30). |
| bernouilli, pidigits | 0.30-0.75 | big-integer arithmetic against GMP (and pidigits uses a different algorithm in the two languages): our add and multiply loops do one limb at a time. |
| solid, sched | 0.47-0.91 | GHC inlines small functions (selectors, wrappers) and specialises on known function arguments before strictness analysis; ours allocates thunks for them. |
| parstof | 0.59-0.96 | a small function of another module called 100 million times; `-bodies` (the default since 0.7) inlines it: 0.536 -> 0.404 s (GHC 0.376). |
| mandelbrot (arm64) | 0.83-0.86 | two extra register moves at the loop's back edge (on x86-64 we are 2x faster). |
| ackermann, recursive | arm64 0.64-0.90 | returns from recursion thousands deep overflow the CPU's return predictor; GHC returns with an indirect branch, which is predicted. |
| kahan, nsievebits (x86-64) | 0.65-0.95 | calls GHC inlines; shift counts that x86-64 wants in one register. |
| digits_of_e2 | 0.55-1.05 | about the same allocation, 1.7x the time: not explained yet. |

Most of these come down to a few compiler changes: inlining small functions within a module,
big-integer carry chains, back-edge moves, returns in deep recursion and x86-64 shift counts. 0.7
has all but the first: carry chains (pidigits 1.2-1.6x), back-edge moves (mandelbrot 1.31x), BMI2
shifts on x86-64, and `clm -dr` for deep recursion (opt-in: ackermann 3.7x, but fib-style recursion
gets slower).

## Other measurements

- **Generational collector** (`clm -gen`, opt-in): within 1-2% of the default collector's time on the
  geometric mean of the 77 programs; integrate in 0.41 of the time, bernouilli 0.80; small programs use
  more memory, which is why it is not the default yet.
- **Fusion and cross-module inlining**: over 65 programs, `-bodies` makes the geometric mean about 3%
  faster (integrate, genfft, fannkuchredux 30-40%); list-literal fusion another 4%, at a cost in
  compile time, so it stays an option.
- **WebAssembly**: compiled (`-target wasm32_wasi`, under wasmtime) about 2.3x native time over 20
  programs; loops over arrays and Reals about 1.2x, mandelbrot at native speed; the slowest are
  call- and allocation-heavy programs. The WebAssembly interpreter (`-target wasm32_bc`) is about 31x
  native.
