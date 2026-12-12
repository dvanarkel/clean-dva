// Clean in VS Code (BACKLOG IDE-123): clyde-lsp as the language server (with
// the Clyde engine's clyde/* requests for .clyde workspaces, IDE-122), builds,
// runs and tests through the clyde command's (or clm's) JSON events, and the
// debug adapter clean_dap.py. The logic that isn't VS Code is in lib/ (tested
// by test/run.js with plain node).
"use strict";

const vscode = require("vscode");
const path = require("path");
const fs = require("fs");
const cp = require("child_process");
const { LanguageClient, TransportKind } = require("vscode-languageclient/node");
const install = require("./lib/install");
const ws = require("./lib/workspace");
const { runBuild } = require("./lib/runner");

let output;           // the Clean output channel
let client = null;    // the LanguageClient
let requests = new Set();
let loc = null;       // install.locate's result
let diagnostics;      // build diagnostics (the server's own are the client's)
let status;           // the status bar item
let state;            // workspaceState
let current = { file: null, model: null, error: null };
let modulesView;
let tests;

function settings() {
  const c = vscode.workspace.getConfiguration("clean");
  return {
    home: c.get("home") || "",
    clydeLsp: c.get("clydeLsp.path") || "",
    clyde: c.get("clyde.path") || "",
    python: c.get("debug.python") || "",
    adapter: c.get("debug.adapter") || "",
    searchPaths: c.get("searchPaths") || [],
    extra: c.get("build.extraArguments") || [],
  };
}

function toolEnv() {
  const env = { ...process.env };
  if (loc && loc.home) env.CLEAN_HOME = loc.home;
  return env;
}

function log(line) { output.appendLine(line); }

// ------------------------------------------------------------- language server

async function startClient(context) {
  requests = new Set();
  if (!loc.clydeLsp) {
    log("clyde-lsp not found: no language features (set clean.clydeLsp.path or clean.home)");
    vscode.window.showWarningMessage("Clean: clyde-lsp wasn't found. Set clean.home to your Clean installation.", "Open Settings")
      .then((a) => { if (a) vscode.commands.executeCommand("workbench.action.openSettings", "clean."); });
    return;
  }
  log(`clyde-lsp: ${loc.clydeLsp}`);
  client = new LanguageClient("clean", "Clean (clyde-lsp)",
    { command: loc.clydeLsp, transport: TransportKind.stdio, options: { env: toolEnv() } },
    {
      documentSelector: [{ scheme: "file", language: "clean" }],
      initializationOptions: { searchPaths: settings().searchPaths },
      outputChannel: output,
      traceOutputChannel: output,
    });
  try {
    await client.start();
    requests = ws.engineRequests(client.initializeResult);
    log(requests.size ? `engine requests: ${[...requests].join(", ")}` : "clyde-lsp has no Clyde engine: folder mode only");
  } catch (e) {
    log(`clyde-lsp didn't start: ${e && e.message ? e.message : e}`);
    client = null;
  }
  context.subscriptions.push({ dispose: () => client && client.stop() });
}

function request(method, params) {
  if (!client) return Promise.reject(new Error("no language server"));
  return client.sendRequest(method, params);
}

async function restart(context) {
  if (client) { try { await client.stop(); } catch (_) { /* stopped */ } client = null; }
  loc = install.locate(settings());
  await startClient(context);
  await loadWorkspace();
}

// ------------------------------------------------------------------ workspaces

async function workspaceFiles() {
  const found = await vscode.workspace.findFiles("**/*.clyde", "**/{node_modules,.clean-build}/**", 50);
  return found.map((u) => u.fsPath).sort();
}

async function loadWorkspace() {
  const files = await workspaceFiles();
  let file = state.get("clean.workspace");
  if (!file || !files.includes(file)) file = files[0] || null;
  current = { file, model: null, error: null };
  if (file) {
    try {
      current.model = await ws.readWorkspace(request, requests, file, false, loc && loc.home);
      for (const w of current.model.warnings) log(`workspace ${file}: ${w}`);
      log(`workspace ${file}: ${current.model.programs.length} program(s)`);
    } catch (e) {
      current.error = e.message || String(e);
      log(`workspace ${file}: ${current.error}`);
    }
  }
  updateStatus();
  if (modulesView) modulesView.refresh();
  if (tests) tests.refresh();
}

function selectedProgram(model) {
  const name = state.get("clean.program");
  return model.programs.find((p) => p.name === name) || model.programs[0] || null;
}

