# Clean for VS Code

Support for the [Clean](https://clean.cs.ru.nl) functional language, on the
tools of a Clean installation (clean-dva 0.9 or later; 0.11 for lint and
typed holes): the language server `clyde-lsp`, the `clyde` command and the
debug adapter `clean_dap.py`. The same engine runs Clyde, the Clean IDE (macOS,
Linux and Windows), so a `.clyde` workspace builds the same way in both.

## What it does

- **Language features** from `clyde-lsp`: diagnostics as you type, types on
  hover, completion, go to definition, declaration, implementation and type
  definition, references, rename, document and workspace symbols, signature
  help, inferred-type hints with an "Add type declaration" action, quick
  fixes (import a module, export a function), folding, formatting with
  clyde-format (the workspace's `[formatter]` edition and width; Organise
  Imports as a source action), semantic colouring.
- **clyde-lint**: its findings beside the compiler's, with their fixes and
  Fix All (`source.fixAll.clean`); the rules and the `[lint]` settings are in
  the installation's `doc/LINT.md`.
- **Typed holes**: `_` or `_name` where an expression isn't written yet shows
  the type it needs; quick fixes fill it or split a clause per constructor.
- **Workspaces**: a folder with a `.clyde` file (Clyde's workspace format) has
  its programs, sources, libraries and options from that file, read by the
  engine in `clyde-lsp`. **Clean: Select Program** (or the status bar) picks
  the program; **Clean: Select Clyde Workspace** picks among several files.
  Without a `.clyde` file the active editor's main module is built, with the
  folder as its search path.
- **Build, run and test** (**Clean: Build** ⌘B / Ctrl+Shift+B, **Run**, **Run
  Tests**, and as tasks of type `clean`): through `clyde -json`, so errors
  and warnings land in the Problems view on their lines. Run builds, then
  starts the program in a terminal of its own. Tests are those of the
  program's `test_dir` (clm `-testdir`); the Testing view lists them before
  they run (the engine's `clyde/tests/list`) and shows their results.
- **Debugging**: a `clean` debug configuration builds with `clm -g` and runs
  the program under `clean_dap.py` (lldb on macOS and Windows, gdb or lldb
  on Linux), in the program's run folder with its environment: breakpoints per function, stack, Clean values,
  conditions and hit counts, stops at run-time errors.
- **Clean Modules** in the Explorer: the workspace's modules by folder.
- **Clean: Restart Language Server**, when types, completions or the
  checks while you type stop working.
- **Syntax colouring** for `.icl`, `.dcl` and `.clyde` files, and for ABC
  code: `.abc` files and the `code { }` blocks in Clean modules.

## Setting up

Install a Clean release (clean-dva 0.9 or later) and either put its `bin`
folder on the `PATH` or set **clean.home** to the installation (the folder
with `bin`, `lib` and `man`). The extension finds `clyde-lsp`, `clyde` and
`lib/debug/clean_dap.py` there. On macOS, Clyde's installed releases are
found through the `clyde` command (Clyde's Settings > General > Install
Command Line Tool); **Clean: Select Clean Release** switches between them.

Debugging needs Python 3 and a debugger with Python: lldb on macOS (Xcode's
Command Line Tools, with their `/usr/bin/python3`, which the extension uses
there unless **clean.debug.python** says otherwise); gdb on Linux; on Windows MSYS2's lldb in the CLANG64
(x64) or CLANGARM64 (arm64) environment, whose Python has lldb's module
(`pacman -S mingw-w64-clang-x86_64-lldb mingw-w64-clang-x86_64-python`),
with **clean.debug.python** set to that Python (`/clang64/bin/python3`). See `lib/debug/README.md` in the installation.

## Installing

The extension is not on the VS Code Marketplace or Open VSX yet. Every Clean
package has its source in `share/editors/vscode`; make an installable
`.vsix` from it once, with Node.js 20 or newer (`npm`, `npx`) and VS Code's
`code` command on the PATH (in VS Code: Shell Command: Install 'code'
command in PATH):

```bash
cp -R "$CLEAN_HOME/share/editors/vscode" ~/clean-vscode && cd ~/clean-vscode
npm install --omit=dev
npx --yes @vscode/vsce package --allow-missing-repository
code --install-extension clean-clyde-*.vsix
```

On Windows, in PowerShell:

```powershell
Copy-Item -Recurse "$env:CLEAN_HOME\share\editors\vscode" "$HOME\clean-vscode"; cd "$HOME\clean-vscode"
npm install --omit=dev
npx --yes @vscode/vsce package --allow-missing-repository
code --install-extension (Get-Item clean-clyde-*.vsix).FullName
```

`npm install` fetches the one library the extension needs
(`vscode-languageclient`). After installing a newer release, do it again from
that release's folder. Extensions: Install from VSIX… in VS Code installs the
same file.

## Settings

| Setting | |
|---|---|
| `clean.home` | the Clean installation (default: `CLEAN_HOME`, else what `clyde` chooses) |
| `clean.clydeLsp.path`, `clean.clyde.path` | the tools, when not in the installation |
| `clean.searchPaths` | extra module folders without a `.clyde` workspace |
| `clean.build.extraArguments` | clm options for every build |
| `clean.debug.python`, `clean.debug.adapter` | the debug adapter's Python and script |
| `clean.trace.server` | log the messages between VS Code and `clyde-lsp` (Output > Clean), for a problem report |

## Testing the extension

For work on the extension itself: `node test/run.js` (no VS Code needed) checks the clm event reader, finding
the installation, the build arguments, the grammar on `test/sample.icl` and a
real build with the `clyde` or `clm` it finds. With `CLYDE_LSP` (a
clyde-lsp with the engine) and `ENGINE_TESTS` (that checkout's
`LanguageServer/tests/engine`) it also reads the engine's test workspace,
module tree and tests through the real server. `test/vscode.sh` runs the
extension in a real VS Code (outside a sandbox): see its header.

## Licence

BSD 2-clause, see LICENSE.
