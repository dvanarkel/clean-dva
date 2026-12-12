// Where the Clean installation and its tools are: clyde-lsp, clyde (else clm)
// and the debug adapter lib/debug/clean_dap.py. No VS Code here: the settings
// come in as a plain object, so test/run.js can check it.
"use strict";

const fs = require("fs");
const path = require("path");
const cp = require("child_process");

const isWindows = process.platform === "win32";
const exe = isWindows ? ".exe" : "";

function isFile(p) {
  try { return fs.statSync(p).isFile(); } catch (_) { return false; }
}
function isDir(p) {
  try { return fs.statSync(p).isDirectory(); } catch (_) { return false; }
}

// The first `name` on PATH (with .exe on Windows), or null.
function onPath(name, env) {
  const p = (env || process.env).PATH || (env || process.env).Path || "";
  for (const dir of p.split(path.delimiter)) {
    if (!dir) continue;
    const f = path.join(dir, name + exe);
    if (isFile(f)) return f;
  }
  return null;
}

// An installation: a folder with bin/clm and lib/StdEnv.
function isInstallation(home) {
  return !!home && isFile(path.join(home, "bin", "clm" + exe)) && isDir(path.join(home, "lib", "StdEnv"));
}

// settings: {home, clydeLsp, clyde, python, adapter} (empty strings for "find it")
// Returns {home, clydeLsp, clyde, clm, python, adapter, why} with null for what isn't found.
function locate(settings, env) {
  env = env || process.env;
  const s = settings || {};
  const r = { home: null, clydeLsp: null, clyde: null, clm: null, python: null, adapter: null, why: "" };

  // the installation: the setting, CLEAN_HOME, what clyde on the PATH chooses
  // (clyde --which), the folder above a clm on the PATH
  if (s.home) { r.home = s.home; r.why = "the clean.home setting"; }
  else if (env.CLEAN_HOME && isInstallation(env.CLEAN_HOME)) { r.home = env.CLEAN_HOME; r.why = "CLEAN_HOME"; }
  else {
    const clyde = s.clyde || onPath("clyde", env);
    const which = clyde ? clydeWhich(clyde, env) : null;
    if (which) { r.home = which; r.why = "the clyde command's choice"; }
    else {
      const clm = onPath("clm", env);
      if (clm && isInstallation(path.dirname(path.dirname(clm)))) {
        r.home = path.dirname(path.dirname(clm)); r.why = "clm on the PATH";
      }
    }
  }
  const bin = (n) => (r.home && isFile(path.join(r.home, "bin", n + exe)) ? path.join(r.home, "bin", n + exe) : null);

  r.clydeLsp = s.clydeLsp || bin("clyde-lsp") || onPath("clyde-lsp", env);
  r.clyde = s.clyde || bin("clyde") || onPath("clyde", env);
  r.clm = bin("clm") || onPath("clm", env);
  const adapter = r.home ? path.join(r.home, "lib", "debug", "clean_dap.py") : null;
  r.adapter = s.adapter || (adapter && isFile(adapter) ? adapter : null);
  // lldb's Python module is built for one Python: on macOS that of Xcode or the
  // Command Line Tools (/usr/bin/python3), not a python3 from Homebrew or pkgsrc
  // that may come first on the PATH
  const macPython = process.platform === "darwin" && isFile("/usr/bin/python3") ? "/usr/bin/python3" : null;
  r.python = s.python || macPython || (isWindows ? "python" : "python3");
  return r;
}

// The installation `clyde --which` names (its first word up to " 2026..." or
// " (": the path), or null.
function clydeWhich(clyde, env) {
  try {
    const out = cp.execFileSync(clyde, ["--which"], { env, encoding: "utf8", timeout: 5000, stdio: ["ignore", "pipe", "ignore"] });
    const first = out.split(/\r?\n/)[0] || "";
    const m = /^(.*?)\s+(?:\d{8}[a-z]?\s|\()/.exec(first);
    const home = m ? m[1] : first.trim();
    return isInstallation(home) ? home : null;
  } catch (_) {
    return null;
  }
}

// The program that builds and its leading arguments: clyde, else clm.
function builder(loc) {
  if (loc.clyde) return { command: loc.clyde, name: "clyde" };
  if (loc.clm) return { command: loc.clm, name: "clm" };
  return null;
}

module.exports = { locate, builder, onPath, isInstallation, isWindows, exe };
