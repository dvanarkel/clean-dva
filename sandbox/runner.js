// runner.js: runs a prelinked bytecode program (.pbc) in the WebAssembly abc-interpreter (the
// target wasm32_bc's), with the console in callbacks and named files in a MemFS (BACKLOG XC-26).
//
//   const r = await runProgram(ABCInterpreter, files, pbc, { heap, stack, stdin, write, fs, basic });
//   files: {'abc-interpreter.wasm': bytes, 'abc-interpreter-util.wasm': bytes}; r: {ok, error, code}
//   (code 255 after abort or a range error, as native code: LIB-38)
// write(file, string): file 1 stdout, 2 stderr; strings are bytes (latin1), as the interpreter's.
// basic (XC-37): basic values only, as clm -b; a compiled program has it in its options object.
//
//   const r = await runCompiled(module, { stdin, write, fs });   (XC-28, the compiled mode)
//   module: a WASI command module (WebAssembly.Module) from Toolchain.build's compiled mode; it sees
//   fs's /files as its folder. r: {ok, error, code}: ok unless it trapped (code is the exit code)

import { MemFS, makeWasi, WasiExit } from './wasi.js';

// node's fs functions abc-interpreter.js uses for named files (opts.fs), on a MemFS
function memFs(m) {
	const open = new Map();
	let next = 3;
	const full = p => p.startsWith('/') ? p : '/files/' + p;
	return {
		readFileSync(p) {
			const b = m.read(full(p));
			if (b === null) throw new Error('ENOENT');
			return b;
		},
		openSync(p, mode) {
			p = full(p);
			if (mode === 'w' || !m.exists(p)) m.write(p, new Uint8Array(0));
			const fd = next++;
			open.set(fd, p);
			return fd;
		},
		fstatSync(fd) { return { size: m.read(open.get(fd)).length }; },
		closeSync(fd) { open.delete(fd); },
		writeSync(fd, bytes, off, len, pos) {
			const p = open.get(fd), old = m.read(p), at = pos === null ? old.length : pos;
			const n = new Uint8Array(Math.max(old.length, at + len));
			n.set(old); n.set(bytes.subarray(off, off + len), at);
			m.write(p, n);
			return len;
		},
	};
}

export async function runProgram(ABCInterpreter, files, pbc, opts) {
	const write = opts.write;
	let error = null, abc = null, startCsp = 0, code = 0;
	const fetchBytes = name => Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(Uint8Array.prototype.slice.call(name === 'program.pbc' ? pbc : files[name]).buffer) });
	let stdin = opts.stdin || '';
	try {
		abc = await ABCInterpreter.instantiate({
			bytecode_path: 'program.pbc',
			util_path: 'abc-interpreter-util.wasm',
			interpreter_path: 'abc-interpreter.wasm',
			fetch: fetchBytes,
			heap_size: opts.heap || 64 << 20,
			stack_size: opts.stack || 1 << 20,
			file_write: (f, s) => write(f, s),
			stdin_read: () => { const s = stdin; stdin = null; return s === '' ? null : s; },
			fs: opts.fs ? memFs(opts.fs) : null,
			basic_values_only: !!opts.basic,	// XC-37: clm -b (print_sc prints nothing)
			interpreter_imports: {
				illegal_instr: function (addr, instr) {
					error = 'illegal instruction ' + instr + ' (' + ABCInterpreter.instructions[instr] + ')' +
						(instr === 0 ? '; this can mean that the program ran out of stack' : '');
					throw new Error(error);
				},
				out_of_memory: function () { error = 'Heap full.'; throw new Error(error); },
				// LIB-38: a halt above the bottom frame is abort (or a range error); the program's
				// own end halts at the bottom frame
				halt: function () { if (abc.interpreter.instance.exports.get_csp() !== startCsp) code = 255; },
				putchar: c => write(1, String.fromCharCode(c)),
				print_int: (high, low) => write(1, String(BigInt.asIntN(64, (BigInt(high) << 32n) | BigInt(low >>> 0)))),
				print_bool: v => write(1, v == 0 ? 'False' : 'True'),
				print_char: c => write(1, "'" + String.fromCharCode(c) + "'"),
				print_real: r => write(1, ABCInterpreter.format_real(r)),
			},
		});
		if (!abc.start) throw new Error('the program has no Start');
		abc.interpreter.instance.exports.set_pc(abc.start);
		startCsp = abc.interpreter.instance.exports.get_csp();
		// XC-40: again while interpret returns 2 (the end of a slice: later slices run V8's
		// optimised code; abc-interpreter's interpretergen-wasm/target.icl)
		while (abc.interpreter.instance.exports.interpret() == 2);
		return { ok: true, code };
	} catch (e) {
		return { ok: false, error: error || String(e && e.message || e) };
	}
}

// a compiled program (wasm32_wasi, XC-28). Plain compiled Clean code recurses on the wasm call
// stack, which a browser worker keeps small (about 1 MB in Chromium): deep recursion ends in a
// RangeError. The sandbox compiles in deep mode (XC-33), which doesn't: its stacks are the A and B
// stacks (the Stack setting), and running out of them is the runtime's "Stack overflow." error.
export async function runCompiled(module, opts) {
	const fs = opts.fs || new MemFS();
	fs.mkdirs('/files');
	const w = makeWasi(fs, { args: ['program'], stdin: opts.stdin || '', root: '/files',
		stdout: s => opts.write(1, s), stderr: s => opts.write(2, s) });
	let code = 0;
	try {
		const instance = await WebAssembly.instantiate(module, w.imports(module));
		w.setMemory(instance.exports.memory);
		instance.exports._start();
	} catch (e) {
		w.flush();
		if (e instanceof WasiExit) code = e.code;
		else if (e instanceof RangeError && /call stack/i.test(e.message))
			return { ok: false, code: -1, stackOverflow: true, error: 'Stack overflow: the program recursed deeper than the browser allows compiled code' };
		else return { ok: false, code: -1, error: String(e && e.message || e) };
	}
	w.flush();
	return { ok: true, code };	// a Clean run-time error: its message on stderr, exit code 1
}
