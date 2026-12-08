// lsp.js: clyde-lsp in the sandbox (BACKLOG IDE-89). clyde-lsp.wasm is the language server built
// for wasm32_wasi (ide_claude LanguageServer/wasm/build_wasm.sh). A WASI command module can't wait
// for input, so each check is a whole session replayed on its stdin: initialize, initialized,
// didOpen with the editor's text, the requests, shutdown, exit. Its stdout has the answers:
// publishDiagnostics for the text and a response for each request.
//
//   const ls = new LanguageServer(module, fs, ['/lib/StdEnv']);   // fs: a MemFS with the .dcl files
//   const r = await ls.session('Main.icl', text, [{method: 'textDocument/hover', params: {position}}]);
//   // {ok, diagnostics: [LSP Diagnostic], results: [result or null per request], ms, log}

import { runWasi } from './wasi.js';

const enc = new TextEncoder(), dec = new TextDecoder();

export function frame(msg) {
	const body = enc.encode(JSON.stringify({ jsonrpc: '2.0', ...msg }));
	const head = enc.encode(`Content-Length: ${body.length}\r\n\r\n`);
	const out = new Uint8Array(head.length + body.length);
	out.set(head); out.set(body, head.length);
	return out;
}

// the messages in LSP framing (bytes): [message]
export function unframe(bytes) {
	const out = [];
	let i = 0;
	while (i < bytes.length) {
		let j = i;
		while (j + 3 < bytes.length && !(bytes[j] === 13 && bytes[j + 1] === 10 && bytes[j + 2] === 13 && bytes[j + 3] === 10)) j++;
		if (j + 3 >= bytes.length) break;
		const m = /Content-Length:\s*(\d+)/i.exec(dec.decode(bytes.subarray(i, j)));
		if (!m) break;
		const start = j + 4, end = start + Number(m[1]);
		try { out.push(JSON.parse(dec.decode(bytes.subarray(start, end)))); } catch { }
		i = end;
	}
	return out;
}

const concat = parts => {
	const b = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
	let o = 0;
	for (const p of parts) { b.set(p, o); o += p.length; }
	return b;
};

export class LanguageServer {
	// module: clyde-lsp.wasm (a WebAssembly.Module); fs: a MemFS with the libraries' .dcl files;
	// searchPaths: their folders, StdEnv's first
	constructor(module, fs, searchPaths) {
		this.module = module;
		this.fs = fs;
		this.searchPaths = searchPaths;
	}
	// file: the document's name (in /src); text: its text; requests: [{method, params}], params
	// without textDocument (added). Other modules of the program can be in sources {name: text}.
	async session(file, text, requests = [], sources = {}) {
		const fs = this.fs.clone();
		for (const [name, t] of Object.entries(sources)) fs.write('/src/' + name, t);
		fs.write('/src/' + file, text);
		fs.mkdirs('/tmp');
		const uri = 'file:///src/' + file, textDocument = { uri };
		const msgs = [
			{ id: 0, method: 'initialize', params: { processId: null, rootUri: 'file:///src', capabilities: {},
				initializationOptions: { searchPaths: this.searchPaths } } },
			{ method: 'initialized', params: {} },
			{ method: 'textDocument/didOpen', params: { textDocument: { uri, languageId: 'clean', version: 1, text } } },
			...requests.map((r, k) => ({ id: k + 1, method: r.method, params: { textDocument, ...r.params } })),
			{ id: requests.length + 1, method: 'shutdown' },
			{ method: 'exit' },
		];
		const stdin = concat(msgs.map(frame));
		const outParts = [], log = [];
		// stdout as bytes (Content-Length counts bytes): the sink gets text, encoded back
		const r = await runWasi(this.module, fs, { args: ['clyde-lsp', '--clean-home', '/nonexistent'], stdin,
			stdout: s => outParts.push(enc.encode(s)), stderr: s => log.push(s) });
		const replies = unframe(concat(outParts));
		let diagnostics = [];
		for (const m of replies)
			if (m.method === 'textDocument/publishDiagnostics' && m.params && m.params.uri === uri) diagnostics = m.params.diagnostics || [];
		const results = requests.map((_, k) => {
			const m = replies.find(x => x.id === k + 1 && !x.method);
			return m ? (m.result !== undefined ? m.result : null) : null;
		});
		return { ok: r.code === 0, code: r.code, diagnostics, results, ms: r.ms, log: log.join('') };
	}
}
