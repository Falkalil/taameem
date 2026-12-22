/**
 * منصة التعاميم المدرسية — الخادم (Google Apps Script)
 * إعداد: أ. فهد الشيخي
 * يحفظ البيانات في ملف Google Sheet، ومرفقات التعاميم في مجلد خاص، داخل حساب Google الخاص بالمدرسة.
 * التثبيت: الصق هذا الكود كاملاً ثم: نشر ← عملية نشر جديدة ← تطبيق ويب (التنفيذ: أنا، الوصول: أي شخص).
 * نسيت كلمة المرور؟ اختر الدالة resetPassword من الأعلى واضغط تشغيل، ثم انظر «سجل التنفيذ».
 */
const VERSION = 1;
const SHEETS = {
  teachers: ['tid','token','name','phone','job','createdAt'],
  circulars: ['cid','title','number','hdate','gdate','due','kind','body','fileId','fileName','mime','status','ver','hash','createdAt'],
  recipients: ['rid','cid','tid','name','job','sentAt','viewedAt','doneAt'],
  signs: ['rid','cid','data'],
  log: ['t','who','action','details']
};
const DEFAULTS = {school:'', edu:'', principal:'', phone:'', logo:''};

function doGet() { return out_({ok:true, data:'منصة التعاميم تعمل'}); }
function doPost(e) {
  try { return out_({ok:true, data: handle_(JSON.parse(e.postData.contents))}); }
  catch (err) { return out_({ok:false, error: String(err && err.message || err)}); }
}
const out_ = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
const props_ = () => PropertiesService.getScriptProperties();

/* يولّد كلمة مرور جديدة للمسؤول ويعرضها في سجل التنفيذ */
function resetPassword() {
  const p = String(Math.floor(10000000 + Math.random() * 90000000));
  setPass_(p);
  Logger.log('كلمة المرور الجديدة: ' + p);
}

function handle_(p) {
  const f = ACTIONS[p.action];
  if (!f || !Object.prototype.hasOwnProperty.call(ACTIONS, p.action)) throw new Error('إجراء غير معروف');
  if (f.admin) admin_(p);
  if (!f.write) return f.run(p);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) throw new Error('الخادم مشغول، حاول بعد لحظات');
  try { return f.run(p); } finally { SpreadsheetApp.flush(); lock.releaseLock(); }
}

