// toolchain.js: the sandbox's make (BACKLOG XC-26): Clean modules to prelinked bytecode for the
// wasm abc-interpreter, all in memory, with cocl, bcgen, bclink, bcstrip and bcprelink as WASI
// command modules (web/wasi.js). As clm -target wasm32_bc: each module's .abc to .obc (bcgen), the
// program's modules and _system linked (bclink), stripped from the start (bcstrip -s) and prelinked
// (bcprelink) into the .pbc the interpreter runs.
//
//   const tc = new Toolchain(modules, libs);   // modules: {cocl, bcgen, bclink, bcstrip, bcprelink}: WebAssembly.Module
//   const r = await tc.build({'Main.icl': text, ...}, 'Main');  // {ok, log, pbc, times, modules}
//
// A library (a pack, web/pack.js) puts LIB/*.dcl and LIB/bc/*.obc in the file system, meta.modules
// {name: [modules it depends on]} and meta.dir LIB; the user's files are in /src.

import { MemFS, runWasi } from './wasi.js';
import { readPack } from './pack.js';
import { link, dataObject } from './wasmld.js';

// -noltr: lazy tuple recursion (CC-74, on by default since 2026-12-08) emits fillcp, which the
// interpreter's bcgen doesn't know; the sandbox compiles without it (both modes, so they agree)
export const COCL_OPTIONS = ['-dynamics', '-fusion', '-wmt', '-noltr'];

