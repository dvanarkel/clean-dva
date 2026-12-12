#!/bin/bash
# The Clean extension inside a real VS Code (BACKLOG IDE-123), about a minute:
#   bash test/vscode.sh [CLEAN_HOME] [VSCODE]
# CLEAN_HOME: the installation to use (default: what the extension finds);
# CLYDE_LSP (environment): the clyde-lsp to use, e.g. ide_claude/build/clyde-lsp/clyde-lsp
# with the engine (IDE-122) before a release has it;
# VSCODE: the VS Code program (default: the Mac's /Applications/Visual Studio
# Code*.app, else `code` on the PATH). Needs a window (run it in Terminal, not
# in a sandbox) and the extension's node_modules (npm install).
# A fresh user-data and extensions folder each time, so it doesn't touch the
# VS Code you use. Prints the checks of test/vscode/index.js; exit 0 = PASS.
here=$(cd "$(dirname "$0")/.." && pwd)
home=${1:-}
code=${2:-}
if [ -z "$code" ]; then
	for a in "/Applications/Visual Studio Code.app" "/Applications/Visual Studio Code 2.app"; do
		[ -x "$a/Contents/MacOS/Code" ] && { code="$a/Contents/MacOS/Code"; break; }
	done
	[ -z "$code" ] && code=$(command -v code)
fi
[ -n "$code" ] || { echo "no VS Code found"; exit 2; }
[ -d "$here/node_modules/vscode-languageclient" ] || { echo "no node_modules: run npm install in $here"; exit 2; }
w=$(mktemp -d "${TMPDIR:-/tmp}/clean-vscode.XXXXXX")
mkdir -p "$w/folder" "$w/user/User" "$w/ext"
cat >"$w/folder/good.icl" <<'EOF'
module good
import StdEnv

double :: Int -> Int
double x = x + x

Start = double 21
EOF
cat >"$w/folder/bad.icl" <<'EOF'
module bad
import StdEnv

Start :: Int
Start = 1 + True
EOF
cat >"$w/folder/loop.icl" <<'EOF'
module loop
import StdEnv

count :: !Int !Int -> Int
count 0 acc = acc
count n acc = count (n-1) (acc+n)

Start = count 10 0
EOF
settings='{"security.workspace.trust.enabled": false, "extensions.autoUpdate": false, "update.mode": "none", "telemetry.telemetryLevel": "off"'
[ -n "$home" ] && settings="$settings, \"clean.home\": \"$home\""
[ -n "${CLYDE_LSP:-}" ] && settings="$settings, \"clean.clydeLsp.path\": \"$CLYDE_LSP\""
echo "$settings}" >"$w/user/User/settings.json"
echo "VS Code: $code"
echo "work: $w"
CLEAN_VSCODE_LOG="$w/result.txt" "$code" --user-data-dir "$w/user" --extensions-dir "$w/ext" --disable-workspace-trust \
	--skip-welcome --skip-release-notes --new-window \
	--extensionDevelopmentPath="$here" --extensionTestsPath="$here/test/vscode/index.js" "$w/folder" >"$w/code.log" 2>&1
r=$?
if [ -f "$w/result.txt" ]; then cat "$w/result.txt"; else echo "no result (VS Code log: $w/code.log)"; tail -20 "$w/code.log"; r=1; fi
[ $r = 0 ] && rm -rf "$w"
exit $r
