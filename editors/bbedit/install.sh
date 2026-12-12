#!/bin/sh
# Installs the Clean language module for BBEdit (14 or later): copies
# Clean.plist into BBEdit's Language Modules folder. An earlier copy there is
# kept next to it with the date in its name; nothing is deleted. Restart
# BBEdit afterwards.
set -e
here=$(cd "$(dirname "$0")" && pwd)
dest="$HOME/Library/Application Support/BBEdit/Language Modules"
mkdir -p "$dest"
if [ -f "$dest/Clean.plist" ] && ! cmp -s "$here/Clean.plist" "$dest/Clean.plist"; then
	mv "$dest/Clean.plist" "$dest/Clean.plist.$(date +%Y%m%d-%H%M%S)"
	echo "kept the earlier one as $dest/Clean.plist.$(date +%Y%m%d)-..."
fi
cp "$here/Clean.plist" "$dest/Clean.plist"
echo "installed $dest/Clean.plist"
if ! command -v clyde-lsp > /dev/null; then
	echo "clyde-lsp isn't in your PATH: Clyde's Settings > General > Install Command Line Tool... links it"
	echo "(to the release chosen in Clyde), or put a Clean toolchain's bin in your PATH (it has clyde-lsp)"
	echo "or give its full path in BBEdit > Settings > Languages > Clean > Server."
fi
