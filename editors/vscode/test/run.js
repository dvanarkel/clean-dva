// The extension's tests that need no VS Code (BACKLOG IDE-123):
//   node test/run.js            (npm test)
// lib/events.js on clm's JSON events, lib/install.js on a fake installation,
// lib/workspace.js's folder mode and fallback tree, the TextMate grammar on
// test/sample.icl (vscode-textmate, devDependencies), and, when a clyde or clm
// is found (CLYDE=path, else the PATH), a real build of a good and a bad
// module through lib/runner.js. TEST_ONLY=NAME: the tests whose names start with it.
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const assert = require("assert");
const { BuildLog, LineSplitter } = require("../lib/events");
const install = require("../lib/install");
const ws = require("../lib/workspace");
const { runBuild } = require("../lib/runner");

let failed = 0, passed = 0;
const pending = [];
function test(name, f) {
  if (process.env.TEST_ONLY && !name.startsWith(process.env.TEST_ONLY)) return;   // TEST_ONLY=grammar: those (IDE-264)
  pending.push(async () => {
    try { await f(); passed++; console.log(`ok   ${name}`); }
    catch (e) { failed++; console.log(`FAIL ${name}: ${e && e.stack ? e.stack : e}`); }
  });
}
const tmp = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), "clean-vscode-"));

// ---------------------------------------------------------------- events
test("events: diagnostics, summary, status", () => {
  const l = new BuildLog();
  const lines = [
    '{"event":"version","clm":"0.8","api":34,"default_build_dir":".clean-build"}',
    '{"event":"module_started","phase":"compile","module":"m","stream":"stdout","text":"Compiling m"}',
    '{"event":"diagnostic","phase":"compile","module":"m","tool":"cocl","severity":"error","category":"Type error","source_file":"/p/m.icl","line":5,"context":"f","message":"cannot unify Int with Bool"}',
    '{"event":"diagnostic","phase":"compile","module":"_SystemEnumStrict","tool":"cocl","severity":"note","category":"Warning","source_file":"/c/lib/StdEnv/_SystemEnumStrict.icl","message":"x","library":true}',
    "a tool's own line",
    '{"event":"summary","failed":["m"],"skipped":[],"stream":"stderr","text":"1 module failed"}',
    '{"event":"build_finished","status":1}',
  ];
  const shown = lines.map((x) => l.feed(x));
  assert.strictEqual(l.version.api, 34);
  assert.strictEqual(shown[1], "Compiling m");
  assert.strictEqual(shown[2], "/p/m.icl:5: error: Type error: cannot unify Int with Bool [f]");
  assert.strictEqual(shown[4], "a tool's own line");
  assert.strictEqual(l.status, 1);
  assert.deepStrictEqual(l.failed, ["m"]);
  assert.strictEqual(l.diagnostics.get("/p/m.icl")[0].line, 5);
  assert.ok(l.diagnostics.get("/c/lib/StdEnv/_SystemEnumStrict.icl")[0].library);
});

test("events: tests", () => {
  const l = new BuildLog();
  l.feed('{"event":"test_started","phase":"test","module":"t_add","file":"/p/tests/t_add.icl"}');
  l.feed('{"event":"test_finished","phase":"test","module":"t_add","file":"/p/.clean-build/tests/t_add.log","verdict":"fail","stream":"stdout","text":"FAIL t_add (exit 1)","status":1}');
  l.feed('{"event":"test_started","phase":"test","module":"t_ok","file":"/p/tests/t_ok"}');
  l.feed('{"event":"test_finished","phase":"test","module":"t_ok","verdict":"pass","status":0}');
  assert.strictEqual(l.tests.length, 2);
  assert.strictEqual(l.tests[0].verdict, "fail");
  assert.strictEqual(l.tests[0].file, "/p/tests/t_add.icl");
  assert.strictEqual(l.tests[0].log, "/p/.clean-build/tests/t_add.log");
  assert.strictEqual(l.tests[1].verdict, "pass");
});

test("events: line splitter with \\r\\n and a last line without newline", () => {
  const got = [];
  const s = new LineSplitter((x) => got.push(x));
  s.push("a\r\nb"); s.push("c\nd"); s.end();
  assert.deepStrictEqual(got, ["a", "bc", "d"]);
});