// The program to build: the workspace's selected one (read again with
// debug: true for the debugger), else the active editor's module.
async function programFor(what, debug, name) {
  if (current.file && current.model) {
    let model = current.model;
    if (debug) model = await ws.readWorkspace(request, requests, current.file, true, loc && loc.home);
    const p = name ? model.programs.find((x) => x.name === name || x.main === name) : selectedProgram(model);
    if (!p) throw new Error(name ? `no program ${name} in ${current.file}` : `${current.file} has no programs`);
    return p;
  }
  if (current.file && current.error) throw new Error(current.error);
  const ed = vscode.window.activeTextEditor;
  let icl = ed && ed.document.languageId === "clean" ? ed.document.fileName.replace(/\.dcl$/, ".icl") : null;
  if (name && !icl) icl = name;
  if (!icl || !fs.existsSync(icl)) throw new Error("open the main module (an .icl with Start), or a folder with a .clyde workspace");
  if (!ws.hasStart(icl)) throw new Error(`${path.basename(icl)} has no Start rule: open the main module`);
  const folders = (vscode.workspace.workspaceFolders || []).map((f) => f.uri.fsPath).concat(settings().searchPaths);
  return ws.folderProgram(icl, folders, [], debug);
}

function updateStatus() {
  if (!status) return;
  if (current.model) {
    const p = selectedProgram(current.model);
    status.text = `$(symbol-namespace) ${current.model.name}${p ? ": " + p.name : ""}`;
    status.tooltip = `Clean workspace ${current.file}\nClick to choose the program`;
  } else if (current.error) {
    status.text = "$(warning) Clean";
    status.tooltip = current.error;
  } else {
    status.text = "$(symbol-namespace) Clean";
    status.tooltip = loc && loc.home ? `Clean installation ${loc.home} (${loc.why})` : "No Clean installation found";
  }
  status.show();
}

// -------------------------------------------------------------------- building

// Runs a build and shows it in `write` (a terminal's writer, or the output
// channel's); fills the build diagnostics. Resolves to the BuildLog.
async function build(program, what, write) {
  const b = install.builder(loc || {});
  if (!b) { write("Clean: no clyde or clm found (set clean.home)"); return { status: 1, error: "no builder" }; }
  const args = ws.buildArguments(program, what, settings().extra);
  write(`> ${b.name} ${args.join(" ")}`);
  diagnostics.clear();
  const r = runBuild(b.command, args, { cwd: program.cwd || undefined, env: toolEnv(), onText: write, onStderr: (t) => write(t.replace(/\r?\n$/, "")) });
  const result = await r.promise;
  for (const [file, ds] of result.diagnostics) {
    if (ds.every((d) => d.library)) continue;
    diagnostics.set(documentUri(file), ds.map(toDiagnostic));
  }
  if (result.error) write(`Clean: ${result.error}`);
  return result;
}

// clm reports real paths (/private/var/... on macOS); an open editor may have
// the file under another name for it (/var/..., a symlinked folder), and
// Problems only shows a diagnostic on the editor's own URI.
function documentUri(file) {
  let real = file;
  try { real = fs.realpathSync(file); } catch (_) { return vscode.Uri.file(file); }
  for (const doc of vscode.workspace.textDocuments) {
    if (doc.uri.scheme !== "file") continue;
    const p = doc.uri.fsPath;
    if (p === file) return doc.uri;
    try { if (fs.realpathSync(p) === real) return doc.uri; } catch (_) { /* gone */ }
  }
  for (const f of vscode.workspace.workspaceFolders || []) {
    try {
      const root = fs.realpathSync(f.uri.fsPath);
      if (real.startsWith(root + path.sep)) return vscode.Uri.file(path.join(f.uri.fsPath, real.slice(root.length + 1)));
    } catch (_) { /* gone */ }
  }
  return vscode.Uri.file(file);
}

function toDiagnostic(d) {
  const line = Math.max(0, (d.line || 1) - 1);
  const sev = d.severity === "error" ? vscode.DiagnosticSeverity.Error
    : d.severity === "warning" ? vscode.DiagnosticSeverity.Warning : vscode.DiagnosticSeverity.Information;
  const x = new vscode.Diagnostic(new vscode.Range(line, 0, line, 1000), (d.category ? d.category + ": " : "") + d.message, sev);
  x.source = d.tool || "cocl";
  return x;
}

// A pseudoterminal that runs `job(write)` and closes with its exit code.
function jobTerminal(job) {
  const emitter = new vscode.EventEmitter();
  const done = new vscode.EventEmitter();
  const write = (s) => emitter.fire(s.replace(/\r?\n/g, "\r\n") + "\r\n");
  return {
    onDidWrite: emitter.event,
    onDidClose: done.event,
    open: () => { job(write).then((code) => done.fire(code), (e) => { write(`Clean: ${e.message || e}`); done.fire(1); }); },
    close: () => {},
  };
}