export class Toolchain {
	constructor(modules, packs = []) {
		this.modules = modules;
		this.fs = new MemFS();
		this.libs = [];	// {dir, modules}
		this.objLibs = [];	// {dir, objects}: the compiled mode's library objects (XC-28)
		this.runtime = null;	// {crt1, archives}: the compiled mode's runtime pack
		for (const p of packs) this.addPack(p);
	}
	addPack(bytes) {
		const { meta, files } = readPack(bytes);
		for (const [path, b] of files) this.fs.write(path, b);
		if (meta.objects) this.objLibs.push(meta);
		else if (meta.runtime) this.runtime = meta.runtime;
		else this.libs.push(meta);
	}
	// the compiled mode's objects and runtime are those of deep mode (XC-33: cg -deep) or plain
	// ones, all the same kind
	get canCompile() {
		return !!(this.runtime && this.modules.cg && this.objLibs.length && this.objLibs.every(l => !!l.deep === !!this.runtime.deep));
	}
	libModule(name) {
		for (const l of this.libs) if (l.modules[name]) return { dir: l.dir, depends: l.modules[name] };
		return null;
	}
	async run(tool, args, fs, log) {
		let out = '';
		let r;
		try { r = await runWasi(this.modules[tool], fs, { args: [tool, ...args], stdout: s => out += s, stderr: s => out += s }); }
		catch (e) { if (e instanceof RangeError) e.tool = tool; throw e; }	// the wasm call stack: which tool
		if (out) log.push(out.replace(/\n$/, ''));
		return r;
	}
	// sources: {file name: text}; main: the main module's name. options.compiled (XC-28): a
	// wasm32-wasi command module (wasm) made by cg.wasm and wasmld, instead of bytecode (pbc);
	// options.heap and options.stack (bytes) go in its options object as clm's -h and -s.
	// With the packs of deep mode (XC-33, the sandbox's) cg gets -deep: calls don't nest on the
	// wasm call stack, so recursion is limited by the A and B stacks (options.stack), as natively.
	// options.basic (XC-37): basic values only, as clm -b (the result's Ints, Reals, Chars, Bools
	// and Strings without constructors, brackets, commas or quotes): the compiled runtime's flag 1.
	// Interpreted it is an option of the run instead (runProgram's basic: the interpreter's
	// print_sc and print_symbol_sc look at it), so the bytecode is the same either way.
	async build(sources, main, options = {}) {
		const fs = this.fs.clone(), log = [], times = {};
		const timed = async (k, f) => { const t = performance.now(); const r = await f(); times[k] = (times[k] || 0) + performance.now() - t; return r; };
		for (const [name, text] of Object.entries(sources)) fs.write('/src/' + name, text);
		const user = Object.keys(sources).filter(n => n.endsWith('.icl')).map(n => n.slice(0, -4));
		if (!user.includes(main)) return { ok: false, log: [`no ${main}.icl`], times };
		const path = ['/src', ...this.libs.map(l => l.dir)].join(':');
		// the main module first, so that an error in it shows first
		const order = [main, ...user.filter(m => m !== main)];
		const depends = new Set();
		for (const m of order) {
			const abc = `/build/${m}.abc`;
			fs.mkdirs('/build');
			const r = await timed('cocl', () => this.run('cocl', ['-P', path, ...COCL_OPTIONS, ...(options.coclOptions || []), '-o', abc, m], fs, log));
			const text = r.code === 0 ? fs.text(abc) : null;
			if (text === null) return { ok: false, log, times, stage: 'compile', module: m };
			for (const d of text.matchAll(/^\.depend "([^"]+)"/gm)) depends.add(d[1]);
		}
		// Start :: *World -> *World: evaluated, not printed (clm -nr), as programs that use the
		// world don't print their World (cocl passes it as the Int 65536). A Start with an
		// argument (buildI 65536 before jmp _driver) is that only if its type says so (XC-34:
		// Start w = "hi" prints hi, as natively; *World -> (Int,*World) prints the tuple, as clm).
		const mainAbc = fs.text(`/build/${main}.abc`), start = `\n__${main}_Start\n\tbuildI 65536\n`;
		const jmp = '.d 1 0\n\tjmp _driver\n', i = mainAbc.indexOf(start), j = i < 0 ? -1 : mainAbc.indexOf(jmp, i);
		// (compiled, the runtime's flag 16 does it: clm -nr)
		const noResult = j >= 0 && options.printWorld !== true && await timed('cocl', () => this.startGivesWorld(fs, path, main, options));
		if (options.compiled) return this.compiled(fs, order, depends, { ...options, noResult }, log, times, timed);
		if (noResult)
			fs.write(`/build/${main}.abc`, mainAbc.slice(0, j) + '\tjsr_eval 0\n.o 1 0\n\tpop_a 1\n\thalt\n' + mainAbc.slice(j + jmp.length));
		const obcs = [];
		for (const m of order) {
			const r = await timed('bcgen', () => this.run('bcgen', [`/build/${m}.abc`, '-o', `/build/${m}.obc`], fs, log));
			if (r.code !== 0) return { ok: false, log, times, stage: 'bcgen', module: m };
			obcs.push(`/build/${m}.obc`);
		}
		// the library modules: their own depends too (a module's .depend lists all it imports)
		const libs = [], seen = new Set(order);
		const want = [...depends, '_system'];
		while (want.length) {
			const m = want.shift();
			if (seen.has(m)) continue;
			seen.add(m);
			const l = this.libModule(m);
			if (!l) { log.push(`Can't find the bytecode of library module ${m}`); return { ok: false, log, times, stage: 'link' }; }
			libs.push(`${l.dir}/bc/${m}.obc`);
			want.push(...l.depends);
		}
		let r = await timed('bclink', () => this.run('bclink', [...obcs, ...libs, '-o', '/build/program.lbc'], fs, log));
		if (r.code !== 0) return { ok: false, log, times, stage: 'link' };
		r = await timed('bcstrip', () => this.run('bcstrip', ['-s', '/build/program.lbc', '-o', '/build/program.bc'], fs, log));
		if (r.code !== 0) return { ok: false, log, times, stage: 'strip' };
		r = await timed('bcprelink', () => this.run('bcprelink', ['/build/program.bc', '-o', '/build/program.pbc'], fs, log));
		if (r.code !== 0) return { ok: false, log, times, stage: 'prelink' };
		return { ok: true, log, times, pbc: fs.read('/build/program.pbc'), modules: order.length + libs.length };
	}