// ---------------------------------------------------------------- install
test("install: a fake installation through clean.home, CLEAN_HOME and the PATH", () => {
  const home = path.join(tmp, "clean");
  fs.mkdirSync(path.join(home, "bin"), { recursive: true });
  fs.mkdirSync(path.join(home, "lib", "StdEnv"), { recursive: true });
  fs.mkdirSync(path.join(home, "lib", "debug"), { recursive: true });
  for (const n of ["clm", "clyde-lsp", "clyde"]) fs.writeFileSync(path.join(home, "bin", n + install.exe), "");
  fs.writeFileSync(path.join(home, "lib", "debug", "clean_dap.py"), "");
  const env = { PATH: "/nonexistent" };
  let r = install.locate({ home }, env);
  assert.strictEqual(r.home, home);
  assert.strictEqual(r.clydeLsp, path.join(home, "bin", "clyde-lsp" + install.exe));
  assert.strictEqual(r.adapter, path.join(home, "lib", "debug", "clean_dap.py"));
  assert.strictEqual(install.builder(r).name, "clyde");
  r = install.locate({}, { PATH: "/nonexistent", CLEAN_HOME: home });
  assert.strictEqual(r.why, "CLEAN_HOME");
  r = install.locate({}, { PATH: path.join(home, "bin") });
  // clyde on the PATH is an empty file here, so --which fails and clm's folder decides
  assert.strictEqual(r.home, home);
  r = install.locate({}, { PATH: "/nonexistent" });
  assert.strictEqual(r.home, null);
  assert.strictEqual(install.builder(r), null);
});

// ---------------------------------------------------------------- workspace
test("workspace: engine capability", () => {
  assert.strictEqual(ws.engineRequests({ capabilities: {} }).size, 0);
  const s = ws.engineRequests({ capabilities: { experimental: { clyde: { requests: ["clyde/workspaceFile"] } } } });
  assert.ok(s.has("clyde/workspaceFile"));
});

test("workspace: folder mode arguments", () => {
  const dir = path.join(tmp, "proj");
  const p = ws.folderProgram(path.join(dir, "hello.icl"), [dir, "/lib/x"], ["-h", "64m"], true);
  assert.deepStrictEqual(p.clmArgs, ["-I", "/lib/x", "-h", "64m", "-g", "hello", "-o", path.join(dir, "hello" + install.exe)]);
  assert.strictEqual(p.cwd, dir);
  assert.deepStrictEqual(ws.buildArguments(p, "build", ["-nt"]).slice(0, 2), ["-json", "-nt"]);
  const t = ws.normalizeProgram({ main: "/w/src/app", clmArgs: ["app"], output: "/w/app", testDir: "/w/tests" }, "/w/a.clyde");
  assert.deepStrictEqual(ws.buildArguments(t, "test", []), ["-json", "app", "-testdir", "/w/tests"]);
  assert.strictEqual(t.name, "app");
  assert.strictEqual(t.cwd, "/w");
});

test("workspace: readWorkspace through a stub engine", async () => {
  const calls = [];
  const request = async (m, p) => {
    calls.push([m, p]);
    return {
      name: "W", root: "/w", sources: ["/w/src"],
      searchPath: [{ kind: "folder", name: "src", key: "src", path: "/w/src", missing: false, neededBy: null },
        { kind: "library", name: "Gone", key: "lib:Gone", path: "/h/lib/Gone", missing: true, neededBy: "W" }],
      programs: [{ name: "app", main: "/w/src/app", cwd: "/w/src", clmArgs: ["-P", "/w/src", "app", "-o", "app"],
        clmTestArgs: ["-P", "/w/src", "-testdir", "/w/tests", "app", "-o", "app"], output: "/w/src/app",
        runArgs: ["-x"], runEnv: { A: "1" }, runDir: "/w/run", testDir: "/w/tests", buildsLibrary: false }],
      warnings: ["line 3: unknown key"],
    };
  };
  const m = await ws.readWorkspace(request, new Set([ws.REQ_WORKSPACE]), "/w/W.clyde", true, "/h");
  assert.strictEqual(calls[0][0], "clyde/workspaceFile");
  assert.deepStrictEqual(calls[0][1], { path: "/w/W.clyde", debug: true, cleanHome: "/h" });
  const p = m.programs[0];
  assert.deepStrictEqual(p.sources, ["/w/src"]); // the search path, without what is missing
  assert.deepStrictEqual(p.runEnv, { A: "1" });
  assert.strictEqual(p.runDir, "/w/run");
  assert.strictEqual(p.cwd, "/w/src");
  assert.deepStrictEqual(m.warnings, ["line 3: unknown key"]);
  // tests use the engine's own test arguments (they have -testdir)
  assert.deepStrictEqual(ws.buildArguments(p, "test", ["-v"]), ["-json", "-v", "-P", "/w/src", "-testdir", "/w/tests", "app", "-o", "app"]);
  assert.deepStrictEqual(ws.buildArguments(p, "build", []), ["-json", "-P", "/w/src", "app", "-o", "app"]);
  await assert.rejects(ws.readWorkspace(request, new Set(), "/w/W.clyde", false), /no Clyde engine/);
});