function cleanTask(definition, scope) {
  const what = definition.task;
  const label = `${what}${definition.program ? " " + definition.program : ""}${definition.debug ? " (debug)" : ""}`;
  const t = new vscode.Task(definition, scope || vscode.TaskScope.Workspace, label, "clean",
    new vscode.CustomExecution(async (def) => jobTerminal(async (write) => {
      if (def.workspace && def.workspace !== current.file) {
        await state.update("clean.workspace", def.workspace);
        await loadWorkspace();
      }
      const p = await programFor(def.task, !!def.debug, def.program || def.module);
      const r = await build(p, def.task, write);
      const ok = r.status === 0 || (def.task === "test" && r.status === 1 && r.tests && r.tests.length);
      if (def.task === "test" && tests) tests.report(p, r);
      if (r.status === 0 && def.task === "run") runInTerminal(p);
      return ok ? 0 : 1;
    })), []);
  t.group = what === "test" ? vscode.TaskGroup.Test : vscode.TaskGroup.Build;
  t.presentationOptions = { reveal: vscode.TaskRevealKind.Silent, clear: true };
  return t;
}

function runInTerminal(p) {
  const term = vscode.window.createTerminal({ name: `Clean: ${p.name}`, shellPath: p.output, shellArgs: p.runArgs, cwd: p.runDir || p.cwd, env: { ...toolEnv(), ...p.runEnv } });
  term.show();
}

async function provideTasks() {
  const list = [];
  if (current.model) {
    for (const p of current.model.programs) {
      list.push(cleanTask({ type: "clean", task: "build", program: p.name }));
      list.push(cleanTask({ type: "clean", task: "run", program: p.name }));
      if (p.testDir) list.push(cleanTask({ type: "clean", task: "test", program: p.name }));
    }
  } else {
    list.push(cleanTask({ type: "clean", task: "build" }));
    list.push(cleanTask({ type: "clean", task: "run" }));
  }
  return list;
}

function runTask(what) {
  return vscode.tasks.executeTask(cleanTask({ type: "clean", task: what }));
}

// ------------------------------------------------------------------- debugging

const debugConfigurations = {
  async resolveDebugConfiguration(folder, config) {
    if (!config.type && !config.request && !config.name) {
      config.type = "clean"; config.request = "launch"; config.name = "Debug Clean program"; config.build = true;
    }
    return config;
  },
  async resolveDebugConfigurationWithSubstitutedVariables(folder, config) {
    if (!loc.adapter) {
      vscode.window.showErrorMessage("Clean: the debug adapter lib/debug/clean_dap.py wasn't found (set clean.home or clean.debug.adapter)");
      return undefined;
    }
    let p = null;
    if (config.build !== false || !config.program) {
      try { p = await programFor("build", true, config.program && !fs.existsSync(config.program) ? config.program : undefined); } catch (e) {
        vscode.window.showErrorMessage(`Clean: ${e.message || e}`);
        return undefined;
      }
    }
    if (p && config.build !== false) {
      output.show(true);
      const r = await build(p, "build", log);
      if (r.status !== 0) {
        vscode.window.showErrorMessage(`Clean: the build of ${p.name} failed (see Problems)`);
        return undefined;
      }
    }
    if (p) {
      config.program = config.program && fs.existsSync(config.program) ? config.program : p.output;
      if (!config.args) config.args = p.runArgs;
      if (!config.cwd) config.cwd = p.runDir || p.cwd;
      if (Object.keys(p.runEnv).length) config.env = { ...p.runEnv, ...(config.env || {}) };
      if (!config.sourcePaths) config.sourcePaths = p.sources;
    }
    config.env = { ...(loc.home ? { CLEAN_HOME: loc.home } : {}), ...(config.env || {}) };
    return config;
  },
};

const debugAdapters = {
  createDebugAdapterDescriptor() {
    const env = toolEnv();
    log(`debug adapter: ${loc.python} ${loc.adapter}`);
    return new vscode.DebugAdapterExecutable(loc.python, [loc.adapter], { env });
  },
};

// --------------------------------------------------------------- Modules view

