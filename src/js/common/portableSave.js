'use strict';

// Portable career files contain ordinary JSON, optionally wrapped in RFC 1952 gzip.
// Keep this boundary independent of IndexedDB and the simulation's save schema.
const MAX_INFLATED_BYTES = 512 * 1024 * 1024;
const gzipAvailable = () => typeof CompressionStream === 'function';
const gunzipAvailable = () => typeof DecompressionStream === 'function';

async function encodeLeague(data, compressed = true) {
    const blob = new Blob([JSON.stringify(data)], {type: 'application/json'});
    if (!compressed) return blob;
    if (!gzipAvailable()) throw Error('Compressed export is unavailable in this browser. Select JSON instead.');
    if (blob.size > MAX_INFLATED_BYTES) throw Error('Career exceeds the compressed import size limit. Select JSON instead.');
    return new Response(blob.stream().pipeThrough(new CompressionStream('gzip'))).blob().then(b => b.slice(0, b.size, 'application/gzip'));
}

async function decodeLeague(file, limit = MAX_INFLATED_BYTES) {
    const header = new Uint8Array(await file.slice(0, 2).arrayBuffer());
    const compressed = header[0] === 31 && header[1] === 139;
    let plain = file;
    if (compressed) {
        if (!gunzipAvailable()) throw Error('Compressed import is unavailable in this browser. Decompress the file to JSON first.');
        const reader = file.stream().pipeThrough(new DecompressionStream('gzip')).getReader();
        const chunks = [];
        let bytes = 0;
        try {
            for (;;) {
                const {done, value} = await reader.read();
                if (done) break;
                bytes += value.byteLength;
                if (bytes > limit) throw Error('Decompressed career exceeds the supported size limit.');
                chunks.push(value);
            }
            plain = new Blob(chunks, {type: 'application/json'});
        } catch (error) {
            try { await reader.cancel(); } catch (_) {}
            throw Error('Could not decompress career: ' + error.message);
        } finally {
            reader.releaseLock();
        }
    }
    let data;
    try { data = JSON.parse((await plain.text()).replace(/^\uFEFF/, '')); }
    catch (error) { throw Error('Invalid league JSON: ' + error.message); }
    if (data && data.format === 'mobagm-packed-json-v1') throw Error('This is an experimental packed save. Unpack it to ordinary JSON with the standalone save utility first.');
    return data;
}

module.exports = {encodeLeague, decodeLeague, gzipAvailable, gunzipAvailable, MAX_INFLATED_BYTES};
