// bench.js: the in-browser benchmarks page (BACKLOG REL-43, which covers XC-08: the interpreter's and
// compiled code's speed in a browser). Builds each program of bench-programs.js with the sandbox's
// build worker, interpreted and compiled, runs it in a new run worker each time (as the sandbox does)
// and shows the best time next to the native time we measured (bench-native.json; without it the
// native columns are hidden).
import { PROGRAMS } from './bench-programs.js';

const $ = id => document.getElementById(id);
const statusEl = $('status');
const setStatus = (t, err) => { statusEl.textContent = t; statusEl.classList.toggle('err', !!err); };
const secs = ms => ms == null || isNaN(ms) ? '–' : (ms / 1000).toFixed(ms < 100 ? 3 : 2) + ' s';
const ratio = (a, b) => a && b ? (a / b).toFixed(1) + '×' : '–';
const HEAP = 256 << 20, STACK = 8 << 20;

let native = {};
const results = {};	// name -> {interp, compiled, ok}

// a link that opens the program in the sandbox (its main module only: the sandbox edits one module)
async function sandboxLink(p) {
	const bytes = new TextEncoder().encode(p.sources[p.main + '.icl']);
	const z = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
	return 'index.html#src=' + btoa(String.fromCharCode(...z)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function row(p) {
	const r = results[p.name] || {}, n = native[p.name] || {};
	const cells = [
		links[p.name] ? `<a href="${links[p.name]}" target="_blank" rel="noopener" title="Open it in the sandbox">${p.name}</a>` : p.name, p.what, p.args,
		`<td class="num ${r.running === 'interp' ? 'run' : ''}">${r.running === 'interp' ? 'running…' : secs(r.interp)}`,
		`<td class="num ${r.running === 'compiled' ? 'run' : ''}">${r.running === 'compiled' ? 'running…' : secs(r.compiled)}`,
		`<td class="num native">${secs(n.ms)}`, `<td class="num">${ratio(r.interp, r.compiled)}`, `<td class="num native">${ratio(r.compiled, n.ms)}`,
		r.ok == null ? '<td>' : `<td class="${r.ok ? 'ok' : 'bad'}">${r.ok ? 'as native' : r.why || 'differs'}`];
	return '<tr>' + cells.map(c => c.startsWith('<td') ? c : '<td>' + c).join('') + '</tr>';
}
function show() { document.querySelector('#results tbody').innerHTML = PROGRAMS.map(row).join(''); }

// the links are made once at load: a plain link opens a tab (window.open after an await is a
// blocked popup in Safari)
const links = {};
Promise.all(PROGRAMS.map(async p => { links[p.name] = await sandboxLink(p); })).then(show);

// ---- the sandbox's workers
const builder = new Worker('build-worker.js', { type: 'module' });
let ready = false, waiting = null, nextId = 1;
builder.onmessage = e => {
	const m = e.data;
	if (m.type === 'progress') setStatus(`${m.text}: ${Math.round(m.done / 1024)} of ${Math.round(m.total / 1024)} KB`);
	else if (m.type === 'ready') {
		ready = true; $('go').disabled = false;
		if (!m.compiledBytes) { $('compiled').checked = false; $('compiled').disabled = true; }
		setStatus(`Ready (compiler loaded in ${(m.ms / 1000).toFixed(1)} s)`);
	} else if (m.type === 'error') setStatus('Could not load the compiler: ' + m.text, true);
	else if (m.type === 'built' && waiting && m.id === waiting.id) { const w = waiting; waiting = null; w.resolve(m); }
};
const build = (p, compiled) => new Promise(resolve => {
	waiting = { id: nextId++, resolve };
	builder.postMessage({ type: 'build', id: waiting.id, sources: p.sources, main: p.main, compiled, heap: HEAP, stack: STACK });
});
function run(b, compiled) {
	return new Promise(resolve => {
		const w = new Worker('run-worker.js', { type: 'module' });
		let out = '';
		w.onmessage = e => {
			const m = e.data;
			if (m.type === 'out' && m.fd === 1) out += m.text;
			else if (m.type === 'done') { w.terminate(); resolve({ ...m, out }); }
		};
		w.onerror = e => { w.terminate(); resolve({ ok: false, error: e.message || 'failed', out }); };
		// the buffer is transferred: a copy for each run
		if (compiled) { const c = b.wasm.slice(); w.postMessage({ wasm: c.buffer, stdin: '' }, [c.buffer]); }
		else { const c = b.pbc.slice(); w.postMessage({ pbc: c.buffer, heap: HEAP, stack: STACK, stdin: '' }, [c.buffer]); }
	});
}
// the interpreter prints a String result in quotes, native code (clm -b) does not
const norm = s => s.replace(/"/g, '').replace(/\s+$/, '');

async function benchmark(p, compiled, reps) {
	const b = await build(p, compiled);
	if (!b.ok) {	// the compiler's first lines say why; all of it on the console
		console.error(`${p.name}: build failed (${b.stage || '?'}${b.module ? ' ' + b.module : ''})\n` + (b.log || []).join('\n'));
		const why = (b.log || []).join('\n').split('\n').filter(l => l.trim()).slice(0, 3).join('\n');
		return { error: `build failed (${b.stage || '?'})` + (why ? ': ' + why : '') };
	}
	let best = Infinity, r;
	for (let i = 0; i < reps; i++) {
		r = await run(b, compiled);
		if (!r.ok || r.stackOverflow) return { error: r.stackOverflow ? 'out of stack' : (r.error || 'failed') };
		best = Math.min(best, r.ms);
	}
	return { ms: best, out: r.out };
}

$('go').onclick = async () => {
	$('go').disabled = $('copy').disabled = true;
	const reps = +$('reps').value, modes = [];
	if ($('interp').checked) modes.push(false);
	if ($('compiled').checked) modes.push(true);
	const t0 = performance.now();
	for (const p of PROGRAMS) results[p.name] = {};
	for (const p of PROGRAMS) {
		const r = results[p.name];
		for (const compiled of modes) {
			const key = compiled ? 'compiled' : 'interp';
			r.running = key; show();
			setStatus(`${p.name}, ${compiled ? 'compiled' : 'interpreted'}…`);
			const x = await benchmark(p, compiled, reps);
			r.running = null;
			if (x.error) { r.ok = false; r.why = `${compiled ? 'compiled' : 'interpreted'}: ${x.error}`; continue; }
			r[key] = x.ms;
			const want = native[p.name] && native[p.name].output;
			if (want != null && r.ok !== false) r.ok = norm(x.out) === norm(want);
			show();
		}
	}
	setStatus(`Done in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
	$('go').disabled = $('copy').disabled = false;
};

$('copy').onclick = async () => {
	const lines = [['program', 'size', 'interpreted_s', 'compiled_s', 'native_reference_s', 'output'].join('\t')];
	for (const p of PROGRAMS) {
		const r = results[p.name] || {}, n = native[p.name] || {};
		const s = ms => ms == null ? '' : (ms / 1000).toFixed(4);
		lines.push([p.name, p.args, s(r.interp), s(r.compiled), s(n.ms), r.ok == null ? '' : r.ok ? 'same' : r.why || 'differs'].join('\t'));
	}
	lines.push('# ' + browserLabel() + '; ' + navigator.userAgent);
	try { await navigator.clipboard.writeText(lines.join('\n') + '\n'); setStatus('Copied'); }
	catch { prompt('Copy the results', lines.join('\n')); }
};

// the browser's name, version and system, without the CPU: browsers freeze their user agent (every
// Mac says "Intel Mac OS X 10_15_7", Apple silicon too)
function browserLabel() {
	const ua = navigator.userAgent, m = re => (re.exec(ua) || [])[1];
	const name = m(/Edg\/(\d+)/) ? 'Edge ' + m(/Edg\/(\d+)/) : m(/Firefox\/(\d+)/) ? 'Firefox ' + m(/Firefox\/(\d+)/)
		: m(/Chrome\/(\d+)/) ? 'Chrome ' + m(/Chrome\/(\d+)/) : m(/Version\/([\d.]+).*Safari/) ? 'Safari ' + m(/Version\/([\d.]+).*Safari/) : 'your browser';
	const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'macOS'
		: /Windows/.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : '';
	return name + (os ? ' on ' + os : '');
}
$('env').textContent = 'Your browser: ' + browserLabel();
$('env').title = navigator.userAgent;
fetch('bench-native.json').then(r => r.ok ? r.json() : null).then(j => {
	if (j) {
		native = j.programs || {};
		$('native-from').textContent = `${j.machine}, release ${j.release}, best of ${j.reps} (${j.date})` +
			(j.startup_ms ? `, less ${j.startup_ms.toFixed(1)} ms of process start` : '');
		for (const e of document.querySelectorAll('.native-machine')) e.textContent = j.machine;
		$('native-head').title = 'Measured once by us on ' + j.machine + ', not on your machine';
	} else document.body.classList.add('no-native');
	show();
}).catch(() => { document.body.classList.add('no-native'); show(); });
show();
window.benchPage = { results, PROGRAMS };	// for tests