test("workspace: engine module tree nodes", () => {
  const n = ws.engineNode({ kind: "folder", title: "src", path: "/w/src", missing: false, neededBy: null, module: null, id: "/0:src",
    children: [{ kind: "module", title: "Map", path: null, missing: false, neededBy: null, id: "/0:src/1:Map",
      module: { name: "Data.Map", icl: "/w/src/Data/Map.icl", dcl: "/w/src/Data/Map.dcl", library: false, overriddenBy: null }, children: [] }] });
  assert.strictEqual(n.label, "src");
  assert.strictEqual(n.children[0].label, "Map");
  assert.strictEqual(n.children[0].path, "/w/src/Data/Map.icl");
  assert.strictEqual(n.children[0].kind, "module");
});

test("workspace: Modules tree without the engine", async () => {
  const dir = path.join(tmp, "mods");
  fs.mkdirSync(path.join(dir, "Data"), { recursive: true });
  fs.mkdirSync(path.join(dir, "Clean System Files"), { recursive: true });
  for (const f of ["main.icl", "util.icl", "util.dcl", "Data/Map.icl", "Data/Map.dcl", "Clean System Files/x.icl"]) fs.writeFileSync(path.join(dir, f), "");
  const t = await ws.moduleTree(null, new Set(), null, [dir]);
  assert.strictEqual(t.length, 1);
  assert.deepStrictEqual(t[0].children.map((c) => c.label), ["Data", "main", "util"]);
  assert.strictEqual(t[0].children[0].children[0].label, "Map");
  assert.ok(t[0].children[2].path.endsWith("util.icl"));
});

// ---------------------------------------------------------------- grammar
test("grammar: test/sample.icl tokens (with ABC in code blocks)", async () => {
  let tm, onig;
  try { tm = require("vscode-textmate"); onig = require("vscode-oniguruma"); } catch (_) { console.log("     (vscode-textmate not installed: npm install)"); return; }
  const wasm = fs.readFileSync(path.join(path.dirname(require.resolve("vscode-oniguruma")), "onig.wasm")).buffer;
  await onig.loadWASM(wasm);
  const registry = new tm.Registry({
    onigLib: Promise.resolve({ createOnigScanner: (s) => new onig.OnigScanner(s), createOnigString: (s) => new onig.OnigString(s) }),
    // IDE-264: code {...} blocks include the ABC grammar's body
    loadGrammar: async (scope) => {
      const file = { "source.clean": "clean.tmLanguage.json", "source.abc": "abc.tmLanguage.json" }[scope];
      return file ? tm.parseRawGrammar(fs.readFileSync(path.join(__dirname, "..", "syntaxes", file), "utf8"), file) : null;
    },
  });
  const g = await registry.loadGrammar("source.clean");
  const text = fs.readFileSync(path.join(__dirname, "sample.icl"), "utf8").split("\n");
  let rule = tm.INITIAL;
  const scopes = new Map(); // "line:token" -> last scope
  text.forEach((line, i) => {
    const r = g.tokenizeLine(line, rule);
    for (const t of r.tokens) {
      const s = line.slice(t.startIndex, t.endIndex).trim();
      if (s) scopes.set(`${i + 1}:${s}`, t.scopes[t.scopes.length - 1]);
    }
    rule = r.ruleStack;
  });
  const expect = JSON.parse(fs.readFileSync(path.join(__dirname, "sample.expected.json"), "utf8"));
  const bad = [];
  for (const [k, v] of Object.entries(expect)) if (scopes.get(k) !== v) bad.push(`${k}: ${scopes.get(k)} (expected ${v})`);
  assert.deepStrictEqual(bad, []);
});

