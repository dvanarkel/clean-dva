# Benchmarks

How fast this toolchain's programs are, on ten machine and system combinations, against Nitrile (the Clean community's
package manager, with its own builds of the Clean compiler) and GHC (the main Haskell compiler). The full tables,
per program and per machine, are on the **[benchmark page](https://dvanarkel.github.io/clean-dva/benchmarks.html)**.

These numbers were measured with **release 0.9** (2026-12-11, with its defaults), built just
before the release from the same compiler, code generator, runtime and libraries as the 0.9 packages. GHC
didn't change, so its times are from its earlier run (GHC 9.14.1, 2026-12-04), except on the Linux
x86-64 Intel machine, where it ran with the Clean programs.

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
| Linux x86-64 (Ubuntu 24.04) on the same MacBook Pro | native x86-64 in a virtual machine |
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
- Nitrile: its newest base packages (Linux and Windows x86-64; it has no macOS or arm64 build),
  compared on the two native x86-64 machines only: under emulation its times say more about the
  emulator than about the code.
  GHC 9.14.1 with `-O2` and its default run-time settings (not on Windows arm64). Both sides could be
  tuned per program (GHC with options such as `-fllvm` or a larger allocation area, `+RTS -A`; ours
  with `-h`, `-hoist` or `-fusion_literals`); the tables use the same settings for every program.

## Results (0.9)

Geometric mean of each column's time over the base (below 1 is faster than the base), over the 75
programs that run at least 0.05 s; the last column is 0.8's time over 0.9's, both with their defaults
(above 1: 0.9 is faster):

| machine | ours (`-ci`, default) | Nitrile | GHC | 0.9 against 0.8 |
|---|---|---|---|---|
| Linux x64 glibc (Rosetta) | 1.05 | - | 2.68 | 1.00 |
| Linux x64 musl (Rosetta) | 1.05 | - | 2.86 | 0.99 |
| Windows x64 (Prism) | 1.02 | - | 2.85 | 1.05 |
| macOS x64 (Rosetta) | 1.02 | - | 3.04 | 1.01 |
| macOS x64, Intel i7 | 0.99 | - | 2.57 | 1.00 |
| Windows x64, Intel N150 | 1.02 | 1.21 | 2.91 | 1.05 |
| Linux x64, Intel i7 (virtual machine) | 1.02 | 1.31 | 2.42 | 1.09 |
| macOS arm64, M4 | 1.02 | - | 2.80 | 1.05 |
| Linux arm64 glibc | 1.02 | - | 2.38 | 1.02 |
| Linux arm64 musl | 1.01 | - | 2.43 | 1.02 |
| Windows arm64 | 1.02 | - | - | 1.04 |

In short: 0.9 is as fast as 0.8 under Rosetta and on the Intel Mac's macOS and 2-9% faster on the
other machines; GHC takes 2.4-3 times our time on the geometric mean; Nitrile's Clean compilers take
21-31% longer than ours without index checks (Nitrile's own setting) on the two native Intel
machines; index checks cost 1-5%. The N150's three slow programs of 0.8 (methcall, threadring,
chameneosredux) were fixed in 0.8.1 and stay fixed.

One program is clearly slower than in 0.8 on x86-64: integrate, 9-14% on four of the x86-64 machines
(and faster on the others), because the collector now keeps a smaller minimum heap there, which suits
most programs better.

## Where GHC is faster, and why

GHC wins some programs. Each was looked at with profiles, the generated assembly and GHC's Core:

| program | GHC's time / ours | why |
|---|---|---|
| gen_regexps | 0.23-0.69 | an inner list-comprehension generator recomputed for every outer element; GHC shares it. `clm -hoist` shares it too (about 2.5x faster, level with GHC), but is not the default: the shared list can use a lot of memory. |
| bernouilli | 0.48-0.75 | big-integer arithmetic against GMP, the hand-tuned C library GHC uses for its Integer. |
| solid | 0.62-0.87 | more allocation than GHC, and our default collector has no nursery (`clm -gen` has one). |
| sumcol | 0.49-0.95 | start-up and number parsing: a few hundredths of a second. |
| kahan, nsievebits, parstof | 0.71-0.94 | on some x86-64 machines only; ours on arm64. |
| sched | 0.91-0.92 | on four machines, by 5-9%. |

No longer GHC wins: integrate (imported bodies and list-literal fusion are defaults: GHC takes
1.6-4.5x our time), ackermann (deep returns: GHC 1.2-3.8x), mandelbrot and x2n1 (GHC 1.2-2.4x),
methcall (its fair version: GHC 2.4x), digits_of_e2 (about even). harmonic, rfib and tak go GHC's
way only under emulation.

## Other measurements

- **Generational collector** (`clm -gen`, opt-in; measured 2026-12-04): within 1-2% of the default collector's time on the
  geometric mean of the programs; integrate in 0.41 of the time, bernouilli 0.80; small programs use
  more memory, which is why it is not the default yet.
- **Fusion and cross-module inlining**: over 65 programs, `-bodies` makes the geometric mean about 3%
  faster (integrate, genfft, fannkuchredux 30-40%); list-literal fusion another 4%. Both are defaults
  in 0.8.
- **WebAssembly** (measured with 0.8): compiled (`-target wasm32_wasi`, under wasmtime) about 2.4x native time over 20
  programs; loops over arrays and Reals about 1.2x, mandelbrot at native speed; the slowest are
  call- and allocation-heavy programs. The WebAssembly interpreter (`-target wasm32_bc`) is about 31x
  native.
