// wasmld.js: a linker for WebAssembly objects (BACKLOG XC-28), for the browser sandbox's compiled mode.
// It links what `clm -target wasm32_wasi` gives lld: cg_wasm32's objects (cg_claude cgwasm32obj.c), the
// options object, WASI's crt1-command.o, and the archives rts_wasm32.a, wasi-libc's libc.a and
// compiler-rt's builtins, into a WASI command module, as `lld -flavor wasm` does with its defaults:
// archive members pulled in on demand, --gc-sections, the stack first (64 KB unless stackSize),
// the indirect function table from index 1, memory and _start exported.
//
// The object format is WebAssembly/tool-conventions Linking.md. The subset handled is the one those
// inputs use: the linking section (symbol table, segment info, init functions), relocations of
// code and data (function, table, type, global and table-number indices, memory addresses of 32
// and 64 bits), imports with an import module (WASI), and export_name exports. Debug sections are
// dropped. Relocations relative to __memory_base and __table_base (crt1's) take them as 0. Not handled
// (an error when live): TLS, tags, comdats, shared memory.
//
//   import { link } from './wasmld.js';
//   const r = link([{ name: 'crt1-command.o', bytes }, { name: 'libc.a', bytes }, ...], { stackSize: 65536 });
//   r.ok, r.wasm (Uint8Array), r.errors (strings)
//
// Options: entry (default '_start'; null: a reactor, as --no-entry), exports (more symbols to export,
// as --export), undefinedOk (function names allowed to stay undefined: imported from env), stackSize,
// names (default true: a name section with the function names), map (r.map: the data symbols'
// addresses). r.pulled: the archive members linked.
//
// Also: writeArchive (an archive with its symbol table), readArchive, stripDebug (an object without
// .debug sections), dataObject (an object of data symbols: the sandbox's options object).
//
// Data segments keep the input order, as lld's: cg's case code compares constructor descriptor
// addresses (the rts test records found it).

const SEC = { CUSTOM: 0, TYPE: 1, IMPORT: 2, FUNCTION: 3, TABLE: 4, MEMORY: 5, GLOBAL: 6, EXPORT: 7, START: 8, ELEM: 9, CODE: 10, DATA: 11, DATACOUNT: 12, TAG: 13 };
const KIND = { FUNCTION: 0, DATA: 1, GLOBAL: 2, SECTION: 3, TAG: 4, TABLE: 5 };
const FLAG = { WEAK: 1, LOCAL: 2, HIDDEN: 4, UNDEFINED: 0x10, EXPORTED: 0x20, EXPLICIT_NAME: 0x40, NO_STRIP: 0x80, TLS: 0x100, ABSOLUTE: 0x200 };
const R = {
	FUNCTION_INDEX_LEB: 0, TABLE_INDEX_SLEB: 1, TABLE_INDEX_I32: 2, MEMORY_ADDR_LEB: 3, MEMORY_ADDR_SLEB: 4,
	MEMORY_ADDR_I32: 5, TYPE_INDEX_LEB: 6, GLOBAL_INDEX_LEB: 7, FUNCTION_OFFSET_I32: 8, SECTION_OFFSET_I32: 9,
	TAG_INDEX_LEB: 10, MEMORY_ADDR_REL_SLEB: 11, TABLE_INDEX_REL_SLEB: 12, GLOBAL_INDEX_I32: 13,
	MEMORY_ADDR_LEB64: 14, MEMORY_ADDR_SLEB64: 15, MEMORY_ADDR_I64: 16, MEMORY_ADDR_REL_SLEB64: 17,
	TABLE_INDEX_SLEB64: 18, TABLE_INDEX_I64: 19, TABLE_NUMBER_LEB: 20, MEMORY_ADDR_TLS_SLEB: 21,
	FUNCTION_OFFSET_I64: 22, MEMORY_ADDR_LOCREL_I32: 23, TABLE_INDEX_REL_SLEB64: 24, MEMORY_ADDR_TLS_SLEB64: 25,
	FUNCTION_INDEX_I32: 26,
};
const HAS_ADDEND = new Set([R.MEMORY_ADDR_LEB, R.MEMORY_ADDR_SLEB, R.MEMORY_ADDR_I32, R.FUNCTION_OFFSET_I32,
	R.SECTION_OFFSET_I32, R.MEMORY_ADDR_REL_SLEB, R.MEMORY_ADDR_LEB64, R.MEMORY_ADDR_SLEB64, R.MEMORY_ADDR_I64,
	R.MEMORY_ADDR_REL_SLEB64, R.MEMORY_ADDR_TLS_SLEB, R.FUNCTION_OFFSET_I64, R.MEMORY_ADDR_LOCREL_I32,
	R.MEMORY_ADDR_TLS_SLEB64]);

class LinkError extends Error {}
const fail = msg => { throw new LinkError(msg); };
const utf8 = new TextDecoder();

// ---- reading

class Reader {
	constructor(bytes, pos = 0, end = bytes.length) { this.b = bytes; this.p = pos; this.end = end; }
	u8() { return this.b[this.p++]; }
	u32() { let r = 0, s = 0, c; do { c = this.b[this.p++]; r |= (c & 0x7f) << s; s += 7; } while (c & 0x80); return r >>> 0; }
	s32() { let r = 0, s = 0, c; do { c = this.b[this.p++]; r |= (c & 0x7f) << s; s += 7; } while (c & 0x80); if (s < 32 && (c & 0x40)) r |= -1 << s; return r | 0; }
	s64() { let r = 0n, s = 0n, c; do { c = this.b[this.p++]; r |= BigInt(c & 0x7f) << s; s += 7n; } while (c & 0x80); if (s < 64n && (c & 0x40)) r |= -1n << s; return BigInt.asIntN(64, r); }
	bytes(n) { const r = this.b.subarray(this.p, this.p + n); this.p += n; return r; }
	name() { return utf8.decode(this.bytes(this.u32())); }
	// an init expression of an object's segment or global: the constant
	expr() {
		const op = this.u8();
		let v;
		if (op === 0x41) v = this.s32(); else if (op === 0x42) v = this.s64(); else if (op === 0x23) v = { global: this.u32() };
		else if (op === 0x43) { v = this.bytes(4); } else if (op === 0x44) { v = this.bytes(8); } else fail(`init expression opcode 0x${op.toString(16)}`);
		if (this.u8() !== 0x0b) fail('init expression without end');
		return { op, v };
	}
}

