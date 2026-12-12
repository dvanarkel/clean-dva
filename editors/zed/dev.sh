#!/bin/bash
# dev.sh [DIR]: make a copy of this Zed extension for Zed's
# `zed: install dev extension`, with the grammar from this computer (IDE-123).
# DIR defaults to ~/zed-clean-dev. In an ide_claude checkout the grammar comes
# from the commit at HEAD (commit grammar changes first); in a Clean package
# ($CLEAN_HOME/share/editors/zed) from a git repository made of the package's
# share/editors/tree-sitter-clean next to DIR (DIR-grammar). Needs git. Takes a
# few seconds; Zed then builds the extension (Rust to wasm, about a minute the
# first time, Rust from rustup) and the grammar.
set -u
here=$(cd "$(dirname "$0")" && pwd)
dir=${1:-$HOME/zed-clean-dev}
command -v git >/dev/null || { echo "dev.sh needs git"; exit 1; }
if repo=$(git -C "$here" rev-parse --show-toplevel 2>/dev/null); then
	rev=$(git -C "$repo" rev-parse HEAD) || exit 1
	sub=$(cd "$here/../tree-sitter-clean" && pwd)
	sub=${sub#"$repo"/}
else
	# a package: the grammar as a repository of its own, which Zed can fetch with git
	[ -d "$here/../tree-sitter-clean" ] || { echo "no $here/../tree-sitter-clean"; exit 1; }
	repo=$dir-grammar sub=.
	rm -rf "$repo" && mkdir -p "$repo" && cp -R "$here/../tree-sitter-clean/." "$repo/" || exit 1
	(cd "$repo" && git init -q && git add -A && git -c user.name=clean -c user.email=clean@localhost commit -q -m grammar) || exit 1
	rev=$(git -C "$repo" rev-parse HEAD) || exit 1
fi
rm -rf "$dir" && mkdir -p "$dir" || exit 1
cp -R "$here/Cargo.toml" "$here/src" "$here/languages" "$here/debug_adapter_schemas" "$here/README.md" "$dir/" || exit 1
sed -e "/^\[grammars.clean\]/,/^\[/ s|^repository = .*|repository = \"file://$repo\"|" \
    -e "/^\[grammars.clean\]/,/^\[/ s|^rev = .*|rev = \"$rev\"|" \
    -e "/^\[grammars.clean\]/,/^\[/ s|^path = .*|path = \"$sub\"|" \
    -e "/^path = \"\.\"$/d" \
    "$here/extension.toml" > "$dir/extension.toml" || exit 1
echo "$dir: grammar from $repo at ${rev:0:10}"
echo "In Zed: command palette, 'zed: install dev extension', choose $dir"
