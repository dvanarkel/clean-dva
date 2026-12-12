# tree-sitter-clean

A tree-sitter grammar for Clean, written for editors (Zed uses it through
`../zed`). It is deliberately not Clean's grammar:

- A file is a list of **items**. Every item starts on a line whose first
  character is in column 0; the external scanner (`src/scanner.c`) marks
  those lines. A column-0 line that starts with `where`, `with`, `special`,
  `code`, `=`, `|` or a closing bracket continues the item above it.
- An item is recognised by its first tokens: `module_header`, `import`,
  `type_definition` (`::`), `class_definition`, `instance_definition`,
  `derive_definition`, `generic_definition`, `foreign_export`, `signature`
  (a name, an operator in parentheses or a fixity, then `::`),
  `function_definition` (a name, then anything) and `other_definition`.
- The rest of an item is a run of tokens with nested `()`, `[]` and `{}`.
  In type definitions, signatures, classes and imports a capitalised name is
  a `type_identifier`; elsewhere it is a `constructor`.

So a syntax error stays inside its own item and never turns the rest of the
file into one ERROR node. Real errors come from clyde-lsp. Comments nest
(`/* /* */ */`), as in Clean.

On a corpus of 2912 files (StdEnv, the compiler, the libraries and every
fourth file of the examples, 2026-12-09) all files parse without an
ERROR node except the compiler's own parse-error tests (11 files). All 5600
files of StdEnv, the compiler front end and the examples parse cleanly.
For comparison, on the same 2912 files an older grammar with a layout
scanner (March 2026) parsed about 5% cleanly, and
[ishaq2321/tree-sitter-clean](https://github.com/ishaq2321/tree-sitter-clean)
1.2.x (MIT; nothing of it is used here) parsed 2053 (70%) cleanly, with 73
files that were one ERROR from the first line. Its generated parser is
56 MB; this one is about 0.4 MB.

## Files

- `grammar.js`, `src/scanner.c`: the grammar. `src/parser.c`,
  `src/grammar.json` and `src/node-types.json` are generated
  (`tree-sitter generate`) and committed, as tree-sitter grammars do.
  The headers in `src/tree_sitter/` are tree-sitter's own (MIT, the
  `LICENSE` there); the rest is under the `LICENSE` here.
- `queries/`: `highlights.scm` (the patterns do not overlap, so it works
  whichever of overlapping captures an editor picks), `outline.scm` (Zed's
  outline: module, types, classes, instances, generics and signatures),
  `brackets.scm`, `indents.scm`. `../zed/languages/clean/` has copies.
- `test/corpus/`: `tree-sitter test` cases.

## Testing

`../zed/check.sh [DIR...]` regenerates the parser and compares it with the
committed one, runs the corpus tests, parses every `.icl`/`.dcl` in the
DIRs and checks the Zed extension. It needs the tree-sitter CLI
(`TREE_SITTER=path`, else on the PATH) and node.
