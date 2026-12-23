<p align="center"><img src="clyde.svg" width="112" height="112" alt="Clyde"></p>

# Clean for macOS, Linux, Windows and WebAssembly

**Clean is a lazy, purely functional programming language** with strong static types. Its
uniqueness types let programs do I/O and update data in place safely, without giving up purity. It was created at Radboud
University Nijmegen. Learn about the language at [clean-lang.org](https://clean-lang.org) and on
[Radboud University's Clean pages](https://clean.cs.ru.nl).

**Downloads, news and benchmarks: [dvanarkel.github.io/clean-dva](https://dvanarkel.github.io/clean-dva/)**

## What this is

A reworked distribution of Clean 3.1 (the last release from Radboud University), with **Clyde**, a
Clean IDE for macOS, and for Linux and Windows as a preview. You get the compiler, `clm` (Clean's build tool: you give it the main module, it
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

- **Clyde**, an IDE for macOS 14 and newer, and since 0.10 for Linux (GTK 4) and
  Windows as a preview: it installs and updates Clean itself, builds, runs and tests your programs, formats them
  (clyde-format), and has a debugger. Claude is built in (Claude Code and a chat panel, or a model on
  your own computer), and so are a shell, the Clean documentation with search (and web pages), and C
  bindings from a header.
- **Typed holes and a linter**: write `_` where code or a type isn't written yet and Clyde offers what
  fits; clyde-lint finds mistakes as you type, in Clyde, other editors and on the command line.
- **iTasks**, the Clean framework for web applications made of tasks, as a library on
  every platform, with a project template in Clyde; with it mTask's server, concurrency, clean-db and
  websocket.
- **A language server**, `clyde-lsp`: errors as you type, completion, types on hover, go to
  definition, find references, rename and quick fixes, in Clyde and in other editors (VS Code,
  Zed, Neovim, Emacs, Helix, BBEdit), in every toolchain (`bin/clyde-lsp`, with the editor settings in
  `share/editors`). Since 0.9 the VS Code and Zed extensions also build, run, test and debug.
- **Debugging**: breakpoints on Clean functions and lines, stepping, the Clean stack and values, in
  Clyde's Debug view, in lldb and gdb, and in any editor with a debugger client (through a debug
  adapter, DAP).
- **Fast code**: on our 80 benchmark programs GHC (the main Haskell compiler) takes about 2.3-3 times
  as long, and Nitrile's Clean compilers 21-35% longer on native Intel machines (against ours without
  array index checks, Nitrile's default); see the
  [benchmarks](https://dvanarkel.github.io/clean-dva/benchmarks.html).
- **Build configurations**: Development (short builds) and Release (inlining across every module),
  and your own, in clm (`-config NAME`) and Clyde's toolbar.
- **Cross builds**: from a Mac with Apple silicon, build programs for Linux and Windows, and Universal
  programs for both kinds of Mac.
- **Windows without MSYS2**: since 0.8 the Windows toolchains bring their own linker and C runtime
  files, so clm builds, runs and tests programs from cmd or PowerShell.
- **C libraries** without hand-written glue: `clean-bindgen` turns C headers into Clean, in every
  toolchain (on macOS with the Command Line Tools' libclang).
- **Shared libraries** (`clm -dll`), time and call-graph profiling, heap dumps.
- **Libraries**: StdEnv, and the libraries of the Nitrile packages (containers, text, JSON,
  networking, testing with Gast, parsers, ...). The core ones are included; the others are installed by
  name from the Clean library feed, once for every release from 0.11 on. Also libraries of your own, with C sources and versions, published in a feed signed with your own key
  (`clean-libs`, or `clyde lib`). New on the feed: `runloop`, a run loop for
  command-line programs with keys, timers, files, processes, TCP, HTTP and colours, on macOS, Linux and Windows.

This is **release 0.11**, made by Diederik van Arkel; it is not an official Clean release. What is new compared with Clean 3.1 and with Nitrile:
[the news page](https://dvanarkel.github.io/clean-dva/news.html). Every change in each release:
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

[Try it in your browser](https://dvanarkel.github.io/clean-dva/sandbox/#src=NY87D8IwDIRn8ituYwIKYwRsDMyMbYaIGhrRPBS7tEj8eMLLk23Zd9_52A49IWXniZXzKWbBSdpDuCv13UJr1Mcg5j_vwI7uhHqzXBqUWq1gA1y4uOCE0DsWjRj6B8bOChxjYGpxJWGco0-DUKvGjjKp2U8q6YlNUa4T9F9-QtNgwnaBifEsXSaPhO0elTFKncQW1h3E3gjr6pfhQyPdO1K8ZuvnXN546D8Y5SS8vV8): the [sandbox](https://dvanarkel.github.io/clean-dva/sandbox/) compiles
and runs Clean in the page, nothing to install.

The smallest program, used in the steps below as `hello.icl`:

```clean
module hello
import StdEnv
Start = "Hello, Clean!"
```

It prints `"Hello, Clean!"`, with the quotes: that's how Clean shows a string. [Try it](https://dvanarkel.github.io/clean-dva/sandbox/#src=y81PKc1JVchIzcnJ58rMLcgvKlEILklxzSvjCi5JBHJsFZQ8QJI6Cs45qYl5ikpcAA).

## Which download?

| You have | Download | Then |
|---|---|---|
| A Mac with macOS 14 or newer | `Clyde-0.11-STAMP.zip` | Clyde installs the toolchain: [Getting started on a Mac](#getting-started-on-a-mac-with-clyde) |
| Linux or Windows, with an IDE (preview) | `Clyde-0.11-TARGET-STAMP` for your system (the table [below](#getting-started-on-linux-or-windows-with-clyde-preview)) | Clyde installs the toolchain: [Getting started on Linux or Windows](#getting-started-on-linux-or-windows-with-clyde-preview) |
| Any Mac with macOS 11 or newer, command line | `clean-macos_arm64-STAMP.tar.gz` (Apple silicon) or `clean-macos_x64-STAMP.tar.gz` (Intel) | [On a Mac, command line](#on-a-mac-command-line-only) |
| Linux | `clean-linux_x64-STAMP.tar.gz` (x86-64) or `clean-linux_arm64-STAMP.tar.gz` (arm64) | [On Linux](#on-linux-preview) |
| Windows | `clean-windows_x64-STAMP.zip` or `clean-windows_arm64-STAMP.zip` | [On Windows](#on-windows-preview) |

`STAMP` is the release's date, like `20261209`: a release's files are named by its date, and only
Clyde's have the version too (`Clyde-0.11-STAMP.zip`). All files are on the
[download page](https://dvanarkel.github.io/clean-dva/) with their checksums, and under
[Releases](https://github.com/dvanarkel/clean-dva/releases). To check a download against its checksum:
`shasum -a 256 FILE` (macOS), `sha256sum FILE` (Linux), `certutil -hashfile FILE SHA256` (Windows).

There are more downloads: other variants of the toolchains, targets for building programs for other
systems (cross builds), WebAssembly targets and extra libraries. Which one you need and how to use
it: **[variants and targets](https://dvanarkel.github.io/clean-dva/variants.html)**.

## System requirements

| System | Needs |
|---|---|
| macOS | macOS 11 or newer for the toolchains, macOS 14 or newer for Clyde. A linker: Clyde installs one (lld), or Apple's Command Line Tools (`xcode-select --install`), which the debugger and C glue need. |
| Linux | Any distribution, with gcc (clm links programs with it) and curl (it downloads the libraries you install). iTasks programs also need the libffi development package (`libffi-dev`). The Linux Clyde (preview): glibc 2.38 and GTK 4.10 or newer for the `_glibc` ones (Ubuntu 24.04, Debian 13, Fedora 39 and later), Alpine for the others; WebKitGTK 6.0 is optional (web pages in the Documentation window), and so is libadwaita 1.5 or newer (GNOME's look). |
| Windows | Windows 10 or 11 (x86-64) or Windows 11 (arm64); nothing else (the Windows Clyde is a zip, not signed yet). Only C code of your own needs a C compiler ([llvm-mingw](https://github.com/mstorsjo/llvm-mingw), or [MSYS2](https://www.msys2.org)). |
| x86-64 | Programs use BMI2 by default, and so do the x86-64 toolchains: they need an x86-64 processor from 2013 or later with BMI2 (Intel Haswell, AMD Excavator; not every Pentium or Celeron); under Rosetta 2, macOS 15 or later; on Windows on Arm, the late-2025 Prism update (KB5066835). Build with `clm -nbm` for anything else. |
| Disk | Unpacked: about 75-90 MB on macOS, 50 MB for the Linux `_glibc` toolchains, about 110-115 MB for the musl ones (a static clean-bindgen), 205-225 MB on Windows (their own linker, sysroot and a static clean-bindgen); more as the libraries you use get compiled. On macOS the linker Clyde installs is a 65 MB download, about 160 MB on disk. |

## Getting started on a Mac with Clyde

1. **Install Clyde.** Download `Clyde-0.11-STAMP.zip` from the
   [download page](https://dvanarkel.github.io/clean-dva/), unzip it and move `Clyde.app` to your
   Applications folder. It is signed and notarized, so it opens without warnings. Open it from
   Applications (not from Downloads: it can only update itself where it can replace itself).
   Clyde's version goes with the release: Clyde 0.11 for release 0.11.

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
   for Linux, Windows and Universal Mac programs (on a Mac with Apple silicon) and WebAssembly. Settings > Libraries installs more
   libraries from the Clean library feed. A workspace's settings page (Product > Workspace Settings)
   picks its target, and Add Library… in the sidebar the libraries it uses. See
   [variants and targets](https://dvanarkel.github.io/clean-dva/variants.html).

Clyde also has a command line: Clyde > Settings > General > Install Command Line Tool… puts a
`clyde` command on your PATH (`clyde hello -o hello`, `clyde help`).

## Getting started on Linux or Windows with Clyde (preview)

1. **Download Clyde for your system**:

   | System | Download |
   |---|---|
   | Linux x86-64 or arm64 with glibc 2.38 and GTK 4.10 or newer (Ubuntu 24.04, Debian 13, Fedora 39 and later) | `Clyde-0.11-linux_x64_glibc-STAMP.tar.gz`, `Clyde-0.11-linux_arm64_glibc-STAMP.tar.gz` |
   | Alpine Linux, x86-64 or arm64 | `Clyde-0.11-linux_x64-STAMP.tar.gz`, `Clyde-0.11-linux_arm64-STAMP.tar.gz` |
   | Windows x86-64 or arm64 | `Clyde-0.11-windows_x64-STAMP.zip`, `Clyde-0.11-windows_arm64-STAMP.zip` |

2. **Unpack it in a folder of your own**, where Clyde can update itself: on Linux
   `tar -xzf Clyde-0.11-linux_x64_glibc-STAMP.tar.gz -C ~` (gives `~/Clyde`); on Windows unzip it to
   your user folder, not Program Files.
3. **Start it**: on Linux double-click `Clyde` in the Clyde folder, or run `~/Clyde/clyde-ide`, which
   says which system libraries are missing, if any. On Windows double-click `Clyde.exe`; it isn't
   signed yet, so Windows may stop the first start (SmartScreen: More info, then Run anyway;
   Defender: Dismiss). The first start adds Clyde to the applications or the Start menu.
4. **Install Clean** in the start window: Clyde downloads and installs the toolchain. On Linux,
   building needs gcc and installing libraries needs curl (`sudo apt install gcc curl`); on Windows nothing else is needed. When a
   workspace uses a library you don't have, such as iTasks, Clyde offers to install it.
5. **A first program**: File > New Project… > Console program, then Product > Run (Ctrl+F5).

The Clyde manual in the toolchain (`doc/CLYDE.md`, and Help >
Documentation) says what the Linux and Windows Clyde have and don't have yet.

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

   clm finds it in `lib/llvm/bin` by itself (a 0.7 or older toolchain also needs
   `ln -s ../llvm/bin/lld ~/clean/lib/exe/lld`).

4. Build and run `hello.icl`: `clm -nt hello -o hello && ./hello` prints `"Hello, Clean!"`
   (`-nt`: without the timing line). The package's `README.txt` has the details, `man clm` the
   reference.

To use the language server and the debugger in VS Code, Neovim or another editor:
[other editors and IDEs](https://dvanarkel.github.io/clean-dva/editors.html).

## On Linux (preview)

1. Install gcc, which clm links with, and curl, which downloads libraries: `sudo apt install gcc curl`
   (Debian, Ubuntu) or `sudo apk add gcc musl-dev curl` (Alpine).
2. Download the toolchain: `clean-linux_x64-STAMP.tar.gz` (x86-64) or
   `clean-linux_arm64-STAMP.tar.gz` (arm64). Both run on any distribution, Alpine included.
   (The `_glibc` downloads, for glibc 2.28 or newer, are on the
   [variants page](https://dvanarkel.github.io/clean-dva/variants.html).)
3. Unpack it, which makes the folder `~/clean`, and put it on the PATH (add the export line to
   `~/.profile`):

       tar -xzf clean-linux_x64-STAMP.tar.gz -C ~
       export CLEAN_HOME=$HOME/clean PATH=$HOME/clean/bin:$PATH

4. Build and run `hello.icl`: `clm -nt hello -o hello && ./hello`.

The same `bin` has the `clyde` command: clm's builds plus the commands for your own libraries
(`clyde lib`; `man clyde`).

## On Windows (preview)

1. Download `clean-windows_x64-STAMP.zip` (x86-64) or `clean-windows_arm64-STAMP.zip` (arm64) and
   unzip it to `C:\` (gives `C:\clean`): in Explorer (Extract All), or in PowerShell
   `Expand-Archive clean-windows_x64-STAMP.zip C:\`.
2. Set `CLEAN_HOME` and put `C:\clean\bin` on the PATH, for your user (new windows see it), in
   PowerShell:

       [Environment]::SetEnvironmentVariable('CLEAN_HOME', 'C:\clean', 'User')
       [Environment]::SetEnvironmentVariable('Path', 'C:\clean\bin;' + [Environment]::GetEnvironmentVariable('Path', 'User'), 'User')

3. In a new cmd or PowerShell window, build and run `hello.icl`: `clm -nt hello -o hello.exe`, then
   `.\hello`.

`C:\clean\bin` also has the `clyde` command: clm's builds plus the commands for your own libraries
(`clyde lib`).

The toolchain has its own linker and C runtime files, so nothing else is needed. For C code of your
own, add a C compiler: [llvm-mingw](https://github.com/mstorsjo/llvm-mingw) (its `bin` on the PATH),
or [MSYS2](https://www.msys2.org) (the UCRT64 shell on x86-64, CLANGARM64 on arm64), where
`export CLEAN_HOME=/c/clean PATH=/c/clean/bin:$PATH` in `~/.bashrc` sets up the same toolchain.

## Documentation

Every toolchain has user guides in `clean/doc`: installing and updating, building with clm, Clyde,
libraries (the release's, your own and published ones), Claude with Clean, moving a project from
Clean 3.1, calling C (ccall and clean-bindgen), dynamics, parser combinators, clyde-lint and its rules,
testing and profiling. `man clm` and the other manual pages are the reference for
each tool. The language itself: the Clean language report, in every toolchain as
`clean/doc/CleanLanguageReport.pdf` and as Markdown in `clean/doc/LanguageReport` (in Clyde:
Help > Documentation), with this distribution's
additions marked; more on [Radboud University's documentation page](https://clean.cs.ru.nl/Documentation).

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

**From 0.10 or earlier to 0.11:** the libraries beyond the core (Gast, html, iTasks and the others) no longer
come with a release. Clyde offers to install the ones a workspace uses. On the command line, the new
release's `clean-libs migrate`, with `CLEAN_HOME` set to the old release's `clean` folder, installs everything
the old one had. For an old release renamed to `~/clean-old`: `CLEAN_HOME=~/clean-old ~/clean/bin/clean-libs migrate`;
on Windows, renamed to `C:\clean-old`: `cmd /c "set CLEAN_HOME=C:\clean-old&& C:\clean\bin\clean-libs migrate"`. A program that imports
`TCPIP`, `graph_copy` or `AsyncIO` now also needs `-IL TCPIP`, `-IL GraphCopy` or `-IL AsyncIO`.

Clyde looks for a newer release and a newer Clyde every few hours (on Linux and Windows once a day).
When there is one, the Mac's Clyde menu shows **Updates Available…**; Settings installs the release
or updates Clyde (on Linux and Windows: Settings > Toolchains and Updates). On the command line,
unpack the new toolchain in a new folder and point `CLEAN_HOME` and `PATH` at it (unpacking over
the old one can leave old files behind).

## Sources

Every release from 0.8.1 on has its full source among its assets: `clean-src-STAMP.tar.gz`, one
folder per repository (compiler, code generator, run-time systems, StdEnv, clm, libraries, tools,
Clyde and clyde-lsp, examples) at the commits the packages were built from. Since 0.11 it also has
Clue, the library that Clyde for Linux and Windows is built on, and the Clean Language Report. Its
`README.txt` says how to build it. It builds on the Clean system of Radboud University Nijmegen, whose sources are at
[gitlab.com/clean-and-itasks](https://gitlab.com/clean-and-itasks).

The examples' benchmarks include programs from GHC's
[nofib suite](https://gitlab.haskell.org/ghc/nofib), which shows no licence; they are there for
testing and comparison only, and `examples_claude/benchmarks/NOFIB.md` lists them and where they
came from.

## Licences

Clean is free software under the BSD 2-clause licence (Radboud University Nijmegen); the reworked parts
keep their upstream licence, with one copyright line for the changes, and Clyde is BSD 2-clause too.
Each package says who made what in `NOTICE.txt` and lists its third-party code and their licences in
`LICENSE.txt`, `THIRD_PARTY.txt` and `LICENSES/`. Two optional libraries, yaml and regex, are under the
GPL and AGPL: a program that uses them takes on their licence.

## Known limits

Release 0.11 has a list of known issues, with a way around for nearly all of them. Twenty-eight of them can give a wrong result or crash a program, mostly without a message. One was found just after 0.11 came out: a program can print wrong values or crash when it uses `repeatn`, `repeat`, `updateAt` or `insertAt` with both a number and a String. On Macs with Apple silicon and on arm64 Linux and Windows, the library `integer` can divide big numbers wrongly. In Clyde, the language server can stop while a module ends in an open `(` or `[`: close the bracket and choose Restart Language Server. Open workspaces and libraries only from people you trust. Several can damage your source text: Format with `width` set, Format Selection on part of a `where` or `case` block, formatting a module with a record pattern after `where` or `let`, Fix All, Rename Module when the disk is full, and on Linux and Windows typing at the moment that Format or Rename changes the file. Commit your work before you use them. On Linux and Windows, don't open source files in Clyde that aren't UTF-8: the window can freeze, or what you type can end up in the wrong place.
The [release notes](https://dvanarkel.github.io/clean-dva/news.html#known-issues-in-0-11) have the whole list.

Other limits:

- On a Mac without the Command Line Tools (lld only) there is no debugger and no C code in projects.
- The Linux and Windows packages are a preview: tested the same way as the Mac ones, but used less.
- The Linux and Windows Clydes are a preview: not signed yet, and without some of the Mac Clyde's
  features (Install Linker, Install Command Line Tool).
- With the `macos_arm64e` toolchain, C you compile yourself for ccall must be built with `cc -arch arm64e`.
- Our compiler doesn't sign the addresses of Clean functions on arm64e yet, so a `macos_arm64e` program stops
  with a bus error when C or Objective-C calls a Clean function through an address taken with `pushLc`: build
  it with the `macos_arm64` toolchain. A fix is planned.
- In the debugger, Step Over and Step Out in a function that calls itself can stop in an inner call: give the
  breakpoint a condition on an argument (`n == 5`), or set one on the function that runs next. A fix is planned.
- websocket: when a connection fails or is closed, `send` returns -999 and `receive` returns `?None`. Call `connect`
  or `listen` again before the next `send` or `receive`: without that the program crashes. With libwebsockets
  4.5.8 built on OpenSSL 3.5, calling `connect` again crashes too; start the program again there. The original
  library does the same.
- This is not an official Clean release.