function readValType(r) { return r.u8(); }
function readFuncType(r) {
	if (r.u8() !== 0x60) fail('type section: not a function type');
	const params = []; for (let n = r.u32(); n > 0; n--) params.push(readValType(r));
	const results = []; for (let n = r.u32(); n > 0; n--) results.push(readValType(r));
	return { params, results, key: params.join(',') + '>' + results.join(',') };
}
function readLimits(r) { const f = r.u8(); const min = r.u32(); const max = f & 1 ? r.u32() : null; return { flags: f, min, max }; }

// an object file: its sections, symbols and relocations
function parseObject(bytes, name) {
	const r = new Reader(bytes);
	if (r.u32() !== 0x6d736100 >>> 0 && !(bytes[0] === 0 && bytes[1] === 0x61 && bytes[2] === 0x73 && bytes[3] === 0x6d)) fail(`${name}: not a wasm object`);
	r.p = 8;
	const o = { name, raw: bytes, types: [], imports: [], funcTypes: [], tables: [], globals: [], exports: [], bodies: [], segments: [],
		symbols: [], initFuncs: [], relocs: new Map(), sections: [], nImportedFuncs: 0, nImportedGlobals: 0, nImportedTables: 0, codeSection: -1, dataSection: -1 };
	let secIndex = 0;
	while (r.p < bytes.length) {
		const id = r.u8(), size = r.u32(), start = r.p, end = start + size;
		const s = new Reader(bytes, start, end);
		o.sections.push({ id, start, end });
		switch (id) {
			case SEC.TYPE: for (let n = s.u32(); n > 0; n--) o.types.push(readFuncType(s)); break;
			case SEC.IMPORT:
				for (let n = s.u32(); n > 0; n--) {
					const module = s.name(), field = s.name(), kind = s.u8();
					const imp = { module, field, kind };
					if (kind === 0) { imp.type = s.u32(); o.nImportedFuncs++; }
					else if (kind === 1) { imp.elemType = s.u8(); imp.limits = readLimits(s); o.nImportedTables++; }
					else if (kind === 2) { imp.limits = readLimits(s); }
					else if (kind === 3) { imp.type = s.u8(); imp.mutable = s.u8(); o.nImportedGlobals++; }
					else if (kind === 4) { s.u8(); imp.type = s.u32(); }
					else fail(`${name}: import kind ${kind}`);
					o.imports.push(imp);
				}
				break;
			case SEC.FUNCTION: for (let n = s.u32(); n > 0; n--) o.funcTypes.push(s.u32()); break;
			case SEC.TABLE: for (let n = s.u32(); n > 0; n--) o.tables.push({ elemType: s.u8(), limits: readLimits(s) }); break;
			case SEC.MEMORY: break;
			case SEC.GLOBAL: for (let n = s.u32(); n > 0; n--) { const type = s.u8(), mutable = s.u8(); o.globals.push({ type, mutable, init: s.expr() }); } break;
			case SEC.EXPORT: for (let n = s.u32(); n > 0; n--) o.exports.push({ name: s.name(), kind: s.u8(), index: s.u32() }); break;
			case SEC.CODE:
				o.codeSection = secIndex; o.codeStart = start;
				for (let n = s.u32(); n > 0; n--) { const sz = s.u32(); o.bodies.push({ start: s.p, end: s.p + sz }); s.p += sz; }
				break;
			case SEC.DATA:
				o.dataSection = secIndex; o.dataStart = start;
				for (let n = s.u32(); n > 0; n--) {
					const mode = s.u32();
					if (mode !== 0) fail(`${name}: data segment mode ${mode}`);
					const offset = s.expr();
					const sz = s.u32();
					o.segments.push({ offset: offset.v, start: s.p, end: s.p + sz });
					s.p += sz;
				}
				break;
			case SEC.CUSTOM: {
				const cname = s.name();
				if (cname === 'linking') parseLinking(o, s, name);
				else if (cname.startsWith('reloc.')) {
					const target = s.u32(), list = [];
					for (let n = s.u32(); n > 0; n--) {
						const type = s.u8(), offset = s.u32(), index = s.u32();
						list.push({ type, offset, index, addend: HAS_ADDEND.has(type) ? s.s32() : 0 });
					}
					o.relocs.set(target, list);
				}
				break;
			}
			default: break;	// START, ELEM (lld builds its own table), DATACOUNT, TAG
		}
		r.p = end;
		secIndex++;
	}
	return o;
}

function parseLinking(o, s, name) {
	const version = s.u32();
	if (version !== 2) fail(`${name}: linking section version ${version}`);
	while (s.p < s.end) {
		const type = s.u8(), size = s.u32(), end = s.p + size;
		if (type === 8) {	// WASM_SYMBOL_TABLE
			for (let n = s.u32(); n > 0; n--) {
				const kind = s.u8(), flags = s.u32(), sym = { kind, flags, file: o };
				if (kind === KIND.DATA) {
					sym.name = s.name();
					if (!(flags & FLAG.UNDEFINED)) { sym.segment = s.u32(); sym.offset = s.u32(); sym.size = s.u32(); }
				} else if (kind === KIND.SECTION) {
					sym.section = s.u32();
				} else {
					sym.index = s.u32();
					if (!(flags & FLAG.UNDEFINED) || (flags & FLAG.EXPLICIT_NAME)) sym.name = s.name();
				}
				o.symbols.push(sym);
			}
		} else if (type === 5) {	// WASM_SEGMENT_INFO
			for (let i = 0, n = s.u32(); i < n; i++) {
				const segName = s.name(), align = s.u32(), flags = s.u32();
				Object.assign(o.segments[i], { name: segName, align: 1 << align, flags });
			}
		} else if (type === 6) {	// WASM_INIT_FUNCS
			for (let n = s.u32(); n > 0; n--) o.initFuncs.push({ priority: s.u32(), symbol: s.u32() });
		} else if (type === 7) {	// WASM_COMDAT_INFO
			if (s.u32() > 0) fail(`${name}: comdats are not supported`);
		}
		s.p = end;
	}
	// the names of undefined function/global/table symbols without an explicit name are their imports' fields
	for (const sym of o.symbols) {
		if (sym.name !== undefined || sym.kind === KIND.SECTION) continue;
		const imp = importOf(o, sym);
		sym.name = imp ? imp.field : `${name}#${sym.index}`;
	}
}

