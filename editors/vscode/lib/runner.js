// Runs one build (or test run) through clyde (or clm) with -json and feeds
// its lines to a BuildLog. No VS Code here.
"use strict";

const cp = require("child_process");
const { BuildLog, LineSplitter } = require("./events");

// command: the builder; args: from buildArguments; options: {cwd, env,
// onText(line), onStderr(text)}. Returns {promise, kill}; the promise
// resolves to the BuildLog (log.status null when the build didn't say,
// log.exitCode the process's code).
function runBuild(command, args, options) {
  const log = new BuildLog();
  const o = options || {};
  let child;
  const promise = new Promise((resolve) => {
    try {
      child = cp.spawn(command, args, { cwd: o.cwd, env: o.env || process.env, windowsHide: true });
    } catch (e) {
      log.error = String(e && e.message ? e.message : e);
      resolve(log);
      return;
    }
    const out = new LineSplitter((line) => {
      const text = log.feed(line);
      if (text && o.onText) o.onText(text);
    });
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (c) => out.push(c));
    child.stderr.on("data", (c) => { if (o.onStderr) o.onStderr(c); });
    child.on("error", (e) => { log.error = String(e.message || e); });
    child.on("close", (code) => {
      out.end();
      log.exitCode = code;
      if (log.status === null && code !== 0 && !log.error) log.error = `${command} exited with ${code}`;
      resolve(log);
    });
  });
  return { promise, kill: () => { if (child) child.kill(); } };
}

module.exports = { runBuild };