class ModulesProvider {
  constructor() { this.emitter = new vscode.EventEmitter(); this.onDidChangeTreeData = this.emitter.event; this.roots = null; }
  refresh() { this.roots = null; this.emitter.fire(); }
  async getChildren(node) {
    if (node) return node.children || [];
    if (!this.roots) {
      const folders = current.model ? current.model.sources : (vscode.workspace.workspaceFolders || []).map((f) => f.uri.fsPath);
      try { this.roots = await ws.moduleTree(request, requests, current.file, folders, loc && loc.home); } catch (e) { log(`modules: ${e.message || e}`); this.roots = []; }
    }
    return this.roots;
  }
  getTreeItem(node) {
    const kids = node.children && node.children.length;
    const item = new vscode.TreeItem(node.label, kids ? vscode.TreeItemCollapsibleState.Collapsed : vscode.TreeItemCollapsibleState.None);
    item.iconPath = new vscode.ThemeIcon(node.kind === "folder" ? "folder" : node.kind === "library" || node.kind === "libraries" ? "library" : node.kind === "package" ? "symbol-namespace" : "symbol-module");
    if (node.missing) item.description = node.neededBy ? `missing (needed by ${node.neededBy})` : "missing";
    else if (node.overriddenBy) item.description = `overridden by ${node.overriddenBy}`;
    if (node.path && node.kind === "module") {
      item.resourceUri = vscode.Uri.file(node.path);
      item.command = { command: "clean.modules.open", title: "Open", arguments: [node.path] };
      item.tooltip = node.path;
    }
    return item;
  }
}

// ----------------------------------------------------------------------- tests

class Tests {
  constructor(context) {
    this.ctrl = vscode.tests.createTestController("cleanTests", "Clean");
    context.subscriptions.push(this.ctrl);
    this.ctrl.createRunProfile("Run", vscode.TestRunProfileKind.Run, (req, token) => this.run(req, token), true);
    this.ctrl.refreshHandler = () => this.refresh();
  }
  async refresh() {
    const items = [];
    if (current.model)
      for (const p of current.model.programs)
        if (p.testDir) {
          const it = this.ctrl.items.get(p.name) || this.ctrl.createTestItem(p.name, `${p.name} tests`, vscode.Uri.file(p.testDir));
          items.push(it);
          // the engine lists the tests before they run
          let listed = [];
          try { listed = await ws.listTests(request, requests, p.testDir); } catch (e) { log(`tests of ${p.name}: ${e.message || e}`); }
          for (const t of listed) {
            const id = `${p.name}/${t.name}`;
            if (!it.children.get(id)) it.children.add(this.ctrl.createTestItem(id, t.name, t.path ? vscode.Uri.file(t.path) : undefined));
          }
        }
    this.ctrl.items.replace(items);
  }
  async run(req, token) {
    const run = this.ctrl.createTestRun(req);
    const roots = [];
    if (req.include) { for (const t of req.include) { const r = t.parent || t; if (!roots.includes(r)) roots.push(r); } }
    else this.ctrl.items.forEach((t) => roots.push(t));
    for (const root of roots) {
      if (token.isCancellationRequested) break;
      run.started(root);
      let p;
      try { p = await programFor("test", false, root.id); } catch (e) { run.errored(root, new vscode.TestMessage(String(e.message || e))); continue; }
      const r = await build(p, "test", (l) => run.appendOutput(l.replace(/\r?\n/g, "\r\n") + "\r\n"));
      this.report(p, r, run, root);
    }
    run.end();
  }
  // the results of one program's tests, as children of its item
  report(p, r, run, rootItem) {
    const root = rootItem || this.ctrl.items.get(p.name);
    if (!root) return;
    for (const t of r.tests || []) {
      const id = `${p.name}/${t.name}`;
      let item = root.children.get(id);
      if (!item) { item = this.ctrl.createTestItem(id, t.name, t.file ? vscode.Uri.file(t.file) : undefined); root.children.add(item); }
      if (!run) continue;
      if (t.verdict === "pass") run.passed(item);
      else if (t.verdict === "skip") run.skipped(item);
      else {
        let msg = t.line || `${t.name}: ${t.verdict}`;
        if (t.log) { try { msg += "\n" + fs.readFileSync(t.log, "utf8").split(/\r?\n/).slice(-30).join("\n"); } catch (_) { /* no log */ } }
        run.failed(item, new vscode.TestMessage(msg));
      }
    }
    if (run) {
      if (r.status === 0) run.passed(root);
      else if (!(r.tests || []).length) run.errored(root, new vscode.TestMessage(r.error || "the build failed"));
      else run.failed(root, new vscode.TestMessage("some tests failed"));
    }
  }
}

// ----------------------------------------------------------- choosing things