function importOf(o, sym) {
	const k = sym.kind === KIND.FUNCTION ? 0 : sym.kind === KIND.TABLE ? 1 : sym.kind === KIND.GLOBAL ? 3 : sym.kind === KIND.TAG ? 4 : -1;
	let i = 0;
	for (const imp of o.imports) if (imp.kind === k) { if (i === sym.index) return imp; i++; }
	return null;
}

// archives: the members and the symbols they define (the archive's symbol table)
function parseArchive(bytes, name) {
	const magic = utf8.decode(bytes.subarray(0, 8));
	if (magic !== '!<arch>\n') fail(`${name}: not an archive`);
	let p = 8, longNames = null;
	const members = [], index = new Map();
	let symtab = null;
	while (p + 60 <= bytes.length) {
		const h = utf8.decode(bytes.subarray(p, p + 60));
		let mname = h.slice(0, 16).trim();
		const size = parseInt(h.slice(48, 58).trim(), 10);
		const data = bytes.subarray(p + 60, p + 60 + size);
		if (mname === '/' || mname === '/SYM64/') symtab = { data, wide: mname === '/SYM64/' };
		else if (mname === '//') longNames = data;
		else {
			if (mname.startsWith('/') && longNames) {
				const off = parseInt(mname.slice(1), 10);
				let e = off; while (e < longNames.length && longNames[e] !== 0x2f && longNames[e] !== 0x0a) e++;
				mname = utf8.decode(longNames.subarray(off, e));
			} else if (mname.endsWith('/')) mname = mname.slice(0, -1);
			members.push({ name: mname, offset: p, data });
		}
		p += 60 + size + (size & 1);
	}
	if (!symtab) fail(`${name}: archive without a symbol table`);
	const d = symtab.data, w = symtab.wide ? 8 : 4;
	const word = q => symtab.wide ? Number(new DataView(d.buffer, d.byteOffset + q, 8).getBigUint64(0)) : new DataView(d.buffer, d.byteOffset + q, 4).getUint32(0);
	const n = word(0);
	let s = w + n * w;
	const byOffset = new Map(members.map(m => [m.offset, m]));
	for (let i = 0; i < n; i++) {
		let e = s; while (d[e] !== 0) e++;
		const sym = utf8.decode(d.subarray(s, e));
		const m = byOffset.get(word(w + i * w));
		if (m && !index.has(sym)) index.set(sym, m);
		s = e + 1;
	}
	return { name, members, index };
}

// ---- writing

class Writer {
	constructor() { this.b = new Uint8Array(1 << 16); this.n = 0; }
	grow(k) { if (this.n + k > this.b.length) { let m = this.b.length * 2; while (m < this.n + k) m *= 2; const nb = new Uint8Array(m); nb.set(this.b.subarray(0, this.n)); this.b = nb; } }
	u8(v) { this.grow(1); this.b[this.n++] = v; }
	u32(v) { v >>>= 0; do { let c = v & 0x7f; v >>>= 7; if (v) c |= 0x80; this.u8(c); } while (v); }
	s32(v) { v |= 0; for (;;) { const c = v & 0x7f; v >>= 7; if ((v === 0 && !(c & 0x40)) || (v === -1 && (c & 0x40))) { this.u8(c); return; } this.u8(c | 0x80); } }
	s64(v) { v = BigInt.asIntN(64, BigInt(v)); for (;;) { const c = Number(v & 0x7fn); v >>= 7n; if ((v === 0n && !(c & 0x40)) || (v === -1n && (c & 0x40))) { this.u8(c); return; } this.u8(c | 0x80); } }
	bytes(a) { this.grow(a.length); this.b.set(a, this.n); this.n += a.length; }
	name(s) { const e = new TextEncoder().encode(s); this.u32(e.length); this.bytes(e); }
	done() { return this.b.subarray(0, this.n); }
}

function section(out, id, f) {
	const w = new Writer();
	f(w);
	const body = w.done();
	out.u8(id); out.u32(body.length); out.bytes(body);
}

// padded LEBs at relocations: 5 bytes for 32 bits, 10 for 64
function putU32Padded(b, p, v) { v >>>= 0; for (let i = 0; i < 4; i++) { b[p + i] = (v & 0x7f) | 0x80; v >>>= 7; } b[p + 4] = v & 0x7f; }
function putS32Padded(b, p, v) { v |= 0; for (let i = 0; i < 4; i++) { b[p + i] = (v & 0x7f) | 0x80; v >>= 7; } b[p + 4] = v & 0x7f; }
function putS64Padded(b, p, v) { v = BigInt.asIntN(64, BigInt(v)); for (let i = 0; i < 9; i++) { b[p + i] = Number(v & 0x7fn) | 0x80; v >>= 7n; } b[p + 9] = Number(v & 0x7fn); }
function putU64Padded(b, p, v) { putS64Padded(b, p, v); }
function putI32(b, p, v) { new DataView(b.buffer, b.byteOffset).setUint32(p, v >>> 0, true); }
function putI64(b, p, v) { new DataView(b.buffer, b.byteOffset).setBigInt64(p, BigInt(v), true); }

// ---- linking

