// wasi.js: a WASI (preview 1) with files in memory, for the sandbox's tools (BACKLOG XC-26): cocl,
// bcgen, bclink, bcstrip and bcprelink are WASI command modules. Runs in a browser worker and in node.
//
//   const fs = new MemFS();  fs.write('/src/Main.icl', text);
//   const r = await runWasi(module, fs, { args: ['cocl', ...], stdout: s => ..., stderr: s => ... });
//   r.code, r.ms
//
// One preopened folder, "/" (fd 3: opts.root, default the MemFS's root); paths are absolute in it. Folders exist when made or when a file is
// in them. Times are the MemFS's own clock (each write is later than the one before), so tools that
// compare file times see a consistent order.

const E = { SUCCESS: 0, BADF: 8, EXIST: 20, INVAL: 28, ISDIR: 31, NOENT: 44, NOSYS: 52, NOTDIR: 54, NOTEMPTY: 55, SPIPE: 70 };
const T = { CHAR: 2, DIR: 3, FILE: 4 };

export class WasiExit extends Error {
	constructor(code) { super(`exit ${code}`); this.code = code; }
}

export function normalize(path) {
	const out = [];
	for (const part of path.split('/')) {
		if (part === '' || part === '.') continue;
		if (part === '..') out.pop(); else out.push(part);
	}
	return '/' + out.join('/');
}

const parentOf = p => p === '/' ? '/' : p.slice(0, p.lastIndexOf('/')) || '/';

// the files: path -> {data (capacity), size, mtime (ns, BigInt)}
export class MemFS {
	constructor() {
		this.files = new Map();
		this.dirs = new Set(['/']);
		this.clock = BigInt(Date.UTC(2026, 0, 1)) * 1000000n;
	}
	tick() { this.clock += 1000000000n; return this.clock; }	// a second per change
	mkdirs(dir) {
		for (let d = normalize(dir); !this.dirs.has(d); d = parentOf(d)) this.dirs.add(d);
	}
	write(path, content) {
		path = normalize(path);
		const data = typeof content === 'string' ? new TextEncoder().encode(content) : new Uint8Array(content);
		this.mkdirs(parentOf(path));
		this.files.set(path, { data, size: data.length, mtime: this.tick() });
	}
	read(path) {
		const f = this.files.get(normalize(path));
		return f ? f.data.slice(0, f.size) : null;
	}
	text(path) {
		const b = this.read(path);
		return b ? new TextDecoder().decode(b) : null;
	}
	exists(path) { path = normalize(path); return this.files.has(path) || this.dirs.has(path); }
	remove(path) { this.files.delete(normalize(path)); }
	// the names in a folder
	list(dir) {
		dir = normalize(dir);
		const pre = dir === '/' ? '/' : dir + '/', names = new Set();
		for (const p of [...this.files.keys(), ...this.dirs])
			if (p.startsWith(pre) && p.length > pre.length) names.add(p.slice(pre.length).split('/')[0]);
		return [...names].sort();
	}
	// a copy that shares the file contents (copy on write: writes replace data)
	clone() {
		const c = new MemFS();
		for (const [p, f] of this.files) c.files.set(p, { data: f.data, size: f.size, mtime: f.mtime });
		c.dirs = new Set(this.dirs);
		c.clock = this.clock;
		return c;
	}
}

