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

## Which download?

There are two ways to install, and the choice depends on your system:

- **On a Mac with Clyde** (the IDE): download only Clyde. Clyde downloads and
  installs the toolchain for your Mac itself. See
  [Getting started on a Mac with Clyde](#getting-started-on-a-mac-with-clyde).
- **On the command line** (a Mac without Clyde, Linux, Windows): download the
  toolchain for your system, unpack it and put its `bin` folder on the PATH. See
  [On a Mac, command line only](#on-a-mac-command-line-only),
  [On Linux](#on-linux-preview) and [On Windows](#on-windows-preview).

| Your system | Toolchain to download (`STAMP` is the release) | Other variants |
|---|---|---|
| macOS, Apple silicon | `clean-macos_arm64-STAMP.tar.gz` | `macos_arm64_old`, `macos_arm64e` |
| macOS, Intel | `clean-macos_x64-STAMP.tar.gz` | |
| Linux x86-64, any distribution | `clean-linux_x64-STAMP.tar.gz` | `linux_x64_glibc` |
| Linux arm64, any distribution | `clean-linux_arm64_musl-STAMP.tar.gz` | `linux_arm64`, `linux_arm64_old` |
| Windows x86-64 | `clean-windows_x64-STAMP.zip` | |
| Windows arm64 | `clean-windows_arm64-STAMP.zip` | |

The variants: `_old` uses Clean 3.1's array layout; `macos_arm64e` makes arm64e
programs (pointer authentication, macOS 26 or newer); `linux_x64_glibc`,
`linux_arm64` and `linux_arm64_old` have tools linked against glibc 2.35 or newer
instead of statically.

A release has these kinds of files (the Kind column on
[the download page](https://dvanarkel.github.io/clean-dva/), which also says which
system each file runs on and builds programs for):

| Kind | Files | What it is |
|---|---|---|
| Clyde (the IDE) | `Clyde-VERSION-STAMP.zip` | Clyde.app for macOS 26 or newer on Apple silicon. It installs the toolchain itself, so with Clyde you need nothing else. |
| Toolchain | `clean-SYSTEM-STAMP.tar.gz` / `.zip` | A complete Clean installation for the command line (clm, the compiler, code generator, runtime, StdEnv, Platform). It runs on the system in its name and builds programs for that system. |
| macOS cross package | `clean-macos-cross-STAMP.tar.gz` | A Universal macOS toolchain with lld and every target installed: from a Mac, build for macOS, Linux and Windows. |
| Target | `clean-target-NAME-STAMP.tar.gz` | An add-on for an installed toolchain that builds programs for another system (`clm -target NAME`). The Linux and Windows targets need lld, so a macOS toolchain; `wasm32_bc` (WebAssembly, interpreted) works with any toolchain; `clean-target-wasm32_wasi-HOST` (WebAssembly, compiled; also `-target wasm32_js` for browsers) is one archive per toolchain host and needs that host's clang and lld. |
| Tool | `clean-tool-NAME-STAMP.tar.gz` | Add-ons for a macOS toolchain: lld (the linker of the Linux and Windows targets) and the mingw-w64 headers. |
| Library | `clean-lib-NAME-STAMP.tar.gz` | An extra library (a Nitrile package) for `clean/lib`, the same on every system (`clm -IL NAME`). |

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

## Getting started on a Mac with Clyde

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

## On a Mac, command line only

Clyde has a command line too: Clyde > Settings > Install Command Line Tool… puts
a `clyde` command in a folder on your PATH. `clyde` is clm for the release Clyde
uses: `clyde hello -o hello`; `clyde releases`, `clyde --release STAMP ...`,
`clyde help`.

Without Clyde:

1. Install the Command Line Tools: `xcode-select --install`.
2. Download the toolchain for your Mac: `clean-macos_arm64-STAMP.tar.gz` for
   Apple silicon, `clean-macos_x64-STAMP.tar.gz` for Intel. The tools are signed
   and notarized.
3. Unpack it and put it on the PATH (add the export line to `~/.zshrc`):

       tar -xzf clean-macos_arm64-STAMP.tar.gz -C ~
       export CLEAN_HOME=$HOME/clean PATH=$HOME/clean/bin:$PATH

4. `clm hello -o hello` builds the program. The package's `README.txt` has the details.

To build for Linux or Windows from a Mac, use `clean-macos-cross-STAMP.tar.gz`
(everything installed), or unpack a target archive and `clean-tool-lld-STAMP.tar.gz`
in your toolchain's `clean/lib` (the release notes, Targets for cross builds, have the steps).

## On Linux (preview)

1. Install gcc, which clm links with: `sudo apt install gcc` (Debian, Ubuntu) or
   `apk add gcc musl-dev` (Alpine).
2. Download the toolchain: `clean-linux_x64-STAMP.tar.gz` (x86-64) or
   `clean-linux_arm64_musl-STAMP.tar.gz` (arm64). Their tools are linked
   statically, so they run on any distribution.
3. Unpack it and put it on the PATH (add the export line to `~/.profile`):

       tar -xzf clean-linux_x64-STAMP.tar.gz -C ~
       export CLEAN_HOME=$HOME/clean PATH=$HOME/clean/bin:$PATH

4. `clm hello -o hello` builds the program. The package's `README.txt` has the details.

## On Windows (preview)

1. Install [MSYS2](https://www.msys2.org) and in it the linker clm uses:
   - x86-64: `pacman -S mingw-w64-x86_64-gcc`, and use the MINGW64 shell;
   - arm64: `pacman -S mingw-w64-clang-aarch64-clang mingw-w64-clang-aarch64-lld`,
     and use the CLANGARM64 shell.
2. Download `clean-windows_x64-STAMP.zip` or `clean-windows_arm64-STAMP.zip` and
   unzip it to `C:\` (gives `C:\clean`).
3. In that MSYS2 shell (add the line to `~/.bashrc`):

       export CLEAN_HOME=/c/clean PATH=/c/clean/bin:$PATH

4. `clm hello -o hello` builds the program. The package's `README.txt` has the details.

## Documentation

Every package has user guides in `clean/doc` (from release F on): installing and updating,
building with clm, Clyde, moving a project from Clean 3.1, and C libraries with clean-bindgen.
`man clm` and the other manual pages are the reference for each tool.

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
