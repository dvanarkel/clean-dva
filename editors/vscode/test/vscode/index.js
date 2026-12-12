// The extension inside a real VS Code (test/vscode.sh starts it with
// --extensionTestsPath pointing here). The folder VS Code opens has
// good.icl, bad.icl, loop.icl (made by vscode.sh) and, with the Clyde engine,
// a .clyde workspace. Prints ok/FAIL lines to stdout and to $CLEAN_VSCODE_LOG.
"use strict";

const vscode = require("vscode");
const fs = require("fs");
const path = require("path");

const lines = [];
function say(s) { lines.push(s); console.log(s); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(what, f, ms) {
  const end = Date.now() + ms;
  for (;;) {
    const v = await f();
    if (v) return v;
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await sleep(250);
  }
}

async function check(name, f) {
  try { const note = await f(); say(`ok   ${name}${note ? " (" + note + ")" : ""}`); return true; }
  catch (e) { say(`FAIL ${name}: ${e && e.message ? e.message : e}`); return false; }
}

async function run() {
  const folder = vscode.workspace.workspaceFolders[0].uri.fsPath;
  const ext = vscode.extensions.all.find((e) => e.packageJSON.name === "clean-clyde");
  let api;
  let ok = true;

  ok = await check("activates", async () => {
    api = await ext.activate();
    const loc = api.location();
    if (!loc.home) throw new Error("no Clean installation found");
    return `${loc.home}, ${loc.why}`;
  }) && ok;

  ok = await check("clyde-lsp diagnostics on bad.icl", async () => {
    const doc = await vscode.workspace.openTextDocument(path.join(folder, "bad.icl"));
    await vscode.window.showTextDocument(doc);
    const ds = await waitFor("a diagnostic", () => {
      const d = vscode.languages.getDiagnostics(doc.uri).filter((x) => x.source !== "cocl" || true);
      return d.length ? d : null;
    }, 30000);
    return `${ds.length}: line ${ds[0].range.start.line + 1} ${ds[0].message.split("\n")[0].slice(0, 60)}`;
  }) && ok;

  ok = await check("hover type from clyde-lsp", async () => {
    const doc = await vscode.workspace.openTextDocument(path.join(folder, "good.icl"));
    await vscode.window.showTextDocument(doc);
    const line = doc.getText().split("\n").findIndex((l) => l.startsWith("double"));
    const hs = await waitFor("a hover", async () => {
      const h = await vscode.commands.executeCommand("vscode.executeHoverProvider", doc.uri, new vscode.Position(line, 1));
      return h && h.length ? h : null;
    }, 20000);
    const text = hs.map((h) => h.contents.map((c) => (c.value !== undefined ? c.value : String(c))).join(" ")).join(" ");
    if (!/Int/.test(text)) throw new Error(`hover says ${text}`);
    return text.replace(/\s+/g, " ").slice(0, 60);
  }) && ok;

  ok = await check("build task (good.icl) and run", async () => {
    const out = path.join(folder, "good" + (process.platform === "win32" ? ".exe" : ""));
    try { fs.unlinkSync(out); } catch (_) { /* none */ }
    const ended = new Promise((resolve) => {
      const d = vscode.tasks.onDidEndTaskProcess((e) => { if (e.execution.task.source === "clean") { d.dispose(); resolve(e.exitCode); } });
    });
    await vscode.commands.executeCommand("clean.build");
    const code = await Promise.race([ended, sleep(120000).then(() => "timeout")]);
    if (code !== 0) throw new Error(`task ended with ${code}`);
    if (!fs.existsSync(out)) throw new Error(`no ${out}`);
    return `exit ${code}`;
  }) && ok;

  ok = await check("build errors in Problems (bad.icl)", async () => {
    const doc = await vscode.workspace.openTextDocument(path.join(folder, "bad.icl"));
    await vscode.window.showTextDocument(doc);
    const ended = new Promise((resolve) => {
      const d = vscode.tasks.onDidEndTaskProcess((e) => { if (e.execution.task.source === "clean") { d.dispose(); resolve(e.exitCode); } });
    });
    await vscode.commands.executeCommand("clean.build");
    const code = await Promise.race([ended, sleep(120000).then(() => "timeout")]);
    if (code === 0) throw new Error("the bad build succeeded");
    // the build's, not clyde-lsp's (clm names the tool; cocl when it doesn't)
    const ds = vscode.languages.getDiagnostics(doc.uri).filter((d) => d.source !== "clyde-lsp");
    if (!ds.length) throw new Error(`no build diagnostic; have ${vscode.languages.getDiagnostics(doc.uri).map((d) => d.source).join(",")}`);
    return `line ${ds[0].range.start.line + 1}`;
  }) && ok;

  ok = await check("debugger stops at a breakpoint in loop.icl", async () => {
    const file = path.join(folder, "loop.icl");
    const doc = await vscode.workspace.openTextDocument(file);
    await vscode.window.showTextDocument(doc);
    const line = doc.getText().split("\n").findIndex((l) => l.startsWith("count "));
    vscode.debug.addBreakpoints([new vscode.SourceBreakpoint(new vscode.Location(doc.uri, new vscode.Position(line, 0)))]);
    let stopped = null;
    const tracker = vscode.debug.registerDebugAdapterTrackerFactory("clean", {
      createDebugAdapterTracker: () => ({
        onDidSendMessage: (m) => { if (m.type === "event" && m.event === "stopped") stopped = m.body; },
      }),
    });
    try {
      const started = await vscode.debug.startDebugging(vscode.workspace.workspaceFolders[0], { type: "clean", request: "launch", name: "test", build: true });
      if (!started) throw new Error("startDebugging returned false");
      await waitFor("a stop", () => stopped, 90000);
      const s = vscode.debug.activeDebugSession;
      const st = await s.customRequest("stackTrace", { threadId: stopped.threadId || 1, startFrame: 0, levels: 5 });
      const top = st.stackFrames[0];
      await vscode.debug.stopDebugging(s);
      if (!/count/.test(top.name)) throw new Error(`stopped in ${top.name}`);
      return `${stopped.reason} in ${top.name}`;
    } finally {
      tracker.dispose();
      vscode.debug.removeBreakpoints(vscode.debug.breakpoints);
    }
  }) && ok;

  // last: with a .clyde file the builds above would build its programs
  if (api.requests().has("clyde/workspaceFile")) {
    ok = await check("the engine reads a .clyde workspace", async () => {
      fs.writeFileSync(path.join(folder, "test.clyde"),
        'format = 1\n\n[workspace]\nname = "vscode test"\nsources = ["."]\n\n[[program]]\nmain = "loop"\n\n[[program]]\nmain = "good"\n');
      await api.reload();
      const w = api.workspace();
      if (!w.model) throw new Error(w.error || "no workspace");
      const names = w.model.programs.map((p) => p.name).join(", ");
      if (names !== "loop, good") throw new Error(`programs ${names}`);
      const p = await api.programFor("build", false);
      if (!p.clmArgs.includes("loop")) throw new Error(`clm arguments ${p.clmArgs.join(" ")}`);
      return `${w.model.name}: ${names}`;
    }) && ok;
  } else say("skip .clyde workspace: this clyde-lsp has no engine (IDE-122); give vscode.sh CLYDE_LSP");

  say(ok ? "PASS" : "FAIL");
  if (process.env.CLEAN_VSCODE_LOG) fs.writeFileSync(process.env.CLEAN_VSCODE_LOG, lines.join("\n") + "\n");
  if (!ok) throw new Error("some checks failed");
}

module.exports = { run };
