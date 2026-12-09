// app.js: the sandbox page (BACKLOG XC-26). The compiler runs in build-worker.js, programs in
// run-worker.js (a new worker per run, so Stop is worker.terminate()). Shared links carry the
// source compressed in the fragment and never run on their own.
import { createEditor } from './editor.js';
import { EXAMPLES } from './examples.js';
import { SMALL } from './examples-small.js';

const $ = id => document.getElementById(id);
const statusEl = $('status'), outEl = $('output'), buildEl = $('build'), filesEl = $('files');
const runBtn = $('run'), stopBtn = $('stop');
const STORE = 'clean-sandbox-v1';

function setStatus(text, err) { statusEl.textContent = text; statusEl.classList.toggle('err', !!err); }
function fmtMs(ms) { return ms < 1000 ? Math.round(ms) + ' ms' : (ms / 1000).toFixed(2) + ' s'; }
function fmtBytes(n) { return n < 1 << 20 ? Math.round(n / 1024) + ' KB' : (n / (1 << 20)).toFixed(1) + ' MB'; }

// ---- tabs
function showTab(name) {
	for (const b of document.querySelectorAll('.tabs button')) b.setAttribute('aria-selected', b.dataset.tab === name);
	for (const el of document.querySelectorAll('.tab-body')) el.hidden = el.dataset.tab !== name;
}
for (const b of document.querySelectorAll('.tabs button')) b.onclick = () => showTab(b.dataset.tab);

// ---- share links: #src=<deflate-raw, base64url>
async function pipeBytes(bytes, stream) {
	return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}
const b64u = b => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function encodeSource(text) { return b64u(await pipeBytes(new TextEncoder().encode(text), new CompressionStream('deflate-raw'))); }
async function decodeSource(s) { return new TextDecoder().decode(await pipeBytes(unb64u(s), new DecompressionStream('deflate-raw'))); }