const isUndefined = s => (s.flags & FLAG.UNDEFINED) !== 0;
const isLocal = s => (s.flags & FLAG.LOCAL) !== 0;
const isWeak = s => (s.flags & FLAG.WEAK) !== 0;
const kindName = k => ['function', 'data', 'global', 'section', 'tag', 'table'][k];

export function link(inputs, opts = {}) {
	try {
		const l = new Linker(opts);
		return { ok: true, ...l.run(inputs), errors: [], warnings: l.warnings };
	} catch (e) {
		if (e instanceof LinkError) return { ok: false, errors: [e.message] };
		throw e;
	}
}

class Linker {
	constructor(opts) {
		this.opts = opts;
		this.entry = opts.entry === undefined ? '_start' : opts.entry;
		this.stackSize = opts.stackSize || 65536;
		this.files = [];
		this.archives = [];
		this.pulled = [];	// the archive members linked: {archive, name, bytes}
		this.globalSyms = new Map();	// name -> the symbol it resolves to (a definition when there is one)
		this.warnings = [];
	}

	run(inputs) {
		for (const inp of inputs) {
			const b = inp.bytes;
			if (b.length >= 8 && b[0] === 0x21 && b[1] === 0x3c) this.archives.push(parseArchive(b, inp.name));
			else this.addObject(parseObject(b, inp.name));
		}
		this.synthesize();
		this.pullMembers();
		this.checkUndefined();
		this.markLive();
		return this.write();
	}

	addObject(o) {
		this.files.push(o);
		for (const sym of o.symbols) {
			if (sym.kind === KIND.SECTION || isLocal(sym)) continue;
			this.resolve(sym);
		}
	}

	resolve(sym) {
		const old = this.globalSyms.get(sym.name);
		if (!old) { this.globalSyms.set(sym.name, sym); return; }
		if (old.kind !== sym.kind && !isUndefined(sym) && !isUndefined(old)) fail(`symbol ${sym.name}: a ${kindName(old.kind)} in ${old.file.name} and a ${kindName(sym.kind)} in ${sym.file.name}`);
		if (isUndefined(sym)) {
			// an undefined weak reference doesn't weaken a strong one
			if (isUndefined(old) && isWeak(old) && !isWeak(sym)) this.globalSyms.set(sym.name, sym);
			return;
		}
		if (isUndefined(old) || old.synthetic) { this.globalSyms.set(sym.name, sym); return; }
		if (isWeak(sym)) return;
		if (isWeak(old)) { this.globalSyms.set(sym.name, sym); return; }
		fail(`duplicate symbol: ${sym.name}\n>>> defined in ${old.file.name}\n>>> defined in ${sym.file.name}`);
	}

	// the linker's own symbols, as lld defines them
	synthesize() {
		const file = { name: '<internal>' };
		this.internal = file;
		const def = (name, kind, extra) => {
			const s = { name, kind, flags: 0, file, synthetic: true, ...extra };
			this.synthetic.set(name, s);
			if (!this.globalSyms.has(name) || isUndefined(this.globalSyms.get(name))) this.globalSyms.set(name, s);
			return s;
		};
		this.synthetic = new Map();
		def('__stack_pointer', KIND.GLOBAL, { global: { type: 0x7f, mutable: 1 } });
		def('__indirect_function_table', KIND.TABLE, {});
		// non-PIC: memory and table base 0 (crt1 reads __memory_base)
		def('__memory_base', KIND.GLOBAL, { global: { type: 0x7f, mutable: 0, init: { op: 0x41, v: 0 } } });
		def('__table_base', KIND.GLOBAL, { global: { type: 0x7f, mutable: 0, init: { op: 0x41, v: 0 } } });
		for (const n of ['__heap_base', '__heap_end', '__data_end', '__global_base', '__dso_handle', '__stack_low', '__stack_high'])
			def(n, KIND.DATA, { address: 0 });
		def('__wasm_call_ctors', KIND.FUNCTION, { type: { params: [], results: [], key: '>' } });
	}

	// archive members that define undefined symbols, until none are left
	pullMembers() {
		const loaded = new Set();
		for (let changed = true; changed;) {
			changed = false;
			for (const [name, sym] of this.globalSyms) {
				if (!isUndefined(sym) || isWeak(sym)) continue;
				for (const a of this.archives) {
					const m = a.index.get(name);
					if (m && !loaded.has(m)) {
						loaded.add(m);
						this.pulled.push({ archive: a.name, name: m.name, bytes: m.data });
						this.addObject(parseObject(m.data, `${a.name}(${m.name})`));
						changed = true;
						break;
					}
				}
			}
		}
	}

	checkUndefined() {
		this.undefinedOk = new Set(this.opts.undefinedOk || []);
	}

	// the target of a symbol of file o (its definition when it is global)
	target(sym) {
		if (sym.kind === KIND.SECTION || isLocal(sym)) return sym;
		return this.globalSyms.get(sym.name) || sym;
	}

