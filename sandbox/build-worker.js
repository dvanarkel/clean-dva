// build-worker.js: the sandbox's compiler worker (BACKLOG XC-26). Loads cocl, the bytecode tools
// and the library packs listed in assets/manifest.json once, then builds programs on request. The
// files of the compiled mode (XC-28: cg.wasm and the object packs, "mode": "compiled") are loaded
// with the first compiled build.
//   in:  {type: 'build', id, sources: {name: text}, main, compiled, heap, stack, basic}
//   out: {type: 'progress', text, done, total} {type: 'ready', ms} {type: 'error', text}
//        {type: 'built', id, ok, log, pbc or wasm, times, stage, module}
import { Toolchain } from './toolchain.js';
import { gunzip } from './pack.js';

let toolchain = null;
const RETRIES = 3;
const pending = [];

async function fetchBytes(url, onBytes) {
	const r = await fetch(url);
	if (!r.ok) throw new Error(`${url}: ${r.status}`);
	const reader = r.body.getReader(), parts = [];
	let n = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		parts.push(value); n += value.length; onBytes(value.length);
	}
	const b = new Uint8Array(n);
	let o = 0;
	for (const p of parts) { b.set(p, o); o += p.length; }
	return b;
}

let manifest = null, compiledLoading = null;

// the manifest's files of one mode ('' the interpreted mode's): tools to modules, packs in order
async function loadFiles(mode, text) {
	const files = manifest.files.filter(f => (f.mode || '') === mode);
	const total = files.reduce((n, f) => n + f.size, 0);
	let done = 0;
	const progress = n => { done += n; postMessage({ type: 'progress', text, done, total }); };
	const get = async f => {
		const b = await fetchBytes(`assets/${f.name}?v=${manifest.version}`, progress);
		return f.name.endsWith('.gz') ? gunzip(b) : b;
	};
	const modules = {}, packs = [];
	await Promise.all(files.map(async f => {
		if (f.kind === 'tool') modules[f.tool] = await WebAssembly.compile(await get(f));
		else if (f.kind === 'pack') packs.push([f.order || 0, await get(f)]);
	}));
	packs.sort((a, b) => a[0] - b[0]);
	return { modules, packs: packs.map(p => p[1]), total };
}

async function load() {
	const t0 = performance.now();
	manifest = await (await fetch('assets/manifest.json')).json();
	const { modules, packs, total } = await loadFiles('', 'Loading the compiler');
	toolchain = new Toolchain(modules, packs);
	const compiledBytes = manifest.files.filter(f => f.mode === 'compiled').reduce((n, f) => n + f.size, 0);
	postMessage({ type: 'ready', ms: Math.round(performance.now() - t0), bytes: total, compiledBytes });
}

function loadCompiled() {
	if (!compiledLoading) compiledLoading = (async () => {
		const t0 = performance.now();
		const { modules, packs } = await loadFiles('compiled', 'Loading the compiled mode');
		Object.assign(toolchain.modules, modules);
		for (const p of packs) toolchain.addPack(p);
		if (!toolchain.canCompile) throw new Error('this site has no compiled mode');
		postMessage({ type: 'compiled-ready', ms: Math.round(performance.now() - t0) });
	})();
	return compiledLoading;
}

async function build(msg) {
	try {
		if (msg.compiled) {
			try { await loadCompiled(); }
			catch (e) { compiledLoading = null; throw new Error('Could not load the compiled mode: ' + (e && e.message || e)); }
		}
		// Safari (JavaScriptCore) sometimes runs out of wasm stack in cocl, and the same build passes
		// a moment later (its frames depend on the JIT tier the function has reached): a build that
		// ran out of stack is tried again, up to RETRIES times. XC-36: cocl's demand pass (CC-79, on
		// by default) can take twice the stack of the rest (nsieve: 180 KB in node's Liftoff, 102 KB
		// with -nsad), more than Safari has, so every second try of a cocl that ran out of stack is
		// without it (cocl -nsad: the older strictness analysis alone; the log says so)
		let r, tries = 0, nsad = false;
		for (;;) {
			const opts = msg.compiled ? { compiled: true, heap: msg.heap, stack: msg.stack } : {};
			if (msg.basic) opts.basic = true;	// XC-37: clm -b
			if (nsad) opts.coclOptions = ['-nsad'];
			try { r = await toolchain.build(msg.sources, msg.main, opts); break; }
			catch (e) {
				if (!(e instanceof RangeError) || ++tries > RETRIES) throw e;
				nsad = e.tool === 'cocl' && !nsad;
				console.warn(`build: ${e.tool || 'a tool'} ran out of stack, trying again (${tries} of ${RETRIES})${nsad ? ' with cocl -nsad' : ''}`);
			}
		}
		if (nsad) r.log = ['cocl ran out of stack with its demand analysis, so this build used cocl -nsad', ...(r.log || [])];
		r.tries = tries + 1;
		const out = r.pbc || r.wasm;
		postMessage({ type: 'built', id: msg.id, ...r }, out ? [out.buffer] : []);
	} catch (e) {
		// a RangeError here is the wasm call stack: the compiler recursed too deep
		const text = e instanceof RangeError ? `The compiler ran out of stack${e.tool ? ' in ' + e.tool : ''}, ${RETRIES + 1} times (${e.message})` : String(e && e.stack || e);
		postMessage({ type: 'built', id: msg.id, ok: false, log: [text], times: {}, stage: 'crash' });
	}
}

onmessage = e => {
	if (e.data.type === 'build') {
		if (toolchain) build(e.data); else pending.push(e.data);
	}
};
load().then(async () => { for (const m of pending.splice(0)) await build(m); })
	.catch(e => postMessage({ type: 'error', text: String(e && e.message || e) }));
