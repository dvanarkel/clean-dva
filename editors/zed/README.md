# Clean in Zed

A Zed extension for Clean:

- syntax highlighting, the outline (module, types, classes, instances,
  signatures), bracket matching and indentation from the tree-sitter
  grammar in `../tree-sitter-clean`;
- clyde-lsp as the language server: diagnostics while you type, hover,
  go to definition, references, rename, completion, document symbols;
- the clean_dap debugger (`clean_dap.py`, on lldb, or gdb on Linux);
- tasks to build and run the current main module with the clyde command,
  and a run button on its `Start` rule.

## Finding the Clean installation

The extension looks for **clyde-lsp** in this order: Zed's
`lsp.clyde-lsp.binary.path` setting, `clyde-lsp` on the PATH, then
`$CLEAN_HOME/bin/clyde-lsp`. CLEAN_HOME and PATH come from the project's
shell environment (Zed reads it from a login shell in the project folder),
so putting the installation's `bin` on your PATH in your shell profile is
enough. clyde-lsp is in every Clean package from 0.7 and in Clyde's
toolchains.

```json
{
  "lsp": {
    "clyde-lsp": {
      "binary": { "path": "/opt/clean/bin/clyde-lsp", "arguments": [] }
    }
  }
}
```

The **debug adapter** is `$CLEAN_HOME/lib/debug/clean_dap.py`, else the one
in the installation of the clyde-lsp found above. It runs with
`$CLEAN_DAP_PYTHON`, else `python3` (or `python`) from the PATH; that
Python needs lldb's module (`lldb -P` names it; Xcode's or the Command Line
Tools' Python on macOS, MSYS2 CLANG64 or CLANGARM64 on Windows) or gdb on
Linux. Build the program with `-g` (the task "clyde: build ... for the
debugger"), then start it from the debug panel or a `.zed/debug.json`:

```json
[
  {
    "label": "Debug hello",
    "adapter": "clean",
    "request": "launch",
    "program": "$ZED_WORKTREE_ROOT/hello",
    "cwd": "$ZED_WORKTREE_ROOT",
    "sourcePaths": ["$ZED_WORKTREE_ROOT"]
  }
]
```

`debug_adapter_schemas/clean.json` lists all launch settings.

## Tasks

`languages/clean/tasks.json` has build, run and debug-build tasks for the
module in the current file, through the `clyde` command (clm on Clyde's
libclm; any installation's `bin/clm` takes the same arguments). The run
button on `Start` offers them. Clyde workspaces (`.clyde`) are not read by
Zed's tasks: use Clyde, VS Code, or `clyde` with the workspace's arguments.

The `clyde` command is in the `bin` of the Linux and Windows packages; on a
Mac it comes with Clyde (Settings > General > Install Command Line Tool…).
With only a macOS package, write `clm` for `clyde` in a copy of the tasks in
your project's `.zed/tasks.json`.

## Installing

The extension is not on Zed's extension registry yet, so you install it as a
dev extension. Zed builds it with Rust: install Rust with rustup
(https://rustup.rs) first; git is needed too. Then, from a Clean package:

```bash
bash "$CLEAN_HOME/share/editors/zed/dev.sh"
```

On Windows run it in Git Bash or an MSYS2 shell. It makes `~/zed-clean-dev`,
with the grammar from the package's `share/editors/tree-sitter-clean`
(as a git repository in `~/zed-clean-dev-grammar`, which Zed fetches it
from). In Zed, open the command palette, run `zed: install dev extension`
and choose `~/zed-clean-dev`. The first build takes about a minute. After
installing a newer release, run `dev.sh` again and reinstall.

In an ide_claude checkout, `LanguageServer/editors/zed/dev.sh` does the same
with the grammar from the commit at HEAD.

## Testing

`check.sh [DIR...]` checks the grammar (generate, corpus tests, every
`.icl`/`.dcl` in DIR parses cleanly), that `languages/clean/*.scm` are the
grammar's queries, and runs `cargo clippy` on the extension.
