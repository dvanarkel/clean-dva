<p align="center"><img src="clyde.svg" width="112" height="112" alt="Clyde"></p>

# Clean for macOS, Linux, Windows and WebAssembly

**Clean is a lazy, purely functional programming language** with strong static types. Its
uniqueness types let programs do I/O and update data in place safely, without giving up purity. It was created at Radboud
University Nijmegen. Learn about the language at [clean-lang.org](https://clean-lang.org) and on
[Radboud University's Clean pages](https://clean.cs.ru.nl).

**Downloads, news and benchmarks: [dvanarkel.github.io/clean-dva](https://dvanarkel.github.io/clean-dva/)**

## What this is

A reworked distribution of Clean 3.1 (the last release from Radboud University), with **Clyde**, a
Clean IDE for macOS. You get the compiler, `clm` (Clean's build tool: you give it the main module, it
compiles and links the program), the runtime, StdEnv (Clean's standard library) and many more
libraries, ready to install on:

- **macOS**, Apple silicon and Intel, with Universal programs for both (supported);
- **Linux**, arm64 and x86-64, any distribution (preview);
- **Windows**, x86-64 and arm64 (preview);
- **WebAssembly**, compiled or interpreted, for web browsers, node and wasmtime.

[Nitrile](https://clean-and-itasks.gitlab.io/nitrile/) is the Clean community's package manager,
with its own builds of the Clean compiler for Linux and Windows on x86-64; this distribution is
compared with it below.

Highlights:

- **Clyde**, an IDE for macOS 26 on Apple silicon: it installs and updates Clean itself, builds, runs and tests your
  programs, and has a debugger.
- **A language server**, `clyde-lsp`: errors as you type, completion, types on hover, go to
  definition, find references, rename and quick fixes, in Clyde and in other editors (VS Code,
  Neovim, Emacs, Helix, BBEdit), in every toolchain (`bin/clyde-lsp`, with the editor settings in
  `share/editors`).
- **Debugging**: breakpoints on Clean functions, the Clean stack and values, in Clyde's Debug view,
  in lldb and gdb, and in any editor with a debugger client (through a debug adapter, DAP).
- **Fast code**: on our 77 benchmark programs, GHC (the main Haskell compiler) takes about twice
  as long, and Nitrile's Clean compilers are on a par or slower; see the
  [benchmarks](https://dvanarkel.github.io/clean-dva/benchmarks.html).
- **Cross builds**: from a Mac, build programs for Linux and Windows, and Universal programs for
  both kinds of Mac.
- **C libraries** without hand-written glue: `clean-bindgen` turns C headers into Clean (on Apple
  silicon Macs with the Command Line Tools, Windows with MSYS2's libclang, and the Linux `_glibc`
  toolchains).
- **Shared libraries** (`clm -dll`), time and call-graph profiling, heap dumps.
- **Libraries**: StdEnv, and the libraries of the Nitrile packages (containers, text, JSON,
  networking, testing with Gast, parsers, ...), included or as add-ons.

This is **release 0.7**, made by Diederik van Arkel; it is not an official Clean release. What is new compared with Clean 3.1 and with Nitrile:
[the news page](https://dvanarkel.github.io/clean-dva/news.html). Every change between previews:
[CHANGELOG.md](CHANGELOG.md).

## What Clean looks like

```clean
module primes
import StdEnv

primes :: [Int]
primes = sieve [2..]    // an infinite list: only what is used gets computed
where
	sieve [p:xs] = [p : sieve [x \\ x <- xs | x rem p <> 0]]

Start = take 10 primes  // the program's result is printed
```

```
$ clm -nt primes -o primes && ./primes
[2,3,5,7,11,13,17,19,23,29]
```

`Start` is the program's result, and the program prints it. Without `-nt` it also prints how long
it ran.

The smallest program, used in the steps below as `hello.icl`:

```clean
module hello
import StdEnv
Start = "Hello, Clean!"
```

It prints `"Hello, Clean!"`, with the quotes: that's how Clean shows a string.

## Which download?

| You have | Download | Then |
|---|---|---|
| A Mac with macOS 26 or newer, Apple silicon | `Clyde-0.7-STAMP.zip` | Clyde installs the toolchain: [Getting started on a Mac](#getting-started-on-a-mac-with-clyde) |
| Any Mac, command line | `clean-macos_arm64-STAMP.tar.gz` (Apple silicon) or `clean-macos_x64-STAMP.tar.gz` (Intel) | [On a Mac, command line](#on-a-mac-command-line-only) |
| Linux | `clean-linux_x64-STAMP.tar.gz` (x86-64) or `clean-linux_arm64-STAMP.tar.gz` (arm64) | [On Linux](#on-linux-preview) |
| Windows | `clean-windows_x64-STAMP.zip` or `clean-windows_arm64-STAMP.zip` | [On Windows](#on-windows-preview) |

`STAMP` is the release's date, like `20261205`: release 0.7's files are named by its date, and only
Clyde's has the version too (`Clyde-0.7-STAMP.zip`). All files are on the
[download page](https://dvanarkel.github.io/clean-dva/) with their checksums, and under
[Releases](https://github.com/dvanarkel/clean-dva/releases). To check a download against its checksum:
`shasum -a 256 FILE` (macOS), `sha256sum FILE` (Linux), `certutil -hashfile FILE SHA256` (Windows).

There are more downloads: other variants of the toolchains, targets for building programs for other
systems (cross builds), WebAssembly targets and extra libraries. Which one you need and how to use
it: **[variants and targets](https://dvanarkel.github.io/clean-dva/variants.html)**.

## System requirements

| System | Needs |
|---|---|
| macOS | macOS 11 or newer for the toolchains, macOS 26 or newer on Apple silicon for Clyde. A linker: Clyde installs one (lld), or Apple's Command Line Tools (`xcode-select --install`), which the debugger and C glue need. |
| Linux | Any distribution, with gcc (clm links programs with it). |
| Windows | Windows 10 or 11 and [MSYS2](https://www.msys2.org), with its gcc (x86-64) or clang and lld (arm64). |
| x86-64 | Programs use BMI2 by default, and so do the x86-64 toolchains: they need an x86-64 processor from 2013 or later with BMI2 (Intel Haswell, AMD Excavator; not every Pentium or Celeron); under Rosetta 2, macOS 15 or later; on Windows on Arm, the late-2025 Prism update (KB5066835). Build with `clm -nbm` for anything else. |
| Disk | About 35 MB per unpacked toolchain, more as the libraries you use get compiled; on macOS the linker Clyde installs adds about 65 MB. |

## Getting started on a Mac with Clyde

1. **Install Clyde.** Download `Clyde-0.7-STAMP.zip` from the
   [download page](https://dvanarkel.github.io/clean-dva/), unzip it and move `Clyde.app` to your
   Applications folder. It is signed and notarized, so it opens without warnings. Open it from
   Applications (not from Downloads: it can only update itself where it can replace itself).
   Clyde's version goes with the release: Clyde 0.7 for release 0.7.

2. **Install Clean.** Open Clyde > Settings… > Releases and click **Install … and Use** (the button
   names the newest release):
   Clyde downloads the toolchain for your Mac, checks it against the signed list of releases, and
   builds with it from then on. Releases are installed side by side, and Settings switches between
   them.

3. **A linker.** If your Mac doesn't have Apple's Command Line Tools, Clyde asks for a linker:
   **Install Linker…** downloads lld (about 65 MB) and is enough to build, run and test. The Command
   Line Tools (`xcode-select --install`, about 1 GB) are needed too for the Debug view (lldb) and for
   C code in a project. With Xcode installed you have them already.

4. **A first program.** File > New Project… > Console program, give it a name and a folder, and
   Product > Run (⌘R). Or put `hello.icl` from above in a folder and use File > New Workspace from
   Folder…. The first build compiles the standard library once (a few seconds). Help > Open Examples
   opens example programs.

5. **More.** Debug (⌥⌘R) runs the program in the debugger. Settings > Targets installs targets
   for Linux, Windows, Universal Mac programs and WebAssembly. The extra libraries come with the
   release (Settings > Targets lists them under Libraries); a workspace's Options tab picks its
   target and checks the libraries it uses. See
   [variants and targets](https://dvanarkel.github.io/clean-dva/variants.html).

Clyde also has a command line: Clyde > Settings > General > Install Command Line Tool… puts a
`clyde` command on your PATH (`clyde hello -o hello`, `clyde help`).

## On a Mac, command line only

Without Clyde, or for scripts and other editors:

1. Download the toolchain for your Mac: `clean-macos_arm64-STAMP.tar.gz` for Apple silicon,
   `clean-macos_x64-STAMP.tar.gz` for Intel. The tools are signed and notarized.
2. Unpack it, which makes the folder `~/clean`, and put it on the PATH (add the export line to
   `~/.zshrc`):

       tar -xzf clean-macos_arm64-STAMP.tar.gz -C ~
       export CLEAN_HOME=$HOME/clean PATH=$HOME/clean/bin:$PATH

3. A linker: either Apple's Command Line Tools (`xcode-select --install`; also lldb and C glue), or
   lld from `clean-tool-lld-STAMP.tar.gz`:

       tar -xzf clean-tool-lld-STAMP.tar.gz -C ~/clean/lib
       ln -s ../llvm/bin/lld ~/clean/lib/exe/lld

4. Build and run `hello.icl`: `clm -nt hello -o hello && ./hello` prints `"Hello, Clean!"`
   (`-nt`: without the timing line). The package's `README.txt` has the details, `man clm` the
   reference.

To use the language server and the debugger in VS Code, Neovim or another editor:
[other editors and IDEs](https://dvanarkel.github.io/clean-dva/editors.html).

## On Linux (preview)

1. Install gcc, which clm links with: `sudo apt install gcc` (Debian, Ubuntu) or
   `sudo apk add gcc musl-dev` (Alpine).
2. Download the toolchain: `clean-linux_x64-STAMP.tar.gz` (x86-64) or
   `clean-linux_arm64-STAMP.tar.gz` (arm64). Both run on any distribution, Alpine included.
   (The `_glibc` downloads, for glibc 2.35 or newer, are on the
   [variants page](https://dvanarkel.github.io/clean-dva/variants.html).)
3. Unpack it, which makes the folder `~/clean`, and put it on the PATH (add the export line to
   `~/.profile`):

       tar -xzf clean-linux_x64-STAMP.tar.gz -C ~
       export CLEAN_HOME=$HOME/clean PATH=$HOME/clean/bin:$PATH

4. Build and run `hello.icl`: `clm -nt hello -o hello && ./hello`.

## On Windows (preview)

1. Install [MSYS2](https://www.msys2.org) and in it the linker clm uses:
   - x86-64: `pacman -S mingw-w64-x86_64-gcc`, and use the MINGW64 shell;
   - arm64: `pacman -S mingw-w64-clang-aarch64-clang mingw-w64-clang-aarch64-lld`,
     and use the CLANGARM64 shell.
2. Download `clean-windows_x64-STAMP.zip` or `clean-windows_arm64-STAMP.zip` and unzip it to `C:\`
   (gives `C:\clean`).
3. In that MSYS2 shell (add the line to `~/.bashrc`):

       export CLEAN_HOME=/c/clean PATH=/c/clean/bin:$PATH

4. Build and run `hello.icl`: `clm -nt hello -o hello && ./hello`.

## Documentation

Every toolchain has user guides in `clean/doc`: installing and updating, building with clm, Clyde,
moving a project from Clean 3.1, calling C (ccall and clean-bindgen), and profiling. `man clm` and the
other manual pages are the reference for each tool. The language itself: the Clean language report
and more on [Radboud University's documentation page](https://clean.cs.ru.nl/Documentation).

Editors other than Clyde (the language server, the debugger, building with clm):
[other editors and IDEs](https://dvanarkel.github.io/clean-dva/editors.html).

How fast it is, and how we measure it: [BENCHMARKS.md](BENCHMARKS.md) and the
[benchmark page](https://dvanarkel.github.io/clean-dva/benchmarks.html).

## Getting help and reporting problems

Please open an [issue](https://github.com/dvanarkel/clean-dva/issues/new/choose) for anything that
goes wrong or looks odd, also small things. Useful to include:

- the Clyde version and the Clean release (Clyde: Help > Copy Version Information; on the command
  line the first line of `clean/RELEASE`);
- your system (Mac with Apple silicon or Intel, Linux distribution, Windows) and its version;
- what you did, what happened and what you expected; the error, and if you can the smallest program
  that shows it.

Questions, ideas and show-and-tell, about this distribution or about Clean itself:
[GitHub Discussions](https://github.com/dvanarkel/clean-dva/discussions). The Clean mailing lists
are quiet, but still have members: the
[discussion list](https://mailman.science.ru.nl/mailman/listinfo/clean-list) and the
[announcement list](https://mailman.science.ru.nl/mailman/listinfo/clean-announce). If you know of
another place where Clean programmers meet, please tell us in Discussions.

## Updates

Clyde looks for a newer release and a newer Clyde every few hours. When there is one, the Clyde menu
shows **Updates Available…**; Settings installs the release or updates Clyde. On the command line,
unpack the new toolchain in a new folder and point `CLEAN_HOME` and `PATH` at it (unpacking over
the old one can leave old files behind).

## Licences

Clean is free software under the BSD 2-clause licence (Radboud University Nijmegen); the reworked parts
here are under the same licence. Each package lists its third-party code and their licences in
`LICENSE.txt`, `THIRD_PARTY.txt` and `LICENSES/`. Two optional libraries, yaml and regex, are under the
GPL and AGPL: a program that uses them takes on their licence.

## Known limits

- On a Mac without the Command Line Tools (lld only) there is no debugger and no C code in projects.
- The Linux and Windows packages are a preview: tested the same way as the Mac ones, but used less.
- This is not an official Clean release.
