#!/bin/bash
# check.sh [CORPUS-DIR...]: test the Zed extension and its grammar (IDE-123).
# - the queries in languages/clean are the grammar's own (copies)
# - tree-sitter generate gives the committed src/parser.c, test/corpus passes
# - every .icl/.dcl in the CORPUS-DIRs parses without an ERROR node
# - cargo clippy on the extension (native; Zed builds it for wasm itself)
# Needs tree-sitter (TREE_SITTER, else on the PATH) and node; cargo is
# optional. About 30 s, plus about 1 s per 100 corpus files.
set -u
here=$(cd "$(dirname "$0")" && pwd)
g="$here/../tree-sitter-clean"
ts=${TREE_SITTER:-tree-sitter}
home=$HOME
work=$(mktemp -d "${TMPDIR:-/tmp}/zedcheck.XXXXXX")
fail=0
say() { echo "$*"; }
bad() { echo "FAIL: $*"; fail=1; }

for q in highlights outline brackets indents; do
  cmp -s "$g/queries/$q.scm" "$here/languages/clean/$q.scm" || bad "languages/clean/$q.scm differs from the grammar's"
done

cp -R "$g" "$work/g"
( cd "$work/g" && HOME="$work" "$ts" generate >/dev/null 2>"$work/gen.err" ) || { cat "$work/gen.err"; bad "tree-sitter generate"; }
cmp -s "$work/g/src/parser.c" "$g/src/parser.c" || bad "src/parser.c is not what grammar.js generates (run tree-sitter generate)"

echo '{"parser-directories":[]}' > "$work/config.json"
export HOME="$work" TREE_SITTER_LIBDIR="$work/lib"
( cd "$g" && "$ts" test --config-path "$work/config.json" 2>&1 ) | grep -E '✓|✗|failure' | sed 's/\x1b\[[0-9;]*m//g' > "$work/test.out"
cat "$work/test.out"
grep -q '✗' "$work/test.out" && bad "corpus tests"
grep -q '✓' "$work/test.out" || bad "corpus tests did not run"

if [ $# -gt 0 ]; then
  dirs=(); for d in "$@"; do dirs+=("$(cd "$d" && pwd -P)"); done
  find "${dirs[@]}" \( -name '*.icl' -o -name '*.dcl' \) -not -path '*/.git/*' > "$work/paths"
  ( cd "$g" && "$ts" parse --config-path "$work/config.json" --paths "$work/paths" -q -s ) > "$work/parse.out" 2>&1
  grep -E '\((ERROR|MISSING)' "$work/parse.out" | sed 's/[[:space:]]*Parse:.*(/: (/'
  grep Total "$work/parse.out"
  grep -q 'failed parses: 0;' "$work/parse.out" || bad "corpus files with errors (above)"
fi

if command -v cargo >/dev/null; then
  ( cd "$here" && HOME="$home" CARGO_TARGET_DIR="$work/target" cargo clippy -q 2>&1 ) > "$work/clippy.out"
  [ -s "$work/clippy.out" ] && { cat "$work/clippy.out"; bad "cargo clippy"; }
fi
rm -rf "$work"
[ $fail = 0 ] && say "ZED CHECK PASS" || say "ZED CHECK FAIL"
exit $fail
