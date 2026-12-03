/* Local-only startup. The existing React app replaces #content after worker initialization. */
window.inCordova = false;
window.bbgmPrefix = '/';
window.bbgmVersion = '__VERSION_PLACEHOLDER__';
window.rebornBuildId = '__BUILD_ID_PLACEHOLDER__';
try { if (localStorage.getItem('reborn.ui.density') === 'compact') document.documentElement.dataset.rebornDensity = 'compact'; } catch (e) {}
window.useSharedWorker = typeof SharedWorker !== 'undefined';
window.tld = 'com';
window.enableLogging = false;
window.googletag = {cmd: []};
window.bbgmAds = {cmd: {push() {}}, refresh() {}, init() { return Promise.resolve(); }};
window.rebornStartupError = function(message) {
  const status = document.getElementById('startup-status');
  if (status) { status.textContent = 'Startup failed: ' + message + '. Open F12 → Console for details. Check the launcher for build errors.'; status.setAttribute('role','alert'); }
};
window.addEventListener('error', e => { if (document.getElementById('loading-msg')) window.rebornStartupError(e.message || 'A game file could not load'); });
window.addEventListener('unhandledrejection', e => { if (document.getElementById('loading-msg')) window.rebornStartupError(String(e.reason)); });
if (!window.indexedDB || !window.Worker || !window.IDBObjectStore || !window.IDBIndex || !window.IDBObjectStore.prototype.getAll || !window.IDBIndex.prototype.getAll || !window.IDBObjectStore.prototype.getAllKeys || !window.IDBIndex.prototype.getAllKeys || !window.fetch || !window.URLSearchParams || !Object.entries || !Object.values) {
  window.rebornStartupError('Use an up-to-date Chrome, Edge or Firefox with IndexedDB enabled');
} else {
  const script = document.createElement('script');
  script.src = '/gen/ui.js?v='+encodeURIComponent(window.rebornBuildId);
  script.onerror = () => window.rebornStartupError('UI bundle missing. Run npm run build');
  document.body.appendChild(script);
  setTimeout(() => { const status=document.getElementById('startup-status'); if (status && status.getAttribute('role') !== 'alert') status.textContent = 'Still loading. If this persists, open F12 → Console and check the Node terminal. Do not clear browser data: it contains your saves.'; }, 20000);
}