	// --gc-sections: functions, data segments, globals and tables reachable from the roots
	markLive() {
		const work = [];
		this.live = new Set();
		const mark = sym => {
			sym = this.target(sym);
			if (this.live.has(sym)) return;
			this.live.add(sym);
			work.push(sym);
		};
		this.mark = mark;
		if (this.entry) {
			const e = this.globalSyms.get(this.entry);
			if (!e || isUndefined(e)) fail(`entry symbol not defined: ${this.entry}`);
			mark(e);
		}
		for (const n of this.opts.exports || []) {
			const s = this.globalSyms.get(n);
			if (!s || isUndefined(s)) fail(`symbol exported with --export not defined: ${n}`);
			mark(s);
		}
		for (const f of this.files) for (const s of f.symbols)
			if (!isUndefined(s) && (s.flags & (FLAG.NO_STRIP | FLAG.EXPORTED)) && s.kind !== KIND.SECTION && this.target(s) === s) mark(s);
		mark(this.synthetic.get('__stack_pointer'));
		// a segment's symbols keep the segment; relocations in a function or segment keep their targets
		this.liveSegments = new Set();
		this.liveFuncs = new Set();
		while (work.length) {
			const s = work.pop();
			if (s.synthetic) {
				if (s.name === '__wasm_call_ctors')
					for (const f of this.files) for (const i of f.initFuncs) mark(f.symbols[i.symbol]);
				continue;
			}
			if (isUndefined(s)) continue;
			const f = s.file;
			if (s.kind === KIND.FUNCTION) {
				const k = s.index - f.nImportedFuncs;
				const key = f.name + '#' + k;
				if (this.liveFuncs.has(key)) continue;
				this.liveFuncs.add(key);
				const body = f.bodies[k];
				for (const r of f.relocs.get(f.codeSection) || [])
					if (r.offset >= body.start - f.codeStart && r.offset < body.end - f.codeStart) this.markReloc(f, r);
			} else if (s.kind === KIND.DATA) {
				const seg = f.segments[s.segment];
				if (seg.flags & 2) fail(`${f.name}: TLS data (${s.name}) is not supported`);
				if (this.liveSegments.has(seg)) continue;
				this.liveSegments.add(seg);
				seg.file = f;
				for (const r of f.relocs.get(f.dataSection) || [])
					if (r.offset >= seg.start - f.dataStart && r.offset < seg.end - f.dataStart) this.markReloc(f, r);
			}
		}
	}

	markReloc(f, r) {
		if (r.type === R.TYPE_INDEX_LEB) return;
		const s = f.symbols[r.index];
		if (s.kind === KIND.SECTION) return;
		this.mark(s);
		const t = this.target(s);
		if (isUndefined(t) && !isWeak(t)) {
			const imp = t.kind === KIND.FUNCTION && importOf(t.file, t);
			const ok = imp && (imp.module !== 'env' || (t.flags & FLAG.EXPLICIT_NAME)) || this.undefinedOk.has(t.name) || (this.opts.allowUndefined && t.kind === KIND.FUNCTION);
			if (!ok) fail(`undefined symbol: ${t.name} (referenced by ${f.name})`);
		}
	}

