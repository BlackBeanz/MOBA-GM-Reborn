// Legacy npm libraries occasionally rely on Node's process global.
// Supply only the small browser process implementation; no Node server APIs.
import process from 'process/browser.js';
export { process };