// IDE-264: an .abc file: directives and labels at column 0, instructions (cg's names), comments
test("grammar: an .abc file", async () => {
  let tm, onig;
  try { tm = require("vscode-textmate"); onig = require("vscode-oniguruma"); } catch (_) { console.log("     (vscode-textmate not installed: npm install)"); return; }
  await onig.loadWASM(fs.readFileSync(path.join(path.dirname(require.resolve("vscode-oniguruma")), "onig.wasm")).buffer);
  const registry = new tm.Registry({
    onigLib: Promise.resolve({ createOnigScanner: (s) => new onig.OnigScanner(s), createOnigString: (s) => new onig.OnigString(s) }),
    loadGrammar: async () => tm.parseRawGrammar(fs.readFileSync(path.join(__dirname, "..", "syntaxes", "abc.tmLanguage.json"), "utf8"), "abc.tmLanguage.json"),
  });
  const g = await registry.loadGrammar("source.abc");
  const lines = [".comp 920 010", ".start __Sample_Start", "| a comment", "e_StdBool_s||;", "\tpushI -1", "\tjmp_false else.1", "\tbogus 1", "\t.d 1 0"];
  const got = [];
  let rule = tm.INITIAL;
  for (const line of lines) {
    const r = g.tokenizeLine(line, rule);
    for (const t of r.tokens) {
      const s = line.slice(t.startIndex, t.endIndex).trim();
      if (s) got.push(`${s} ${t.scopes[t.scopes.length - 1]}`);
    }
    rule = r.ruleStack;
  }
  assert.deepStrictEqual(got, [".comp keyword.control.directive.abc", "920 constant.numeric.abc", "010 constant.numeric.abc",
    ".start keyword.control.directive.abc", "__Sample_Start variable.other.symbol.abc", "| a comment comment.line.abc",
    "e_StdBool_s||; entity.name.label.abc", "pushI keyword.other.instruction.abc", "-1 constant.numeric.abc",
    "jmp_false keyword.other.instruction.abc", "else.1 variable.other.symbol.abc", "bogus invalid.illegal.instruction.abc",
    "1 constant.numeric.abc", ".d keyword.control.directive.abc", "1 constant.numeric.abc", "0 constant.numeric.abc"]);
});

// ---------------------------------------------------------------- real build
test("runner: a real build through clyde or clm", async () => {
  const loc = install.locate({ clyde: process.env.CLYDE || "" }, process.env);
  const b = install.builder(loc);
  if (!b) { console.log("     (no clyde or clm: skipped)"); return; }
  const dir = path.join(tmp, "build");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "good.icl"), "module good\nimport StdEnv\nStart = sum [1..10]\n");
  fs.writeFileSync(path.join(dir, "bad.icl"), "module bad\nimport StdEnv\n\nStart :: Int\nStart = 1 + True\n");
  const run = (m) => runBuild(b.command, ws.buildArguments(ws.folderProgram(path.join(dir, m + ".icl"), [dir], ["-nt"], false), "build", []), { cwd: dir }).promise;
  const good = await run("good");
  assert.strictEqual(good.status, 0, good.error || "");
  assert.ok(fs.existsSync(path.join(dir, "good" + install.exe)));
  const bad = await run("bad");
  assert.strictEqual(bad.status, 1);
  const ds = bad.diagnostics.get(fs.realpathSync(path.join(dir, "bad.icl"))) || bad.diagnostics.get(path.join(dir, "bad.icl"));
  assert.ok(ds && ds.length, `no diagnostic for bad.icl: ${[...bad.diagnostics.keys()]}`);
  assert.strictEqual(ds[0].line, 5);
  console.log(`     (${b.command}, clm ${good.version && good.version.clm} api ${good.version && good.version.api})`);
});