const ACTIONS = {
  hello: {run: () => {
    if (!props_().getProperty('pass')) return {claimed:false, version:VERSION};
    const s = settings_(); return {claimed:true, version:VERSION, school:s.school, edu:s.edu, logo:s.logo};
  }},
  /* أول من يفتح المنصة بعد النشر يحدد اسم المدرسة وكلمة المرور، ولا يمكن تكرارها */
  claim: {write:true, run: p => {
    if (props_().getProperty('pass')) throw new Error('المنصة مفعّلة من قبل. ادخل بكلمة المرور.');
    if (String(p.pass || '').length < 8) throw new Error('كلمة المرور 8 خانات على الأقل');
    if (!clean_(p.school, 120)) throw new Error('اكتب اسم المدرسة');
    db_();
    saveSettings_({school:p.school, edu:p.edu, principal:p.principal, logo:''});
    setPass_(String(p.pass));
    log_('المسؤول', 'تفعيل المنصة', '');
    return session_();
  }},
  login: {run: p => {
    limit_('admin', 15);
    if (!checkPass_(p.pass)) { fail_('admin'); throw new Error('كلمة المرور غير صحيحة'); }
    return session_();
  }},
  changePass: {admin:true, write:true, run: p => {
    limit_('admin', 15);
    if (!checkPass_(p.old)) { fail_('admin'); throw new Error('كلمة المرور الحالية غير صحيحة'); }
    if (String(p.pass || '').length < 8) throw new Error('كلمة المرور 8 خانات على الأقل');
    setPass_(String(p.pass));
    log_('المسؤول', 'تغيير كلمة المرور', '');
    return session_();
  }},
  data: {admin:true, run: () => {
    const cnt = {};
    read_('recipients').forEach(r => { const c = cnt[r.cid] = cnt[r.cid] || {total:0, viewed:0, done:0, sent:0}; c.total++; if (r.viewedAt) c.viewed++; if (r.doneAt) c.done++; if (r.sentAt) c.sent++; });
    return {settings: settings_(), teachers: read_('teachers'),
      circulars: read_('circulars').map(c => Object.assign(pubC_(c), {counts: cnt[c.cid] || {total:0, viewed:0, done:0, sent:0}})).sort((a, b) => b.createdAt - a.createdAt),
      sheetUrl: db_().getUrl()};
  }},
  saveSettings: {admin:true, write:true, run: p => { saveSettings_(p.settings || {}); log_('المسؤول', 'تعديل بيانات المدرسة', ''); return settings_(); }},

  importTeachers: {admin:true, write:true, run: p => {
    const all = read_('teachers'), by = {}; all.forEach(t => by[t.phone] = t);
    const add = []; let updated = 0;
    (p.rows || []).slice(0, 500).forEach(r => {
      const name = clean_(r.name, 80), phone = String(r.phone || ''), job = clean_(r.job, 60);
      if (!name || !/^05\d{8}$/.test(phone)) return;
      if (by[phone]) { const t = by[phone]; if (t.tid && (t.name !== name || (job && t.job !== job))) { set_('teachers', t.tid, {name, job: job || t.job}); updated++; } return; }
      const t = {tid:id_(), token:token_(), name, phone, job, createdAt:Date.now()}; by[phone] = t; add.push(t);
    });
    append_('teachers', add);
    log_('المسؤول', 'إضافة معلمين', add.length + ' جديد، ' + updated + ' تحديث');
    return {added:add.length, updated};
  }},
  saveTeacher: {admin:true, write:true, run: p => {
    const name = clean_(p.name, 80), phone = String(p.phone || '');
    if (!name) throw new Error('اكتب اسم المعلم');
    if (!/^05\d{8}$/.test(phone)) throw new Error('رقم الجوال غير صحيح (05xxxxxxxx)');
    if (read_('teachers').some(t => t.phone === phone && t.tid !== p.tid)) throw new Error('رقم الجوال مسجل لمعلم آخر');
    set_('teachers', p.tid, {name, phone, job: clean_(p.job, 60)});
    return true;
  }},
  delTeacher: {admin:true, write:true, run: p => { const t = one_('teachers', p.tid); del_('teachers', 'tid', p.tid); log_('المسؤول', 'حذف معلم', t.name); return true; }},
  renewLink: {admin:true, write:true, run: p => { const t = one_('teachers', p.tid), token = token_(); set_('teachers', p.tid, {token}); log_('المسؤول', 'تجديد رابط', t.name); return {token}; }},

  publish: {admin:true, write:true, run: p => {
    const c = p.c || {}, title = clean_(c.title, 150), body = String(c.body || '').trim().slice(0, 20000);
    if (!title) throw new Error('اكتب عنوان التعميم');
    if (['view','sign'].indexOf(c.kind) < 0) throw new Error('حدد نوع التعميم');
    if (!/^\d{4}-\d\d-\d\d$/.test(c.gdate)) throw new Error('حدد تاريخ التعميم');
    const picked = read_('teachers').filter(t => (p.tids || []).indexOf(t.tid) >= 0);
    if (!picked.length) throw new Error('اختر معلمًا واحدًا على الأقل');
    const old = p.from ? one_('circulars', p.from) : null;
    let fileId = '', fileName = '', mime = '', b64 = '';
    if (c.file && c.file.data) {
      const m = String(c.file.data).match(/^data:(image\/jpeg|application\/pdf);base64,([A-Za-z0-9+\/=]+)$/);
      if (!m) throw new Error('المرفق يجب أن يكون PDF أو صورة');
      const bytes = Utilities.base64Decode(m[2]);
      if (bytes.length > 8 * 1024 * 1024) throw new Error('المرفق أكبر من 8 ميجابايت');
      b64 = m[2]; mime = m[1]; fileName = clean_(c.file.name, 100) || 'تعميم';
      fileId = folder_().createFile(Utilities.newBlob(bytes, mime, fileName)).getId();
    } else if (old && p.keepFile && old.fileId) {
      fileId = old.fileId; fileName = old.fileName; mime = old.mime; b64 = old.hash;
    }
    if (!body && !fileId) throw new Error('اكتب نص التعميم أو أرفق ملفه');
    const o = {cid:id_(), title, number:clean_(c.number, 40), hdate:clean_(c.hdate, 40), gdate:c.gdate, due:/^\d{4}-\d\d-\d\d$/.test(c.due) ? c.due : '',
      kind:c.kind, body, fileId, fileName, mime, status:'open', ver: old ? +old.ver + 1 : 1, hash: sha_([title, c.kind, c.gdate, body, b64].join('|')), createdAt:Date.now()};
    append_('circulars', [o]);
    append_('recipients', picked.map(t => rec_(o.cid, t)));
    if (old) set_('circulars', old.cid, {status:'closed'});
    log_('المسؤول', old ? 'إصدار نسخة معدلة' : 'نشر تعميم', title + ' · ' + picked.length + ' معلم');
    return {cid:o.cid};
  }},
  circ: {admin:true, run: p => {
    const c = one_('circulars', p.cid), sg = signs_(p.cid);
    return Object.assign(pubC_(c), {body:c.body, recipients: read_('recipients').filter(r => r.cid === p.cid).map(r => Object.assign(r, {sign: sg[r.rid] || ''}))});
  }},
  addRecipients: {admin:true, write:true, run: p => {
    one_('circulars', p.cid);
    const have = read_('recipients').filter(r => r.cid === p.cid).map(r => r.tid);
    const add = read_('teachers').filter(t => (p.tids || []).indexOf(t.tid) >= 0 && have.indexOf(t.tid) < 0);
    append_('recipients', add.map(t => rec_(p.cid, t)));
    return {added:add.length};
  }},
  markSent: {admin:true, write:true, run: p => { set_('recipients', p.rid, {sentAt:Date.now()}); return true; }},
  setStatus: {admin:true, write:true, run: p => {
    const c = one_('circulars', p.cid);
    if (['open','closed'].indexOf(p.status) < 0) throw new Error('حالة غير صحيحة');
    set_('circulars', p.cid, {status:p.status}); log_('المسؤول', p.status === 'open' ? 'إعادة فتح تعميم' : 'إغلاق تعميم', c.title); return true;
  }},
  delCirc: {admin:true, write:true, run: p => {
    const c = one_('circulars', p.cid);
    del_('signs', 'cid', p.cid); del_('recipients', 'cid', p.cid); del_('circulars', 'cid', p.cid);
    if (c.fileId && !read_('circulars').some(x => x.fileId === c.fileId)) { try { DriveApp.getFileById(c.fileId).setTrashed(true); } catch (e) {} }
    log_('المسؤول', 'حذف تعميم', c.title); return true;
  }},
  file: {admin:true, run: p => file_(one_('circulars', p.cid))},
  log: {admin:true, run: () => read_('log').reverse().slice(0, 200)},

  /* ===== المعلم: الرابط الشخصي + آخر 4 أرقام من الجوال ===== */
  tHome: {run: p => {
    const t = teacher_(p), cs = {}; read_('circulars').forEach(c => cs[c.cid] = c);
    return {name:t.name, job:t.job, settings:settings_(), items: read_('recipients').filter(r => r.tid === t.tid && cs[r.cid])
      .map(r => Object.assign(pubC_(cs[r.cid]), {viewedAt:r.viewedAt, doneAt:r.doneAt})).sort((a, b) => b.createdAt - a.createdAt)};
  }},
  tOpen: {run: p => {
    const t = teacher_(p), r = mine_(t, p.cid), c = one_('circulars', p.cid);
    if (!r.viewedAt) { // قفل قصير حتى لا ينتظر المعلمون بعضهم عند فتح التعميم معًا
      const lock = LockService.getScriptLock();
      if (lock.tryLock(10000)) { try { r.viewedAt = String(Date.now()); set_('recipients', r.rid, {viewedAt:r.viewedAt}); SpreadsheetApp.flush(); } finally { lock.releaseLock(); } }
    }
    return Object.assign(pubC_(c), {body:c.body, rec:Object.assign(r, {sign: r.doneAt ? (signs_(p.cid)[r.rid] || '') : ''})});
  }},
  tFile: {run: p => { mine_(teacher_(p), p.cid); return file_(one_('circulars', p.cid)); }},
  tDone: {write:true, run: p => {
    const t = teacher_(p), r = mine_(t, p.cid), c = one_('circulars', p.cid);
    if (r.doneAt) throw new Error(c.kind === 'sign' ? 'سبق أن وقّعت هذا الإقرار' : 'سبق تسجيل اطلاعك');
    if (c.status !== 'open') throw new Error('هذا التعميم مغلق');
    if (c.kind === 'sign') {
      const s = String(p.sign || '');
      if (!/^[ML][ML0-9 ]+$/.test(s) || s.length < 60 || s.length > 40000) throw new Error('التوقيع غير واضح، وقّع مرة أخرى');
      append_('signs', [{rid:r.rid, cid:c.cid, data:s}]);
    }
    const doneAt = String(Date.now());
    set_('recipients', r.rid, {doneAt, viewedAt: r.viewedAt || doneAt});
    log_(t.name, c.kind === 'sign' ? 'توقيع إقرار' : 'تم الاطلاع', c.title);
    return {doneAt};
  }}
};

