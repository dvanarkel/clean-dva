// The programs to build: from a .clyde workspace through the Clyde engine in
// clyde-lsp (BACKLOG IDE-122: the workspace file is read in Clean, not here),
// or, without one, a single module with the folders as search paths. No VS
// Code here; `request` is the language client's sendRequest (or null).
"use strict";

const path = require("path");
const fs = require("fs");
const { exe } = require("./install");

// The engine's requests (agreed with IDE-122; one place to rename them).
const REQ_WORKSPACE = "clyde/workspaceFile";
const REQ_MODULE_TREE = "clyde/moduleTree";
const REQ_TESTS = "clyde/tests/list";

// Which clyde/* requests the server says it answers: its initialize result's
// capabilities.experimental.clyde.requests (an old server or another LSP
// server: none).
function engineRequests(initializeResult) {
  const c = initializeResult && initializeResult.capabilities;
  const x = c && c.experimental && c.experimental.clyde;
  return new Set(x && Array.isArray(x.requests) ? x.requests : []);
}

// A program as the extension uses it:
// {name, main, clmArgs, clmTestArgs, output, runArgs, runEnv, runDir, cwd,
// testDir, buildsLibrary, workspace, sources}. clm runs in cwd; the program
// runs in runDir (else cwd) with runEnv added to the environment.
function normalizeProgram(p, workspaceFile) {
  const main = p.main || "";
  return {
    name: p.name || path.basename(main),
    main,
    clmArgs: Array.isArray(p.clmArgs) ? p.clmArgs.slice() : [],
    clmTestArgs: Array.isArray(p.clmTestArgs) ? p.clmTestArgs.slice() : null,
    output: p.output || "",
    runArgs: Array.isArray(p.runArgs) ? p.runArgs.slice() : [],
    runEnv: p.runEnv && typeof p.runEnv === "object" ? { ...p.runEnv } : {},
    runDir: p.runDir || null,
    cwd: p.cwd || (p.output ? path.dirname(p.output) : path.dirname(main)),
    testDir: p.testDir || null,
    buildsLibrary: !!p.buildsLibrary,
    workspace: workspaceFile || null,
    sources: Array.isArray(p.sources) ? p.sources : [],
  };
}

// The workspace file through the engine: {name, root, sources, programs,
// searchPath, warnings}. searchPath: [{kind: folder|library, name, key, path,
// missing, neededBy}]. cleanHome: the installation whose libraries the
// workspace uses (omitted: the server's own).
async function readWorkspace(request, requests, workspaceFile, debug, cleanHome) {
  if (!request || !requests.has(REQ_WORKSPACE))
    throw new Error("this clyde-lsp has no Clyde engine (clyde/workspaceFile): .clyde workspaces need clyde-lsp 0.9 or later");
  const params = { path: workspaceFile, debug: !!debug };
  if (cleanHome) params.cleanHome = cleanHome;
  const r = await request(REQ_WORKSPACE, params);
  const searchPath = Array.isArray(r.searchPath) ? r.searchPath.filter((e) => e && typeof e === "object") : [];
  // where the debugger looks for sources: the whole search path
  const found = searchPath.filter((e) => e.path && !e.missing).map((e) => e.path);
  const programs = (r.programs || []).map((p) => {
    const n = normalizeProgram(p, workspaceFile);
    if (!n.sources.length) n.sources = found.length ? found : r.sources || [];
    return n;
  });
  return {
    name: r.name || path.basename(workspaceFile, ".clyde"), root: r.root || path.dirname(workspaceFile),
    sources: r.sources || [], searchPath, programs, warnings: r.warnings || [], cleanHome: r.cleanHome || null,
  };
}

