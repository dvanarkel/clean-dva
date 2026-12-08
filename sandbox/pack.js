// pack.js: many files in one (the sandbox's library packs, BACKLOG XC-26). Layout: "CLPK", the
// length of a JSON header (u32, little endian), the header {meta, files: [[path, size], ...]}, then
// the files' bytes one after the other. The site serves packs gzipped (name.pack.gz).

const MAGIC = 0x4b504c43;	// "CLPK"

export function writePack(files, meta = {}) {	// files: [[path, Uint8Array]]
	const enc = new TextEncoder();
	const header = enc.encode(JSON.stringify({ meta, files: files.map(([p, b]) => [p, b.length]) }));
	const total = 8 + header.length + files.reduce((n, [, b]) => n + b.length, 0);
	const out = new Uint8Array(total), dv = new DataView(out.buffer);
	dv.setUint32(0, MAGIC, true); dv.setUint32(4, header.length, true);
	out.set(header, 8);
	let off = 8 + header.length;
	for (const [, b] of files) { out.set(b, off); off += b.length; }
	return out;
}

// {meta, files: [[path, Uint8Array]]}; the files share the pack's buffer
export function readPack(bytes) {
	const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	if (dv.getUint32(0, true) !== MAGIC) throw new Error('not a library pack');
	const n = dv.getUint32(4, true);
	const header = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + n)));
	let off = 8 + n;
	const files = header.files.map(([p, size]) => { const b = bytes.subarray(off, off + size); off += size; return [p, b]; });
	return { meta: header.meta, files };
}

// gunzips a fetched or read .gz (browsers and node 18+ have DecompressionStream)
export async function gunzip(bytes) {
	const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
	return new Uint8Array(await new Response(s).arrayBuffer());
}