	write() {
		const out = new Writer();
		out.bytes([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0]);
		// types
		const types = [], typeIndex = new Map();
		const typeOf = t => { if (!typeIndex.has(t.key)) { typeIndex.set(t.key, types.length); types.push(t); } return typeIndex.get(t.key); };
		// functions: imports (live undefined functions), then the synthetic ones, then the live definitions
		const funcImports = [], funcIndex = new Map(), funcs = [], weakFuncs = [];
		const funcKey = s => s.synthetic ? s.name : s.file.name + '#' + (s.index - s.file.nImportedFuncs);
		const live = [...this.live];
		for (const s of live) {
			if (s.kind !== KIND.FUNCTION || !isUndefined(s)) continue;
			if (isWeak(s)) { weakFuncs.push(s); continue; }	// an undefined weak function: a stub that traps
			const imp = importOf(s.file, s);
			const key = (imp ? imp.module : 'env') + '\0' + (imp ? imp.field : s.name);
			if (!funcIndex.has(key)) { funcIndex.set(key, funcImports.length); funcImports.push({ module: imp ? imp.module : 'env', field: imp ? imp.field : s.name, type: typeOf(s.file.types[imp.type]), name: s.name }); }
			funcIndex.set(s, funcIndex.get(key));
		}
		const nImports = funcImports.length;
		const ctors = this.live.has(this.synthetic.get('__wasm_call_ctors'));
		if (ctors) { funcIndex.set('__wasm_call_ctors', nImports + funcs.length); funcs.push({ synthetic: '__wasm_call_ctors', type: typeOf({ params: [], results: [], key: '>' }), name: '__wasm_call_ctors' }); }
		for (const f of this.files) for (let k = 0; k < f.bodies.length; k++) {
			const key = f.name + '#' + k;
			if (!this.liveFuncs.has(key)) continue;
			funcIndex.set(key, nImports + funcs.length);
			funcs.push({ file: f, k, type: typeOf(f.types[f.funcTypes[k]]), name: null });
		}
		for (const t of weakFuncs) this.weakStub(funcs, funcIndex, nImports, typeOf, t);
		// names: the defined function symbols
		for (const f of this.files) for (const s of f.symbols)
			if (s.kind === KIND.FUNCTION && !isUndefined(s)) { const i = funcIndex.get(f.name + '#' + (s.index - f.nImportedFuncs)); if (i !== undefined && !funcs[i - nImports].name) funcs[i - nImports].name = s.name; }
		const indexOfFunc = s => {
			const t = this.target(s);
			if (isUndefined(t)) {
				if (funcIndex.has(t)) return funcIndex.get(t);
				if (isWeak(t)) return funcIndex.get('weak\0' + t.name);
				fail(`undefined function ${t.name}`);
			}
			const i = funcIndex.get(funcKey(t));
			if (i === undefined) fail(`function ${t.name} is not live`);
			return i;
		};
		// a call through an undefined symbol whose type differs from the definition's: a stub that traps,
		// with a warning (as lld)
		const callTarget = (f, s) => {
			const t = this.target(s);
			if (isUndefined(s) && t !== s && !isUndefined(t) && !t.synthetic) {
				const want = f.types[importOf(f, s).type], have = t.file.types[t.file.funcTypes[t.index - t.file.nImportedFuncs]];
				if (want.key !== have.key) {
					const key = 'mismatch\0' + t.name + '\0' + want.key;
					if (!funcIndex.has(key)) {
						this.warnings.push(`function signature mismatch: ${t.name}\n>>> defined as (${have.key}) in ${t.file.name}\n>>> called as (${want.key}) in ${f.name}`);
						funcIndex.set(key, nImports + funcs.length);
						funcs.push({ synthetic: 'stub', type: typeOf(want), name: 'signature_mismatch:' + t.name });
					}
					return funcIndex.get(key);
				}
			}
			return indexOfFunc(s);
		};
		// globals: __stack_pointer, then the live defined globals (imports other than the synthetic ones are errors)
		const globals = [], globalIndex = new Map();
		const sp = this.synthetic.get('__stack_pointer');
		globalIndex.set(sp, 0); globals.push({ type: 0x7f, mutable: 1, init: null, name: '__stack_pointer' });
		for (const s of live) {
			if (s.kind !== KIND.GLOBAL || s === sp) continue;
			if (s.synthetic) { globalIndex.set(s, globals.length); globals.push({ ...s.global, name: s.name }); continue; }
			if (isUndefined(s)) fail(`undefined global ${s.name}`);
			const g = s.file.globals[s.index - s.file.nImportedGlobals];
			if (!globalIndex.has(s)) { globalIndex.set(s, globals.length); globals.push({ ...g, name: s.name }); }
		}
		const indexOfGlobal = s => { const t = this.target(s); const i = globalIndex.get(t); if (i === undefined) fail(`global ${t.name} not linked`); return i; };
		// memory: the stack first, then the data (read-only, data, bss), then the heap
		const stackTop = (this.stackSize + 15) & ~15;
		let addr = stackTop;
		// in input order within a kind, as lld: cg's case code compares descriptor addresses, so the
		// constructors of a type must keep the order of their segments (found by XC-28's records test)
		const fileNo = new Map(this.files.map((f, i) => [f, i]));
		const segs = [...this.liveSegments].sort((a, b) => fileNo.get(a.file) - fileNo.get(b.file) || a.file.segments.indexOf(a) - b.file.segments.indexOf(b));
		const rank = sg => sg.name.startsWith('.rodata') ? 0 : sg.name.startsWith('.bss') ? 2 : 1;
		segs.sort((a, b) => rank(a) - rank(b));	// stable
		for (const sg of segs) {
			addr = (addr + sg.align - 1) & -sg.align;
			sg.address = addr;
			addr += sg.end - sg.start;
		}
		const dataEnd = addr, heapBase = (addr + 15) & ~15;
		const pages = Math.max(1, Math.ceil(heapBase / 65536)), heapEnd = pages * 65536;
		const synthAddr = { __heap_base: heapBase, __heap_end: heapEnd, __data_end: dataEnd, __global_base: stackTop, __dso_handle: 0, __stack_low: 0, __stack_high: stackTop };
		globals[0].init = { op: 0x41, v: stackTop };
		const addressOf = (s, addend) => {
			const t = this.target(s);
			if (t.synthetic) return (synthAddr[t.name] ?? 0) + addend;
			if (isUndefined(t)) { if (isWeak(t)) return addend; fail(`undefined data symbol ${t.name}`); }
			const sg = t.file.segments[t.segment];
			if (sg.address === undefined) fail(`data ${t.name} is not live`);
			return sg.address + t.offset + addend;
		};
		// the table: functions whose address is taken, from 1
		const tableSlots = new Map(), elems = [];
		const slotOf = s => {
			const i = indexOfFunc(s);
			if (!tableSlots.has(i)) { tableSlots.set(i, elems.length + 1); elems.push(i); }
			return tableSlots.get(i);
		};
		// relocations
		const apply = (f, list, b, lo, hi, base) => {
			for (const r of list) {
				if (r.offset < lo || r.offset >= hi) continue;
				const p = r.offset - base, s = r.type === R.TYPE_INDEX_LEB ? null : f.symbols[r.index];
				switch (r.type) {
					case R.FUNCTION_INDEX_LEB: putU32Padded(b, p, callTarget(f, s)); break;
					case R.FUNCTION_INDEX_I32: putI32(b, p, indexOfFunc(s)); break;
					case R.TABLE_INDEX_SLEB: putS32Padded(b, p, this.isNull(s) ? 0 : slotOf(s)); break;
					case R.TABLE_INDEX_I32: putI32(b, p, this.isNull(s) ? 0 : slotOf(s)); break;
					case R.TABLE_INDEX_SLEB64: putS64Padded(b, p, this.isNull(s) ? 0 : slotOf(s)); break;
					case R.TABLE_INDEX_I64: putI64(b, p, this.isNull(s) ? 0 : slotOf(s)); break;
					case R.MEMORY_ADDR_LEB: putU32Padded(b, p, addressOf(s, r.addend)); break;
					case R.MEMORY_ADDR_SLEB: putS32Padded(b, p, addressOf(s, r.addend)); break;
					// relative to __memory_base / __table_base, which are 0 here (crt1 is written for PIC too)
					case R.MEMORY_ADDR_REL_SLEB: putS32Padded(b, p, addressOf(s, r.addend)); break;
					case R.MEMORY_ADDR_REL_SLEB64: putS64Padded(b, p, addressOf(s, r.addend)); break;
					case R.TABLE_INDEX_REL_SLEB: putS32Padded(b, p, this.isNull(s) ? 0 : slotOf(s)); break;
					case R.TABLE_INDEX_REL_SLEB64: putS64Padded(b, p, this.isNull(s) ? 0 : slotOf(s)); break;
					case R.MEMORY_ADDR_I32: putI32(b, p, addressOf(s, r.addend)); break;
					case R.MEMORY_ADDR_LEB64: putU64Padded(b, p, addressOf(s, r.addend)); break;
					case R.MEMORY_ADDR_SLEB64: putS64Padded(b, p, addressOf(s, r.addend)); break;
					case R.MEMORY_ADDR_I64: putI64(b, p, addressOf(s, r.addend)); break;
					case R.TYPE_INDEX_LEB: putU32Padded(b, p, typeOf(f.types[r.index])); break;
					case R.GLOBAL_INDEX_LEB: putU32Padded(b, p, indexOfGlobal(s)); break;
					case R.GLOBAL_INDEX_I32: putI32(b, p, indexOfGlobal(s)); break;
					case R.TABLE_NUMBER_LEB: {
						const t = this.target(s);
						if (t.name !== '__indirect_function_table') fail(`${f.name}: table ${t.name}: only __indirect_function_table is supported`);
						putU32Padded(b, p, 0);
						break;
					}
					default: fail(`${f.name}: relocation type ${r.type} at ${r.offset} is not supported`);
				}
			}
		};
		// function bodies, relocated
		const bodyOf = fn => {
			const w = new Writer();
			if (fn.synthetic === '__wasm_call_ctors') {	// calls the init functions, by priority
				const inits = [];
				for (const f of this.files) for (const i of f.initFuncs) inits.push({ p: i.priority, s: f.symbols[i.symbol] });
				inits.sort((a, b) => a.p - b.p);
				w.u32(0);
				for (const i of inits) { w.u8(0x10); w.u32(indexOfFunc(i.s)); }
				w.u8(0x0b);
				return w.done();
			}
			if (fn.synthetic === 'stub') { w.u32(0); w.u8(0x00); w.u8(0x0b); return w.done(); }
			const f = fn.file, body = f.bodies[fn.k];
			const b = f.raw.slice(body.start, body.end);
			apply(f, f.relocs.get(f.codeSection) || [], b, body.start - f.codeStart, body.end - f.codeStart, body.start - f.codeStart);
			return b;
		};
		// (relocating may add stubs to funcs)
		const bodies = [];
		for (let i = 0; i < funcs.length; i++) bodies.push(bodyOf(funcs[i]));
		// data: one active segment for all live initialised data (bss stays zero)
		let dataLo = Infinity, dataHi = 0;
		for (const sg of segs) if (rank(sg) < 2 && sg.end > sg.start) { dataLo = Math.min(dataLo, sg.address); dataHi = Math.max(dataHi, sg.address + sg.end - sg.start); }
		const data = dataHi > 0 ? new Uint8Array(dataHi - dataLo) : null;
		for (const sg of segs) {
			if (rank(sg) === 2) {
				// bss must be zero: check, since a .bss segment with bytes would be lost
				for (let i = sg.start; i < sg.end; i++) if (sg.file.raw[i] !== 0) fail(`${sg.file.name}: ${sg.name} is not zero`);
				continue;
			}
			const bytes = sg.file.raw.subarray(sg.start, sg.end).slice();
			apply(sg.file, sg.file.relocs.get(sg.file.dataSection) || [], bytes, sg.start - sg.file.dataStart, sg.end - sg.file.dataStart, sg.start - sg.file.dataStart);
			data.set(bytes, sg.address - dataLo);
		}
		// exports: memory, the entry, export_name and --export symbols
		const exports = [{ name: 'memory', kind: 2, index: 0 }];
		const exported = new Set(['memory']);
		const exportFunc = (name, s) => { if (!exported.has(name)) { exported.add(name); exports.push({ name, kind: 0, index: indexOfFunc(s) }); } };
		if (this.entry) exportFunc(this.entry, this.globalSyms.get(this.entry));
		for (const n of this.opts.exports || []) exportFunc(n, this.globalSyms.get(n));
		for (const f of this.files) for (const e of f.exports) {
			if (e.kind !== 0) continue;
			const s = f.symbols.find(s => s.kind === KIND.FUNCTION && s.index === e.index && !isUndefined(s));
			if (s && this.live.has(this.target(s))) exportFunc(e.name, s);
		}
		// the module
		section(out, SEC.TYPE, w => {
			w.u32(types.length);
			for (const t of types) { w.u8(0x60); w.u32(t.params.length); for (const p of t.params) w.u8(p); w.u32(t.results.length); for (const r of t.results) w.u8(r); }
		});
		if (funcImports.length) section(out, SEC.IMPORT, w => {
			w.u32(funcImports.length);
			for (const i of funcImports) { w.name(i.module); w.name(i.field); w.u8(0); w.u32(i.type); }
		});
		section(out, SEC.FUNCTION, w => { w.u32(funcs.length); for (const fn of funcs) w.u32(fn.type); });
		section(out, SEC.TABLE, w => { w.u32(1); w.u8(0x70); w.u8(1); w.u32(elems.length + 1); w.u32(elems.length + 1); });
		section(out, SEC.MEMORY, w => { w.u32(1); w.u8(0); w.u32(pages); });
		section(out, SEC.GLOBAL, w => {
			w.u32(globals.length);
			for (const g of globals) {
				w.u8(g.type); w.u8(g.mutable);
				const e = g.init;
				if (typeof e.v === 'object' && e.v && e.v.global !== undefined) fail(`global ${g.name}: initialised from a global`);
				w.u8(e.op);
				if (e.op === 0x41) w.s32(e.v); else if (e.op === 0x42) w.s64(e.v); else w.bytes(e.v);
				w.u8(0x0b);
			}
		});
		section(out, SEC.EXPORT, w => { w.u32(exports.length); for (const e of exports) { w.name(e.name); w.u8(e.kind); w.u32(e.index); } });
		if (elems.length) section(out, SEC.ELEM, w => { w.u32(1); w.u32(0); w.u8(0x41); w.s32(1); w.u8(0x0b); w.u32(elems.length); for (const e of elems) w.u32(e); });
		if (data) section(out, SEC.DATACOUNT, w => w.u32(1));
		section(out, SEC.CODE, w => {
			w.u32(bodies.length);
			for (const b of bodies) { w.u32(b.length); w.bytes(b); }
		});
		if (data) section(out, SEC.DATA, w => { w.u32(1); w.u32(0); w.u8(0x41); w.s32(dataLo); w.u8(0x0b); w.u32(data.length); w.bytes(data); });
		if (this.opts.names !== false) {
			out.u8(0);
			const w = new Writer();
			w.name('name');
			const sub = new Writer();
			const named = [];
			funcImports.forEach((i, n) => named.push([n, i.name]));
			funcs.forEach((fn, n) => { if (fn.name) named.push([nImports + n, fn.name]); });
			sub.u32(named.length);
			for (const [i, nm] of named) { sub.u32(i); sub.name(nm); }
			const sb = sub.done();
			w.u8(1); w.u32(sb.length); w.bytes(sb);
			const all = w.done();
			out.u32(all.length); out.bytes(all);
		}
		let map;
		if (this.opts.map) {	// the data symbols' addresses: [file, name, address, size]
			map = [];
			for (const f of this.files) for (const sym of f.symbols)
				if (sym.kind === KIND.DATA && !isUndefined(sym) && f.segments[sym.segment].address !== undefined)
					map.push([f.name, sym.name, f.segments[sym.segment].address + sym.offset, sym.size]);
			for (const sg of this.liveSegments) map.push([sg.file.name, '(' + sg.name + ')', sg.address, sg.end - sg.start]);
		}
		return { map, pulled: this.pulled, wasm: out.done().slice(), functions: nImports + funcs.length, dataSize: dataEnd - stackTop, tableSize: elems.length + 1 };
	}