/* ===== الحماية ===== */
const hex_ = b => b.map(x => ('0' + (x & 255).toString(16)).slice(-2)).join('');
const sha_ = s => hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8));
const token_ = () => (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 40);
const id_ = () => Utilities.getUuid().replace(/-/g, '').slice(0, 12);
function setPass_(p) { const salt = token_(); props_().setProperty('pass', salt + ':' + sha_(salt + p)); props_().setProperty('epoch', token_()); }
function checkPass_(p) { const v = (props_().getProperty('pass') || '').split(':'); return v.length === 2 && sha_(v[0] + String(p || '')) === v[1]; }
function session_() { const s = token_(); CacheService.getScriptCache().put('s_' + s, props_().getProperty('epoch'), 21600); return {session:s}; }
function admin_(p) {
  const v = p.session && CacheService.getScriptCache().get('s_' + String(p.session).slice(0, 60));
  if (!v || v !== props_().getProperty('epoch')) throw new Error('انتهت الجلسة، سجّل الدخول من جديد');
}
function limit_(k, max) { if (+(CacheService.getScriptCache().get('f_' + k) || 0) >= max) throw new Error('محاولات كثيرة خاطئة. حاول بعد 15 دقيقة.'); }
function fail_(k) { const c = CacheService.getScriptCache(); c.put('f_' + k, String(+(c.get('f_' + k) || 0) + 1), 900); }
function teacher_(p) {
  const t = p.t && read_('teachers').find(x => x.token === String(p.t));
  if (!t) throw new Error('الرابط غير صالح. اطلب رابطك من إدارة المدرسة.');
  limit_(t.tid, 6);
  if (t.phone.slice(-4) !== String(p.v || '')) { fail_(t.tid); throw new Error('الأرقام غير مطابقة لجوالك المسجل لدى المدرسة'); }
  return t;
}
function mine_(t, cid) { const r = read_('recipients').find(x => x.cid === cid && x.tid === t.tid); if (!r) throw new Error('هذا التعميم غير موجّه إليك'); return r; }