// ---- editor and saved state
let saveTimer = 0;
function save() {
	clearTimeout(saveTimer);
	saveTimer = setTimeout(() => {
		try { localStorage.setItem(STORE, JSON.stringify({ src: editor.get(), stdin: $('stdin').value, heap: $('heap').value, stack: $('stack').value, compiled: $('compiled').checked, basic: $('basic').checked })); } catch {}
	}, 300);
}
const moduleName = src => (/^\s*(?:implementation\s+)?module\s+([A-Za-z_][\w`.]*)/m.exec(src) || [])[1];
function updateName() { $('filename').textContent = (moduleName(editor.get()) || 'Main') + '.icl'; }
// ---- the language server (IDE-89): diagnostics while typing, types on hover; loaded once the
// compiler is ready, and only when the site has clyde-lsp
let lsp = null, lspLast = null, lspId = 0, hoverId = 0, lspTimer = 0, lastChecked = null;
const lspWaiting = new Map();
const fileName = () => (moduleName(editor.get()) || 'Main') + '.icl';
function startLsp() {
	if (lsp || typeof Worker === 'undefined') return;
	lsp = new Worker('lsp-worker.js', { type: 'module' });
	lsp.onmessage = e => {
		const m = e.data;
		if (m.type === 'ready') return;
		if (m.type === 'none') { lsp.terminate(); lsp = 'none'; return; }
		if (m.type === 'error') { lspLast = { error: m.text, id: m.id }; if (!m.id) { lsp = 'none'; return; } }
		if (m.type === 'checked') {
			lspLast = { diagnostics: m.diagnostics, ms: m.ms, ok: m.ok, log: m.log, id: m.id };
			if (m.id === lspId) editor.setDiagnostics(m.diagnostics.map(d => ({ line: d.range.start.line, character: d.range.start.character,
				endLine: d.range.end.line, endCharacter: d.range.end.character, severity: d.severity, message: d.message })));
			return;
		}
		const w = lspWaiting.get(m.id);
		if (w) { lspWaiting.delete(m.id); w(m.type === 'hover' ? m.text : null); }
	};
	lsp.onerror = () => { lsp = 'none'; };
	checkSoon(0);
}
function checkSoon(ms = 500) {
	clearTimeout(lspTimer);
	if (!lsp || lsp === 'none') return;
	lspTimer = setTimeout(() => {
		const text = editor.get();
		if (text === lastChecked) return;
		lastChecked = text;
		lsp.postMessage({ type: 'check', id: ++lspId, file: fileName(), text });
	}, ms);
}
function hover(line, character) {
	if (!lsp || lsp === 'none') return Promise.resolve(null);
	const id = 'h' + (++hoverId);
	return new Promise(resolve => {
		lspWaiting.set(id, resolve);
		lsp.postMessage({ type: 'hover', id, file: fileName(), text: editor.get(), line, character });
		setTimeout(() => { if (lspWaiting.delete(id)) resolve(null); }, 5000);
	});
}
const editor = createEditor($('editor'), '', () => { save(); updateName(); checkSoon(); }, { hover });
$('stdin').oninput = save;
$('heap').onchange = $('stack').onchange = $('compiled').onchange = $('basic').onchange = save;

// basic: the Basic values only box (clm -b, XC-37), which an example sets (pascal) or clears
function load(src, stdin, basic) {
	editor.set(src);
	if (basic !== undefined) $('basic').checked = !!basic;
	editor.markLines([]);
	$('stdin').value = stdin || '';
	if (stdin) $('input-box').open = true;
	updateName();
}

// the Example menu: the page's own examples, then the Clean distribution's classic small
// programs (REL-54, examples_claude/examples/small); #example=small/nfib opens one
const ALL = [...EXAMPLES, ...SMALL];
function addGroup(label, list) {
	const g = document.createElement('optgroup');
	g.label = label;
	for (const ex of list) {
		const o = new Option(ex.what ? `${ex.name}: ${ex.what}` : ex.name, ALL.indexOf(ex));
		g.append(o);
	}
	$('examples').append(g);
}
addGroup('Sandbox', EXAMPLES);
addGroup('Classic small examples', SMALL);
$('examples').onchange = e => {
	const ex = ALL[e.target.value];
	if (ex) { load(ex.src, ex.stdin, ex.basic); save(); }
	e.target.value = '';
};

async function sharedSource() {
	const x = /^#example=([\w/.-]+)/.exec(location.hash);
	if (x) {
		const ex = ALL.find(e => e.id === x[1]);
		if (ex) {
			load(ex.src, ex.stdin, ex.basic);
			save();
			sharedNote = `Loaded the example ${ex.name}; press Run to run it`;
			setStatus(sharedNote);
		} else setStatus(`There is no example ${x[1]}`, true);
		history.replaceState(null, '', location.pathname + location.search);
		return !!ex;
	}
	const m = /^#src=([\w-]+)/.exec(location.hash);
	if (!m) return false;
	try {
		load(await decodeSource(m[1]), '', /&b=1\b/.test(location.hash));	// &b=1: Basic values only
		save();
		sharedNote = 'Loaded a shared program; press Run to run it';
		setStatus(sharedNote);
	} catch { setStatus('The shared link is damaged', true); }
	history.replaceState(null, '', location.pathname + location.search);
	return true;
}
window.addEventListener('hashchange', sharedSource);

async function initialSource() {
	if (await sharedSource()) return true;
	try {
		const s = JSON.parse(localStorage.getItem(STORE));
		if (s && s.src) { load(s.src, s.stdin); if (s.heap) $('heap').value = s.heap; if (s.stack) $('stack').value = s.stack; $('compiled').checked = !!s.compiled; $('basic').checked = !!s.basic; return false; }
	} catch {}
	load(EXAMPLES[0].src);
	return false;
}

$('share').onclick = async () => {
	const url = location.origin + location.pathname + '#src=' + await encodeSource(editor.get()) + ($('basic').checked ? '&b=1' : '');
	try { await navigator.clipboard.writeText(url); setStatus(`Link copied (${url.length} characters)`); }
	catch { prompt('Copy this link', url); }
};

// ---- build worker
const builder = new Worker('build-worker.js', { type: 'module' });
let ready = false, building = null, nextId = 1, sharedNote = '';
builder.onmessage = e => {
	const m = e.data;
	if (m.type === 'progress' && (!sharedNote || building)) setStatus(`${m.text}: ${fmtBytes(m.done)} of ${fmtBytes(m.total)}`);
	else if (m.type === 'ready') {
		ready = true; runBtn.disabled = false;
		if (!m.compiledBytes) { $('compiled').checked = false; $('compiled-label').hidden = true; }
		setStatus(sharedNote || `Ready (compiler loaded in ${fmtMs(m.ms)})`);
		startLsp();
	} else if (m.type === 'compiled-ready') setStatus(`Compiling… (compiled mode loaded in ${fmtMs(m.ms)})`);
	else if (m.type === 'error') setStatus('Could not load the compiler: ' + m.text, true);
	else if (m.type === 'built' && building && m.id === building.id) { const b = building; building = null; b.resolve(m); }
};
builder.onerror = e => setStatus('The compiler worker failed: ' + (e.message || e), true);
const build = (sources, main, opts) => new Promise(resolve => {
	building = { id: nextId++, resolve };
	builder.postMessage({ type: 'build', id: building.id, sources, main, ...opts });
});

// ---- build log with clickable positions: Error [M.icl,12,f]: ...
function showLog(lines, main) {
	buildEl.textContent = '';
	const errLines = [];
	for (const line of lines) {
		const m = /^([A-Za-z ]+?) \[([^,\]]+),(\d+)/.exec(line);
		const div = document.createElement('div');
		if (m && m[2] === main + '.icl') {
			const n = +m[3];
			errLines.push(n);
			const a = document.createElement('a');
			a.textContent = line;
			a.onclick = () => editor.goto(n);
			div.append(a);
		} else div.textContent = line;
		if (/^(Error|Type error|Parse error|Overloading error|Uniqueness error)/i.test(line)) div.className = 'err';
		buildEl.append(div);
	}
	editor.markLines(errLines);
	return errLines;
}

// ---- output
let pending = '', flushQueued = false;
function append(text, cls) {
	if (cls) {
		const s = document.createElement('span'); s.className = cls; s.textContent = text; outEl.append(s);
	} else {
		pending += text;
		if (!flushQueued) { flushQueued = true; requestAnimationFrame(flushOut); }
	}
}
function flushOut() {
	flushQueued = false;
	if (pending) { outEl.append(pending); pending = ''; }
	if (outEl.childNodes.length > 2000) outEl.normalize();
	outEl.scrollTop = outEl.scrollHeight;
}

function showFiles(files) {
	filesEl.textContent = '';
	if (!files.length) { filesEl.innerHTML = '<p class="muted">The program wrote no files.</p>'; return; }
	const ul = document.createElement('ul');
	for (const [name, bytes] of files) {
		const li = document.createElement('li'), a = document.createElement('a');
		a.textContent = name;
		a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
		a.download = name;
		li.append(a, ` (${bytes.length} bytes)`);
		ul.append(li);
	}
	filesEl.append(ul);
}

// ---- run
let runner = null, runStart = 0;
function finishRun(text, err) {
	if (runner) { runner.terminate(); runner = null; }
	stopBtn.disabled = true; runBtn.disabled = !ready;
	setStatus(text, err);
}
stopBtn.onclick = () => {
	if (!runner) return;
	flushOut();
	append('\n[stopped]\n', 'note');
	finishRun(`Stopped after ${fmtMs(performance.now() - runStart)}`);
};

// interpreted: run it interpreted whatever the Compiled box says (after compiled code ran out of
// the browser's stack, which is small; the sandbox's deep mode (XC-33) doesn't use it for Clean
// calls, so this is only a safety net)
async function run(interpreted = false) {
	if (!ready || building || runner) return;
	const src = editor.get(), main = moduleName(src);
	if (!main) { setStatus('The program needs a "module Name" line', true); return; }
	runBtn.disabled = true;
	outEl.textContent = '';
	if (interpreted) append('[the compiled program ran out of stack, so it runs interpreted]\n', 'note');
	setStatus('Compiling…');
	const t0 = performance.now();
	const compiled = $('compiled').checked && !interpreted, heap = (+$('heap').value) << 20, stack = (+$('stack').value) << 20;
	const basic = $('basic').checked;
	const r = await build({ [main + '.icl']: src }, main, { compiled, heap, stack, basic });
	const buildMs = performance.now() - t0;
	const errs = showLog(r.log || [], main);
	if (!r.ok) {
		showTab('build');
		if (errs.length) editor.goto(errs[0]);
		finishRun(r.stage === 'crash' ? 'The compiler failed' : `Compiling failed (${fmtMs(buildMs)})`, true);
		return;
	}
	const t = r.times || {};
	buildEl.append(Object.assign(document.createElement('div'), { className: 'muted',
		textContent: `\nbuilt in ${fmtMs(buildMs)}: ` + Object.entries(t).map(([k, v]) => `${k} ${fmtMs(v)}`).join(', ') }));
	showTab('output');
	setStatus('Running…');
	stopBtn.disabled = false;
	runner = new Worker('run-worker.js', { type: 'module' });
	runStart = performance.now();
	runner.onmessage = e => {
		const m = e.data;
		if (m.type === 'out') append(m.text, m.fd === 2 ? 'err' : null);
		else if (m.type === 'done') {
			if (compiled && m.stackOverflow) { finishRun('Running it interpreted…'); run(true); return; }
			flushOut();
			showFiles(m.files);
			if (!m.ok && m.error) append('\n' + m.error + '\n', 'err');
			finishRun(`${m.ok ? 'Finished' : 'Failed'}${m.ok && m.code ? ` (exit code ${m.code})` : ''}: ${compiled ? 'compiled to wasm' : 'compiled'} in ${fmtMs(buildMs)}, ran in ${fmtMs(m.ms)}`, !m.ok);
		}
	};
	runner.onerror = e => { flushOut(); append('\n' + (e.message || 'The program failed') + '\n', 'err'); finishRun('The program failed', true); };
	if (compiled) runner.postMessage({ wasm: r.wasm.buffer, stdin: $('stdin').value }, [r.wasm.buffer]);
	else runner.postMessage({ pbc: r.pbc.buffer, heap, stack, stdin: $('stdin').value, basic }, [r.pbc.buffer]);
}
runBtn.onclick = () => run();
document.addEventListener('keydown', e => {
	if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); }
});

fetch('assets/manifest.json').then(r => r.json()).then(m => { $('version').textContent = 'Version ' + m.version; }).catch(() => {});
initialSource().then(() => editor.focus());
window.sandbox = { editor, run, lsp: () => lspLast, hover };	// for tests and the console