	// a reference to the address of an undefined weak function is null
	isNull(s) { const t = this.target(s); return isUndefined(t) && isWeak(t); }

	// a call to an undefined weak function: an unreachable stub of its type
	weakStub(funcs, funcIndex, nImports, typeOf, t) {
		const key = 'weak\0' + t.name;
		if (!funcIndex.has(key)) {
			const imp = importOf(t.file, t);
			funcIndex.set(key, nImports + funcs.length);
			funcs.push({ synthetic: 'stub', type: typeOf(t.file.types[imp.type]), name: 'undefined_weak:' + t.name });
		}
		return funcIndex.get(key);
	}
}
export const parseObjectForTest = parseObject;

// a GNU archive of objects with its symbol table (the global symbols each defines), as llvm-ar
// writes; members: [{name, bytes}]. The sandbox's runtime pack keeps only the libc members a Clean
// program can need (tools/pack_runtime.mjs).
export function writeArchive(members) {
	const enc = new TextEncoder();
	const header = (name, size) => enc.encode(name.padEnd(16) + '0'.padEnd(12) + '0'.padEnd(6) + '0'.padEnd(6) + '644'.padEnd(8) + String(size).padEnd(10) + '`\n');
	let longNames = '';
	const names = members.map(m => {
		if (m.name.length < 16) return m.name + '/';
		const n = '/' + longNames.length; longNames += m.name + '/\n'; return n;
	});
	const syms = members.map(m => {
		const o = parseObject(m.bytes, m.name);
		return o.symbols.filter(s => s.kind !== KIND.SECTION && !isLocal(s) && !isUndefined(s)).map(s => s.name);
	});
	const symNames = syms.flat(), symBytes = symNames.reduce((n, x) => n + enc.encode(x).length + 1, 0);
	const symSize = 4 + 4 * symNames.length + symBytes;
	const pad = n => n + (n & 1);
	let off = 8 + 60 + pad(symSize) + (longNames ? 60 + pad(longNames.length) : 0);
	const offsets = members.map(m => { const o = off; off += 60 + pad(m.bytes.length); return o; });
	const out = new Uint8Array(off), dv = new DataView(out.buffer);
	let p = 0;
	const put = b => { out.set(b, p); p += b.length; };
	put(enc.encode('!<arch>\n'));
	put(header('/', symSize));
	dv.setUint32(p, symNames.length); p += 4;
	syms.forEach((list, i) => { for (const _ of list) { dv.setUint32(p, offsets[i]); p += 4; } });
	for (const n of symNames) { put(enc.encode(n)); out[p++] = 0; }
	if (symSize & 1) out[p++] = 0x0a;
	if (longNames) { put(header('//', longNames.length)); put(enc.encode(longNames)); if (longNames.length & 1) out[p++] = 0x0a; }
	members.forEach((m, i) => { put(header(names[i], m.bytes.length)); put(m.bytes); if (m.bytes.length & 1) out[p++] = 0x0a; });
	return out;
}

