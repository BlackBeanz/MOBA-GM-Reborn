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
  if (status) { status.textContent = 'Unable to start the game. ' + message + '. See the troubleshooting guide below.'; status.setAttribute('role','alert'); }
};
window.addEventListener('error', e => { if (document.getElementById('loading-msg')) window.rebornStartupError(e.message || 'A game file could not load'); });
window.addEventListener('unhandledrejection', e => { if (document.getElementById('loading-msg')) window.rebornStartupError(String(e.reason)); });
if (!window.indexedDB || !window.Worker || !window.IDBObjectStore || !window.IDBIndex || !window.IDBObjectStore.prototype.getAll || !window.IDBIndex.prototype.getAll || !window.IDBObjectStore.prototype.getAllKeys || !window.IDBIndex.prototype.getAllKeys || !window.fetch || !window.URLSearchParams || !Object.entries || !Object.values) {
  window.rebornStartupError('Use an up-to-date Chrome, Edge or Firefox with IndexedDB enabled');
} else {
  const script = document.createElement('script');
  script.src = '/gen/ui.js?v='+encodeURIComponent(window.rebornBuildId);
  script.onerror = () => window.rebornStartupError('A game file could not load. Reload the page or contact the test organizer');
  document.body.appendChild(script);
  setTimeout(() => { const status=document.getElementById('startup-status'); if (status && status.getAttribute('role') !== 'alert') status.textContent = 'Still loading? Reload the page once. Do not clear site data; it contains your careers.'; }, 20000);
}
