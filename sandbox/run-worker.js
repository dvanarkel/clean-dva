// run-worker.js: runs one program in the wasm abc-interpreter (BACKLOG XC-26); the page
// terminates the worker to stop it. Output goes out in batches as the program runs.
//   in:  {pbc, heap, stack, stdin, basic} or {wasm, stdin} (the compiled mode, XC-28: a wasm32-wasi program)
//   out: {type: 'out', fd, text} ... {type: 'done', ok, code, error, stackOverflow, ms, files: [[name, bytes]]}
import { ABCInterpreter } from './abc-interpreter.mjs';
import { runProgram, runCompiled } from './runner.js';
import { MemFS } from './wasi.js';

const LIMIT = 4 << 20;	// bytes of output passed on; after that only a note
let buf = { 1: '', 2: '' }, last = 0, sent = 0, cut = false;
function flush() {
	for (const fd of [1, 2]) if (buf[fd]) { postMessage({ type: 'out', fd, text: buf[fd] }); buf[fd] = ''; }
	last = performance.now();
}
function write(fd, s) {
	if (cut) return;
	if (sent + s.length > LIMIT) { s = s.slice(0, LIMIT - sent); cut = true; }
	buf[fd] += s; sent += s.length;
	if (buf[1].length + buf[2].length > 16384 || performance.now() - last > 50) flush();
	if (cut) { flush(); postMessage({ type: 'out', fd: 2, text: '\n[more output was dropped]\n' }); }
}

onmessage = async e => {
	const { pbc, wasm, heap, stack, stdin, basic } = e.data;
	const fs = new MemFS();
	let r, t0;
	if (wasm) {
		const module = await WebAssembly.compile(wasm);
		t0 = performance.now();
		last = t0;
		r = await runCompiled(module, { stdin, write, fs });
	} else {
		const files = {};
		for (const f of ['abc-interpreter.wasm', 'abc-interpreter-util.wasm'])
			files[f] = new Uint8Array(await (await fetch('assets/' + f)).arrayBuffer());
		t0 = performance.now();
		last = t0;
		r = await runProgram(ABCInterpreter, files, new Uint8Array(pbc), { heap, stack, stdin, write, fs, basic });
	}
	const ms = performance.now() - t0;
	flush();
	const out = fs.list('/files').map(n => [n, fs.read('/files/' + n)]);
	postMessage({ type: 'done', ok: r.ok, code: r.code || 0, error: r.error, stackOverflow: !!r.stackOverflow, ms, files: out });
};