// an object without its debug sections (.debug_* and their reloc..debug_*, which the linker drops);
// they come after the code and data sections, so the relocations' section indices stay right
export function stripDebug(bytes) {
	const r = new Reader(bytes), keep = [bytes.subarray(0, 8)];
	r.p = 8;
	while (r.p < bytes.length) {
		const at = r.p, id = r.u8(), size = r.u32(), start = r.p;
		let drop = false;
		if (id === SEC.CUSTOM) { const n = new Reader(bytes, start, start + size).name(); drop = n.startsWith('.debug') || n.startsWith('reloc..debug'); }
		if (!drop) keep.push(bytes.subarray(at, start + size));
		r.p = start + size;
	}
	const out = new Uint8Array(keep.reduce((n, b) => n + b.length, 0));
	let p = 0; for (const b of keep) { out.set(b, p); p += b.length; }
	return out;
}

// a relocatable object with one data segment SEGNAME holding global data symbols, each 8-aligned:
// symbols [[name, Uint8Array]]. The sandbox writes clm's options object (heap_size,
// ab_stack_size, flags) with it.
export function dataObject(segName, symbols) {
	const out = new Writer();
	out.bytes(new Uint8Array([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0]));
	let size = 0;
	const at = symbols.map(([, b]) => { const o = size; size += (b.length + 7) & ~7; return o; });
	const bytes = new Uint8Array(size);
	symbols.forEach(([, b], i) => bytes.set(b, at[i]));
	section(out, SEC.DATACOUNT, w => w.u32(1));
	section(out, SEC.DATA, w => { w.u32(1); w.u32(0); w.u8(0x41); w.s32(0); w.u8(0x0b); w.u32(size); w.bytes(bytes); });
	section(out, SEC.CUSTOM, w => {
		w.name('linking'); w.u32(2);
		const st = new Writer();
		st.u32(symbols.length);
		symbols.forEach(([name, b], i) => { st.u8(KIND.DATA); st.u32(0); st.name(name); st.u32(0); st.u32(at[i]); st.u32(b.length); });
		const sb = st.done(); w.u8(8); w.u32(sb.length); w.bytes(sb);
		const si = new Writer();
		si.u32(1); si.name(segName); si.u32(3); si.u32(0);
		const ib = si.done(); w.u8(5); w.u32(ib.length); w.bytes(ib);
	});
	return out.done().slice();
}
export const readArchive = parseArchive;	// {members: [{name, data}], index}