/* ===== البيانات ===== */
let DB_ = null;
function db_() {
  if (DB_) return DB_;
  const id = props_().getProperty('sheetId');
  if (id) return DB_ = SpreadsheetApp.openById(id);
  const ss = SpreadsheetApp.create('منصة التعاميم - قاعدة البيانات (لا تحذفه)');
  Object.keys(SHEETS).forEach(n => { const sh = ss.insertSheet(n); sh.getRange(1, 1, 1, SHEETS[n].length).setValues([SHEETS[n]]); sh.setFrozenRows(1); });
  ss.deleteSheet(ss.getSheets()[0]);
  props_().setProperty('sheetId', ss.getId());
  return DB_ = ss;
}
function clean_(s, n) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n); }
function settings_() { return Object.assign({}, DEFAULTS, JSON.parse(props_().getProperty('settings') || '{}'), {logo: logo_()}); }
function logo_() { const n = +(props_().getProperty('logoN') || 0); let s = ''; for (let i = 0; i < n; i++) s += props_().getProperty('logo' + i) || ''; return s; }
function saveSettings_(s) {
  const o = {school:clean_(s.school, 120), edu:clean_(s.edu, 120), principal:clean_(s.principal, 80), phone:String(s.phone || '')};
  if (o.phone && !/^05\d{8}$/.test(o.phone)) throw new Error('رقم واتساب المسؤول غير صحيح (05xxxxxxxx)');
  if (!o.school) throw new Error('اكتب اسم المدرسة');
  props_().setProperty('settings', JSON.stringify(o));
  const logo = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(s.logo || '') ? s.logo : '';
  if (logo.length > 60000) throw new Error('صورة الشعار كبيرة');
  const parts = logo.match(/.{1,8000}/g) || [];
  parts.forEach((x, i) => props_().setProperty('logo' + i, x));
  props_().setProperty('logoN', String(parts.length));
}
function pubC_(c) { return {cid:c.cid, title:c.title, number:c.number, hdate:c.hdate, gdate:c.gdate, due:c.due, kind:c.kind, status:c.status, ver:+c.ver, hash:c.hash, createdAt:+c.createdAt, file: c.fileId ? {name:c.fileName, mime:c.mime} : null}; }
function rec_(cid, t) { return {rid:id_(), cid, tid:t.tid, name:t.name, job:t.job, sentAt:'', viewedAt:'', doneAt:''}; }
/* كل القيم نصوص، والنص الذي يبدأ برمز معادلة يُسبق بعلامة غير مرئية حتى لا ينفذه الجدول */
const enc_ = v => { const s = String(v == null ? '' : v); return /^[=+\-@']/.test(s) ? '\u200f' + s : s; };
const dec_ = v => String(v).replace(/^\u200f(?=[=+\-@'])/, '');
function read_(n) {
  const sh = db_().getSheetByName(n), last = sh.getLastRow(); if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, SHEETS[n].length).getValues().map(r => { const o = {}; SHEETS[n].forEach((k, i) => o[k] = dec_(r[i])); return o; });
}
function append_(n, rows) {
  if (!rows.length) return;
  const sh = db_().getSheetByName(n), at = sh.getLastRow() + 1, need = at + rows.length - 1 - sh.getMaxRows();
  if (need > 0) sh.insertRowsAfter(sh.getMaxRows(), need + 200);
  sh.getRange(at, 1, rows.length, SHEETS[n].length).setNumberFormat('@').setValues(rows.map(o => SHEETS[n].map(k => enc_(o[k]))));
}
function rowOf_(n, id) {
  const sh = db_().getSheetByName(n), last = sh.getLastRow(); if (last < 2) return -1;
  const i = sh.getRange(2, 1, last - 1, 1).getValues().findIndex(r => String(r[0]) === String(id)); return i < 0 ? -1 : i + 2;
}
function one_(n, id) { const o = read_(n).find(x => x[SHEETS[n][0]] === String(id)); if (!o) throw new Error('العنصر غير موجود، ربما حُذف'); return o; }
function set_(n, id, ch) {
  const row = rowOf_(n, id); if (row < 0) throw new Error('العنصر غير موجود، ربما حُذف');
  Object.keys(ch).forEach(k => db_().getSheetByName(n).getRange(row, SHEETS[n].indexOf(k) + 1).setNumberFormat('@').setValue(enc_(ch[k])));
}
function del_(n, key, val) {
  const sh = db_().getSheetByName(n), last = sh.getLastRow(); if (last < 2) return;
  const v = sh.getRange(2, SHEETS[n].indexOf(key) + 1, last - 1, 1).getValues();
  for (let i = v.length - 1; i >= 0; i--) if (String(v[i][0]) === String(val)) {
    let j = i; while (j > 0 && String(v[j - 1][0]) === String(val)) j--;
    if (sh.getMaxRows() - (i - j + 1) < 2) sh.insertRowsAfter(sh.getMaxRows(), 10);
    sh.deleteRows(j + 2, i - j + 1); i = j;
  }
}
/* يقرأ تواقيع تعميم واحد فقط بدل قراءة كل التواقيع */
function signs_(cid) {
  const sh = db_().getSheetByName('signs'), last = sh.getLastRow(), out = {}; if (last < 2) return out;
  const ids = sh.getRange(2, 1, last - 1, 2).getValues(), hit = []; ids.forEach((r, i) => { if (String(r[1]) === cid) hit.push(i); });
  for (let a = 0; a < hit.length;) {
    let b = a; while (b + 1 < hit.length && hit[b + 1] - hit[b] <= 5) b++;
    const v = sh.getRange(hit[a] + 2, 3, hit[b] - hit[a] + 1, 1).getValues();
    for (let i = a; i <= b; i++) out[String(ids[hit[i]][0])] = dec_(v[hit[i] - hit[a]][0]);
    a = b + 1;
  }
  return out;
}
function log_(who, action, details) { append_('log', [{t:Date.now(), who, action, details}]); }
function folder_() {
  const id = props_().getProperty('folderId');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const f = DriveApp.createFolder('منصة التعاميم - المرفقات (لا تحذفه)');
  props_().setProperty('folderId', f.getId());
  return f;
}
function file_(c) {
  if (!c.fileId) return null;
  const b = DriveApp.getFileById(c.fileId).getBlob();
  return {name:c.fileName, mime:c.mime, data:'data:' + c.mime + ';base64,' + Utilities.base64Encode(b.getBytes())};
}