// A real clyde-lsp with the engine (CLYDE_LSP; its fixtures in ENGINE_TESTS,
// the LanguageServer/tests/engine folder of the same checkout).
function lspClient(command) {
  const { spawn } = require("child_process");
  const proc = spawn(command, [], { stdio: ["pipe", "pipe", "ignore"] });
  let buf = Buffer.alloc(0), id = 0;
  const waiting = new Map();
  proc.stdout.on("data", (d) => {
    buf = Buffer.concat([buf, d]);
    for (;;) {
      const h = buf.indexOf("\r\n\r\n");
      if (h < 0) return;
      const len = Number(/Content-Length: *(\d+)/i.exec(buf.slice(0, h).toString())[1]);
      if (buf.length < h + 4 + len) return;
      const msg = JSON.parse(buf.slice(h + 4, h + 4 + len).toString());
      buf = buf.slice(h + 4 + len);
      const w = waiting.get(msg.id);
      if (w && !msg.method) { waiting.delete(msg.id); msg.error ? w.reject(new Error(msg.error.message)) : w.resolve(msg.result); }
    }
  });
  const send = (o) => { const t = JSON.stringify(o); proc.stdin.write(`Content-Length: ${Buffer.byteLength(t)}\r\n\r\n${t}`); };
  const request = (method, params) => new Promise((resolve, reject) => { const i = ++id; waiting.set(i, { resolve, reject }); send({ jsonrpc: "2.0", id: i, method, params }); });
  const close = async () => { try { await request("shutdown", null); send({ jsonrpc: "2.0", method: "exit" }); } catch (_) { proc.kill(); } };
  return { request, close };
}

test("engine: workspace, module tree and tests through a real clyde-lsp", async () => {
  const lsp = process.env.CLYDE_LSP, fixtures = process.env.ENGINE_TESTS;
  if (!lsp || !fixtures) { console.log("     (no CLYDE_LSP and ENGINE_TESTS: skipped)"); return; }
  const c = lspClient(lsp);
  try {
    const init = await c.request("initialize", { processId: process.pid, rootUri: null, capabilities: {} });
    const requests = ws.engineRequests(init);
    for (const r of [ws.REQ_WORKSPACE, ws.REQ_MODULE_TREE, ws.REQ_TESTS]) assert.ok(requests.has(r), `the server has no ${r}`);
    const file = path.join(fixtures, "ws", "ws.clyde"), home = path.join(fixtures, "home");
    const m = await ws.readWorkspace(c.request, requests, file, true, home);
    assert.strictEqual(m.name, "engine test");
    const hello = m.programs.find((p) => p.name === "hello");
    assert.ok(hello, m.programs.map((p) => p.name).join());
    assert.strictEqual(hello.clmArgs[0], "-g");
    assert.deepStrictEqual(hello.runArgs, ["-x", "a b"]);
    assert.strictEqual(hello.runEnv.B, "two words");
    assert.ok(hello.runDir.endsWith(path.join("app", "run")));
    assert.ok(ws.buildArguments(hello, "test", []).includes("-testdir"));
    assert.ok(hello.sources.some((s) => s.endsWith(path.join("ws", "src"))));
    const tree = await ws.moduleTree(c.request, requests, file, [], home);
    const mods = [];
    const walk = (n) => { if (n.kind === "module") mods.push(n); n.children.forEach(walk); };
    tree.forEach(walk);
    assert.ok(mods.length > 1, "no modules in the tree");
    assert.ok(mods.every((n) => n.path === null || fs.existsSync(n.path)), "a module path that doesn't exist");
    assert.ok(mods.some((n) => n.path && n.path.endsWith("Map.icl")));
    const tdir = path.join(tmp, "tests");
    fs.mkdirSync(tdir, { recursive: true });
    fs.writeFileSync(path.join(tdir, "t_one.icl"), "module t_one\nimport StdEnv\nStart = 1\n");
    const listed = await ws.listTests(c.request, requests, tdir);
    assert.ok(Array.isArray(listed));
    console.log(`     (${mods.length} modules, ${listed.length} test(s) listed: ${listed.map((t) => `${t.name} ${t.kind}`).join(", ")})`);
  } finally {
    await c.close();
  }
});

(async () => {
  for (const f of pending) await f();
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(failed ? `FAIL ${failed} of ${passed + failed}` : `PASS ${passed}`);
  process.exit(failed ? 1 : 0);
})();
