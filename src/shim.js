/* محاكاة خدمات Google داخل المتصفح: للنسخة التجريبية والاختبار فقط، لا تحفظ شيئًا */
const P_ = {}, C_ = {}, F_ = {}, B_ = {}; let uid_ = 0;
const PropertiesService = {getScriptProperties: () => ({getProperty: k => k in P_ ? P_[k] : null, setProperty: (k, v) => { if (String(v).length > 9000) throw new Error('قيمة أكبر من المسموح'); P_[k] = String(v); }})};
const CacheService = {getScriptCache: () => ({get: k => k in C_ ? C_[k] : null, put: (k, v) => { C_[k] = String(v); }})};
const LockService = {getScriptLock: () => ({tryLock: () => true, releaseLock() {}})};
const Logger = {log: s => console.log(s)};
const ContentService = {MimeType:{JSON:'json'}, createTextOutput: s => ({setMimeType: () => s})};
const bin_ = s => Array.from(atob(s), c => c.charCodeAt(0));
const Utilities = {DigestAlgorithm:{SHA_256:1}, Charset:{UTF_8:1}, getUuid: () => crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-axxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16)),
  base64Decode: s => bin_(s), base64Encode: b => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.slice(i, i + 8192)); return btoa(s); },
  newBlob: (b, m, n) => ({getBytes: () => b, getContentType: () => m, getName: () => n}),
  computeDigest: (a, str) => { // SHA-256
    const K = [], H = []; let n = 2; while (K.length < 64) { let p = true; for (let i = 2; i * i <= n; i++) if (n % i === 0) { p = false; break; } if (p) { if (H.length < 8) H.push((Math.sqrt(n) % 1) * 4294967296 | 0); K.push((Math.cbrt(n) % 1) * 4294967296 | 0); } n++; }
    const u = new TextEncoder().encode(str), L = u.length, N = ((L + 8 >> 6) + 1) * 64, m = new Uint8Array(N), dv = new DataView(m.buffer); m.set(u); m[L] = 128; dv.setUint32(N - 4, L * 8 >>> 0); dv.setUint32(N - 8, Math.floor(L / 536870912));
    const r = (x, k) => x >>> k | x << 32 - k, w = new Int32Array(64);
    for (let o = 0; o < N; o += 64) { for (let i = 0; i < 16; i++) w[i] = dv.getInt32(o + i * 4); for (let i = 16; i < 64; i++) { const a = w[i - 15], b = w[i - 2]; w[i] = w[i - 16] + (r(a, 7) ^ r(a, 18) ^ a >>> 3) + w[i - 7] + (r(b, 17) ^ r(b, 19) ^ b >>> 10) | 0; }
      let [a, b, c, d, e, f, g, h] = H; for (let i = 0; i < 64; i++) { const t = h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + (e & f ^ ~e & g) + K[i] + w[i] | 0, t2 = (r(a, 2) ^ r(a, 13) ^ r(a, 22)) + (a & b ^ a & c ^ b & c) | 0; h = g; g = f; f = e; e = d + t | 0; d = c; c = b; b = a; a = t + t2 | 0; }
      [a, b, c, d, e, f, g, h].forEach((v, i) => H[i] = H[i] + v | 0); }
    return H.flatMap(v => [24, 16, 8, 0].map(s => v << 24 - s >> 24)); }};
class Sheet_ { constructor(n) { this.n = n; this.d = []; this.max = 1000; }
  getName() { return this.n; } getMaxRows() { return this.max; } setFrozenRows() {} insertRowsAfter(a, k) { this.max += k; }
  getLastRow() { let i = this.d.length; while (i && !(this.d[i - 1] || []).some(x => x !== '')) i--; return i; }
  deleteRows(a, k) { this.d.splice(a - 1, k); this.max -= k; }
  getRange(r, c, h = 1, w = 1) { const s = this; if (r < 1 || c < 1 || h < 1 || w < 1 || r + h - 1 > s.max) throw new Error('نطاق غير صحيح');
    const R = {setNumberFormat: () => R, getValues: () => Array.from({length:h}, (_, i) => Array.from({length:w}, (_, j) => (s.d[r - 1 + i] || [])[c - 1 + j] ?? '')),
      setValues: v => { if (v.length !== h || v.some(x => x.length !== w)) throw new Error('أبعاد غير متطابقة'); v.forEach((x, i) => x.forEach((y, j) => { if (String(y).length > 50000) throw new Error('خلية أكبر من المسموح'); (s.d[r - 1 + i] = s.d[r - 1 + i] || [])[c - 1 + j] = String(y); })); return R; }, setValue: y => R.setValues([[y]])}; return R; } }
const SpreadsheetApp = {flush() {}, openById: id => B_[id], create: n => { const S = [new Sheet_('Sheet1')], id = 'ss' + ++uid_; return B_[id] = {getId: () => id, getUrl: () => 'https://docs.google.com/spreadsheets/d/demo', getSheets: () => S, insertSheet: n => { const s = new Sheet_(n); S.push(s); return s; }, getSheetByName: n => S.find(s => s.n === n) || null, deleteSheet: s => S.splice(S.indexOf(s), 1)}; }};
const DriveApp = {getFileById: id => ({getBlob: () => F_[id], setTrashed: () => { delete F_[id]; }}), getFolderById: () => DIR_, createFolder: () => DIR_};
const DIR_ = {getId: () => 'dir', createFile: b => { const id = 'f' + ++uid_; F_[id] = b; return {getId: () => id}; }};