async function selectProgram() {
  if (!current.model) {
    vscode.window.showInformationMessage(current.error ? `Clean: ${current.error}` : "Clean: no .clyde workspace in this folder; builds use the active editor's module");
    return;
  }
  const pick = await vscode.window.showQuickPick(current.model.programs.map((p) => ({ label: p.name, description: p.main })), { placeHolder: "The program to build, run and debug" });
  if (pick) { await state.update("clean.program", pick.label); updateStatus(); }
}

async function selectWorkspace() {
  const files = await workspaceFiles();
  if (!files.length) { vscode.window.showInformationMessage("Clean: no .clyde workspace in this folder"); return; }
  const pick = await vscode.window.showQuickPick(files.map((f) => ({ label: path.basename(f), description: f, f })), { placeHolder: "The Clyde workspace" });
  if (pick) { await state.update("clean.workspace", pick.f); await loadWorkspace(); }
}

async function selectRelease(context) {
  if (!loc.clyde) { vscode.window.showInformationMessage("Clean: releases are chosen with the clyde command, which wasn't found"); return; }
  let out;
  try { out = cp.execFileSync(loc.clyde, ["releases", "--json"], { encoding: "utf8", env: process.env }); } catch (e) {
    vscode.window.showErrorMessage(`Clean: clyde releases: ${e.message || e}`); return;
  }
  const rels = out.split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l));
  if (!rels.length) { vscode.window.showInformationMessage(`Clean: no releases installed; this uses ${loc.home || "no installation"}`); return; }
  const pick = await vscode.window.showQuickPick(rels.map((r) => ({ label: `${r.stamp} ${r.target}${r.cross ? " (cross)" : ""}`, description: r.current ? "in use" : "", detail: r.home, r })), { placeHolder: "The Clean release clyde uses" });
  if (!pick) return;
  try { cp.execFileSync(loc.clyde, ["use", pick.r.name], { encoding: "utf8" }); } catch (e) { vscode.window.showErrorMessage(`Clean: clyde use: ${e.message || e}`); return; }
  await restart(context);
}

// ------------------------------------------------------------------- activate

async function activate(context) {
  output = vscode.window.createOutputChannel("Clean");
  state = context.workspaceState;
  diagnostics = vscode.languages.createDiagnosticCollection("clean-build");
  context.subscriptions.push(output, diagnostics);
  loc = install.locate(settings());
  log(loc.home ? `Clean installation: ${loc.home} (${loc.why})` : "no Clean installation found");
  log(`builds with: ${(install.builder(loc) || { command: "nothing" }).command}`);

  status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 50);
  status.command = "clean.selectProgram";
  context.subscriptions.push(status);

  modulesView = new ModulesProvider();
  tests = new Tests(context);
  const reg = (id, f) => context.subscriptions.push(vscode.commands.registerCommand(id, f));
  reg("clean.build", () => runTask("build"));
  reg("clean.run", () => runTask("run"));
  reg("clean.test", () => runTask("test"));
  reg("clean.selectProgram", selectProgram);
  reg("clean.selectWorkspace", selectWorkspace);
  reg("clean.selectRelease", () => selectRelease(context));
  reg("clean.restartServer", () => restart(context));
  reg("clean.modules.refresh", () => modulesView.refresh());
  reg("clean.modules.open", (p) => vscode.window.showTextDocument(vscode.Uri.file(p)));
  context.subscriptions.push(
    vscode.window.registerTreeDataProvider("cleanModules", modulesView),
    vscode.tasks.registerTaskProvider("clean", { provideTasks, resolveTask: (t) => cleanTask(t.definition, t.scope) }),
    vscode.debug.registerDebugConfigurationProvider("clean", debugConfigurations),
    vscode.debug.registerDebugAdapterDescriptorFactory("clean", debugAdapters),
    vscode.workspace.onDidChangeConfiguration((e) => { if (e.affectsConfiguration("clean")) restart(context); }),
  );
  const watcher = vscode.workspace.createFileSystemWatcher("**/*.clyde");
  watcher.onDidChange(() => loadWorkspace());
  watcher.onDidCreate(() => loadWorkspace());
  watcher.onDidDelete(() => loadWorkspace());
  context.subscriptions.push(watcher);
  vscode.commands.executeCommand("setContext", "clean.active", true);

  await startClient(context);
  await loadWorkspace();
  // for tests (test/vscode): what the extension found
  return { location: () => loc, workspace: () => current, requests: () => requests, programFor, build, reload: loadWorkspace };
}

function deactivate() {
  return client ? client.stop() : undefined;
}

module.exports = { activate, deactivate };
