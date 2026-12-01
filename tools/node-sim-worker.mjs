import {parentPort} from 'node:worker_threads';
globalThis.self={postMessage:data=>parentPort.postMessage(data)};
await import('../src/js/worker/sim-worker.mjs');
parentPort.on('message',data=>self.onmessage({data}));
