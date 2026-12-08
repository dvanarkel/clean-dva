// lsp-worker.js: the sandbox's language server worker (BACKLOG IDE-89). Loads clyde-lsp.wasm (the
// manifest's file with "mode": "lsp") and the .dcl files of the library packs, then answers the
// page with web/lsp.js: one replayed clyde-lsp session per request.
//   in:  {type: 'check', id, file, text}  {type: 'hover', id, file, text, line, character}
//   out: {type: 'ready', ms} {type: 'none'} (the site has no clyde-lsp)
//        {type: 'checked', id, diagnostics, ms} {type: 'hover', id, text, ms} {type: 'error', id, text}
import { MemFS } from './wasi.js';
import { readPack, gunzip } from './pack.js';
import { LanguageServer } from './lsp.js';

let server = null, loading = null;

async function get(manifest, f) {
	const r = await fetch(`assets/${f.name}?v=${manifest.version}`);
	if (!r.ok) throw new Error(`${f.name}: ${r.status}`);
	const b = new Uint8Array(await r.arrayBuffer());
	return f.name.endsWith('.gz') ? gunzip(b) : b;
}

async function load() {
	const t0 = performance.now();
	const manifest = await (await fetch('assets/manifest.json')).json();
	const tool = manifest.files.find(f => f.mode === 'lsp' && f.kind === 'tool');
	if (!tool) { postMessage({ type: 'none' }); return; }
	const packs = manifest.files.filter(f => !f.mode && f.kind === 'pack').sort((a, b) => (a.order || 0) - (b.order || 0));
	const [module, ...bytes] = await Promise.all([get(manifest, tool).then(b => WebAssembly.compile(b)), ...packs.map(f => get(manifest, f))]);
	const fs = new MemFS(), dirs = [];
	for (const b of bytes) {
		const { meta, files } = readPack(b);
		if (meta.dir && !meta.objects) dirs.push(meta.dir);
		for (const [p, data] of files) if (p.endsWith('.dcl')) fs.write(p, data);
	}
	// StdEnv first: clyde-lsp searches the folders in order
	dirs.sort((a, b) => (b.endsWith('/StdEnv') ? 1 : 0) - (a.endsWith('/StdEnv') ? 1 : 0));
	server = new LanguageServer(module, fs, dirs);
	postMessage({ type: 'ready', ms: Math.round(performance.now() - t0) });
}

// LSP hover contents (MarkupContent, MarkedString or an array of them) as plain text
function hoverText(h) {
	if (!h || !h.contents) return null;
	const one = c => typeof c === 'string' ? c : c.value || '';
	const t = (Array.isArray(h.contents) ? h.contents.map(one).join('\n\n') : one(h.contents))
		.replace(/^```\w*\n?|\n?```$/gm, '').trim();
	return t || null;
}

async function answer(msg) {
	try {
		if (msg.type === 'check') {
			const r = await server.session(msg.file, msg.text);
			postMessage({ type: 'checked', id: msg.id, diagnostics: r.diagnostics, ms: r.ms, ok: r.ok, log: r.log });
		} else if (msg.type === 'hover') {
			const r = await server.session(msg.file, msg.text, [{ method: 'textDocument/hover', params: { position: { line: msg.line, character: msg.character } } }]);
			postMessage({ type: 'hover', id: msg.id, text: hoverText(r.results[0]), ms: r.ms });
		}
	} catch (e) {
		postMessage({ type: 'error', id: msg.id, text: String(e && e.message || e) });
	}
}

// one at a time, and of several checks waiting only the last
const queue = [];
let busy = false;
async function pump() {
	if (busy || !server) return;
	busy = true;
	while (queue.length) await answer(queue.shift());
	busy = false;
}
onmessage = e => {
	const m = e.data;
	if (m.type === 'check') for (let i = queue.length - 1; i >= 0; i--) if (queue[i].type === 'check') queue.splice(i, 1);
	queue.push(m);
	if (!loading) loading = load().then(pump).catch(err => postMessage({ type: 'error', text: String(err && err.message || err) }));
	else pump();
};