export function makeWasi(fs, opts = {}) {
	const enc = new TextEncoder();
	const args = opts.args || ['program'];
	const env = Object.entries(opts.env || {}).map(([k, v]) => `${k}=${v}`);
	const sinks = { 1: opts.stdout || (() => {}), 2: opts.stderr || (() => {}) };
	const decoders = { 1: new TextDecoder(), 2: new TextDecoder() };
	const stdin = typeof opts.stdin === 'string' ? enc.encode(opts.stdin) : (opts.stdin || new Uint8Array(0));
	let stdinPos = 0;
	let memory = null;
	const mem = () => new DataView(memory.buffer);
	const bytes = () => new Uint8Array(memory.buffer);
	const dec = new TextDecoder();
	// fd -> {dir: path} or {path, pos, append}
	const fds = new Map([[3, { dir: opts.root || '/' }]]);	// opts.root: the folder the program sees as "/" 
	let nextFd = 4;
	const pathAt = (fd, p, l) => {
		const base = fds.get(fd);
		if (!base || base.dir === undefined) return null;
		return normalize(base.dir + '/' + dec.decode(bytes().subarray(p, p + l)));
	};
	function strings(list, countPtr, sizePtr) {
		mem().setUint32(countPtr, list.length, true);
		mem().setUint32(sizePtr, list.reduce((n, s) => n + enc.encode(s).length + 1, 0), true);
		return E.SUCCESS;
	}
	function fill(list, ptrs, buf) {
		for (const s of list) {
			const b = enc.encode(s);
			mem().setUint32(ptrs, buf, true); ptrs += 4;
			bytes().set(b, buf); bytes()[buf + b.length] = 0; buf += b.length + 1;
		}
		return E.SUCCESS;
	}
	function iovecs(iovs, n) {
		const v = [];
		for (let i = 0; i < n; i++) v.push([mem().getUint32(iovs + 8 * i, true), mem().getUint32(iovs + 8 * i + 4, true)]);
		return v;
	}
	// inode numbers per path, so that two files are told apart (the Clean runtime's FOpen compares
	// them to refuse a file that is open already: IDE-89, clyde-lsp's temporary files)
	const inodes = new Map();
	const ino = path => { if (!inodes.has(path)) inodes.set(path, BigInt(inodes.size + 1)); return inodes.get(path); };
	function filestat(p, type, size, mtime, path) {
		const m = mem();
		for (let i = 0; i < 64; i += 8) m.setBigUint64(p + i, 0n, true);
		if (path !== undefined) m.setBigUint64(p + 8, ino(path), true);
		m.setUint8(p + 16, type);
		m.setBigUint64(p + 24, 1n, true);
		m.setBigUint64(p + 32, BigInt(size), true);
		for (const o of [40, 48, 56]) m.setBigUint64(p + o, mtime || 0n, true);
		return E.SUCCESS;
	}
	function grow(file, size) {
		if (size > file.data.length) {
			const bigger = new Uint8Array(Math.max(size, file.data.length * 2, 4096));
			bigger.set(file.data.subarray(0, file.size));
			file.data = bigger;
		}
		if (size > file.size) file.size = size;
	}
	// a file being written gets its own buffer (MemFS.clone shares them)
	function writable(path) {
		const f = fs.files.get(path);
		if (!f.own) { f.data = f.data.slice(0, Math.max(f.size, 16)); f.own = true; }
		return f;
	}
	const wasi = {
		args_sizes_get: (c, s) => strings(args, c, s),
		args_get: (p, b) => fill(args, p, b),
		environ_sizes_get: (c, s) => strings(env, c, s),
		environ_get: (p, b) => fill(env, p, b),
		fd_write(fd, iovs, n, written) {
			let total = 0;
			if (fd === 1 || fd === 2) {
				for (const [p, l] of iovecs(iovs, n)) {
					const s = decoders[fd].decode(bytes().subarray(p, p + l), { stream: true });
					if (s) sinks[fd](s);
					total += l;
				}
			} else {
				const f = fds.get(fd);
				if (!f || f.path === undefined) return E.BADF;
				const file = writable(f.path);
				if (f.append) f.pos = file.size;
				for (const [p, l] of iovecs(iovs, n)) {
					grow(file, f.pos + l);
					file.data.set(bytes().subarray(p, p + l), f.pos);
					f.pos += l; total += l;
				}
				file.mtime = fs.tick();
			}
			mem().setUint32(written, total, true);
			return E.SUCCESS;
		},
		fd_read(fd, iovs, n, read) {
			let total = 0;
			if (fd === 0) {
				for (const [p, l] of iovecs(iovs, n)) {
					const k = Math.min(l, stdin.length - stdinPos);
					bytes().set(stdin.subarray(stdinPos, stdinPos + k), p);
					stdinPos += k; total += k;
					if (k < l) break;
				}
			} else {
				const f = fds.get(fd);
				if (!f || f.path === undefined) return E.BADF;
				const file = fs.files.get(f.path);
				for (const [p, l] of iovecs(iovs, n)) {
					const k = Math.max(0, Math.min(l, file.size - f.pos));
					bytes().set(file.data.subarray(f.pos, f.pos + k), p);
					f.pos += k; total += k;
					if (k < l) break;
				}
			}
			mem().setUint32(read, total, true);
			return E.SUCCESS;
		},
		fd_pread: () => E.NOSYS,
		fd_pwrite: () => E.NOSYS,
		fd_close(fd) {
			if (fd <= 2) return E.SUCCESS;
			return fds.delete(fd) ? E.SUCCESS : E.BADF;
		},
		fd_seek(fd, offset, whence, newOffset) {
			if (fd <= 2) return E.SPIPE;
			const f = fds.get(fd);
			if (!f || f.path === undefined) return E.BADF;
			const base = whence === 0 ? 0 : whence === 1 ? f.pos : fs.files.get(f.path).size;
			const pos = base + Number(offset);
			if (pos < 0) return E.INVAL;
			f.pos = pos;
			mem().setBigUint64(newOffset, BigInt(pos), true);
			return E.SUCCESS;
		},
		fd_tell(fd, p) {
			const f = fds.get(fd);
			if (!f || f.path === undefined) return E.BADF;
			mem().setBigUint64(p, BigInt(f.pos), true);
			return E.SUCCESS;
		},
		fd_sync: () => E.SUCCESS,
		fd_datasync: () => E.SUCCESS,
		fd_advise: () => E.SUCCESS,
		fd_fdstat_get(fd, p) {
			const f = fds.get(fd);
			const type = fd <= 2 ? T.CHAR : !f ? 0 : f.dir !== undefined ? T.DIR : T.FILE;
			if (!type) return E.BADF;
			const m = mem();
			m.setUint8(p, type); m.setUint16(p + 2, f && f.append ? 1 : 0, true);
			m.setBigUint64(p + 8, 0xffffffffffffffffn, true); m.setBigUint64(p + 16, 0xffffffffffffffffn, true);
			return E.SUCCESS;
		},
		fd_fdstat_set_flags: () => E.SUCCESS,
		fd_filestat_get(fd, p) {
			if (fd <= 2) return filestat(p, T.CHAR, 0);
			const f = fds.get(fd);
			if (!f) return E.BADF;
			if (f.dir !== undefined) return filestat(p, T.DIR, 0, 0n, f.dir);
			const file = fs.files.get(f.path);
			return filestat(p, T.FILE, file.size, file.mtime, f.path);
		},
		fd_filestat_set_size(fd, size) {
			const f = fds.get(fd);
			if (!f || f.path === undefined) return E.BADF;
			const n = Number(size), file = writable(f.path);
			if (n <= file.size) { file.data.fill(0, n, file.size); file.size = n; } else grow(file, n);
			return E.SUCCESS;
		},
		fd_filestat_set_times: () => E.SUCCESS,
		fd_prestat_get(fd, p) {
			if (fd !== 3) return E.BADF;
			mem().setUint32(p, 0, true); mem().setUint32(p + 4, 1, true);
			return E.SUCCESS;
		},
		fd_prestat_dir_name(fd, p, l) {
			if (fd !== 3) return E.BADF;
			bytes()[p] = 47;	// "/"
			return E.SUCCESS;
		},
		fd_readdir(fd, buf, len, cookie, used) {
			const f = fds.get(fd);
			if (!f || f.dir === undefined) return E.BADF;
			const names = ['.', '..', ...fs.list(f.dir)];
			let off = 0;
			for (let i = Number(cookie); i < names.length; i++) {
				const nb = enc.encode(names[i]), path = normalize(f.dir + '/' + names[i]);
				const ent = new Uint8Array(24 + nb.length), dv = new DataView(ent.buffer);
				dv.setBigUint64(0, BigInt(i + 1), true);
				dv.setUint32(16, nb.length, true);
				dv.setUint8(20, fs.dirs.has(path) || i < 2 ? T.DIR : T.FILE);
				ent.set(nb, 24);
				const k = Math.min(ent.length, len - off);
				bytes().set(ent.subarray(0, k), buf + off);
				off += k;
				if (off >= len) break;
			}
			mem().setUint32(used, off, true);
			return E.SUCCESS;
		},
		path_open(dirfd, dirflags, p, l, oflags, rightsBase, rightsInheriting, fdflags, fdOut) {
			const path = pathAt(dirfd, p, l);
			if (path === null) return E.BADF;
			if (fs.dirs.has(path)) {
				if (oflags & 1 && oflags & 4) return E.EXIST;
				const fd = nextFd++;
				fds.set(fd, { dir: path });
				mem().setUint32(fdOut, fd, true);
				return E.SUCCESS;
			}
			const exists = fs.files.has(path);
			if (oflags & 2) return exists ? E.NOTDIR : E.NOENT;	// O_DIRECTORY
			if (!fs.dirs.has(parentOf(path))) return E.NOENT;
			if (!exists) {
				if (!(oflags & 1)) return E.NOENT;	// O_CREAT
				fs.files.set(path, { data: new Uint8Array(0), size: 0, mtime: fs.tick(), own: true });
			} else if ((oflags & 1) && (oflags & 4)) return E.EXIST;	// O_EXCL
			if (oflags & 8) fs.files.set(path, { data: new Uint8Array(0), size: 0, mtime: fs.tick(), own: true });	// O_TRUNC
			const fd = nextFd++;
			fds.set(fd, { path, pos: 0, append: (fdflags & 1) !== 0 });
			mem().setUint32(fdOut, fd, true);
			return E.SUCCESS;
		},
		path_filestat_get(fd, flags, p, l, out) {
			const path = pathAt(fd, p, l);
			if (path === null) return E.BADF;
			if (fs.dirs.has(path)) return filestat(out, T.DIR, 0, 0n, path);
			const file = fs.files.get(path);
			return file ? filestat(out, T.FILE, file.size, file.mtime, path) : E.NOENT;
		},
		path_filestat_set_times: () => E.SUCCESS,
		path_create_directory(fd, p, l) {
			const path = pathAt(fd, p, l);
			if (path === null) return E.BADF;
			if (fs.dirs.has(path) || fs.files.has(path)) return E.EXIST;
			if (!fs.dirs.has(parentOf(path))) return E.NOENT;
			fs.dirs.add(path);
			return E.SUCCESS;
		},
		path_remove_directory(fd, p, l) {
			const path = pathAt(fd, p, l);
			if (path === null) return E.BADF;
			if (!fs.dirs.has(path)) return E.NOENT;
			if (fs.list(path).length) return E.NOTEMPTY;
			fs.dirs.delete(path);
			return E.SUCCESS;
		},
		path_unlink_file(fd, p, l) {
			const path = pathAt(fd, p, l);
			if (path === null) return E.BADF;
			if (fs.dirs.has(path)) return E.ISDIR;
			return fs.files.delete(path) ? E.SUCCESS : E.NOENT;
		},
		path_rename(fd, p, l, fd2, p2, l2) {
			const a = pathAt(fd, p, l), b = pathAt(fd2, p2, l2);
			if (a === null || b === null) return E.BADF;
			if (!fs.files.has(a)) return E.NOENT;
			fs.files.set(b, fs.files.get(a)); fs.files.delete(a);
			return E.SUCCESS;
		},
		clock_res_get(id, p) { mem().setBigUint64(p, 1000n, true); return E.SUCCESS; },
		clock_time_get(id, precision, p) {
			const ns = id === 0 ? BigInt(Date.now()) * 1000000n : BigInt(Math.round(performance.now() * 1e6));
			mem().setBigUint64(p, ns, true);
			return E.SUCCESS;
		},
		random_get(p, l) { crypto.getRandomValues(bytes().subarray(p, p + l)); return E.SUCCESS; },
		sched_yield: () => E.SUCCESS,
		poll_oneoff: () => E.NOSYS,
		proc_exit(code) { throw new WasiExit(code); },
	};
	const missing = new Set();
	return {
		imports(module) {
			const w = {};
			for (const imp of WebAssembly.Module.imports(module))
				if (imp.module === 'wasi_snapshot_preview1' && imp.kind === 'function') {
					const f = wasi[imp.name] || ((...a) => { missing.add(imp.name); return E.NOSYS; });
					w[imp.name] = opts.trace ? (...a) => { const r = f(...a); opts.trace(imp.name, a, r); return r; } : f;
				}
			return { wasi_snapshot_preview1: w };
		},
		setMemory(m) { memory = m; },
		flush() {
			for (const fd of [1, 2]) { const s = decoders[fd].decode(); if (s) sinks[fd](s); }
		},
		missing,
	};
}

// runs a command module (a WebAssembly.Module) to its end: {code, ms, missing}
export async function runWasi(module, fs, opts = {}) {
	const w = makeWasi(fs, opts);
	const t0 = performance.now();
	const instance = await WebAssembly.instantiate(module, w.imports(module));
	w.setMemory(instance.exports.memory);
	let code = 0;
	try {
		instance.exports._start();
	} catch (e) {
		if (e instanceof WasiExit) code = e.code;
		else { w.flush(); throw e; }
	}
	w.flush();
	return { code, ms: performance.now() - t0, missing: [...w.missing] };
}
