// clm's JSON events (clm_claude PROTOCOL.md, `clm -json`, the same through the
// clyde command): one object per line. This module has no VS Code in it, so
// test/run.js checks it with plain node.
"use strict";

// One build's (or test run's) state, fed line by line.
class BuildLog {
  constructor() {
    this.diagnostics = new Map(); // absolute file -> [{line, severity, message, category, context, tool}]
    this.status = null;            // build_finished's status
    this.version = null;           // the version event (clm, api)
    this.tests = [];               // {name, file, verdict (running, pass, skip, fail), status, log, line}
    this.failed = [];
    this.lines = 0;
  }

  // One line of clyde's stdout: the text to show for it ("" for none).
  // A line that isn't JSON is shown as it is (a tool's own output).
  feed(line) {
    this.lines++;
    const t = line.trim();
    if (!t.startsWith("{")) return line;
    let e;
    try { e = JSON.parse(t); } catch (_) { return line; }
    return this.event(e);
  }

  event(e) {
    switch (e.event) {
      case "version":
        this.version = e;
        return "";
      case "diagnostic": {
        const d = {
          line: typeof e.line === "number" ? e.line : null,
          severity: e.severity || "error",
          message: (e.message || e.text || "").trim(),
          category: e.category || "",
          context: e.context || "",
          tool: e.tool || "",
          module: e.module || "",
          library: !!e.library,
          kept: !!e.kept,
        };
        const file = e.source_file || "";
        if (file) {
          if (!this.diagnostics.has(file)) this.diagnostics.set(file, []);
          this.diagnostics.get(file).push(d);
        }
        return diagnosticText(file, d);
      }
      // a test's name is its module (or executable), file its path at the
      // start and its log at the finish (clm -testdir)
      case "test_started":
        this.tests.push({ name: e.module || "", file: e.file || "", verdict: "running", status: null, log: null, line: "" });
        return e.text !== undefined ? e.text : `test ${e.module || ""}`;
      case "test_finished": {
        const name = e.module || "";
        let t = this.tests.find((x) => x.name === name && x.verdict === "running");
        if (!t) { t = { name, file: "" }; this.tests.push(t); }
        t.verdict = e.verdict || (e.status === 0 ? "pass" : "fail");
        t.status = typeof e.status === "number" ? e.status : null;
        t.log = e.file || null;
        t.line = e.text || "";
        return e.text !== undefined ? e.text : `${t.verdict} ${name}`;
      }
      case "test_summary":
        return e.text !== undefined ? e.text : "";
      case "summary":
        if (Array.isArray(e.failed)) this.failed = e.failed;
        return e.text !== undefined ? e.text : "";
      case "build_finished":
        this.status = e.status;
        return "";
      default:
        // module_started, link_started, ... carry their own text
        return typeof e.text === "string" ? e.text : "";
    }
  }
}

function diagnosticText(file, d) {
  const where = file ? (d.line ? `${file}:${d.line}: ` : `${file}: `) : "";
  const what = d.category && !d.message.startsWith(d.category) ? `${d.category}: ` : "";
  const ctx = d.context ? ` [${d.context}]` : "";
  return `${where}${d.severity}: ${what}${firstLine(d.message)}${ctx}`;
}

function firstLine(s) {
  const i = s.indexOf("\n");
  return i < 0 ? s : s.slice(0, i) + " ...";
}

// Splits a stream of chunks into lines; calls onLine for each complete line.
class LineSplitter {
  constructor(onLine) { this.rest = ""; this.onLine = onLine; }
  push(chunk) {
    this.rest += chunk;
    let i;
    while ((i = this.rest.indexOf("\n")) >= 0) {
      const line = this.rest.slice(0, i).replace(/\r$/, "");
      this.rest = this.rest.slice(i + 1);
      this.onLine(line);
    }
  }
  end() {
    if (this.rest !== "") { const l = this.rest.replace(/\r$/, ""); this.rest = ""; this.onLine(l); }
  }
}

module.exports = { BuildLog, LineSplitter, diagnosticText };