	// XC-34: is the main module's Start :: ... -> World? cocl -lat lists the types of all its
	// functions on stderr, among warnings, so it runs a second time (some 30 ms) apart from the
	// build, for a Start with an argument only; its .abc goes nowhere and its output in no log
	async startGivesWorld(fs, path, main, options) {
		let out = '';
		const f = fs.clone();
		f.mkdirs('/xc34');
		await runWasi(this.modules.cocl, f, { args: ['cocl', '-P', path, ...COCL_OPTIONS, ...(options.coclOptions || []), '-lat', '-o', `/xc34/${main}.abc`, main], stdout: s => out += s, stderr: s => out += s });
		return startResultIsWorld(out);
	}

	// the compiled mode (XC-28): each module's object from cg.wasm (as clm's wasm32_wasi target),
	// the library objects the program needs, and the runtime, linked by wasmld (as lld)
	async compiled(fs, order, depends, options, log, times, timed) {
		if (!this.canCompile) return { ok: false, log: ['The compiled mode is not loaded'], times, stage: 'link' };
		const objs = [], deep = !!this.runtime.deep;
		for (const m of order) {
			const r = await timed('cg', () => this.run('cg', ['-ci', ...(deep ? ['-deep'] : []), `/build/${m}`, '-o', `/build/${m}.o`], fs, log));
			if (r.code !== 0 || !fs.exists(`/build/${m}.o`)) return { ok: false, log, times, stage: 'cg', module: m };
			objs.push({ name: m + '.o', bytes: fs.read(`/build/${m}.o`) });
		}
		const libs = [], seen = new Set(order), want = [...depends, '_system'];
		while (want.length) {
			const m = want.shift();
			if (seen.has(m)) continue;
			seen.add(m);
			const l = this.objLibs.find(l => l.objects[m]);
			if (!l) { log.push(`Can't find the object of library module ${m}`); return { ok: false, log, times, stage: 'link' }; }
			libs.push({ name: m + '.o', bytes: fs.read(`${l.dir}/o/${m}.o`) });
			want.push(...l.objects[m]);
		}
		const i64 = v => { const b = new Uint8Array(8); new DataView(b.buffer).setBigInt64(0, BigInt(v), true); return b; };
		const optionsObject = dataObject('.data.clean_options', [['heap_size', i64(options.heap || 64 << 20)],
			['ab_stack_size', i64(options.stack || 512 << 10)], ['flags', i64((options.noResult ? 16 : 0) | (options.basic ? 1 : 0))]]);
		const rt = this.runtime, file = p => ({ name: p.slice(p.lastIndexOf('/') + 1), bytes: fs.read(p) });
		const r = await timed('link', async () => link([file(rt.crt1), ...objs, { name: 'options.o', bytes: optionsObject }, ...libs, ...rt.archives.map(file)]));
		if (!r.ok) { log.push(...r.errors); return { ok: false, log, times, stage: 'link' }; }
		for (const w of r.warnings) log.push('wasmld: ' + w);
		return { ok: true, log, times, wasm: r.wasm, deep, modules: order.length + libs.length };
	}
}

// XC-34: from cocl -lat's output, whether the line Start :: ... gives a World (attributes, strictness
// and uniqueness marks aside: !*World -> *World, *World -> .World, u:World), not a tuple or a String
export function startResultIsWorld(types) {
	const m = types.match(/^Start :: (.*)$/m);
	if (!m) return false;
	let depth = 0, k = -1;
	const t = m[1];
	for (let n = 0; n < t.length; n++) {
		const c = t[n];
		if ('([{'.includes(c)) depth++;
		else if (')]}'.includes(c)) depth--;
		else if (depth === 0 && c === '-' && t[n + 1] === '>') k = n;
	}
	if (k < 0) return false;
	return t.slice(k + 2).replace(/\s|[!*.]|\b\w+:/g, '') === 'World';
}
