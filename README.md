<p align="center"><img src="clyde.svg" width="112" height="112" alt="Clyde"></p>

# Clean beta

Beta releases of a reworked Clean 3.1 toolchain (clm, the compiler, a new code
generator for arm64 and x86-64, the runtime, StdEnv and libraries) and **Clyde**,
a Clean IDE for macOS. This is a limited beta for a few invited testers: thank you
for trying it.

What is supported: Clyde and the macOS toolchains (Apple silicon and Intel Macs).
The Linux and Windows packages are a preview: they are built and tested the same
way, but get less attention.

The files of every release, with their checksums, are on
**[dvanarkel.github.io/clean-dva](https://dvanarkel.github.io/clean-dva/)** and
under [Releases](https://github.com/dvanarkel/clean-dva/releases).

## How it differs from Clean 3.1 and from Nitrile

The starting point is the Clean 3.1 toolchain and John van Groningen's compiler, code
generator and runtimes as they are developed today. The compiler follows the same sources
as Nitrile's `base-compiler` (5.1.1, October 2026) up to 2026-09-21, with our fixes on top.
The rest is reworked: the code generator, the two runtimes, StdEnv, clm, the libraries and
the tools, plus Clyde, which is new.

**Platforms.** Everything is 64-bit; arm64 on macOS (Apple silicon) and Windows is new.

| | Clean 3.1 | Nitrile (base 4.0) | this beta |
|---|---|---|---|
| macOS | Intel (x86-64) | none | Apple silicon (arm64) and Intel, Universal programs (`clm -fat`) |
| Linux | x86, x86-64, ARM and arm64 | x86 and x86-64 | arm64 and x86-64, each for glibc and for musl (Alpine) |
| Windows | x86 and x86-64 | x86-64 | x86-64 and arm64 (MSYS2) |
| 32-bit | x86 and ARM | linux-x86 | no |

**Per platform.**

- *All arm64 targets* (macOS, Linux, Windows): the code generator's arm64 back end and the
  arm64 runtime, reworked and tested on all three object formats, with fixes in the
  garbage collectors (the marking collector's strict record selectors, `eval_upd` reading
  thunk arguments, `build_node`) and optimisations (add-with-carry chains, `divLU`, three-operand
  floating point, load reuse, loop alignment, push/pop pairs).
- *macOS*: Apple silicon is the main platform; Universal (fat) programs; the tools are signed and
  notarized; lldb commands for Clean values and a debugger in Clyde; `clm -strip`.
- *macOS x86-64*: profiling (`-pt`, `-tst`, `-pg`), the stack trace and foreign export
  callbacks fixed.
- *Linux*: programs are position independent (PIE) by default; musl packages that run on any
  distribution next to glibc ones.
- *Windows x86-64*: programs are position independent with ASLR by default (`clm -npic` keeps
  the fixed image base); long paths; console input no longer hangs; profiling fixes.
- *Windows arm64*: a new target, with unwind information (`.pdata`/`.xdata`) so Windows can walk
  Clean stacks.

**Everywhere.**

- Arrays use the NEW_ARRAYS layout (typed array descriptors, `{32#Int}` and `{32#Real}` arrays,
  and ARRAYP2 arrays). The Clean 3.1 layout is kept only in the `_old` packages. Nitrile's x86-64
  compilers also use NEW_ARRAYS and ARRAYP2; our position-independent descriptors are where
  binaries differ.
- clm: one caching compiler for a whole build, a build folder (`.clean-build`) with a cache of
  compiled libraries shared by all projects, function level linking (`-fll`, the default except on
  Windows), shared libraries with foreign exports (`clm -dll`), cross builds for every other target
  (`-target`, with lld and the C libraries in the target archives), `-watch`, `-run` and `-test`,
  keep going after errors (`-kg`), JSON build events (`-json`) and clm as a C library (`libclm`) for
  IDEs, debug information (`-g`).
- Runtime: one entry for every run-time error (`clean_runtime_error`, for a debugger
  breakpoint), the stack shown at a stack overflow, the same profilers on every platform.
- Libraries: StdEnv (NEW_ARRAYS only), ArgEnv, StdLib, MersenneTwister, and `Platform`: the
  Nitrile packages' core ported into the toolchain (base-lib, containers, text, system, tcpip,
  json and others, with macOS parts of their own). The other Nitrile packages (gast,
  parser-combinators, html, http, xml, csv, yaml, regex, spdx-licenses and more) come as library
  archives of each release, installed with Clyde. Clean 3.1's Generics, Platform, Directory and
  TCPIP are not included: the Nitrile packages replace them.

**Not included (compared with Nitrile):** the `nitrile` package manager and per-project packages
(libraries come with the toolchain here); iTasks, the ABC interpreter, graph-copy and the
other packages above those layers. **Compared with Clean 3.1:** the Clean IDE and Object IO for
Windows (Clyde is the IDE here, on macOS).

## Getting started on a Mac

1. **Install Apple's Command Line Tools.** Clean programs are linked with the
   system linker, and the Debug view uses lldb. In Terminal:

       xcode-select --install

   (If Xcode is installed, you have them already.)

2. **Install Clyde.** Download `Clyde-VERSION-STAMP.zip` from the newest release,
   unzip it and move `Clyde.app` to your Applications folder. Clyde needs macOS 26
   or newer. It is signed and notarized, so it opens without warnings. Open it from
   Applications (not from Downloads: it can only update itself where it can
   replace itself).

3. **Install a Clean release.** Open Clyde > Settings… The package sources include
   this beta's feed, so Settings offers **Install STAMP and Use**: Clyde downloads
   the toolchain for your Mac, checks it against the signed feed, installs it in
   `~/Library/Application Support/Clyde/Toolchains`, and builds with it from then on.
   Releases are installed side by side; the Clean installation pop-up switches
   between them, and Other Versions installs an earlier one.

4. **A first program.** Make a folder with this as `hello.icl`:

       module hello
       import StdEnv
       Start = "Hello, Clean!"

   then File > New Workspace from Folder… on that folder, and Product > Run. The
   first build compiles StdEnv once (a few seconds). Help > Open Examples opens the
   example programs that come with the release (a copy in `~/Documents/Clean Examples`).

5. **More libraries.** The release has StdEnv, StdLib, ArgEnv, MersenneTwister and
   `Platform` (the Nitrile core: Data.*, Text.*, System.*, ...). The other Nitrile
   packages (Gast, Text.HTML, parser combinators, XML, YAML, ...) are library archives:
   Settings > Libraries in Clyde installs them (Install and Use brings them with a
   release). Add a library to a workspace in its Options tab (Libraries, for example
   `Platform, gast`), or with `clm -IL Platform -IL gast` on the command line.

Linux and Windows targets (cross builds) are in Settings > Targets: Install
brings the target and lld, its linker.

## Documentation

Every package has user guides in `clean/doc` (from release F on): installing and updating,
building with clm, Clyde, moving a project from Clean 3.1, and C libraries with clean-bindgen.
`man clm` and the other manual pages are the reference for each tool.

## On the command line

Two ways:

- Clyde's `clyde` command: Clyde > Settings > Install Command Line Tool… puts a
  link in a folder on your PATH. `clyde` is clm for the release Clyde uses:
  `clyde hello -o hello`; `clyde releases`, `clyde --release STAMP ...`,
  `clyde help`.
- A toolchain package on its own (`clean-macos_arm64-STAMP.tar.gz`, or
  `clean-macos_x64-...` for an Intel Mac): unpack it, set `CLEAN_HOME` to the
  `clean` folder and put `clean/bin` on the PATH; its `README.txt` has the details.
  `clm hello -o hello` then builds the program. The macOS tools are signed and
  notarized.

On Linux or Windows: the package for your platform (its `README.txt` says what it
needs, for example gcc on Linux and MSYS2 on Windows).

## Updates

Clyde looks for a newer release and a newer Clyde once a day (Settings: Check for
updates daily). When there is one, the Clyde menu shows **Updates Available…**
with a badge; Settings installs the release (Install and Use) or updates Clyde
(Update and Relaunch: Clyde checks the new app's signature, quits, replaces
itself and opens again with your workspaces).

## Reporting problems

Please open an [issue](https://github.com/dvanarkel/clean-dva/issues/new/choose)
for anything that goes wrong or looks odd, also small things. Useful to include:

- the Clyde version (Clyde > About Clyde) and the Clean release (Settings shows
  it, or the first line of `clean/RELEASE`); from Clyde 20261130c on, Help > Copy
  Version Information copies these, with the macOS version and the Mac;
- your Mac (Apple silicon or Intel) and macOS version;
- what you did, what happened and what you expected; the build log or the error,
  and if you can, the smallest program that shows it.

A report by email to Diederik is fine too: it becomes an issue here.

## Known limits

- The Command Line Tools are required (step 1): without them programs don't link
  and the Debug view has no lldb.
- This is not an official Clean release; the sources are a rework of Clean 3.1
  (with parts of the Nitrile project's libraries), made for this beta.
- The Linux and Windows packages are a preview; the x86-64 ones were tested under
  emulation only (Rosetta on Linux, Windows 11 arm64's x64 emulation).
- The yaml and regex libraries are under the GPL and AGPL: the licence
  of a program that imports them follows theirs. Each package's `LICENSE.txt`,
  `THIRD_PARTY.txt` and `LICENSES/` list what applies.
