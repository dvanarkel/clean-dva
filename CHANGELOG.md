# Changelog

Every change in each release of this Clean distribution, newest first. The highlights compared with
Clean 3.1 and Nitrile are on the [news page](https://dvanarkel.github.io/clean-dva/news.html).
Until version 1.0 this file lists every preview; the previews are named by their date (20261205 is
5 December 2026, a letter after it a second release that day).

## 0.11 (20261223)

*New since 20261215.*

- 0.11 brings typed holes, a linter and libraries that are installed once for you from a signed feed; a new window for Clyde, with pages, panes and tabs, on the Mac, Linux and Windows; Clyde for macOS 14 and newer; and a run loop for command-line programs. Upgrading: libraries beyond the core no longer come with the release (the upgrade note says what to do). On our 80 benchmark programs GHC takes 2.3-3 times our time, and Nitrile's Clean compilers take 21-35% longer than ours without index checks on the two native Intel machines (see the benchmarks page).
- Libraries come from the Clean library feed: Gast, html, iTasks and the others have versions of their own, and are installed once for you and used by every release from 0.11 on. Clyde offers the ones a workspace needs, and its Libraries list has them all, from the toolchain, feeds and your own folders, in the order builds search them. On the command line: clean-libs install NAME, clean-libs list and clean-libs migrate, which installs what an older release had. A library can name the platforms and the oldest release it works with, and a version that does not fit is not chosen. clean-libraries-STAMP.tar.gz has them all for a computer without internet. TCPIP, GraphCopy and AsyncIO are core libraries of their own, no longer part of Platform.
- Typed holes: write _ or _name where an expression is not written yet, and the compiler gives the type it needs and the variables in scope with theirs. _ in a function's type stands for a part the compiler works out. Clyde and other editors with clyde-lsp offer what fits, split a clause into one per constructor, and write the inferred type. A hole is an error, but with clm -defer_holes (which the Development configuration has) the program runs until it reaches one. Names that start with _ and aren't defined or imported are holes now.
- clyde-lint, a linter for Clean, checks modules as you type, in Clyde and in other editors, and on the command line (clyde-lsp lint, also with SARIF output and a baseline for CI): missing and unreachable patterns, unused code and imports, slow list code, files left open, C calls whose types differ from the header's, and more. Many findings have a fix; see the known issues before you use Fix All or lint --fix. The .clyde file's [lint] table chooses the rules; you can add rewrite rules of your own, and lint --fix --select migrate-3.1 helps move code from Clean 3.1. doc/LINT.md lists every rule. The linter is a library too (lint, on the feed).
- clyde-format can fit code to a width ([formatter] width = 100 in the .clyde file, or --width 100; see the known issues before you set it) and sort imports (Organise imports; --sort-imports), and lines up the = of definitions on lines after each other.
- Clyde's window is new on every system. Panes show tabs of pages: modules, settings, a library, a document, the Claude panel or a tab of the bottom panel. What you open replaces the preview tab until you edit or keep it. The sidebar is one list of sections (Workspace, Sources, Libraries, Documentation, Tests) with Find in it, and the bottom panel has several terminals and a Profile tab. The Types strip shows types as you type and can write them into the module. Private notes sit beside a workspace's documents. A module's ABC code and assembly open beside its source, coloured, and libraries' documents are in Help > Documentation. Edit > Clear Terminal empties the terminal. In the Claude panel Claude can explain or fix a clyde-lint finding, review a module and make a lint rule from code you select. On the Mac, a library's page lists its example programs and opens a copy of one as a new workspace, Product > Lint Workspace checks every module, and the settings page sets each lint rule's severity.
- Clyde for the Mac runs on macOS 14 and newer (0.10's needed macOS 26), and its language server and builds work on Intel Macs too. All workspaces share one window. Large modules (15,000 lines and more) open and check much sooner. Clyde sees every change another program makes to an open file, Undo back to the saved text clears the edited mark, and the file icon over the editor can be dragged. Create Definition Module makes a .dcl from a module's .icl, and any text file opens in a tab. Fixed: a file opened or read again while another program was writing it could stay empty in the editor.
- Clyde for Linux and Windows (still a preview) looks and works like the other applications there. On Linux it uses libadwaita when it is installed and follows the desktop's dark style; on Windows the editor shows syntax colours, line numbers and folding, and a command row and a status bar are new. Both have the keys those systems use (F5 debugs, Ctrl+F5 runs), Settings > Targets and Sources, regular expressions in Find in Workspace, library search, profiles and Undo Rename Module. Fixed: typing in the Find bar could overwrite code; AltGr characters and input methods work on Windows.
- The `clyde-lsp` in the browser sandbox has one correction that isn't in the 0.11 sources: without it, the sandbox's editor would show no error marks and no types. The packages and Clyde don't need it, and it will be in the sources of the next release.
- New on the library feed: runloop, an event loop for command-line programs on macOS, Linux and Windows, with keys, timers, files, processes, TCP, HTTP, colours and a clean end on Ctrl-C (System.CLI, System.Terminal, RunLoop; on Linux its HTTP needs libcurl's development package); bluetooth, Bluetooth Low Energy for it, and lego, LEGO Powered Up hubs and trains, both for macOS.
- Also new there: sql (Clean 3.1's Database.SQL, with SQLite), wrapdebug (print any value while debugging) and platform-extras (matrices, complex numbers, a pretty printer, LaTeX, XML for any type, CGI), and bindings made with clean-bindgen for zmij (the shortest decimal of a Real), for zlib and curl on macOS and Linux, and for Metal, CoreBluetooth and the Objective-C runtime on macOS. http answers with the status its response names (upstream http 1.1.2), and iTasks' web client has moment 2.31.0, a security update.
- New examples: Clean 3.1's Dynamics, Generics, Gast and Platform examples (examples/clean31), its parser examples (examples/parsers) with a guide to parser combinators, doc/PARSERS.md, and its database example, now on SQLite (examples/sql). Each folder's README.md says which libraries it needs.
- clean-bindgen makes every function safe to call back into Clean (a G ccall); a line unsafe NAME makes the plain, faster call for a function that never does. New lines in a spec: subframeworks (such as FSEvents), post and delegate (C callbacks and Objective-C delegates as events for the run loop). A new spec made in Clyde lists every line it can have. Bindings made again differ from 0.10's.
- Programs and the compiler: -- ends the run-time options, and what follows goes to the program; sizes take g (-h 2g). Windows programs use UTF-8 for arguments, file names and the console (Windows 10 1903 or newer; clm -nutf8 turns it off). A foreign export whose result is () is a C function that returns void. A program stops with a clear message when C calls back into Clean from a call that does not allow it. clm -plist FILE puts an Info.plist in a macOS program. toReal of a String rounds correctly. Type errors name type synonyms (String instead of {#Char}). Every command-line tool of the macos_arm64 and macos_x64 packages runs on macOS 11 and newer.
- Fixed: on Linux x86-64 a graph or dynamic saved by one run can be read by a later one; two kinds of module that stopped the compiler or the code generator ('Integer expected', 'consumerRequirements'); iTasks and mTask build with macos_arm64e; times and word counts in call-graph profiles that were 0 or negative on some systems; clean break in the lldb of macOS 14 stopping in the function before; a subprocess of the concurrency library that kept running on macOS when its parent had ended first; a link on Windows that failed when the program had just run; Ubuntu 24.04's warning about an executable stack (programs that use GraphCopy still give it and still have such a stack; they run normally). clean-callgraph opens a browser only with --open. wasm32_wasi brings wasmtime 51.0.2, with security fixes. clean-heapdump and clean-heapdiff no longer read dumps of the old array layout.
- Known issues: this distribution turns on many extensions and optimisations by default that are off in the official Clean distributions, or that they don't have. That makes programs faster, but it also makes it more likely that you meet a fault. The faults we know, some of which can give a wrong result, are on the [Known issues page](https://dvanarkel.github.io/clean-dva/known-issues.html), with a way around for nearly all of them.

## 0.10 (20261215)

*New since 20261212.*

- 0.10 brings Clyde to Linux and Windows, as a preview, and iTasks to every platform, with mTask, concurrency and clean-db, also on Windows. Clyde formats code with clyde-format, shows web pages and the language report in its Documentation window, and steps through programs on Linux too. On our 80 benchmark programs GHC takes 2.4-3 times our time, and Nitrile's Clean compilers take 21-30% longer than ours without index checks on the two native Intel machines (see the benchmarks page).
- Clyde for Linux and Windows (a preview): the Mac's IDE with its interface computed in Clean and drawn natively, GTK 4 on Linux and Win32 on Windows: the editor, build, run and tests, the debugger, git, Settings, the Documentation window, the Claude panel and Claude Code. Downloads: Clyde-VERSION-linux_x64_glibc and linux_arm64_glibc for glibc 2.38 and GTK 4.10 or newer (Ubuntu 24.04, Debian 13, Fedora 39 and later), linux_x64 and linux_arm64 for Alpine (musl), and Clyde-VERSION-windows_x64 and windows_arm64 (a zip, not signed yet). Clyde installs a toolchain for you, and the release's libraries (Settings > Libraries; it offers the ones a workspace needs, such as the iTasks template's), updates itself, and opens .icl, .dcl and .clyde files: on Linux it adds a desktop entry, file types and icons under ~/.local/share; on Windows a Start menu entry and the file types, for you only (clyde-ide --unregister or Clyde.exe --unregister takes them away). Its README says what to install.
- Clyde everywhere: the Documentation window shows web pages too (an address field, Back, Forward, Open in Browser), for example an Advent of Code puzzle next to your solution, with WKWebView on the Mac, WebKitGTK 6.0 on Linux when it is installed and WebView2 on Windows; the language report is there as Markdown as well as the PDF. Format Selection and Format Module use clyde-format, a new formatter for Clean that keeps your line breaks and lines up what belongs together; clyde-lsp format formats from the command line, and clyde-lsp format --check checks a project in CI (other editors with the language server get it too). The editor marks the bracket matching the one at the caret. Clyde starts quickly again with a long kept Claude conversation; the Types pane selects the right lines after edits; inferred types stay out of the Build Log; New Module without a definition module makes a program with a Start rule. Run of a WebAssembly or cross-target program goes through the target's runner, and names what to install when it is missing.
- iTasks 0.19.2, the Clean framework for web applications made of tasks, is a library of the release (clean-lib-itasks) on macOS, Linux and Windows, x86-64 and arm64, with its browser side on this distribution's WebAssembly interpreter, which now runs in slices so browsers run it in their optimised code (twice as fast in Chromium). Clyde has an iTasks project template, and Run opens the browser. With it: the leaflet, editor-dynamic, serial and mqttclient extensions (on an MQTT 3.1.1 client of our own, BSD licensed), mTask's server library, websocket (on the system's libwebsockets), concurrency and clean-db (on Windows too: a program starts its children by running itself again, as fork would), and the Snowball stemmers (Text.Stemmer, a binding of our own to libstemmer_c).
- Libraries and tools: StdCleanTypes for dynamics (lib/Dynamics) and a guide to dynamics (doc/DYNAMICS.md, examples/dyn); cleantest and testproperties in bin/, Clean's test runner and property tester, with man pages and doc/TESTING.md; examples/small builds with clm or Clyde, without .prj files.
- Debugging, compiler and runtime: Step Over, Into and Out work on Linux (gdb), in Clyde and in VS Code. On arm64, StdSimd vector loops over arrays stay in vector registers (spectralnorm written with Real2 1.73 times faster on an M4). The code generator writes Linux and Windows objects of modules with more than about 16,000 functions. clm -gc shows the generational collector's collections. A shared library called on another thread than the one that loaded it reports a C stack overflow instead of crashing the program that loaded it. clm compiles C glue again when a header it includes changed. cocl's 'root annotations are ignored' warning only comes with cocl -wra, and only for your own functions. On Linux, clm -json no longer reports GNU ld's deprecation note as an error.
- A hierarchical module A.B.C can be the flat file A.B.C.icl / A.B.C.dcl at the top of a search folder (Text.Snowball.Libstemmer.dcl next to your program) as well as A/B/C.icl: cocl, clm and Clyde look for the folder form first in each folder, then for the flat file, and warn when a folder has both. Nitrile's cocl finds only folders: keep a library's modules in folders (CLM.md). clm also compiles a module that failed again when a .dcl it lacked is moved into the search path.
- clean-bindgen writes a hierarchical module (module Text.Stemmer.Libstemmer) where clm finds it, takes a unique type as an instance of its environment class, binds a const unsigned char * parameter (zlib's const Bytef *) as a String unless a new pointer line keeps it a Pointer, and a NULL-terminated const char ** result as [String] with a strings line: bindings made again may differ from 0.9's there (BINDGEN.md). Under Rosetta 2 the macos_x64 package needs cc -arch x86_64 for your own C (CCALL.md).
- clean-bindgen makes Objective-C protocol methods callable functions, as it does class methods.
- Fixed: 0.9's compiler could leave out the evaluation of a strict argument that an inlined function does not use, so appUnsafe never ran its function (clean-db's test helper crashed on it); with 0.9, build such code with clm -aCO,-no_inline_functions. The x86-64 copying collector (Linux, Windows and Intel Macs; Clean 3.1 too) could give a record field a wrong value, depending on when collections happened; so could the arm64 generational collector with a small nursery. cocl reports a uniqueness error where it stopped with 'cycle in spine', and fusion no longer stops with 'consumerRequirements' on functions with overloaded patterns.
- Known issues: on Linux x86-64 a graph or dynamic saved with graph_copy can't be read by a later run of the program yet (the same run can; a program built with clm -npic can too: DYNAMICS.md). A function that returns a String-typed dynamic, fused into a function with type patterns, can fail to compile ('Integer expected'): build that module with -nfusion. The Linux and Windows Clyde are a preview: not signed yet, and without the Mac's Targets and Sources settings, Install Linker and Install Command Line Tool. macos_arm64e: iTasks and mTask can't be built with this package (use macos_arm64), and C you compile yourself for ccall must be built with cc -arch arm64e.

## 0.9 (20261212)

*New since 20261209b.*

- 0.9 is the end-user release: Claude and local models in Clyde, a shell and a documentation window with search, C bindings made from Clyde, libraries of your own that you can version and publish, build configurations (Development, Release and your own) in clm and Clyde, extensions for VS Code and Zed, and the Clean language report in every package. On our 80 benchmark programs 0.9 is as fast as 0.8 under Rosetta and on an Intel Mac, and 2-9% faster on the other machines; GHC takes 2.4-3 times our time, and Nitrile's Clean compilers take 21-31% longer than ours without index checks on the two native Intel machines (see the benchmarks page).
- Libraries of your own: clean-libs new makes one from a template, clean-libs link uses it from another project while you work on it, and clean-libs pack and install package and install it, for every Clean installation. A library can have C sources, compiled when it is installed, and a version: a workspace asks for one, or clm -IL NAME@VERSION, and a build takes the newest that fits. clean-libs publish puts it in a feed signed with your own key, on any web server such as GitHub Pages; others add the feed with clean-libs feed add (trusted on first use) and install by name and version. The clyde command has the same as clyde lib, and is now in the Linux and Windows packages too; in Clyde, File > New Project… > Library and Product > Publish Library…. doc/LIBRARIES.md is the guide.
- Build configurations: Development (the default: only the main module inlines and fuses the small functions it imports) and Release, which does that in every module (clm -release; a list pipeline in a library module 1.46x faster, longer first builds). Your own configurations are files NAME.cleanconfig with clm options, in the project or your own folder, for clm -config NAME and Clyde's menu. One module's compiler flags (fusion, strictness analysis and others) go in a line // clm: -nfusion at its top, which clm reads. clm removes build files of option sets unused for 30 days (clm -noprune keeps them).
- Compiler: the strictness a module's functions really have, beyond what its .dcl says, is now used by the modules that import it (no extra compile time; as fast as writing it into the .dcl by hand; clm -nstrict turns it off). The strictness analysis finds more in higher-order code and tuple results. StdSimd (in StdLib) has two-lane vectors, Real2 and Int2; on arm64 a loop over them without calls or arrays keeps them in vector registers (a mandelbrot loop with four points per step 1.71x faster than the fastest plain Clean version on an M4). A class without members can be used as a witness (class C a, instance C T), as the language report's section 6.9.1 describes.
- Code generator and runtime: on arm64 values stay in registers across an evaluation, and up to 12 Reals stay in registers across blocks and calls; programs are smaller, because 0.8's deep evaluation copies are now made only of short code (code on Linux x86-64 3% larger than without them instead of 35%, on arm64 macOS 13% instead of 52%, at the same speed); the code generator makes the same output from run to run; reads and writes through pointers (System._Pointer, clean-bindgen's fields) are inlined. The generational collector (clm -gen) costs less where little survives (an Intel N150: 1.14 to 1.04 of the default collector's time). clm -npic, the fixed layout, works on Linux x86-64 too.
- Fixed: a crash in deep lazy evaluation that passes many unboxed arguments (0.8 and 0.8.1); the compiler could move a strict read of an array or pointer to after a later write, a wrong result without an error (also in Clean 3.1); on x86-64 a ccall with an Int and a string or array result gave a wrong Int (0.8.1 too); a compiler stop on an explicit import of a macro with a record update; a recursive function whose where-block takes lazy tuples apart with a constructor pattern from its own calls could loop or stop with 'cycle in spine' (lazy tuple recursion, 0.8 and 0.8.1); programs with lazy tuple recursion now link with cocl -exl and for WebAssembly; on Windows, programs with the abc-interpreter link without MSYS2. A breakpoint on a recursive function stops at its recursive calls with gdb and on x86-64 too, so conditions and hit counts work there, and Pause on Windows x64 shows the thread that runs Clean code.
- Bytecode (clm -bytecode, wasm32_bc, the browser sandbox) needs no cocl -noltr any more, and clm -b reaches the bytecode interpreters. Newer Nitrile libraries: base-lib 2.19.0, containers 2.10.0, html 2.2.0.
- clean-bindgen: whole headers such as math.h, ncurses.h, zlib.h, sqlite3.h and CoreGraphics.h compile (C names that StdEnv has too end in an underscore); field reads and writes and plain calls are in the .dcl as ABC code, so they are inlined where they are used; one spec line for the environment class; the header's documentation comments in the .dcl.
- Editors: a VS Code extension and a Zed extension come with every package (share/editors), with the language server, Clyde's .clyde workspaces, build, run and test, and the debugger; not on the editors' marketplaces yet, see share/editors/vscode/README.md and zed/README.md for the install steps.
- Documentation: the Clean language report comes with every package (doc/CleanLanguageReport.pdf, also in Clyde's Help), updated for this distribution: which infinite ranges evaluate their elements, classes as witnesses. New and reworked guides: doc/LIBRARIES.md (libraries, your own and published ones), doc/CLAUDE.md (Claude with Clean and in Clyde), and Clyde's guide for every feature of Clyde 0.9.
- Clyde 0.9: Claude Code with the API key of Settings > Claude or its own login, and a model choice; the Claude panel with a toolbar button, the models the API offers, and the workspace's last conversation kept; local models instead of Claude (Ollama, LM Studio, llama-server); a shell in the bottom panel; Help > Documentation (⇧⌘0), a window for Markdown and PDF with search across all documents and the project's own docs folder, which Claude reads too; New C Bindings… and Edit Bindings Spec, with bindings made again when the header changes; the configuration menu next to the program and Compiler Flags… for one module; Clean Build Folder; a workspace root that every path is relative to, and folder lists with a folder picker; Replace and Replace All; Show Invisibles, a tab width and spaces for Tab; Restart Language Server; VoiceOver labels. Breakpoints follow edits, unsaved edits come back after a crash, Clyde asks before Quit or Close stops a running program, and typing in a large module is faster (Return in a 400 KB module 132 to 20 ms on an M4). ⌘N is New Module now, ⌥⌘N New Workspace from Folder.

## 0.8.1 (20261209b)

*New since 20261209.*

- 0.8.1 is a point release with fixes found after 0.8, mostly for speed on native x86-64 machines and for older systems. The benchmarks page now compares Nitrile on native hardware only (an Intel N150 under Windows and a Linux x64 VM on an Intel i7): there, measured with 0.8, Nitrile takes 14-31% longer than ours without index checks, and GHC 2.3-2.8 times.
- Faster: on x86-64 the copying collector keeps 512 KB after a collection instead of 0.8's 1 MB, so methcall, threadring and chameneosredux are 2-3x faster again on an Intel N150 (0.8's known issue). On Linux the heap is on transparent huge pages from 20 MB, as upstream's Linux runtime does, which saves most page faults (paraffins 1.48x, knucleotide2 1.42x, strcat 1.37x, regexdna 1.14x on a native Linux x64 machine). On Windows the -h heap is reserved and committed as it is used, so start-up no longer commits all of it (hello with -h 512m 15.4 to 11.0 ms on the N150). On arm64 the code generator puts its literal pools on a multiple of 8 bytes: an 8-byte Real constant could cross a page, which made mandelbrot 5.7x slower in some placements.
- Fixed: on macOS 11 and 12 with the Command Line Tools' older linker every link failed with "N_ALT_ENTRY bit set on first atom in section"; clm's default objects link there now (also in 0.7). On Windows clm -run without -o runs a.exe (0.8 tried a.out). Windows x64 debugging: lib/debug/clean_gdb.py gives the clean commands in MSYS2's gdb (MSYS2's x64 lldb has no Python). clm no longer hangs when the caching compiler stops without an answer, for example on a stack overflow: it reports the module and stops. The arm64 callgraph profile's garbage collector line has the right cost-centre and freed words.
- The compiler's strictness analysis needs far less C stack (compiling nsieve from scratch: 163 KB instead of 1137 KB; the same code). The browser sandbox's basic-values output prints a [String] as a native program does (the pascal example). clm --version says "Clyde clm 0.8.1" and the manual pages carry the release; clyde --clyde-version gives Clyde's own. Each release now comes with its full source, clean-src-STAMP.tar.gz.
- Clyde 0.8.1: issues shown inline in the editor, signature help while typing, Rename Module, Import CleanIDE Project (.prj), debugger values on hover and conditional breakpoints, an Imports section, a Profile tab for time and callgraph profiles, Format Selection/Module, semantic colouring, a second editor and Recent Files, git change bars and Compare with HEAD, module documentation in hover and completion, Search Libraries by name and type, and a Claude menu (Claude Code and the Claude panel). Breakpoint marks, line numbers and gutter clicks keep working after the editor falls back to TextKit 1 (issue #2).

## 0.8 (20261209)

*New since 20261206.*

- 0.8 is the toolchain release: faster code by default, Windows without MSYS2, and the browser sandbox on the site. On the 80 benchmark programs 0.8 is 11-24% faster than 0.7 on each of the ten machines we measure; BENCHMARKS.md and the benchmarks page have this release's numbers against 0.7, Nitrile and GHC.
- Fixed: the first build of a program in a fresh cache or a clean folder could make slower code than later builds. clm 0.7 could compile a module before its imports' bodies files existed, so that module missed the inlining and fusion of their small functions until it was built again (listcopy 40% slower, 0.46 s instead of 0.33 s on an M4). clm now makes a module's imports first, and compiles a module once more in the same build when an import's bodies changed, so the first build makes the same code as later ones. With 0.7, build a program a second time before timing it.
- Inlining before strictness analysis: the compiler inlines small selector functions, instance members and wrappers within a module (sched 1.25x, x2n1 1.4x, kahan 2.3x). Lazy constructor pattern bindings ([x:xs] = f a b) are one thunk that calls and matches (digits_of_e2 1.3x). Debug builds (clm -g, -d, Clyde's Debug) don't inline, so breakpoints stop in small functions.
- Strictness analysis: a backward demand pass and laziness witnesses run first and abstract reduction answers the rest (cocl -sad, the default; no fact lost against 0.7; -nsad gives 0.7's analysis); cocl -sat adds higher-order strictness types on top (opt-in). From clm: clm -aCO,-sat or -aCO,-nsad. The analysis is also cheaper. Two abstract reduction bugs that made a lazy argument strict (wrong results) are fixed.
- Tail recursion modulo context: results built under nested constructors, strict tuple results (message 3.2x) and Int +, *, bitand, bitor, bitxor accumulation become loops, so such recursions no longer overflow the default stack (cocl -lo lists them; -notcmtc, -ntcmo turn parts off). Upstream's lazy tuple recursion is on by default (solid 1.05x; cocl -noltr turns it off).
- List-literal fusion: a strict recursive consumer over a list literal is unrolled (cocl -fusion_literals, on by default; about 3% faster on the suite).
- Code generator: deep returns by default, limited in depth (ackermann 3.2x, message 3.2x; -ndr turns them off); thunk evaluation in deep chains no longer mispredicts returns on arm64 and on x86-64 macOS and Windows (exp3_8 and primes about 1.8x on an M4; -nde turns it off; profiling builds and the Linux x86-64 GOT layout don't use it); counted loops get a copy without the index checks their earlier iterations imply (same safety, matrix and nbody closer to -nci); arm64 evaluation slow paths moved out of line; x86-64 loop heads aligned to 32 bytes on Mach-O, ELF and COFF. On arm64 objects built this way need the runtime of this release: linking them with an older one fails instead of computing wrong results.
- SIMD string helpers in StdBulkArray: byte masks, sets, span/break, translation tables and UTF-8 validation (vmask_c .. vutf8_c), on arm64, x86-64, wasm32 and in the abc-interpreter.
- Runtime: console input (freadi, freadr, freadc, freadline, freads) reads a 64 KB block of its own, faster everywhere and most on Windows and musl Linux (sumcol in 0.37-0.83 of 0.7's time); Windows stdin is binary with CR LF handled by the runtime. The copying collector keeps at least 1 MB of heap after a collection (small programs no longer collect every few KB). Garbage collection on request: collectGarbage and collectAllGarbage in StdEnv's _SystemGC. The generational collector uses less memory (binarytrees 21 -> 10 MB) and stays opt-in (clm -gen; up to -h + 4 MB).
- StdEnv: [n..] and [n,m..] are strict for Int, Char and Real, so Start = last [1..] no longer fills the heap.
- clm: parallel module compiles by default on macOS and Linux (-cj 2 with 4 or more processors and 4 GB, large builds in about 0.6 of the time; -ncj for one); no DWARF line tables for modules whose link strips them; macOS programs linked with lld use chained fixups, so Xcode 27's strip doesn't warn; -testonly NAME runs one test; the compiler runs with a 256 MB heap again (half the memory).
- Windows without MSYS2: the packages carry their own lld.exe and C runtime files, and clm links, runs (-run) and tests (-test) from cmd or PowerShell; both Windows packages use UCRT (windows_x64 used msvcrt); llvm-mingw 20261202 (LLVM 23.1.7) in the cross toolchain; clean-bindgen.exe without MSYS2 (static libclang).
- Linux: the _glibc packages are built on AlmaLinux 8 (glibc 2.28, the manylinux_2_28 baseline), so they run on RHEL/Rocky/Alma 8 and 9, Debian 10 and Ubuntu 20.04 too; the C parts are built with gcc 14; clean-bindgen is in the musl packages (static libclang) and in macos_x64.
- abc-interpreter (abci-interpret, wasm32_bc, the browser sandbox): ccall callbacks and S results, ccall in the WebAssembly interpreter, the bulk array instructions, "Stack overflow." instead of a crash, and exit status 255 on errors as native code.
- WebAssembly: cheaper calls (0.92 of the time over 19 benchmarks), ccall Int parameters and results as CCALL.md says (q for int64_t), more than 8 ccall arguments.
- The browser sandbox on the site: the compiler in WebAssembly, programs in the interpreter or compiled (about 10x faster), diagnostics and types on hover from clyde-lsp, Try it links and an in-browser benchmarks page; Chrome, Firefox and Safari.
- Clyde 0.8: Navigate Back/Forward, Go to Line (⌘L), Comment Lines (⌥⌘/), unsaved files marked, an outline pop-up (⌃6), a Modules filter, Help > Manuals, Run/Debug arguments, environment and working folder, the Test tab and Run This Test, a start window (⇧⌘1), the Terminal tab's scroller and ⌘-click on file names; Options offers to move linker words out of Extra flags; Build, Run and Test inline again after a Debug build.
- Fixes: on macOS clm finds lld in lib/llvm itself (no ln -s into lib/exe after unpacking clean-tool-lld); the compiler no longer stops on Map over a head-strict list into a strict consumer with the default options; a program built with -nfusion could crash at random (the heap was committed to exactly its size, in 0.7 too); the compiler's output no longer depends on what a caching cocl compiled before; clean-libs and clm -test need no sh on Windows.
- Known in this release: the new strictness analysis needs nearly twice the compiler's stack, so in the browser sandbox a program whose compile runs out of stack is compiled again with 0.7's analysis (-nsad); native compiles are not affected. On arm64 a callgraph profile (clm -pg) shows the garbage collector's line with a wrong cost-centre id and negative freed words (also in 0.7); the other lines, and time profiles (-pt), are correct.
- Known issues fixed in the coming 0.8.1 point release: on x86-64 the copying collector keeps at least 1 MB after a collection, which makes a few programs with a small live heap 2-3x slower than in 0.7 on some Intel machines (methcall, threadring and chameneosredux on an Intel N150 under Windows; clm -gcm avoids it); the arm64 callgraph profile's garbage collector line above; in the browser sandbox a program printed with clm -b (basic values only, such as the pascal example) shows a [String] as a list; on macOS 11 and 12 the Command Line Tools' older linker rejects clm's objects: use clm -lld with clean-tool-lld, or clm -nfll (also in 0.7).
- Opt-in: clm -aCO,-bodies_types gives imported bodies to functions that use their own module's record fields (getters and setters), for fusion across modules.
- Licences: every package has NOTICE.txt; upstream licence texts kept, one copyright line for our changes.

## 0.7 (20261206)

*New since 20261205.*

- Faster by default: the compiler inlines and fuses small functions of imported modules and its strictness analysis looks further. clm builds with -bodies (the main module inlines and fuses small exported functions of the modules it imports, from M.bodies files next to the .abc; -nbodies turns it off), and the compiler's strictness analysis looks further. About 3% faster on the geometric mean of the benchmarks, integrate, genfft and fannkuchredux 30-40%. Fixes for -bodies: a definition starting at column 0, -wp after a build with other options, descriptors for inlined library functions that graph-copy serialises, and a writer and reader 1.5-2.7x faster.
- Known in this release: with -bodies (the default) the first build of a program in a fresh cache compiles its own modules before the libraries' bodies exist, so the next build compiles them once more (clm -mv says "compiled with older bodies"); after that builds compile only what changed. A later release fixes the order.
- Generational collector, opt-in on every platform: clm -gen (or CLEANGEN=1, or Clyde's Collector setting, Generational) builds every module with write barriers and runs the program with the generational collector (nursery, survivor step, the compactor as major collection; -gcn SIZE, -gcs statistics, see man clean-runtime). Within 1-2% of the default collector's time on the geometric mean, integrate in 0.41 of it; small programs use more memory, so it stays opt-in.
- Generational collector: the old generation grows with the live data instead of spanning -h: less memory and slightly faster (x64 resident geomean 1.05 -> 0.95).
- WebAssembly without extra tools: cg_wasm32 writes the WebAssembly objects itself and the Linux and Windows clean-target-wasm32_wasi archives carry their own linker (lld), so no clang or lld is needed (on macOS clean-tool-lld); exported functions return narrow results across modules.
- macOS without the Command Line Tools: when a Mac has none, Clyde offers Install Linker… (lld, about 65 MB) and clm links native programs with it (ad-hoc signed), Universal (-fat) ones too; the Command Line Tools are needed only for the Debug view (lldb), dSYMs and C glue.
- Benchmarks: the ten-machine matrix (macOS, Linux, Windows; Apple silicon, Intel, arm64): GHC 9.14 takes about twice our time on the geometric mean, and we are on a par with Nitrile or faster where it runs (9-12% faster with the same settings, without index checks); the per-program reasons where GHC wins are in BENCHMARKS.md.
- Code generator: arm64 loop back edges computed into their destination (mandelbrot 1.31x); big-integer add, subtract and multiply three words per step with carry chains (pidigits 1.19x on the M4, 1.56x on an Intel Mac); x86-64 uses BMI1/BMI2/LZCNT by default, so x86-64 toolchains and programs need a 2013 or newer CPU (Intel Haswell, AMD Excavator), under Rosetta 2 macOS 15 or newer, on Windows on Arm the late-2025 Prism update (KB5066835); not every Pentium or Celeron has BMI2; clm -nbm builds for anything else; clm -dr (opt-in) returns from deep recursion through a predicted branch (ackermann 3.7x, fib-style 0.8-0.93x, so not the default).
- Linux package names are regular: the plain name runs on any distribution (statically linked tools) and _glibc is the glibc build (glibc 2.35 or newer): linux_arm64_musl is now linux_arm64, the glibc linux_arm64 is now linux_arm64_glibc; linux_x64 and linux_x64_glibc keep their names.
- Linux: clm links programs with -lpthread and -ldl, and with -no-pie where gcc doesn't make position independent executables by default (Fedora, RHEL), so programs link there with either package kind.
- The old-arrays packages (macos_arm64_old, linux_arm64_old: Clean 3.1's array layout) are no longer released; every package uses the newer array layout. (They can still be built from the sources.)
- Clyde 0.7: the Collector setting (Generational) and Clyde > Install Linker….
- The language server in every toolchain: bin/clyde-lsp (man clyde-lsp) on macOS, Linux and Windows, with the settings for VS Code, Neovim, Helix, Emacs, BBEdit and Zed in share/editors; started by its name from the PATH it finds its toolchain's StdEnv by itself. Until now it came only inside Clyde.
- Runtime tests: the ccall test passes on Windows x64 (it assumed a 64-bit long).
- Fixed: on a Mac, clm -target wasm32_wasi -run and -test failed in 20261205 (the signed wasmtime of the target archive was stopped at start, exit 137: it needs the entitlement for executable memory it writes itself); the 0.7 archives sign it with that entitlement. With 20261205, run the program with wasmtime from elsewhere (brew install wasmtime).

## 20261205

*New since 20261203b.*

- WebAssembly, compiled: clm -target wasm32_wasi turns Clean into native WebAssembly (no interpreter), run by wasmtime or node; one archive per host, clean-target-wasm32_wasi-HOST, for all eight package hosts; it uses the host's clang and lld (on macOS Apple's clang and clean-tool-lld). About 2.3x native time over 20 benchmarks (structured control flow and a signature per function). clm -target wasm32_js builds for node and web browsers, with a JavaScript interface (Wasm.JavaScript, as ABC.Interpreter.JavaScript), callbacks from JavaScript into Clean and files in the browser; checked in Chromium, Firefox and Safari.
- Fusion fixes (the compiler's default): parser-combinator programs crashed or cocl stopped with 'unification in module trans failed' (both also in 20261203b); an unused strict argument was dropped unevaluated, so seq lost its effect (cocl -fusion_drop_unused_strict gives the old behaviour); a consumer's extra arguments were lost when fusion gave up. Fusion now limits the arguments of a fused function by a rule (paraffins 2-3% faster with 29% less code).
- New compiler options, all off by default: clm -hoist shares a list comprehension's inner generator that doesn't depend on the outer ones; clm -bodies lets the main module inline and fuse small exported functions of the modules it imports (M.bodies files next to the .abc); cocl -fusion_literals fuses list literals into recursive consumers (sum [e1,...,e9] builds no list).
- Runtime: faster short string copies on real x86-64 CPUs (knucleotide 1.7x on an Intel Mac); console and file output, and freadline, without a lock per call; Windows reads stdin through a 64 KB buffer (sumcol 12% faster).
- Generational collector, arm64, an experiment: a runtime with a nursery, a survivor step and the compactor as major collection, for programs whose modules are all built with cg -wb; run them with -gcg (-gcn SIZE for the nursery, -gcs statistics). Not yet a clm option; the default collectors are unchanged.
- Clyde 0.3: lists the wasm32_js target, and its About window credits the engraved dodo icon. The download page groups the files by system and explains each kind.

## 20261203b

*New since 20261203.*

- WebAssembly: clm -target wasm32_bc builds a program for abc-interpreter's WebAssembly interpreter (PROGRAM.pbc and PROGRAM.web; -run and -test through node), with our ABC extensions, named files through the host and the JavaScript interface; the target is the archive clean-target-wasm32_bc (see doc/CLM.md, WebAssembly, and man bcprelink).
- abc-interpreter: interworking (ABC.Interpreter) on x86-64 too (macOS, Linux, Windows), and ccall in the interpreter with every ccall form (r, variadic '.', structs {...}) through libffi, so bytecode builds of clean-bindgen bindings work; serialising a thunk of library code built without descriptors gives an error naming clm -desc instead of 'Heap full.'; arm64 fixes for serialised compositions and macOS symbol lookup.
- clean-bindgen: static inline functions with one-expression bodies and simple function-like macros are translated to Clean, without C glue (casts and token pasting still use glue); on Windows arm64 libclang finds its own headers.
- Code generator: cheaper array index checks (one compare per array and index per block; nbody with checks 1.48x -> 1.28x the unchecked time on x86-64, no cost on arm64); a 2-byte integer field of a ccall struct result is zero-extended, as doc/CCALL.md says; two layout differences in the Windows x64 object writer fixed.
- Windows x64: reading console input is about 2.5x faster, even with Nitrile's.
- Runtime: the heap is reserved address space (mmap/VirtualAlloc), and cg -wb writes the barriers a generational collector will need (off by default; preparation, no behaviour change).
- doc/CCALL.md: an I result is a C int on every target (use p for a 64-bit integer).
- Clyde and clyde-lsp (the language server, its own version 0.7): Find References (Navigate > Find References), highlight of the name under the cursor, Rename across .icl and .dcl, search by type in Open Quickly (::), hover on an import line's module, and local where names no longer hide globals.

## 20261203

*New since 20261202.*

- ccall: C floats (r), variadic functions ('.' before the variadic arguments) and structs by value ({...}, fields as Clean arguments, a struct result as a tuple) on every target, following each platform's calling convention; a new guide, doc/CCALL.md, with an example program (doc/examples/ccall). doc/ABC.md lists the ABC instructions.
- clean-bindgen uses these forms instead of C glue (the spec line glue keeps the glue), binds the Objective-C runtime and macOS frameworks (<objc/runtime.h>, <CoreBluetooth/CoreBluetooth.h>) with messages as ccalls of objc_msgSend, no .m glue.
- Compiler: the fusion loop of 20261202 is fixed (a loop detector instead of a depth limit), so -nfusion is no longer needed for an overloaded consumer of a recursive producer.
- Windows: clm -g programs have DWARF line tables, so gdb and lldb (MSYS2) set breakpoints by .icl line.
- abc-interpreter: on arm64 (macOS, Linux, Windows) a program can run bytecode itself with ABC.Interpreter (clm -IL abc-interpreter, -bytecode -exl; see doc/CLM.md, Bytecode).
- Time profiles: Time(s) and Alloc are right (nanosecond ticks; they were zero or garbage).
- clm: -fat links with function level linking by default again (a Universal hello was 1.28 MB instead of 172 KB); fusion's 'unused strict argument removed' warnings are off by default (-wsr shows them).
- Clyde: File > New Module and Move to Trash, Settings in tabs, Toolchains/current for your PATH, an update button in the toolbar, Run and Debug for Linux and Windows targets through the target's runner, and an out-of-range release runs its own clm.
- Packages: the Claude Code skill for Clean (doc/claude-skill/clean; Clyde installs it), man pages also under share/man, the tools' dSYMs in lib/debug.
- Code generator: a ccall of a C function named like one of the module's labels calls the C function on Linux and Windows.

## 20261202

*New since 20261201b.*

- Documentation: user guides in clean/doc (README.md lists them): installing, building with clm, profiling and heap dumps, Clyde, moving from Clean 3.1, and clean-bindgen with a worked example (doc/examples/bindgen-shapes).
- clean-bindgen is in the packages now (20261201b had only its manual page): macOS arm64 and the Linux glibc packages, where libclang is installed.
- Project templates in clean/templates (console program, command-line tool, library, Gast tests, shared library with a C host); Clyde's File > New Project makes a project from them.
- Tools renamed: clean-heapdump, clean-heapdiff, clean-timeprof and clean-callgraph (shp, chp, stp and convertprofile, which still work as before). The language server is clyde-lsp (clyde-ls still works).
- Clyde and clyde-lsp: completion from the language server, doc comments in hover, go to declaration, implementation and type definition, inferred-type hints and an action that adds a function's type, quick fixes (add an import, export to the .dcl, add strictness), folding ranges; the terminal library libghostty-vt 1.0.2.
- Linux: the musl packages (linux_x64, linux_arm64_musl) have statically linked tools and run on any distribution, glibc ones included.
- Compiler: cocl runs with a 1 GB heap, about 7% faster on big projects (more peak memory). Known: fusion (the default) can run out of memory or stack on an overloaded consumer of a producer that recurses through another function (hdL (sortU l) with an insertion sort); -nfusion compiles such a module.
- clm: -test with -dll gives the tests the library (CLEAN_TEST_PROGRAM) and builds Clean tests as programs; -gcf below 2 is an error (such a program crashed at its first collection); macOS links no longer print 'could not associate debug note' warnings.
- Target archives carry the licences of the code they contain (LICENSE.txt, THIRD_PARTY.txt, LICENSES/); the feed says that yaml (GPL-3.0) and regex (AGPL-3.0) cover programs that use them.
- Examples: strict and unboxed lists (slists) and generic functions (generics).

## 20261201b

*New since 20261201.*

- Compiler: fusion of list producers and consumers is on by default (clm -fusion; -nfusion turns it off), with fixes for the cases where it aborted, looped or crashed (fusion of functions with ABC bodies, curried self-applications, generics of two class variables, unused dictionary arguments). The C back end of cocl writes its ABC buffered (about 13% faster compiling the compiler). Upstream compiler fixes up to 8c55d3e are in.
- ARRAYP2 arrays: nested instances (arrays of ARRAYP2 arrays, ARRAYP2 arrays of arrays) and append (the AppendArray class: in place while there is room, else a new array with about twice the room).
- Bulk array operations with SIMD (StdBulkArray: vop_r, vaxpy_r, vsum_r, vdot_r, vfind_c, ...), done by runtime routines with NEON and SSE2; reductions add in a defined order.
- Debugging: cg writes DWARF line tables on macOS and Linux, so plain lldb and gdb take file:line breakpoints and crash reports show lines (Windows COFF line tables come later).
- Libraries: Nitrile layer 6, lib-compiler as a library with clean-parser, clean-types, clean-pretty-printer and the packages on it; Nitrile updates (base-lib 2.18.0, containers 2.9.0, gencons 1.0.3, gentype 3.1.1); generic-print writes valid UTF-8 ('\xNN' for other bytes) and GenParse reads it back.
- New tools: the abc-interpreter on every target (clm -bytecode and -optabc make .bc programs, run with abci-interpret; no interworking with native code yet), and clean-bindgen, C headers to Clean bindings with C glue that clm compiles next to the module (where libclang is installed: not macOS x64 or Alpine). The cross targets carry the C headers of their sysroots, and clean-tool-mingw-headers the complete mingw-w64 headers for glue that includes windows.h.
- Manual pages for every shipped tool (clm, cocl, cg, the runtime options, the debugger commands, clean-libs, clean-bindgen, clyde, ...): man finds them through PATH.
- clm: -aCO,options passes extra options to every module compilation; -c with several modules checks them in parallel without code generation.
- cg: -ci no longer crashes on a comprehension into a {32#Real} array; the Windows x64 assembly output (-s) with -pic is correct and tested.
- Clyde: libraries in a workspace (a picker of installed and missing libraries, one ordered search path used by builds, navigation, the language server and the debugger, Copy into Workspace); Modules always groups by library; workspaces are reopened after a self-update.
- Runtime (x64 Linux): GC and execution times are only measured when they are shown (upstream rts e916149).

## 20261201

*New since 20261130c.*

- New package and target: macos_arm64e, Clean programs for the arm64e ABI (pointer authentication, Apple's Enhanced Security; macOS 26 or newer). The whole toolchain is there as clean-macos_arm64e, and as a target archive for a macos_arm64 installation (clm -target macos_arm64e, Clyde's Settings > Targets). The C library's and the system's code pointers are signed; Clean's own are not.
- Libraries: graph-copy (Nitrile layer 5) in lib/Platform on every platform: copy_to_string and copy_from_string serialise any graph (closures and thunks too) for the same program, and dynamic_string (with clm -dynamics). A program built with clm -pg that deserialises still crashes on arm64.
- clm: an object file that two modules import (import code from) is linked once (it gave duplicate symbols).
- Clyde: a workspace whose libraries aren't in the Clean installation says so when it opens, with Open Settings (Settings > Libraries installs the library archives).
- Correction to 20261130c: nested ARRAYP2 arrays and an ARRAYP2 append are not in yet; {32#:} arrays and the denotations are.

## 20261130c

*New since 20261130b.*

- Clyde: no longer stops at startup with too many layout passes (the bottom panel's state was applied in every layout pass of the workspace window). If Clyde 20261130 or 20261130b doesn't start: defaults delete org.clean.clyde ClydeOpenWorkspaces.
- Clyde: updates are looked for every 3 hours (was once a day), and Settings > Clyde has Check Now with the time and result of the last check.
- Clyde: Help > Copy Version Information copies Clyde's version, the Clean release, macOS and the Mac, for a problem report.
- Clyde: Toggle Breakpoint and the gutter look up breakpoints by the file's own path, and the gutter is redrawn at once; issue #2 (a breakpoint without a mark in the gutter) is still being looked into.
- Libraries: lib/Platform keeps the Nitrile core (base-lib, containers, text, json, system, tcpip, ...); the other 21 Nitrile packages (gast, parser-combinators, html, http, xml, csv, yaml, regex, spdx-licenses, ...) are archives of their own, clean-lib-NAME-STAMP.tar.gz, installed with Clyde's Settings > Libraries (Install and Use installs them with a release) or unpacked into clean/lib; build with clm -IL NAME. A program that used one of them through Platform now needs its archive and -IL.
- New library: spdx-licenses (the SPDX licence list, generated).
- ARRAYP2 arrays: {32#:} element arrays, nested ARRAYP2 arrays, append and denotations; a denotation {1,2,3} typed {#Int:} is an ARRAYP2 array, {#1,2,3} always a {#Int}.
- Runtime: string compares (eqAC, cmpAC) 16 bytes at a time with NEON and SSE2 (about 1.7 times faster on 1000-byte strings).
- Windows arm64: function level linking (clm -fll) works, with COMDAT sections and their unwind data.
- Debugger: the lines of a guard's then part have an address (a breakpoint there stops), and on Windows arm64 a stop is named by its function, not by a section's symbol.

## 20261130b

*New since 20261130.*

- The examples come with every package as clean/examples: the classic programs (small) and the ones for the runtime's features (clyde), with a Makefile and Examples.clyde, their Clyde workspace. Clyde: Help > Open Examples copies them to ~/Documents/Clean Examples and opens them.
- Clyde: a workspace made before its first module with a Start (a new folder, its workspace, then hello.icl) now gets that module as its program, also after a restart.
- Clyde: target archives with a top-level targets/ entry install, and an archive the release replaced (a new checksum in the feed) is downloaded again (issue #1: the 20261130 target archives were replaced on 2026-11-30 for this).

## 20261130

*New since 20261129.*

- The beta: releases are on GitHub (github.com/dvanarkel/clean-dva, with a getting-started guide and issues for problem reports) and in a signed web feed (dvanarkel.github.io/clean-dva) that Clyde reads: Settings downloads and installs a release, a target or a new Clyde from it, checked against the feed's signature and checksums, and an interrupted download resumes.
- macOS: the tools of the macOS packages, the target archives and the lld archive are signed with a Developer ID and notarized, so a browser download runs without the xattr step.
- Clyde: Clyde > Check for Updates…, a daily check and Updates Available… with a badge when a newer release or Clyde is there; Settings > Other Versions installs an earlier release; Add Feed… for another feed. Clyde says at its start when the Command Line Tools are missing (xcode-select --install). Help > Getting Started and Acknowledgements (the licences of the code Clyde carries).
- Clyde: completion only after typing a name character, and it doesn't replace the typed word unless chosen; language server diagnostics no longer go stale after a fix; an Appearance setting (System, Light, Dark); the editor and panel fonts are kept; Remove Release removes older toolchains; a workspace with unsaved changes is reopened after a quit.
- cocl's own heap is 256 MB (was 60 MB): Nitrile's Text.HTML and Data.GenCons compile without clm -aC,-h,256m.
- clm -strip makes an executable as small as the command-line strip does.
- examples_claude: the original Clean examples and those added for Clyde are apart.

## 20261129

*New since 20261128b.*

- Debugger: Step Over, Step Into (the program's own modules) and Step Out; breakpoints on a function's name; a filter that stops at every garbage collection; arrays and lists shown in pages; shared nodes labelled. Stops and breakpoints inside a function's alternatives (cocl writes | line comments after case and else labels), the values of every frame's stack (clm -g passes cg -rl: a symbol at each return address), and PROGRAM.abcpaths next to a clm -g program, so the adapter finds its .abc files when the program is moved.
- Run-time errors: every runtime has one entry, clean_runtime_error, with the kind (message, stack overflow, I/O error, abort) and the message, so one breakpoint stops at any run-time error. At a stack overflow the debugger shows the stack that overflowed.
- Clyde IDE: Debug menu with Step Over/Into/Out (F6, F7, F8), Break on Function, a Breakpoints list and Stop on Garbage Collections; completion of the names used in the module and its .dcl/.icl; Jump to Definition (the .dcl) and Jump to Implementation, also in the editor's context menu; Cmd-/ switches between .dcl and .icl; library modules open at their .dcl; the gutter has its own background; ( [ { " ' typed with a selection wrap it; horizontal scrolling; no more flashing or jumping while typing; a module whose compile stopped at an imported module's error shows that at its import line.

## 20261128b

*New since 20261128.*

- Debugging on Linux and Windows: the debug adapter (lib/debug/clean_dap.py, the Debug Adapter Protocol) runs on gdb where there is no lldb (Linux; the program's output comes as DAP output events), and the Clean commands and the adapter work with MSYS2's lldb on Windows (tested on arm64; Windows packages ship lib/debug). New: clean census (the live nodes counted per constructor, record and thunk) and the adapter's clean/heap and clean/graph requests.
- Clyde IDE: the Debug tab's Heap scope lists the live nodes per constructor, and Show Graph draws the graph of a node (thunks, sharing, cycles); the Types inspector lists every function with its line, declared types too (clm -ltp).
- Compiler and clm: cocl -ltp and clm -ltp (clm API 18) list each function's type once with its file and line, declared or inferred, in M.types.
- clm -cj N: N caching compilers at once (Unix, with a build directory): the modules a build needs are compiled ahead and taken in the usual order; compiling the compiler's 83 modules takes 0.84 s with 4 instead of 2.79 s. The default stays one compiler.
- Shared libraries and foreign exports: an export may be called like one of the code generator's own labels (s5, n3, ea2); on ELF and COFF such a library didn't link.
- Profiling: the distribution build checks -pt, -tst, -pg, stp and convertprofile on every platform; convertprofile -o x.html opens the page on Windows (cmd said 'start' was not recognized).

## 20261128

*New since 20261126c.*

- arm64 (macOS, Linux, Windows): stack overflow is detected for big frames too (a probe instead of relying on one guard page; clm -os), and the A and B stack ends are checked against the stacks the runtime maps.
- Windows x64: the fixed-base runtime is assembled with clang, so lld links it, and -fll (function level linking) works on Windows x64.
- Shared libraries: foreign exports may have more than 8 Int and 8 Real arguments (the rest are passed on the stack).
- clm: -server on Windows, and -watch on Linux (inotify) and Windows; code generator diagnostics and link-diagnostic logs on a Windows host.
- Code generator: the x64-only ABC instructions cnzb, ctzb, rotl%, rotr% and cselect_b on arm64 too; new cross-platform ABC instructions for loads and stores through a pointer (load_ui16, load_ui32, load_si8, load_r, load_r32, store_i, store_i32, store_i16, store_i8, store_r, store_r32). System._Pointer (lib/Platform, heapview, convertprofile) is written with them instead of x86 and ARM machine code, so it works on every target, Windows arm64 included.
- Compiler and clm: inferred types are shown with their strictness (!.Int), and the 'not all derived strictness information is exported' warning names the functions.
- Clyde IDE: view a module's generated ABC and assembly, hover popovers that show the type or definition and close when the pointer leaves, copyable Types pane and Run terminal, error and warning counters kept across restarts, the Types pane filled after a failed build, summed counts on collapsed module packages, programs that use Bluetooth no longer abort (macOS privacy usage descriptions), point releases of the same day offered in Settings, and clm -server no longer dies after a Stop.

## 20261126c

*New since 20261126b.*

- arm64 (macOS, Linux, Windows): a program with a foreign export (a Clean function that C calls back, for example an Objective-C method or a delegate callback) links again: the program runtime was missing clean_dll_enter and clean_dll_leave since the shared library support was added (November 23).
- arm64 code generator: a ccall with a Real result ("R:R") returns the right value; it read the result as two stack elements and crashed (a bug from upstream).

## 20261126b

*New since 20261126.*

- Compiler: an algebraic type with one constructor and only strict arguments (:: Complex = Complex !Real !Real) is passed and returned unboxed, like a record with strict fields (x2n1 about 1.3x, hash 1.75x faster; cocl -nucr turns it off, for all modules together).
- Compiler: its output no longer depends on heap addresses (on Windows x64 the same module could compile to differently ordered code, so the compiler's own fixpoint check failed).
- Code generator: fewer register moves at block ends, loads of the same stack or heap slot reused within a block and over fall-through blocks, a B stack push popped at once becomes a register move (arm64), and some tail jumps are no longer lost at random (an uninitialised field). Its output is now the same from run to run, and the .s it writes assembles in the few cases where it didn't.
- arm64 runtime: the mark collector (clm -gcm, used by the compiler itself) followed strict record selectors wrongly and could crash; thunks with 7 or more arguments (eval_upd_7..32) read their arguments from the wrong place. Every package's compiler is rebuilt with the fixed runtime.
- lib/Platform: Nitrile layers 3 and 4 (test, gast, generic-diff, and the formats and utilities), plus yaml and regex. Note: yaml is GPL-3.0 and regex AGPL-3.0, and their licence covers every program that uses them (Text.YAML also needs clm -dynamics); the rest of lib/Platform is BSD-2-Clause.
- clm: cached build results are out of date when the search paths or libraries change which instance of an imported module is found, and a library module that failed before shows its messages again.
- Clyde IDE: a Universal (arm64 + x64) macOS target when both macOS packages of a release are installed (clm -fat), its own app icon, Open Recent, a searchable and copyable Build Log, the bottom panel's state kept across restarts, build on save without switching panels, and issues for library modules that fail.

## 20261126

*New since 20261125.*

- lib/Platform: the base libraries of the Nitrile packages (base-lib, containers, text, category-theory, generic-hash, syscall, posix/linux/windows, system and their neighbours), ported and tested on every target; use them with clm -IL Platform.
- arm64 ccall fixes: array (A) arguments with the new array layout, and the ninth and later C arguments, are passed correctly; stdcall @n names are kept.
- Windows: Clean import library files (import code from library "ws2_32_library") are linked as -l<dll>.
- clm -tst on arm64 and macOS x64 exports stack_trace_depth, so Debug.StackTrace links.
- clm -j no longer deadlocks when two builds fill an empty library cache at the same time (a clm waiting for a lock first finishes its own code generator jobs).
- macOS packages ship lib/debug/clean_dap.py, a Debug Adapter Protocol adapter on lldb with Clean values and stacks (used by the Clyde IDE's Debug view).
- lld for cross links comes in its own archive, clean-tool-lld-STAMP.tar.gz, besides the macOS cross package; the feed lists it as a tool.
- Clyde IDE (Clyde-VERSION-STAMP.zip): installs Clean releases side by side and switches between them, a clyde command line tool, a Debug view, reopening the workspaces open at quit, terminal input methods and mouse reports, and it updates itself from the feed (signature and notarization checked, then replace and relaunch).

## 20261125

*New since 20261124d.*

- Function level linking (clm -fll: functions a program doesn't use are left out) is now the default on macOS and Linux; clm -nfll turns it off. Windows has no -fll yet. On macOS x64 such programs keep their local symbols, so maps and lldb still show Clean names.
- On Linux clm uses a build directory by default too, as on macOS and Windows: .clean-build in the current folder, with the libraries in the shared cache (clm -nbd or CLEANBUILDDIR="" for the old behaviour). libclm API 16 and clm -json's version line say which defaults a clm has ("default_build_dir", "fll_default").
- clm -server no longer hangs on the next build of a module that a kept caching compiler compiled before (the module's lock file was inherited by the compiler; 20261124d has this bug).
- The caching compiler can compile a module again after it changed, so clm -server and libclm hosts keep one warm compiler across edits instead of starting a new one (cocl --capabilities says so; clm still replaces an older cocl).
- libclm (API 15) has clm_program_main: a program linked with lib/libclm.a can be clm itself, with all of its options and -server (the Clyde IDE's bundled clyde helper is such a program).
- Each package has a clean/RELEASE file ("TARGET STAMP api N"), and the release has a clean-feed-STAMP.json listing every package and target archive with its size and SHA-256, which the Clyde IDE uses to install and update toolchains and targets.
- arm64: a call followed directly by a return becomes a jump (tail call), and the padding that aligns a loop head right after a function's entry is moved out of the executed path, so the code doesn't run through the nops (spectralnorm about 1.36x faster on Linux arm64; macOS, whose sections are laid out differently, about the same).

## 20261124d

*New since 20261124c.*

- Import code from framework "Name": a Clean module can link a macOS framework (clm passes -framework Name; on other targets it warns). New clm options -L DIR (library folder) and -F DIR (framework folder, macOS). A library string clm can't link (such as -L. or a bare name) is now a warning instead of being left out silently. The compiler, code generator and clm of this release go together: an older code generator rejects the new .impframework line (libclm API 14).
- libclm (API 13) and clm -json mark the modules of the folder that the program doesn't import ("extra":true, "failed_extra" in the summary); their failures don't stop the link, and a link_skipped event says which of the program's own modules failed when the link is left out.
- arm64: loop heads are aligned to 16 bytes (cg -align P2, 0 for the old code), so a program's speed depends much less on where its code happens to land (on an M4 the spread of spectralnorm over code placements went from 1.43x to 1.02x); code is about 0.3-0.5% bigger.
- arm64: the last B stack push before a call is paired with the push of the return address (one stp instead of two stores).

## 20261124c

*New since 20261124b.*

- Debugging: lib/debug has Clean commands for lldb (clean_lldb.py, macOS) and gdb (clean_gdb.py, Linux): nodes printed as Clean values, the A and B stacks, a Clean backtrace, the arguments at a function entry, the CAFs. clm -g builds a program for a debugger (readable names and descriptors, symbols kept). See DEBUGGING WITH LLDB or GDB below (not in the old array layout packages, nor on Windows yet).
- Windows: paths longer than 260 characters (MAX_PATH) work, without a registry setting: clm, the compiler, the code generator and programs' file I/O (StdFile, the profile files) use the long form (\\?\) of a path that needs it, so a project in a deep folder builds with the default .clean-build directory. A link with a command line over Windows' 32767 characters gets a response file.
- libclm (API 12) and clm -json name a module's .abc and its kept .types and .diag files in the compile phase's module_finished and module_up_to_date events ("abc", "types", "diag"), and a module compiled with -lt or -lat has a .types file, empty when nothing was listed.
- arm64: faster big integer arithmetic: chains of addLU (add with carry) become adds/adcs instructions (the pidigits benchmark runs about 1.2x faster), and divLU (128 by 64 bit division) is an inline instruction sequence instead of a call.
- arm64: fewer instructions for A-stack shuffling (stores of a value just loaded from the same place are left out) and for integer arithmetic (three operand instructions instead of a move and a two operand one); spectralnorm runs about 1.14x faster on an M4, most programs about the same.

## 20261124b

*New since 20261124.*

- On Windows clm uses a build directory by default too, as on macOS: .clean-build in the current folder, with the libraries in the shared cache %LOCALAPPDATA%\Clean\Cache (clm -nbd or CLEANBUILDDIR="" for the old behaviour). On Windows x64 this keeps the objects of -pic and -dll builds apart from the others, so switching no longer regenerates StdEnv's objects.
- Windows x64 programs are position independent with ASLR (dynamic base, high entropy VA) by default, in the PC-relative layout every other target already has; clm -npic gives the old absolute layout at a fixed image base.
- Messages from the code generator name the function and its line in the .icl, not only the line in the .abc (libclm API 10).
- clm -kg (keep going; the default with -json and for libclm): after a module fails, every other module that can be compiled still is, so one build reports all errors.
- Kept diagnostics: clm keeps each module's compiler and code generator output and its diagnostic records (M.diag) in the build directory; clm -json starts with a version line ({"event":"version","clm":"3.1","api":11}) and -kept resends the records of modules that are up to date.
- Link errors are reported as records too (file, symbol, message), from both the system linkers and lld (libclm API 8).
- clm -run runs the program after a good link (its arguments after --), clm -test runs the tests in the tests folder after a good build, and clm -watch rebuilds when a source file changes (macOS).
- clm -fat (macOS): universal programs for arm64 and x86-64 in one file.
- Faster builds: code generation runs in two processes by default, pipelined behind the compiler (clm -j N); on macOS the code generator no longer locks stdio for every character and clm calls the developer tools' clang directly.
- clm -server: a build server speaking JSON lines on stdin and stdout (build, cancel, watch), for an IDE; not on Windows yet.
- The caching compiler (one cocl for the whole build) keeps a consistent cache after a module fails, so the next build in the same process is correct; clm -ccr starts a new caching compiler after a failure instead.
- Windows: opening a file while another file is open no longer fails with "FOpen: file already open" (a file is recognised by its file index, not by stat); arm64 Linux and Windows programs built with clm -tst or -pg no longer fail to start.
- License files: LICENSE.txt, THIRD_PARTY.txt and LICENSES/ in the clean folder list the licenses of Clean and of the third-party code in the package.
- Several releases side by side: the shared cache and each project's .clean-build keep the files of each release apart (by its VERSIONS and its compiler and code generator, not only its path), and a Clean System Files folder has a clm.tools file that says which release made its files, so a new release unpacked at an old one's path never reuses the old compiled modules. See UPGRADING AND SEVERAL RELEASES below.
- The first build no longer warns "not all derived strictness information is exported" for StdEnv's _SystemStrictLists and _SystemEnumStrict: StdEnv exports that strictness, and cocl no longer gives the warning for specials and derives, which a definition module can't annotate.

## 20261124

*New since 20261123c.*

- libclm: clm as a C library, for an IDE or other tools: the header include/libclm.h and the static library lib/libclm.a (`cc -I$CLEAN_HOME/include prog.c $CLEAN_HOME/lib/libclm.a`). clm_build runs a build described by clm's command line and reports it as events (modules started, finished, failed or up to date, messages, the link) to a callback; it never exits the process. See CLM AS A LIBRARY below.
- clm -json prints the same events as JSON lines on stdout, one object per event, the last {"event":"build_finished","status":0}.
- clm -target NAME (or CLEANTARGET): the target is data, not fixed when clm is compiled. The macOS clm knows all six targets, the Linux and Windows clm their own; a target other than the default one needs its code generator and runtime installed in lib/targets/NAME (none are in these packages).
- Shared build cache: with a build directory (-bd DIR or CLEANBUILDDIR) the library modules are compiled once into a cache that every project shares (-cache DIR or CLEANCACHEDIR; ~/Library/Caches/Clean on macOS, ~/.cache/clean on Linux, %LOCALAPPDATA%\Clean\Cache on Windows), with locks so that several clm processes can use it at once.
- On macOS clm uses a build directory by default: .clean-build in the current folder (clm -nbd, or CLEANBUILDDIR="", for the old behaviour: files in Clean System Files next to the sources).
- Debugger symbols: stripped programs keep the runtime's symbols that debuggers read (the clean_lldb commands); on Linux a program keeps only those (about 45 symbols) and clm -ns keeps all of them.

## 20261123c

*New since 20261123b.*

- Shared libraries: `clm -dll Lib` links a library (libLib.dylib, libLib.so, or Lib.dll with Lib.dll.a) that exports the module's `foreign export` functions, and writes their C declarations to Lib.h. The library starts its own Clean heap when it is loaded; a Clean error (abort, heap full, stack overflow) returns to the C caller, which sees it with clean_library_error() and clean_library_error_message(). See SHARED LIBRARIES below.
- Code generator fixes found by new tests of every ABC instruction: integer division and overflow checks.
- arm64: faster Real arithmetic (three operand floating point instructions).
- Reading stdin (freadi, freadr, freadc, freadline on stdio) is much faster, and a freadr hang on Windows x64 is gone.
- Curried functions applied to three or more arguments at once built wrong nodes (arm64 and x86-64 runtimes); on x86-64 this made some programs run out of heap.
- Windows x64: time and callgraph profiling programs (clm -pt, -pg) no longer crash, and records with one pointer field no longer crash the copying collector.
- clm -pic fixes (x86-64 Linux: small integers, characters and exported descriptors); the Windows x64 assembly output (cg -s) assembles again.
- clm: an object file as old as its .abc counts as up to date (no needless code generation on file systems with coarse file times).

## 20261123b

*New since 20261123.*

- clm -fll: function level linking (unused functions left out) on every target but Windows.
- clm -pic on Windows x64: position independent programs with ASLR.
- Windows arm64: unwind data, so debuggers, profilers and Windows' exception handling can walk Clean frames.
- clm generates the object file of _system itself (the package ships only _system.abc).
- clm -bd DIR (or CLEANBUILDDIR): every file clm makes goes to DIR, so the clean folder can stay read-only.

## 20261123

The first preview.