// Without a workspace: the module of an .icl file, built in its folder with the
// folders as -I (clm finds StdEnv itself).
function folderProgram(icl, searchFolders, extra, debug) {
  const dir = path.dirname(icl);
  const module = path.basename(icl, ".icl");
  const args = [];
  for (const f of searchFolders || []) if (f && path.resolve(f) !== path.resolve(dir)) args.push("-I", f);
  for (const a of extra || []) args.push(a);
  if (debug) args.push("-g");
  const output = path.join(dir, module + exe);
  args.push(module, "-o", output);
  return normalizeProgram({ name: module, main: path.join(dir, module), clmArgs: args, output, runArgs: [], cwd: dir, sources: [dir, ...(searchFolders || [])] }, null);
}

// The arguments of one build: -json first (clm takes it before the module),
// then the program's, plus -testdir for tests.
function buildArguments(program, what, extra) {
  const args = ["-json"];
  // extra options before the program's own (which end with the module and -o)
  for (const a of extra || []) args.push(a);
  if (what === "test" && program.clmTestArgs) {
    for (const a of program.clmTestArgs) args.push(a);
    return args;
  }
  for (const a of program.clmArgs) args.push(a);
  if (what === "test" && program.testDir) args.push("-testdir", program.testDir);
  return args;
}

// Is this .icl a main module (it has a Start rule)? Folder mode's choice.
function hasStart(icl) {
  try {
    return /^Start\b/m.test(fs.readFileSync(icl, "utf8"));
  } catch (_) {
    return false;
  }
}

// The Modules view's tree. With the engine its clyde/moduleTree; else the
// .icl and .dcl files of the folders, one level of folders deep per folder.
async function moduleTree(request, requests, workspaceFile, folders, cleanHome) {
  if (request && workspaceFile && requests.has(REQ_MODULE_TREE)) {
    const params = { path: workspaceFile };
    if (cleanHome) params.cleanHome = cleanHome;
    const r = await request(REQ_MODULE_TREE, params);
    return ((r && r.nodes) || []).map(engineNode);
  }
  return folders.map((f) => folderNode(f, 0)).filter((n) => n && n.children.length);
}

// An engine node ({kind, title, id, path, missing, neededBy, module, children})
// as the view's node: {label, kind, path, id, missing, neededBy, children}.
// A module opens its .icl (else its .dcl); the others show their folder.
function engineNode(n) {
  const m = n.module;
  return {
    label: n.title || (m && m.name) || "?",
    kind: n.kind || "folder",
    id: n.id || null,
    path: m ? m.icl || m.dcl || null : n.path || null,
    missing: !!n.missing,
    neededBy: n.neededBy || null,
    overriddenBy: (m && m.overriddenBy) || null,
    children: (n.children || []).map(engineNode),
  };
}

// The tests in a program's tests folder ([{name, path, kind}]); [] without
// the engine's clyde/tests/list.
async function listTests(request, requests, dir) {
  if (!request || !dir || !requests.has(REQ_TESTS)) return [];
  const r = await request(REQ_TESTS, { dir });
  return Array.isArray(r) ? r : [];
}

function folderNode(dir, depth) {
  let names;
  try { names = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return null; }
  const modules = new Map();
  const children = [];
  for (const d of names) {
    if (d.name.startsWith(".") || d.name === "Clean System Files" || d.name === "node_modules") continue;
    const full = path.join(dir, d.name);
    if (d.isDirectory() && depth < 6) {
      const n = folderNode(full, depth + 1);
      if (n && n.children.length) children.push(n);
    } else if (/\.(icl|dcl)$/.test(d.name)) {
      const m = d.name.slice(0, -4);
      if (!modules.has(m) || d.name.endsWith(".icl")) modules.set(m, full);
    }
  }
  const mods = [...modules.entries()].sort((a, b) => a[0].localeCompare(b[0]))
    .map(([m, p]) => ({ label: m, kind: "module", path: p }));
  children.sort((a, b) => a.label.localeCompare(b.label));
  return { label: path.basename(dir), kind: "folder", path: dir, children: [...children, ...mods] };
}

module.exports = {
  REQ_WORKSPACE, REQ_MODULE_TREE, REQ_TESTS, engineRequests, engineNode, listTests, readWorkspace, folderProgram,
  buildArguments, normalizeProgram, moduleTree, hasStart,
};
