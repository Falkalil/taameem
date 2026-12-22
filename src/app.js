'use strict';
const SITE = 'https://falkalil.github.io/taameem/'; // الموقع المنشور: تُبنى عليه روابط المعلمين إذا فُتحت الصفحة من ملف محفوظ
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ls = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('taameem_' + k)); v === null ? localStorage.removeItem('taameem_' + k) : localStorage.setItem('taameem_' + k, JSON.stringify(v)); } catch (e) { return null; } };
const sst = (k, v) => { try { if (v === undefined) return sessionStorage.getItem('taameem_' + k); v === null ? sessionStorage.removeItem('taameem_' + k) : sessionStorage.setItem('taameem_' + k, v); } catch (e) { return null; } };
const imgOk = s => /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(s || '');
const digits = s => String(s ?? '').replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 1776).replace(/\D/g, '');
const normPhone = p => { p = digits(p); if (p.startsWith('00966')) p = p.slice(5); else if (p.startsWith('966')) p = p.slice(3); return p.length === 9 && p[0] === '5' ? '0' + p : p; };
const pad2 = n => String(n).padStart(2, '0'), today = () => { const d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
const pD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const hij = d => { try { return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', {day:'numeric', month:'long', year:'numeric'}).format(d); } catch (e) { return ''; } };
const greg = d => new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', {day:'numeric', month:'long', year:'numeric'}).format(d);
const when = t => t ? new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', {weekday:'long', day:'numeric', month:'long', hour:'numeric', minute:'2-digit'}).format(new Date(+t)) : '';
const KIND = {view:'للاطلاع', sign:'إقرار بتوقيع'}, DONE = {view:'تم الاطلاع', sign:'وقّع'};
const app = $('#app'), DEP = /^[A-Za-z0-9_-]{20,200}$/;
let A = null, dep = '', sess = '', tab = 'home', stab = 'school', S = {}, GS = null, poll = 0;

/* ===== الاتصال بالخادم ===== */
async function api(action, p = {}, tries = 2) {
  let r;
  if (dep === 'demo') { await new Promise(k => setTimeout(k, 60)); r = JSON.parse(GS.doPost({postData:{contents:JSON.stringify({action, ...p})}})); }
  else {
    let x; try { x = await fetch(serverUrl(dep), {method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body:JSON.stringify({action, ...p})}); } catch (e) { throw new Error('تعذر الاتصال. تأكد من الإنترنت ثم حاول مرة أخرى.'); }
    try { r = JSON.parse(await x.text()); } catch (e) { throw new Error('الخادم لا يستجيب كما يجب. تأكد أن النشر «تطبيق ويب» والوصول «أي شخص».'); }
  }
  if (r.ok) return r.data;
  if (tries && /مشغول/.test(r.error)) { await new Promise(k => setTimeout(k, 1500 + Math.random() * 2500)); return api(action, p, tries - 1); }
  throw new Error(r.error);
}
const serverUrl = d => window.TAAMEEM_TEST_SERVER || 'https://script.google.com/macros/s/' + d + '/exec';
async function adm(action, p = {}) { try { return await api(action, {session:sess, ...p}); } catch (e) { if (/الجلسة/.test(e.message)) { sess = ''; sst('sess', null); closeM(); loginV(e.message); } throw e; } }
const base = () => dep === 'demo' || /^https?:$/.test(location.protocol) ? location.href.split('#')[0].split('?')[0] : SITE;
const tLink = (t, cid) => base() + '#s=' + dep + '&t=' + t.token + (cid ? '&c=' + cid : '');
const gLink = cid => base() + '#s=' + dep + (cid ? '&c=' + cid : '');
const aLink = () => base() + '#a=' + dep;

/* ===== أدوات الواجهة ===== */
function modal(html) { $('#mc').innerHTML = html; $('#modal').classList.remove('hide'); const f = $('#mc input,#mc button,#mc a'); if (f) f.focus({preventScroll:true}); $$('#mc [data-x]').forEach(b => b.onclick = closeM); }
function closeM() { $('#modal').classList.add('hide'); $('#mc').innerHTML = ''; }
$('#modal').onclick = e => { if (e.target.id === 'modal' && $('#mc [data-x]')) closeM(); };
addEventListener('keydown', e => { if (e.key === 'Escape' && $('#mc [data-x]')) closeM(); });
const ask = (t, yes, danger) => new Promise(ok => { modal(`<p style="font-size:18px">${t}</p><div class="row"><button class="b ${danger ? 'd' : 'p'}" id="yY">${yes}</button><button class="b" id="yN">تراجع</button></div>`); $('#yY').onclick = () => { closeM(); ok(true); }; $('#yN').onclick = () => { closeM(); ok(false); }; });
const note = t => modal(`<p style="font-size:18px">${esc(t)}</p><button class="b p" data-x>حسنًا</button>`);
const msg = (el, t, k = 'e') => { if (el) el.innerHTML = t ? `<div class="m ${k}" role="status">${esc(t)}</div>` : ''; };
/* يعطّل الزر أثناء التنفيذ ويعرض الخطأ */
const run = (b, fn, out) => { if (!b) return; b.onclick = async ev => { ev && ev.preventDefault && ev.preventDefault(); if (b.disabled) return; const o = b.innerHTML; b.disabled = true; if (b.classList.contains('p') || b.classList.contains('d')) b.textContent = 'لحظة…'; if (out) msg($(out), ''); try { await fn(); } catch (e) { console.warn(e); if (/الجلسة/.test(e.message)) return; out && $(out) ? msg($(out), e.message) : note(e.message); } finally { b.disabled = false; if (b.textContent === 'لحظة…') b.innerHTML = o; } }; };
const formGo = (f, b) => $(f).onsubmit = e => { e.preventDefault(); $(b).onclick(); };
async function copy(t, b) { let ok = true; try { await navigator.clipboard.writeText(t); } catch (e) { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); try { ok = document.execCommand('copy'); } catch (x) { ok = false; } a.remove(); } if (!ok) return modal(`<p>انسخ النص يدويًا:</p><textarea rows="6" readonly>${esc(t)}</textarea><p></p><button class="b p" data-x>إغلاق</button>`); const o = b.innerHTML; b.textContent = 'تم النسخ'; setTimeout(() => b.innerHTML = o, 1500); }
const libs = {}, J = 'https://cdn.jsdelivr.net/npm/';
const lib = (k, src) => libs[k] || (libs[k] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete libs[k]; no(new Error('تعذر تحميل أداة مطلوبة. تأكد من الإنترنت ثم أعد المحاولة.')); }; document.head.append(s); }));
const LOGO = '<svg viewBox="0 0 64 64" width="44" aria-hidden="true"><path d="M15 6h24l11 11v41H15z" fill="#15445a"/><path d="M39 6v11h11z" fill="#c1b489"/><path d="M22 26h20M22 33h20" stroke="#fff" stroke-width="3"/><path d="M22 47c4-8 7-7 6-1s5 3 7-1 4 2 8 0" stroke="#5fdcd6" stroke-width="3" fill="none" stroke-linecap="round"/></svg>';
function head(o) { S = o || {}; $('#hS').textContent = S.school || 'تعاميم وإقرارات بدل الورق'; $('#hL').innerHTML = imgOk(S.logo) ? `<img alt="شعار المدرسة" src="${S.logo}">` : LOGO; $('#hO').classList.toggle('hide', !o || !o.out); $('#hO').onclick = o && o.out; $('#demo').classList.toggle('hide', dep !== 'demo'); $('#hI').classList.toggle('hide', !canInstall()); }
const wait = (t = 'جارٍ التحميل…') => app.innerHTML = `<div class="wrap nar"><div class="c mut" role="status">${t}</div></div>`;
const chipDue = c => c.due && c.status === 'open' ? `<span class="tag ${c.due < today() ? 'r' : 'x'}">${c.due < today() ? 'انتهى موعده' : 'آخر موعد'} ${esc(hij(pD(c.due)))}</span>` : '';

/* ===== التوقيع: يُحفظ خطوطًا لا صورة، فيبقى واضحًا وصغيرًا ===== */
const sigOk = d => /^[ML][ML0-9 ]+$/.test(d || '');
function box(d) { const n = d.match(/\d+/g).map(Number); let a = 1e9, b = 1e9, c = 0, e = 0; for (let i = 0; i + 1 < n.length; i += 2) { a = Math.min(a, n[i]); c = Math.max(c, n[i]); b = Math.min(b, n[i + 1]); e = Math.max(e, n[i + 1]); } return [a - 8, b - 8, c - a + 16, e - b + 16]; }
const sigSvg = d => sigOk(d) ? `<svg viewBox="${box(d).join(' ')}" role="img" aria-label="التوقيع"><path d="${d}" fill="none" stroke="#16307a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>` : '';
function sigImg(d) { if (!sigOk(d)) return ''; const [x, y, w, h] = box(d), c = document.createElement('canvas'), k = 2; c.width = w * k; c.height = h * k; const g = c.getContext('2d'); g.scale(k, k); g.translate(-x, -y); g.strokeStyle = '#16307a'; g.lineWidth = 4; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(d)); return c.toDataURL('image/png'); }
function signPad(cv) {
  const W = 600, H = 240; let st = [], cur = null;
  const draw = () => { const r = devicePixelRatio || 1; cv.width = cv.clientWidth * r; cv.height = cv.clientHeight * r; const g = cv.getContext('2d'); g.scale(cv.width / W, cv.height / H); g.strokeStyle = '#16307a'; g.lineWidth = 4; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(str())); };
  const str = () => st.map(s => 'M' + s.map(p => p.join(' ')).join('L') + (s.length === 1 ? 'L' + s[0].join(' ') : '')).join('');
  const pt = e => { const b = cv.getBoundingClientRect(), f = (v, m) => Math.max(0, Math.min(m, Math.round(v))); return [f((e.clientX - b.left) / b.width * W, W), f((e.clientY - b.top) / b.height * H, H)]; };
  cv.onpointerdown = e => { if (cur) return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) {} cur = [pt(e)]; cur.id = e.pointerId; st.push(cur); draw(); };
  cv.onpointermove = e => { if (!cur || e.pointerId !== cur.id) return; (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e]).forEach(v => { const p = pt(v), l = cur[cur.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) >= 3) cur.push(p); }); draw(); };
  cv.onpointerup = cv.onpointercancel = e => { if (cur && e.pointerId === cur.id) cur = null; };
  cv.ontouchstart = cv.ontouchmove = e => e.preventDefault();
  new ResizeObserver(draw).observe(cv);
  return {get: str, clear() { st = []; cur = null; draw(); }, ok() { let L = 0; st.forEach(s => s.forEach((p, i) => { if (i) L += Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1]); })); return L > 120 && str().length >= 60; }};
}

/* ===== عرض المرفق ===== */
const b64u8 = d => Uint8Array.from(atob(d.split(',')[1]), c => c.charCodeAt(0));
async function pdfDoc(data) { await lib('pdfjs', J + 'pdfjs-dist@3.11.174/build/pdf.min.js'); await lib('pdfw', J + 'pdfjs-dist@3.11.174/build/pdf.worker.min.js'); return pdfjsLib.getDocument({data:b64u8(data), isEvalSupported:false, cMapUrl:J + 'pdfjs-dist@3.11.174/cmaps/', cMapPacked:true, standardFontDataUrl:J + 'pdfjs-dist@3.11.174/standard_fonts/'}).promise; }
async function pdfPage(doc, i, w) { const p = await doc.getPage(i), v0 = p.getViewport({scale:1}), v = p.getViewport({scale:w / v0.width}), c = document.createElement('canvas'); c.width = v.width; c.height = v.height; await p.render({canvasContext:c.getContext('2d'), viewport:v}).promise; return c; }
async function showFile(el, f) {
  if (!f) return;
  if (f.mime === 'image/jpeg' && imgOk(f.data)) { el.innerHTML = `<div class="pg"><img alt="مرفق التعميم" src="${f.data}"></div>`; return; }
  const doc = await pdfDoc(f.data), w = Math.min(1600, el.clientWidth * Math.min(2, devicePixelRatio || 1)); el.innerHTML = '';
  for (let i = 1; i <= doc.numPages; i++) { const d = document.createElement('div'); d.className = 'pg'; el.append(d); d.append(await pdfPage(doc, i, w)); }
}

/* ===== صانع PDF: صفحات A4 بالترويسة ===== */
function sheet(opt) { const e = document.createElement('div'); e.className = 'A4'; e.innerHTML = `<div class="hb"><div>المملكة العربية السعودية<br>وزارة التعليم${S.edu ? '<br>' + esc(S.edu) : ''}</div>${imgOk(S.logo) ? `<div class="L"><img alt="" src="${S.logo}"></div>` : ''}<div>${esc(S.school)}</div></div><div class="bd"></div><div class="ft"><span>${esc(opt.foot || '')}</span><span class="no"></span></div>`; $('#sheets').append(e); return e; }
/* items: عناصر HTML، أو {par:نص} يُقسم عند الحاجة، أو {head,rows} جدول */
function paginate(items, opt) {
  $('#sheets').innerHTML = ''; const pages = []; let bd;
  const add = () => { const s = sheet(opt); pages.push(s); bd = $('.bd', s); }, over = () => bd.scrollHeight > bd.clientHeight + 1; add();
  const put = h => { const t = document.createElement('div'); t.innerHTML = h; const el = t.firstElementChild; bd.append(el); if (over() && bd.children.length > 1) { el.remove(); add(); bd.append(el); } return el; };
  for (const it of items) {
    if (typeof it === 'string') put(it);
    else if (it.rows) { let tb; const start = () => { tb = put(`<table><thead><tr>${it.head.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody></tbody></table>`); }; start();
      it.rows.forEach(r => { const tr = document.createElement('tr'); tr.innerHTML = r.map(x => `<td>${x}</td>`).join(''); tb.tBodies[0].append(tr); if (over()) { tr.remove(); if (!tb.tBodies[0].rows.length) tb.remove(); add(); start(); tb.tBodies[0].append(tr); } }); }
    else { let w = it.par.split(/(?<=\s)/); while (w.length) { const el = document.createElement('p'); el.className = 'par'; bd.append(el); el.textContent = w.join(''); if (!over()) break;
        let a = 0, b = w.length; while (a < b) { const m = a + b + 1 >> 1; el.textContent = w.slice(0, m).join(''); over() ? b = m - 1 : a = m; }
        if (!a) { el.remove(); if (bd.children.length) { add(); continue; } a = 1; bd.append(el); } el.textContent = w.slice(0, a).join(''); w = w.slice(a); if (w.length) add(); } }
  }
  pages.forEach((p, i) => $('.no', p).textContent = `صفحة ${i + 1} من ${pages.length}`); return pages;
}
async function makePdf(items, opt, file, sigItems) {
  await Promise.all([lib('h2c', J + 'html2canvas@1.4.1/dist/html2canvas.min.js'), lib('pl', J + 'pdf-lib@1.17.1/dist/pdf-lib.min.js')]);
  try { await Promise.all([400, 500, 700].map(w => document.fonts.load(w + ' 17px Tajawal', 'تعميم 1'))); } catch (e) {}
  const out = await PDFLib.PDFDocument.create(), W = 595.28, H = 841.89;
  const draw = async its => { for (const p of paginate(its, opt)) { await Promise.all($$('img', p).map(i => i.decode().catch(() => {}))); const c = await html2canvas(p, {scale:2, backgroundColor:'#ffffff', logging:false}); out.addPage([W, H]).drawImage(await out.embedJpg(c.toDataURL('image/jpeg', .9)), {x:0, y:0, width:W, height:H}); c.width = 0; } };
  if (file) {
    if (file.mime === 'image/jpeg') { const im = await out.embedJpg(b64u8(file.data)), k = Math.min((W - 40) / im.width, (H - 40) / im.height); out.addPage([W, H]).drawImage(im, {x:(W - im.width * k) / 2, y:(H - im.height * k) / 2, width:im.width * k, height:im.height * k}); }
    else { try { const src = await PDFLib.PDFDocument.load(b64u8(file.data)); (await out.copyPages(src, src.getPageIndices())).forEach(p => out.addPage(p)); }
      catch (e) { const d = await pdfDoc(file.data); for (let i = 1; i <= d.numPages; i++) { const c = await pdfPage(d, i, 1400), im = await out.embedJpg(c.toDataURL('image/jpeg', .88)), h = W * c.height / c.width; out.addPage([W, h]).drawImage(im, {x:0, y:0, width:W, height:h}); } } }
  }
  await draw(items); $('#sheets').innerHTML = '';
  return new Blob([await out.save()], {type:'application/pdf'});
}
const fname = s => s.replace(/[^\p{L}\p{N} _-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 90);
function giveFile(blob, name) {
  const u = URL.createObjectURL(blob); let f = null; try { f = new File([blob], name, {type:blob.type}); if (!(navigator.canShare && navigator.canShare({files:[f]}))) f = null; } catch (e) { f = null; }
  modal(`<h3>الملف جاهز</h3><p>${esc(name)}</p><div class="row"><a class="b p" id="gD" href="${u}" download="${esc(name)}">تنزيل</a>${f ? '<button class="b" id="gS">حفظ في الملفات أو مشاركة</button>' : ''}<button class="b" data-x>إغلاق</button></div>`);
  if (window.claude && claude.use) $('#gD').onclick = e => { e.preventDefault(); claude.use('downloads').then(d => { if (!d) throw 0; return d.save({filename:name, data:blob}); }).catch(() => {}); }; // معاينة Claude فقط
  if (f) $('#gS').onclick = () => navigator.share({files:[f]}).catch(() => {});
}
const busy = async (t, fn) => { modal(`<p role="status" style="font-size:18px">${t}</p>`); try { return await fn(); } catch (e) { closeM(); throw e; } };
const metaLine = c => [c.number && 'رقم ' + c.number, c.hdate, 'الموافق ' + greg(pD(c.gdate)), c.ver > 1 && 'نسخة معدلة رقم ' + c.ver].filter(Boolean).join(' · ');
const oath = (c, name) => c.kind === 'sign' ? `أقر أنا / ${name} بأنني اطلعت على «${c.title}» وفهمت ما ورد فيه، وألتزم بالعمل بموجبه.` : `اطلعت أنا / ${name} على «${c.title}».`;
async function copyPdf(c, r, file) {
  const items = [`<h2>${esc(c.title)}</h2>`, `<p class="meta">${esc(metaLine(c))}</p>`]; (c.body || '').split('\n').forEach(l => items.push({par:l || ' '}));
  if (file) items.push('<p class="par" style="color:#53707e">نص التعميم المرفق في الصفحات السابقة من هذا الملف.</p>');
  items.push(`<div class="sgb"><p>${esc(oath(c, r.name))}</p>${r.job ? `<p>الوظيفة: ${esc(r.job)}</p>` : ''}<p>${c.kind === 'sign' ? 'وقت التوقيع' : 'وقت الاطلاع'}: ${esc(when(r.doneAt))} (${esc(greg(new Date(+r.doneAt)))})</p>${c.kind === 'sign' ? `<p>التوقيع:</p><img alt="" src="${sigImg(r.sign)}">` : ''}</div>`);
  return makePdf(items, {foot:`المرجع ${r.rid} · بصمة النص ${c.hash.slice(0, 16)}`}, file);
}
async function giveCopy(c, r, getFile) { const b = await busy('جارٍ تجهيز ملف PDF…', async () => copyPdf(c, r, c.file ? await getFile() : null)); giveFile(b, fname(c.title + ' - ' + r.name) + '.pdf'); }

/* ===== التثبيت كتطبيق =====
   أندرويد والكمبيوتر: manifest، والتطبيق يشارك المتصفح تخزينه فيعرف صاحبه.
   آيباد وآيفون: تخزين التطبيق منفصل عن Safari، لذلك لا نضع manifest ليبقى عنوان الأيقونة هو الرابط الشخصي نفسه. */
const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const ANDROID = /Android/.test(navigator.userAgent), IPHONE = /iPhone/.test(navigator.userAgent);
const installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const canInstall = () => /^https?:$/.test(location.protocol) && !window.claude && dep !== 'demo' && !installed();
let bip = null;
if (/^https?:$/.test(location.protocol) && !window.claude) {
  if (!IOS) { const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.json'; document.head.append(l); }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); bip = e; const b = $('#inGo'); if (b) b.classList.remove('hide'); });
addEventListener('appinstalled', () => { bip = null; $('#hI').classList.add('hide'); });
const INS = {
  ios: ['افتح رابطك في متصفح <b>Safari</b>.', 'اضغط زر <b>المشاركة</b> (مربع يخرج منه سهم للأعلى). إن لم تجده فاضغط زر النقاط الثلاث أولًا.', 'مرّر القائمة واختر <b>إضافة إلى الشاشة الرئيسية</b> (Add to Home Screen).', 'إذا ظهر خيار <b>فتح كتطبيق ويب</b> فاتركه مفعّلًا، ثم اضغط <b>إضافة</b>.', 'افتح المنصة من الأيقونة، واكتب آخر 4 أرقام من جوالك مرة واحدة.'],
  android: ['افتح رابطك في متصفح <b>Chrome</b>.', 'اضغط زر <b>تثبيت</b> أعلى الصفحة، ثم <b>تثبيت الآن</b>، ثم وافق.', 'إذا لم يظهر الزر فاضغط النقاط الثلاث في المتصفح، ثم <b>إضافة إلى الشاشة الرئيسية</b> (Add to Home screen) أو <b>تثبيت التطبيق</b> (Install app).', 'افتح المنصة من الأيقونة بين تطبيقاتك.'],
  pc: ['افتح المنصة في <b>Chrome</b> أو <b>Edge</b>.', 'اضغط زر <b>تثبيت</b> أعلى الصفحة، ثم <b>تثبيت الآن</b>. وإن لم يظهر فاضغط أيقونة التثبيت في شريط العنوان.']
};
const steps = l => `<ol class="stp">${l.map(x => `<li>${x}</li>`).join('')}</ol>`;
function installApp() {
  const k = IOS ? 'ios' : ANDROID ? 'android' : 'pc', N = {ios:IPHONE ? 'على الآيفون' : 'على الآيباد والآيفون', android:'على أندرويد', pc:'على الكمبيوتر'};
  if (IOS && dep && dep !== 'demo') { const m = me(), t = !/^#a=/.test(location.hash) && m; if (t) try { history.replaceState(null, '', '#s=' + dep + '&t=' + m.t); } catch (e) {} }
  modal(`<h3>ثبّت المنصة على جهازك</h3><p>تظهر أيقونتها بين تطبيقاتك وتفتح مباشرة، دون متجر.</p>${IOS && !dep ? '<div class="m a">افتح رابطك الخاص أولًا ثم ثبّت من صفحته، حتى تفتح الأيقونة على تعاميمك.</div>' : ''}<button class="b p w ${bip ? '' : 'hide'}" id="inGo">تثبيت الآن</button><h3 style="margin-top:16px">${N[k]}</h3>${steps(k === 'ios' ? INS.ios : INS[k].filter((x, i) => i || k === 'pc'))}${Object.keys(N).filter(x => x !== k).map(x => `<details style="margin-top:10px"><summary style="cursor:pointer;font-weight:700;padding:8px 0">${x === 'ios' ? 'على الآيباد والآيفون' : N[x]}</summary>${steps(INS[x])}</details>`).join('')}<button class="b" data-x style="margin-top:14px">إغلاق</button>`);
  $('#inGo').onclick = async () => { const e = bip; if (!e) return; bip = null; closeM(); e.prompt(); try { await e.userChoice; } catch (x) {} };
}
$('#hI').onclick = installApp;

/* ===== التعليمات: مصدر واحد لصفحة التركيب وتبويب الإعدادات وملف PDF ===== */
const ltr = t => `<span dir="ltr">${t}</span>`;
const GUIDE = [
  {t:'1. أنشئ خادم مدرستك', s:['انسخ كود الخادم بزر «نسخ الكود».', `افتح <a href="https://script.new" target="_blank" rel="noopener" dir="ltr" style="color:var(--teal);font-weight:700">script.new</a> من الكمبيوتر وأنت داخل بحساب المدرسة.`, 'احذف الكود الموجود في الصفحة (Ctrl+A ثم Delete)، والصق الكود المنسوخ (Ctrl+V)، ثم احفظ (Ctrl+S).']},
  {t:'2. انشره', s:[`من الأعلى: <b>نشر</b> (Deploy) ثم <b>عملية نشر جديدة</b> (New deployment).`, `اضغط علامة الترس واختر <b>تطبيق الويب</b> (Web app).`, `التنفيذ باسم: <b>أنا</b> (Me). من يمكنه الوصول: <b>أي شخص</b> (Anyone)، وليس «أي شخص لديه حساب Google». ثم اضغط <b>نشر</b>.`, `اضغط <b>تفويض الوصول</b> (Authorize access) واختر الحساب. إذا ظهرت رسالة «لم تتحقق Google من هذا التطبيق» فاضغط <b>إعدادات متقدمة</b> (Advanced) ثم <b>الانتقال إلى</b> اسم المشروع. وإذا ظهرت مربعات للصلاحيات فحددها كلها، ثم وافق. تظهر الرسالة لأن الكود في حسابك أنت وليس تطبيقًا مسجلًا لدى Google.`, `انسخ <b>رابط تطبيق الويب</b> الذي ينتهي بكلمة <span dir="ltr">exec</span>.`]},
  {t:'3. اربطه بالمنصة', s:['في موقع المنصة اضغط <b>ركّبها لمدرستك مجانًا</b>، والصق الرابط في الخانة، ثم اضغط <b>اختبار الرابط والمتابعة</b>.', 'اكتب اسم المدرسة واختر كلمة مرور للمسؤول، واحفظها.']},
  {t:'استخدام المسؤول', s:['أضف المعلمين من ملف Excel فيه الاسم والجوال، أو يدويًا.', 'من <b>تعميم جديد</b> اختر «للاطلاع» أو «إقرار بتوقيع»، واكتب النص أو ارفع ملف PDF أو صورة، ثم انشر.', 'اضغط <b>إرسال بواتساب</b>: تفتح رسالة جاهزة لكل معلم برابطه الخاص، ثم تنتقل المنصة للتالي.', 'تابع من أكمل ومن لم يكمل، وذكّر المتأخرين، ونزّل الكشف PDF.']},
  {t:'استخدام المعلم', s:['يفتح رابطه الخاص ويكتب آخر 4 أرقام من جواله.', 'يقرأ التعميم، ثم يضغط «تم الاطلاع» أو يوقّع بإصبعه.', 'ينزّل نسخته PDF، ويجد تعاميمه السابقة في الرابط نفسه.']},
  {t:'التثبيت على الآيباد والآيفون', s:INS.ios},
  {t:'التثبيت على أندرويد', s:INS.android},
  {t:'إذا نسيت كلمة المرور', s:[`افتح مشروعك في ${ltr('script.google.com')} بحساب المدرسة.`, `اختر الدالة ${ltr('resetPassword')} من الأعلى واضغط <b>تشغيل</b>.`, 'تجد كلمة المرور الجديدة في <b>سجل التنفيذ</b>.']},
  {t:'إذا صدر تحديث للكود', s:['افتح مشروعك نفسه، والصق الكود الجديد مكان القديم، واحفظ.', 'اضغط <b>نشر</b> (Deploy) ثم <b>إدارة عمليات النشر</b> (Manage deployments) ثم علامة القلم.', 'من خانة الإصدار اختر <b>إصدار جديد</b> (New version) ثم <b>نشر</b>. لا تختر «عملية نشر جديدة»، حتى تبقى روابط المعلمين تعمل.']}
];
const code = () => $('#gs').textContent.trim();
const guideHtml = (l, tools) => (tools ? `<div class="row" style="margin-bottom:14px"><button type="button" class="b p" data-cc>نسخ الكود</button><button type="button" class="b" data-cs>عرض الكود</button><button type="button" class="b" data-cg>تحميل التعليمات PDF</button><button type="button" class="b" data-cf>تحميل الكود كملف</button></div><textarea data-cv class="hide" rows="12" readonly dir="ltr" aria-label="كود الخادم" style="font:13px/1.5 Consolas,monospace;white-space:pre;margin-bottom:14px"></textarea>` : '') + l.map(x => `<div class="c" style="margin-bottom:14px"><h3>${x.t}</h3><ol class="stp">${x.s.map(y => `<li>${y}</li>`).join('')}</ol></div>`).join('');
function guideBind(el) {
  $('[data-cc]', el).onclick = e => copy(code(), e.currentTarget);
  $('[data-cs]', el).onclick = e => { const v = $('[data-cv]', el); v.value = code(); e.currentTarget.textContent = v.classList.toggle('hide') ? 'عرض الكود' : 'إخفاء الكود'; };
  run($('[data-cf]', el), async () => giveFile(new Blob(['\ufeff' + code()], {type:'text/plain;charset=utf-8'}), 'كود خادم منصة التعاميم.txt'));
  run($('[data-cg]', el), async () => { const b = await busy('جارٍ تجهيز التعليمات…', () => makePdf(['<h2>تعليمات منصة التعاميم المدرسية</h2>', `<p class="meta">الموقع: ${ltr(SITE.replace(/^https:\/\/|\/$/g, ''))}</p>`, ...GUIDE.flatMap(x => [`<h3 class="gh">${x.t}</h3>`, ...x.s.map((y, i) => `<p class="gs"><b>${i + 1}.</b> ${y}</p>`)])], {foot:'إعداد: أ. فهد الشيخي'})); giveFile(b, 'تعليمات منصة التعاميم.pdf'); });
}

/* ===== البداية والتركيب ===== */
function landing() {
  head(); clearInterval(poll);
  const saved = ls('admin'), mine = Object.keys(ls('me') || {}).filter(d => DEP.test(d)).pop();
  app.innerHTML = `<section class="hero"><div><div><h1>تعاميم المدرسة تصل المعلم وتعود موقّعة</h1><p>أرسل التعميم أو الإقرار برابط، ويطّلع المعلم أو يوقّع بإصبعه من جواله وينزّل نسخته. وترى أمامك من وقّع ومن لم يوقّع.</p><div class="row"><button class="b p" id="gI">ركّبها لمدرستك مجانًا</button><button class="b" id="gT" style="background:none;color:#fff;border-color:#fff">جرّبها قبل التركيب</button></div>${saved || mine ? `<div class="row" style="margin-top:14px">${mine ? '<button class="b s" id="gM">تعاميمي</button>' : ''}${saved ? '<button class="b s" id="gA">دخول المسؤول لمدرستك</button>' : ''}</div>` : ''}${installed() && !mine && !saved ? '<form id="gF" style="margin-top:18px;max-width:460px"><label for="gL">لديك رابط من مدرستك؟ الصقه هنا</label><input id="gL" dir="ltr" autocomplete="off"><div id="gE"></div><button class="b p" id="gB" style="margin-top:8px">فتح</button></form>' : ''}</div>
  <div class="paper"><p><b>إقرار بالاطلاع على لائحة الاختبارات</b></p><p>أقر بأنني اطلعت على ما ورد في التعميم وألتزم بالعمل بموجبه.</p>${sigSvg(DSIG[0])}<p style="border-top:1px solid #c1b489;padding-top:8px;margin:8px 0 0"><span class="tag" style="background:#e0f4ea;color:#067a4c">وقّع</span> مثال توضيحي</p></div></div></section>
  <div class="wrap"><div class="g2" style="gap:14px"><div class="c"><h3>المسؤول</h3><p>يضيف المعلمين يدويًا أو من ملف Excel، ثم يكتب التعميم أو يرفعه PDF أو صورة، ويرسل لكل معلم رابطه عبر واتساب.</p></div><div class="c"><h3>المعلم</h3><p>يفتح رابطه ويتحقق بآخر 4 أرقام من جواله، ثم يضغط «تم الاطلاع» أو يوقّع بإصبعه، وينزّل نسخته. ويجد تعاميمه السابقة في الرابط نفسه.</p></div><div class="c"><h3>بيانات مدرستك</h3><p>تُحفظ في حساب Google الخاص بمدرستك فقط. لا تصل إلى مطوّر المنصة ولا إلى أي مدرسة أخرى.</p></div></div></div>`;
  $('#gI').onclick = install; run($('#gT'), demo); if (saved) $('#gA').onclick = () => adminStart(saved); if (mine) $('#gM').onclick = () => teacherStart(mine, '', '');
  if ($('#gF')) { formGo('#gF', '#gB'); run($('#gB'), async () => { const h = ($('#gL').value.split('#')[1] || '').trim(); if (!/^[as]=[A-Za-z0-9_-]{20,}/.test(h)) throw new Error('الرابط غير صحيح. انسخه كاملًا من رسالة المدرسة.'); location.hash = h; }, '#gE'); }
}
function install() {
  head(); app.innerHTML = `<div class="wrap" style="max-width:760px"><button class="b s" id="bk">رجوع</button><h2 style="margin-top:14px">تركيب المنصة لمدرستك</h2><p>تحتاج كمبيوترًا وحساب Gmail، ويفضّل حساب خاص بالمدرسة. تركّبها مرة واحدة فقط.</p>
  ${guideHtml(GUIDE.slice(0, 2), true)}
  <form class="c" id="iF"><h3>3. اربطه بالمنصة</h3><label for="iU" style="margin-top:0">رابط تطبيق الويب</label><input id="iU" dir="ltr" inputmode="url" autocomplete="off" placeholder="https://script.google.com/macros/s/.../exec"><div id="iM"></div><button class="b p" id="iB" style="margin-top:12px">اختبار الرابط والمتابعة</button></form></div>`;
  $('#bk').onclick = landing; guideBind(app); formGo('#iF', '#iB');
  run($('#iB'), async () => { const m = $('#iU').value.trim().match(/^https:\/\/script\.google\.com\/(?:a\/macros\/[^/]+|macros)\/s\/([A-Za-z0-9_-]{20,200})\/exec\/?$/); if (!m) throw new Error('الرابط غير صحيح. يجب أن يبدأ بـ script.google.com وينتهي بكلمة exec.'); await adminStart(m[1], true); }, '#iM');
  scrollTo(0, 0);
}
async function adminStart(d, strict) {
  const old = dep; dep = d; let h; if (!strict) wait();
  try { h = await api('hello'); } catch (e) { if (strict) { dep = old; throw e; } head(); app.innerHTML = `<div class="wrap nar"><div class="c"><div class="m e">${esc(e.message)}</div><div class="row"><button class="b p" id="rt">إعادة المحاولة</button><button class="b" id="hm">الصفحة الرئيسية</button></div></div></div>`; $('#rt').onclick = () => adminStart(d); $('#hm').onclick = landing; return; }
  if (d !== 'demo') { ls('admin', d); setLast('a', d); try { history.replaceState(null, '', '#a=' + d); } catch (e) {} }
  if (!h.claimed) return claimV();
  head(h); if (sess) return loadAdmin(); loginV();
}
function claimV() {
  head(); app.innerHTML = `<div class="wrap nar"><form class="c" id="cF"><h2>نجح الربط. عرّف مدرستك</h2><label for="cS">اسم المدرسة</label><input id="cS" required maxlength="120"><label for="cE">إدارة التعليم <small>(اختياري)</small></label><input id="cE" maxlength="120" placeholder="الإدارة العامة للتعليم بمحافظة …"><label for="cN">اسم مدير المدرسة <small>(يظهر في كشف التوقيعات)</small></label><input id="cN" maxlength="80"><label for="cP">كلمة مرور المسؤول <small>(8 خانات على الأقل، واحفظها)</small></label><input id="cP" type="password" autocomplete="new-password"><label for="cQ">أعد كتابتها</label><input id="cQ" type="password" autocomplete="new-password"><div id="cM"></div><button class="b p w" id="cB" style="margin-top:14px">بدء الاستخدام</button></form></div>`;
  formGo('#cF', '#cB'); run($('#cB'), async () => { if ($('#cP').value !== $('#cQ').value) throw new Error('كلمتا المرور غير متطابقتين'); setSess(await api('claim', {school:$('#cS').value, edu:$('#cE').value, principal:$('#cN').value, pass:$('#cP').value})); tab = 'teachers'; await loadAdmin(); }, '#cM');
}
const setLast = (r, d) => { if (d !== 'demo') ls('last', {r, d}); };
const setSess = r => { sess = r.session; if (dep !== 'demo') sst('sess', dep + '|' + sess); };
function loginV(err) {
  clearInterval(poll); app.innerHTML = `<div class="wrap" style="max-width:460px"><form class="c" id="lF"><h2>دخول المسؤول</h2><label for="lP">كلمة المرور</label><input id="lP" type="password" autocomplete="current-password"><div id="lM">${err ? `<div class="m e">${esc(err)}</div>` : ''}</div><button class="b p w" id="lB" style="margin-top:12px">دخول</button><p class="mut" style="margin:12px 0 0">نسيتها؟ افتح مشروعك في <span dir="ltr">script.google.com</span>، واختر الدالة <span dir="ltr">resetPassword</span> واضغط «تشغيل»، ثم انظر كلمة المرور الجديدة في «سجل التنفيذ».</p></form></div>`;
  formGo('#lF', '#lB'); run($('#lB'), async () => { setSess(await api('login', {pass:$('#lP').value})); await loadAdmin(); }, '#lM');
}

/* ===== المسؤول ===== */
async function loadAdmin() { A = await adm('data'); S = A.settings; adminV(); }
function adminV() {
  clearInterval(poll); head({...A.settings, out: () => { sess = ''; sst('sess', null); dep === 'demo' ? leaveDemo() : loginV(); $('#hO').classList.add('hide'); }});
  app.innerHTML = `<div class="wrap"><nav>${[['home','التعاميم'],['new','تعميم جديد'],['teachers','المعلمون (' + A.teachers.length + ')'],['set','الإعدادات']].map(x => `<button data-t="${x[0]}" aria-current="${tab === x[0]}">${x[1]}</button>`).join('')}</nav><div id="v"></div></div>`;
  $$('nav button').forEach(b => b.onclick = () => { tab = b.dataset.t; adminV(); }); ({home:homeV, new:newV, teachers:teachersV, set:setV})[tab]();
}
function homeV() {
  const v = $('#v');
  if (!A.circulars.length) { const t = A.teachers.length; v.innerHTML = `<div class="c nar" style="text-align:center"><h2>${t ? 'لا توجد تعاميم بعد' : 'ابدأ بإضافة المعلمين'}</h2><p>${t ? 'أنشئ أول تعميم وأرسله للمعلمين.' : 'أضفهم من ملف Excel أو يدويًا، ثم أنشئ أول تعميم.'}</p><button class="b p" id="go">${t ? 'تعميم جديد' : 'إضافة المعلمين'}</button></div>`; $('#go').onclick = () => { tab = t ? 'new' : 'teachers'; adminV(); }; return; }
  v.innerHTML = `<div class="row" style="margin-bottom:14px"><input id="q" placeholder="بحث بالعنوان أو الرقم" aria-label="بحث" style="max-width:320px"><select id="k" aria-label="النوع" style="width:auto"><option value="">كل الأنواع</option><option value="sign">إقرارات بتوقيع</option><option value="view">للاطلاع</option></select><button class="b sp" id="rf">تحديث</button></div><div class="cards" id="cs"></div>`;
  const draw = () => { const q = $('#q').value.trim(), k = $('#k').value, l = A.circulars.filter(c => (!k || c.kind === k) && (!q || (c.title + ' ' + c.number).includes(q)));
    $('#cs').innerHTML = l.map(c => { const n = c.counts, o = n.viewed - n.done; return `<button class="c cc" data-c="${esc(c.cid)}"><span class="row"><span class="tag">${KIND[c.kind]}</span>${c.status === 'closed' ? '<span class="tag x">مغلق</span>' : chipDue(c)}</span><b>${esc(c.title)}</b><span class="mut">${esc(c.hdate || greg(pD(c.gdate)))}</span><span class="bar" style="margin-top:auto"><i style="width:${n.done / n.total * 100}%"></i><i style="width:${o / n.total * 100}%"></i></span><span><b>${n.done}</b> من ${n.total} ${c.kind === 'sign' ? 'وقّعوا' : 'اطّلعوا'}${n.total - n.done ? ` · <span style="color:var(--red)">بقي ${n.total - n.done}</span>` : ' · <span style="color:var(--green)">اكتمل</span>'}</span></button>`; }).join('') || '<p class="mut">لا توجد نتائج مطابقة.</p>';
    $$('[data-c]').forEach(b => b.onclick = () => circV(b.dataset.c)); };
  $('#q').oninput = $('#k').onchange = draw; run($('#rf'), loadAdmin); draw();
}
const kindOf = (c, r) => r.doneAt ? 'done' : r.viewedAt ? 'open' : 'none';
async function circV(cid, keep) {
  clearInterval(poll); if (!keep) $('#v').innerHTML = '<p class="mut" role="status">جارٍ التحميل…</p>';
  let c = await adm('circ', {cid}).catch(e => { $('#v') && ($('#v').innerHTML = `<div class="m e">${esc(e.message)}</div>`); }); if (!c || !$('#v')) return;
  let flt = keep || '';
  const T = {}; A.teachers.forEach(t => T[t.tid] = t);
  const lab = {done: c.kind === 'sign' ? 'وقّعوا' : 'اطّلعوا', open: c.kind === 'sign' ? 'فتحوا ولم يوقّعوا' : 'فتحوا ولم يؤكدوا', none:'لم يفتحوا'};
  const cls = {done:'g', open:'x', none:'r'}, one = {done:DONE[c.kind], open: c.kind === 'sign' ? 'فتحه ولم يوقّع' : 'فتحه ولم يؤكد', none:'لم يفتحه'};
  $('#v').innerHTML = `<button class="b s" id="bk">كل التعاميم</button><div style="margin-top:14px" class="row"><span class="tag">${KIND[c.kind]}</span>${c.status === 'closed' ? '<span class="tag x">مغلق</span>' : chipDue(c)}</div><h2 style="margin:6px 0 2px">${esc(c.title)}</h2><p class="mut">${esc(metaLine(c))}</p>
  <div class="row"><button class="b p" id="sd">إرسال بواتساب</button><button class="b" id="rm">تذكير المتأخرين</button><button class="b" id="ks">كشف ${c.kind === 'sign' ? 'التوقيعات' : 'الاطلاع'} PDF</button><button class="b" id="mr">المزيد</button><button class="b" id="rf">تحديث</button></div><div class="st" id="st"></div><div class="c"><div id="ls"></div></div>`;
  const draw = () => {
    const n = {done:0, open:0, none:0}; c.recipients.forEach(r => n[kindOf(c, r)]++);
    $('#st').innerHTML = ['done','open','none'].map(k => `<button data-f="${k}" aria-pressed="${flt === k}"><b style="color:var(--${{done:'green', open:'amber', none:'red'}[k]})">${n[k]}</b>${lab[k]}</button>`).join('');
    $$('[data-f]').forEach(b => b.onclick = () => { flt = flt === b.dataset.f ? '' : b.dataset.f; draw(); });
    const l = c.recipients.filter(r => !flt || kindOf(c, r) === flt);
    $('#ls').innerHTML = `<h3 style="margin:0 0 6px">${flt ? lab[flt] : 'جميع المعلمين'} (${l.length})</h3>` + (l.map(r => { const k = kindOf(c, r), i = c.recipients.indexOf(r); return `<div class="li"><div><b>${esc(r.name)}</b> <span class="mut">${esc(r.job)}</span><div class="row" style="gap:6px"><span class="tag ${cls[k]}">${one[k]}</span><span class="mut">${esc(when(r.doneAt || r.viewedAt))}${k === 'none' ? (r.sentAt ? 'أُرسل ' + esc(when(r.sentAt)) : 'لم يُرسل له بعد') : ''}</span></div></div><div class="ac">${r.sign ? `<span class="sg">${sigSvg(r.sign)}</span>` : ''}${r.doneAt ? `<button class="b s" data-p="${i}">نسخته PDF</button>` : T[r.tid] ? `<button class="b s" data-w="${i}">واتساب</button><button class="b s" data-l="${i}">نسخ الرابط</button>` : '<span class="mut">حُذف من القائمة</span>'}</div></div>`; }).join('') || '<p class="mut">لا أحد.</p>');
    $$('[data-p]').forEach(b => run(b, () => giveCopy(c, c.recipients[b.dataset.p], () => adm('file', {cid}))));
    $$('[data-l]').forEach(b => b.onclick = () => copy(tLink(T[c.recipients[b.dataset.l].tid], cid), b));
    $$('[data-w]').forEach(b => b.onclick = () => sendQ(c, [c.recipients[b.dataset.w]], T, false, draw));
  }; draw();
  const late = () => c.recipients.filter(r => !r.doneAt && T[r.tid]);
  $('#bk').onclick = () => { tab = 'home'; loadAdmin().catch(e => note(e.message)); };
  $('#sd').onclick = () => { const l = late().filter(r => !r.sentAt); l.length ? sendQ(c, l, T, false, draw) : note(late().length ? 'أرسلت الرابط لجميع المعلمين. لمن لم يُكمل استخدم «تذكير المتأخرين».' : 'أكمل جميع المعلمين هذا التعميم.'); };
  $('#rm').onclick = () => { const l = late(); l.length ? sendQ(c, l, T, true, draw) : note('لا يوجد متأخرون.'); };
  run($('#rf'), () => circV(cid, flt || ' ')); if (flt === ' ') { flt = ''; draw(); }
  run($('#ks'), async () => { const b = await busy('جارٍ تجهيز الكشف…', () => rosterPdf(c)); giveFile(b, fname('كشف ' + c.title) + '.pdf'); });
  $('#mr').onclick = () => moreV(c, T);
  poll = setInterval(async () => { if (document.hidden || !$('#ls') || !$('#modal').classList.contains('hide')) return; try { const n = await api('circ', {session:sess, cid}); if ($('#ls')) { c = n; draw(); } } catch (e) {} }, 60000);
}
function waText(c, r, t, rem) { return `السلام عليكم أ. ${r.name}\n${rem ? 'تذكير: ' : ''}${c.kind === 'sign' ? 'لديك إقرار يحتاج توقيعك' : 'لديك تعميم للاطلاع'}: «${c.title}»${c.due ? '\nآخر موعد: ' + hij(pD(c.due)) : ''}\n\nرابطك الخاص (لا ترسله لغيرك):\n${tLink(t, c.cid)}\n\nللدخول اكتب آخر 4 أرقام من جوالك.\nإدارة ${S.school}`; }
const wa = (phone, text) => 'https://wa.me/966' + phone.slice(1) + '?text=' + encodeURIComponent(text);
const askBtn = c => /^05\d{8}$/.test(S.phone || '') ? `<p style="margin-top:18px"><a class="b" id="askA" target="_blank" rel="noopener" href="${esc(wa(S.phone, `السلام عليكم\nأنا ${TH.name}${c ? '، بخصوص «' + c.title + '»' : ''}\n`))}">مراسلة المسؤول بواتساب</a></p>` : '';
/* إرسال متتابع: ضغطة لكل معلم، والمنصة تنتقل للتالي */
function sendQ(c, list, T, rem, done) {
  let i = 0; const step = () => {
    if (i >= list.length) { closeM(); done(); return; }
    const r = list[i], t = T[r.tid], text = waText(c, r, t, rem);
    modal(`<p class="mut">${rem ? 'تذكير' : 'إرسال'} ${i + 1} من ${list.length}</p><h3>أ. ${esc(r.name)}</h3><textarea rows="9" readonly aria-label="نص الرسالة">${esc(text)}</textarea><div class="row" style="margin-top:12px">${dep === 'demo' ? '<button class="b p" id="sW">إرسال (تجربة)</button><button class="b" id="sO">فتح الرابط كأنك المعلم</button>' : `<a class="b p" id="sW" target="_blank" rel="noopener" href="${esc(wa(t.phone, text))}">فتح واتساب</a>`}${list.length > 1 ? '<button class="b" id="sK">تخطي</button>' : ''}<button class="b" data-x>إنهاء</button></div>`);
    $('#sW').onclick = () => { r.sentAt = String(Date.now()); adm('markSent', {rid:r.rid}).catch(e => console.warn(e)); i++; setTimeout(() => { done(); step(); }, 300); };
    if ($('#sK')) $('#sK').onclick = () => { i++; step(); }; if ($('#sO')) $('#sO').onclick = () => { closeM(); location.hash = tLink(t, c.cid).split('#')[1]; };
  }; step();
}
async function rosterPdf(c) {
  const n = c.recipients.filter(r => r.doneAt).length, sg = c.kind === 'sign';
  return makePdf([`<h2>${sg ? 'كشف توقيعات' : 'كشف اطلاع'}: ${esc(c.title)}</h2>`, `<p class="meta">${esc(metaLine(c))}<br>${sg ? 'وقّع' : 'اطّلع'} ${n} من ${c.recipients.length}</p>`,
    {head:['م','الاسم','الوظيفة','الحالة', sg ? 'وقت التوقيع' : 'وقت الاطلاع', ...(sg ? ['التوقيع'] : [])], rows:c.recipients.map((r, i) => [i + 1, esc(r.name), esc(r.job), r.doneAt ? DONE[c.kind] : `<span style="color:#b3372c">${sg ? 'لم يوقّع' : 'لم يطّلع'}</span>`, esc(when(r.doneAt)), ...(sg ? [r.sign ? `<img alt="" src="${sigImg(r.sign)}">` : ''] : [])])},
    `<div class="sig"><div>مدير المدرسة<br><b>${esc(S.principal || '')}</b><br>التوقيع: ........................</div></div>`], {foot:'بصمة النص ' + c.hash.slice(0, 16)});
}
function moreV(c, T) {
  modal(`<h3>${esc(c.title)}</h3><div style="display:grid;gap:8px"><button class="b" id="m1">عرض التعميم</button><button class="b" id="m2">نسخ رسالة لمجموعة المعلمين</button><button class="b" id="m3">تصدير المتابعة Excel</button><button class="b" id="m4">إضافة معلمين لهذا التعميم</button><button class="b" id="m5">إصدار نسخة معدلة</button><button class="b" id="m6">${c.status === 'open' ? 'إغلاق التعميم' : 'إعادة فتح التعميم'}</button><button class="b d" id="m7">حذف التعميم</button><button class="b" data-x>رجوع</button></div>`);
  run($('#m1'), async () => { const f = c.file ? await adm('file', {cid:c.cid}) : null; modal(`<h3>${esc(c.title)}</h3><div class="doc">${esc(c.body)}</div><div id="fv"></div><button class="b p" data-x style="margin-top:12px">إغلاق</button>`); await showFile($('#fv'), f); });
  $('#m2').onclick = e => copy(`السلام عليكم ورحمة الله\nالزملاء الكرام، صدر ${c.kind === 'sign' ? 'إقرار يحتاج توقيعكم' : 'تعميم للاطلاع'}: «${c.title}»${c.due ? '\nآخر موعد: ' + hij(pD(c.due)) : ''}\n${gLink(c.cid)}\n\nيفتح الرابط مباشرة لمن سبق له الدخول من جهازه برابطه الخاص.\nإدارة ${S.school}`, e.currentTarget);
  run($('#m3'), () => xls(c.recipients.map((r, i) => ({'م':i + 1, 'الاسم':r.name, 'الوظيفة':r.job, 'الحالة': r.doneAt ? DONE[c.kind] : r.viewedAt ? 'فتحه ولم يكمل' : 'لم يفتحه', 'وقت الإرسال':when(r.sentAt), 'وقت الفتح':when(r.viewedAt), 'وقت الإكمال':when(r.doneAt)})), 'متابعة ' + c.title));
  $('#m4').onclick = () => { const h = c.recipients.map(r => r.tid), l = A.teachers.filter(t => !h.includes(t.tid)); if (!l.length) return note('جميع المعلمين مضافون لهذا التعميم.'); modal(`<h3>إضافة معلمين</h3><div id="pk"></div><p></p><div class="row"><button class="b p" id="pA">إضافة</button><button class="b" data-x>تراجع</button></div>`); const get = picker($('#pk'), l, []); run($('#pA'), async () => { await adm('addRecipients', {cid:c.cid, tids:get()}); closeM(); await circV(c.cid); }); };
  $('#m5').onclick = () => { closeM(); clearInterval(poll); tab = 'new'; adminV(); newV({...c, tids:c.recipients.map(r => r.tid)}); };
  run($('#m6'), async () => { await adm('setStatus', {cid:c.cid, status:c.status === 'open' ? 'closed' : 'open'}); closeM(); await circV(c.cid); });
  $('#m7').onclick = async () => { if (await ask(`سيُحذف «${esc(c.title)}» مع كل التواقيع المسجلة عليه، ولا يمكن استرجاعها. نزّل كشف التوقيعات أولًا إن كنت تحتاجه.`, 'حذف نهائي', true)) { wait('جارٍ الحذف…'); try { await adm('delCirc', {cid:c.cid}); } catch (e) { note(e.message); } tab = 'home'; await loadAdmin(); } };
}
async function xls(rows, name) { await lib('xl', J + 'xlsx@0.18.5/dist/xlsx.full.min.js'); const ws = XLSX.utils.json_to_sheet(rows); ws['!cols'] = Object.keys(rows[0] || {}).map(k => ({wch:Math.max(12, k.length + 6)})); const wb = XLSX.utils.book_new(); wb.Workbook = {Views:[{RTL:true}]}; XLSX.utils.book_append_sheet(wb, ws, 'البيانات'); giveFile(new Blob([XLSX.write(wb, {type:'array', bookType:'xlsx'})], {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}), fname(name) + '.xlsx'); }
function picker(el, list, on) {
  const sel = new Set(on); el.innerHTML = `<div class="row"><input id="pq" placeholder="بحث بالاسم أو الوظيفة" aria-label="بحث" style="flex:1;width:auto"><button type="button" class="b s" id="pa">تحديد الظاهرين</button><button type="button" class="b s" id="pn">إلغاء الكل</button></div><p class="mut" id="pc" style="margin:6px 0 0"></p><div class="pick"></div>`;
  const vis = () => { const q = $('#pq', el).value.trim(); return list.filter(t => !q || (t.name + ' ' + t.job).includes(q)); }, cnt = () => $('#pc', el).textContent = `المحدد ${sel.size} من ${list.length}`;
  const draw = () => { $('.pick', el).innerHTML = vis().map(t => `<label><input type="checkbox" value="${esc(t.tid)}" ${sel.has(t.tid) ? 'checked' : ''}><span>${esc(t.name)} <span class="mut">${esc(t.job)}</span></span></label>`).join(''); cnt(); };
  $('.pick', el).onchange = e => { e.target.checked ? sel.add(e.target.value) : sel.delete(e.target.value); cnt(); }; $('#pq', el).oninput = draw; $('#pa', el).onclick = () => { vis().forEach(t => sel.add(t.tid)); draw(); }; $('#pn', el).onclick = () => { sel.clear(); draw(); }; draw(); return () => [...sel];
}
function newV(o) {
  if (!A.teachers.length) { $('#v').innerHTML = `<div class="c nar"><h3>أضف المعلمين أولًا</h3><button class="b p" id="go">إضافة المعلمين</button></div>`; $('#go').onclick = () => { tab = 'teachers'; adminV(); }; return; }
  let file = null, keep = !!(o && o.file);
  $('#v').innerHTML = `<form class="c nar" id="nF" style="max-width:760px"><h2>${o ? 'نسخة معدلة' : 'تعميم جديد'}</h2>${o ? '<div class="m a">النسخة المعدلة تصدر مستقلة وتحتاج اطلاعًا أو توقيعًا جديدًا، ويُغلق التعميم السابق مع بقاء تواقيعه محفوظة.</div>' : ''}
  <div class="seg"><label><input type="radio" name="kd" value="view" ${!o || o.kind === 'view' ? 'checked' : ''}>للاطلاع<small>يضغط المعلم «تم الاطلاع»</small></label><label><input type="radio" name="kd" value="sign" ${o && o.kind === 'sign' ? 'checked' : ''}>إقرار بتوقيع<small>يوقّع المعلم بإصبعه</small></label></div>
  <label for="nT">العنوان</label><input id="nT" maxlength="150" value="${esc(o ? o.title : '')}">
  <div class="g2"><div><label for="nD">التاريخ</label><input type="date" id="nD" value="${esc(o ? o.gdate : today())}"><p class="mut" id="nH" style="margin:2px 4px"></p></div><div><label for="nN">رقم التعميم <small>(اختياري)</small></label><input id="nN" maxlength="40" value="${esc(o ? o.number : '')}"></div><div><label for="nU">آخر موعد <small>(اختياري)</small></label><input type="date" id="nU" value="${esc(o ? o.due : '')}"></div></div>
  <label for="nB">نص التعميم <small>(أو ارفع ملفه بالأسفل، أو كلاهما)</small></label><textarea id="nB" rows="7" maxlength="20000">${esc(o ? o.body : '')}</textarea>
  <label for="nI">ملف التعميم <small>(PDF أو صورة، حتى 8 ميجابايت)</small></label><input type="file" id="nI" accept="application/pdf,image/*"><p class="mut" id="nJ" style="margin:6px 0 0"></p>
  <label>المعلمون</label><div id="pk"></div><div id="nM"></div><button class="b p w" id="nG" style="margin-top:16px">نشر التعميم</button></form>`;
  const get = picker($('#pk'), A.teachers, o ? o.tids.filter(t => A.teachers.some(x => x.tid === t)) : A.teachers.map(t => t.tid));
  const hd = () => $('#nH').textContent = $('#nD').value ? hij(pD($('#nD').value)) : ''; $('#nD').onchange = hd; hd();
  const fl = () => { $('#nJ').innerHTML = file ? `${esc(file.name)} <button type="button" class="b s" id="fx">إزالة</button>` : keep ? `مرفق النسخة السابقة: ${esc(o.file.name)} <button type="button" class="b s" id="fx">إزالة</button>` : ''; if ($('#fx')) $('#fx').onclick = () => { file = null; keep = false; $('#nI').value = ''; fl(); }; }; fl();
  $('#nI').onchange = async e => { const f = e.target.files[0]; if (!f) return; msg($('#nM'), ''); try { file = await readFile(f); } catch (x) { file = null; e.target.value = ''; msg($('#nM'), x.message); } fl(); };
  formGo('#nF', '#nG');
  run($('#nG'), async () => { if (!$('#nT').value.trim()) throw new Error('اكتب عنوان التعميم'); if (!get().length) throw new Error('اختر معلمًا واحدًا على الأقل');
    const r = await adm('publish', {from:o ? o.cid : '', keepFile:keep && !file, tids:get(), c:{kind:$('[name=kd]:checked').value, title:$('#nT').value, number:$('#nN').value, gdate:$('#nD').value, hdate:$('#nH').textContent, due:$('#nU').value, body:$('#nB').value, file}});
    tab = 'home'; A = await adm('data'); adminV(); await circV(r.cid); scrollTo(0, 0); }, '#nM');
}
const rd = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(new Error('تعذر قراءة الملف')); r.readAsDataURL(f); });
async function shrink(f, max, type, q) { const u = URL.createObjectURL(f); try { const i = new Image(); i.src = u; try { await i.decode(); } catch (e) { throw new Error('تعذر قراءة الصورة. احفظها بصيغة JPG أو PNG ثم أعد المحاولة.'); } const k = Math.min(1, max / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); const g = c.getContext('2d'); if (type === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); } g.drawImage(i, 0, 0, c.width, c.height); return c.toDataURL(type, q); } finally { URL.revokeObjectURL(u); } }
async function readFile(f) {
  if (/^image\//.test(f.type)) return {name:f.name, data:await shrink(f, 2000, 'image/jpeg', .85)};
  if (f.type !== 'application/pdf' && !/\.pdf$/i.test(f.name)) throw new Error('ارفع ملف PDF أو صورة. إذا كان التعميم ملف Word فاحفظه PDF أولًا.');
  if (f.size > 8 * 1024 * 1024) throw new Error('الملف أكبر من 8 ميجابايت'); const d = 'data:application/pdf;base64,' + (await rd(f)).split(',')[1];
  try { await pdfDoc(d); } catch (e) { if (/تحميل/.test(e.message)) throw e; throw new Error(e.name === 'PasswordException' ? 'الملف محمي بكلمة مرور. ارفع نسخة غير محمية.' : 'ملف PDF تالف أو غير مقروء'); } return {name:f.name, data:d};
}

/* ===== المعلمون ===== */
function teachersV() {
  $('#v').innerHTML = `<div class="g2" style="gap:14px;margin-bottom:14px"><div class="c"><h3>من ملف Excel</h3><p>يكفي وجود عمودين: الاسم والجوال. وعمود الوظيفة أو التخصص اختياري.</p><div class="row"><button class="b p" id="xi">اختيار الملف</button><button class="b" id="xt">تنزيل نموذج فارغ</button></div><input type="file" id="xf" accept=".xlsx,.xls,.csv" class="hide" aria-label="ملف Excel"><div id="xm"></div></div>
  <form class="c" id="aF"><h3>إضافة معلم</h3><label for="aN" style="margin-top:0">الاسم</label><input id="aN" maxlength="80"><div class="g2"><div><label for="aP">الجوال</label><input id="aP" inputmode="tel" dir="ltr" placeholder="05xxxxxxxx"></div><div><label for="aJ">الوظيفة <small>(اختياري)</small></label><input id="aJ" maxlength="60"></div></div><div id="aM"></div><button class="b p" id="aB" style="margin-top:12px">إضافة</button></form></div>
  <div class="c"><div class="row"><h3 style="margin:0">المعلمون (${A.teachers.length})</h3><input id="tq" placeholder="بحث" aria-label="بحث" style="max-width:260px" class="sp"></div><div id="tl"></div></div>`;
  const ok = r => /^05\d{8}$/.test(r.phone) && r.name; const refresh = async () => { A = await adm('data'); adminV(); };
  formGo('#aF', '#aB'); run($('#aB'), async () => { const r = {name:$('#aN').value.trim(), phone:normPhone($('#aP').value), job:$('#aJ').value}; if (!r.name) throw new Error('اكتب اسم المعلم'); if (!ok(r)) throw new Error('رقم الجوال غير صحيح (05xxxxxxxx)'); if (A.teachers.some(t => t.phone === r.phone)) throw new Error('رقم الجوال مسجل من قبل'); await adm('importTeachers', {rows:[r]}); await refresh(); $('#aN').focus(); }, '#aM');
  $('#xi').onclick = () => $('#xf').click(); run($('#xt'), () => xls([{'الاسم':'', 'الجوال':'', 'الوظيفة':''}], 'نموذج المعلمين'));
  $('#xf').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; msg($('#xm'), 'جارٍ قراءة الملف…', ''); try { await lib('xl', J + 'xlsx@0.18.5/dist/xlsx.full.min.js'); const rows = parseX(XLSX.read(await f.arrayBuffer(), {type:'array'})), good = rows.filter(ok), bad = rows.filter(r => !ok(r)); if (!good.length) throw new Error('لم أجد أسماء مع أرقام جوال صحيحة (05xxxxxxxx) في الملف.');
      modal(`<h3>وجدت ${good.length} معلمًا</h3>${bad.length ? `<div class="m a">لن يُضاف ${bad.length} لأن رقم الجوال ناقص أو غير صحيح: ${esc(bad.slice(0, 8).map(r => r.name || r.phone).join('، '))}${bad.length > 8 ? ' وغيرهم' : ''}</div>` : ''}<div class="pick">${good.map(r => `<label>${esc(r.name)} <span class="mut" dir="ltr">${esc(r.phone)}</span> <span class="mut">${esc(r.job)}</span></label>`).join('')}</div><p></p><div class="row"><button class="b p" id="xy">إضافة</button><button class="b" data-x>تراجع</button></div>`); msg($('#xm'), '');
      run($('#xy'), async () => { const r = await adm('importTeachers', {rows:good}); closeM(); await refresh(); msg($('#xm'), `أُضيف ${r.added}، وحُدّث ${r.updated}.`, ''); }); } catch (x) { msg($('#xm'), x.message); } };
  const draw = () => { const q = $('#tq').value.trim(); $('#tl').innerHTML = A.teachers.filter(t => !q || (t.name + t.phone + t.job).includes(q)).map(t => `<div class="li"><div><b>${esc(t.name)}</b> <span class="mut">${esc(t.job)}</span><div class="mut" dir="ltr" style="text-align:right">${esc(t.phone)}</div></div><div class="ac"><button class="b s" data-l="${esc(t.tid)}">نسخ رابطه</button><button class="b s" data-e="${esc(t.tid)}">تعديل</button></div></div>`).join('') || '<p class="mut" style="margin:12px 0 0">لا يوجد معلمون.</p>';
    const T = id => A.teachers.find(t => t.tid === id); $$('[data-l]').forEach(b => b.onclick = () => copy(tLink(T(b.dataset.l)), b));
    $$('[data-e]').forEach(b => b.onclick = () => { const t = T(b.dataset.e); modal(`<form id="eF"><h3>تعديل بيانات المعلم</h3><label for="eN">الاسم</label><input id="eN" value="${esc(t.name)}"><label for="eP">الجوال</label><input id="eP" dir="ltr" value="${esc(t.phone)}"><label for="eJ">الوظيفة</label><input id="eJ" value="${esc(t.job)}"><div id="eM"></div><div class="row" style="margin-top:14px"><button class="b p" id="eS">حفظ</button><button type="button" class="b" id="eR">تجديد الرابط</button><button type="button" class="b d" id="eD">حذف</button><button type="button" class="b" data-x>تراجع</button></div><p class="mut" style="margin:10px 0 0">جدّد الرابط إذا وصل لغير صاحبه، فيتوقف القديم فورًا.</p></form>`);
      formGo('#eF', '#eS'); run($('#eS'), async () => { await adm('saveTeacher', {tid:t.tid, name:$('#eN').value, phone:normPhone($('#eP').value), job:$('#eJ').value}); closeM(); await refresh(); }, '#eM');
      run($('#eR'), async () => { await adm('renewLink', {tid:t.tid}); closeM(); await refresh(); note('تجدد الرابط. أرسل الجديد للمعلم.'); }, '#eM');
      $('#eD').onclick = async () => { if (await ask(`حذف ${esc(t.name)} من القائمة؟ يتوقف رابطه، وتبقى تواقيعه السابقة محفوظة.`, 'حذف', true)) { try { await adm('delTeacher', {tid:t.tid}); await refresh(); } catch (e) { note(e.message); } } }; }); };
  $('#tq').oninput = draw; draw();
}
function parseX(wb) {
  const out = [], seen = new Set(), nz = s => String(s ?? '').replace(/[\u064B-\u0652ـ]/g, '').replace(/[أإآ]/g, 'ا').trim();
  wb.SheetNames.forEach(n => { const g = XLSX.utils.sheet_to_json(wb.Sheets[n], {header:1, raw:false, defval:''}); let h = -1, N = -1, P = -1, Jb = -1;
    for (let i = 0; i < Math.min(g.length, 25) && h < 0; i++) { const c = g[i].map(nz), p = c.findIndex(x => /جوال|هاتف|موبايل|phone|mobile/i.test(x)); let m = c.findIndex(x => /^(ال)?اسم( ال(معلم|موظف|رباعي|كامل))?$|^name$/i.test(x)); if (m < 0) m = c.findIndex(x => /اسم|name/i.test(x)); if (p >= 0 && m >= 0) { h = i; N = m; P = p; Jb = c.findIndex((x, k) => k !== m && k !== p && /وظيف|تخصص|عمل|مسم|job/i.test(x)); } }
    if (h < 0) return; g.slice(h + 1).forEach(r => { const o = {name:String(r[N]).replace(/\s+/g, ' ').trim(), phone:normPhone(r[P]), job:Jb < 0 ? '' : String(r[Jb]).trim()}; if ((!o.name && !o.phone) || (o.phone && seen.has(o.phone))) return; seen.add(o.phone); out.push(o); }); });
  if (!out.length) throw new Error('لم أجد عمودي «الاسم» و«الجوال». استخدم النموذج الفارغ أو سمِّ العمودين بهذين الاسمين.'); return out;
}

/* ===== الإعدادات ===== */
function setV() {
  const s = A.settings; let logo = s.logo;
  $('#v').innerHTML = `<div class="nar" style="max-width:760px"><div class="tabs" role="tablist">${[['school','بيانات المدرسة'],['guide','التعليمات'],['links','الروابط'],['safe','كلمة المرور والسجل']].map(x => `<button role="tab" data-st="${x[0]}">${x[1]}</button>`).join('')}</div><div data-g="guide"><p class="mut">للرجوع إليها لاحقًا، أو لإرسالها لمدرسة أخرى تريد تركيب المنصة.</p>${guideHtml(GUIDE, true)}</div><form class="c" id="sF" data-g="school"><h3>بيانات المدرسة</h3><label for="sS">اسم المدرسة</label><input id="sS" value="${esc(s.school)}"><label for="sE">إدارة التعليم</label><input id="sE" value="${esc(s.edu)}"><label for="sP">مدير المدرسة</label><input id="sP" value="${esc(s.principal)}"><label for="sW">واتساب المسؤول <small>(اختياري، يظهر للمعلمين زر لمراسلتك)</small></label><input id="sW" inputmode="tel" dir="ltr" placeholder="05xxxxxxxx" value="${esc(s.phone)}"><label for="sL">الشعار</label><div id="sI" class="row"></div><input type="file" id="sL" accept="image/*"><div id="sM"></div><button class="b p" id="sB" style="margin-top:12px">حفظ</button></form>
  <div class="c" data-g="links"><h3>الروابط</h3><p>رابط دخول المسؤول من أي جهاز، ويحتاج كلمة المرور:</p><div class="row"><button class="b" id="l1">نسخ رابط المسؤول</button></div>${dep === 'demo' ? '' : `<p style="margin-top:14px">ملف البيانات في حساب المدرسة:</p><a class="b" target="_blank" rel="noopener" href="${esc(/^https:\/\/docs\.google\.com\//.test(A.sheetUrl) ? A.sheetUrl : '#')}">فتح ملف Google Sheet</a><p class="mut" style="margin:8px 0 0">للاطلاع والنسخ الاحتياطي. لا تعدّل فيه يدويًا ولا تشاركه.</p>`}</div>
  <form class="c" id="pF" data-g="safe"><h3>تغيير كلمة المرور</h3><label for="p1">الحالية</label><input type="password" id="p1" autocomplete="current-password"><label for="p2">الجديدة <small>(8 خانات على الأقل)</small></label><input type="password" id="p2" autocomplete="new-password"><div id="pM"></div><button class="b p" id="pB" style="margin-top:12px">تغيير</button></form>
  <div class="c" data-g="safe" style="margin-top:14px"><h3>سجل العمليات</h3><button class="b" id="lg">عرض السجل</button><div id="lo"></div></div></div>`;
  const sl = () => { $('#sI').innerHTML = imgOk(logo) ? `<img alt="الشعار" src="${logo}" style="height:64px;background:#fff;border-radius:8px"><button type="button" class="b s" id="lx">إزالة</button>` : ''; if ($('#lx')) $('#lx').onclick = () => { logo = ''; sl(); }; }; sl();
  $('#sL').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { for (const m of [260, 180, 120]) { logo = await shrink(f, m, 'image/png'); if (logo.length < 58000) break; } if (logo.length >= 58000) logo = await shrink(f, 200, 'image/jpeg', .8); sl(); } catch (x) { msg($('#sM'), x.message); } };
  formGo('#sF', '#sB'); run($('#sB'), async () => { A.settings = S = await adm('saveSettings', {settings:{school:$('#sS').value, edu:$('#sE').value, principal:$('#sP').value, phone:normPhone($('#sW').value), logo}}); adminV(); msg($('#sM'), 'تم الحفظ.', ''); }, '#sM');
  const st = () => { $$('[data-st]').forEach(b => b.setAttribute('aria-selected', b.dataset.st === stab)); $$('[data-g]').forEach(p => p.classList.toggle('hide', p.dataset.g !== stab)); }; $$('[data-st]').forEach(b => b.onclick = () => { stab = b.dataset.st; st(); }); st(); guideBind($('[data-g=guide]'));
  $('#l1').onclick = e => copy(aLink(), e.currentTarget);
  formGo('#pF', '#pB'); run($('#pB'), async () => { setSess(await adm('changePass', {old:$('#p1').value, pass:$('#p2').value})); $('#pF').reset(); msg($('#pM'), 'تغيرت كلمة المرور.', ''); }, '#pM');
  run($('#lg'), async () => { const l = await adm('log'); $('#lo').innerHTML = l.map(x => `<div class="li"><div><b>${esc(x.action)}</b> <span class="mut">${esc(x.details)}</span><div class="mut">${esc(x.who)} · ${esc(when(x.t))}</div></div></div>`).join('') || '<p class="mut">السجل فارغ.</p>'; });
}

/* ===== المعلم ===== */
const me = () => (dep === 'demo' ? demoMe : (ls('me') || {}))[dep] || null, setMe = o => { if (dep === 'demo') { demoMe[dep] = o; return; } const m = ls('me') || {}; m[dep] = o; ls('me', m); setLast('t', dep); };
const demoMe = {}; let TH = null;
async function teacherStart(d, t, cid) {
  clearInterval(poll); dep = d; if (d === 'demo' && !GS) { dep = ''; return landing(); }
  let m = me(); if (t && (!m || m.t !== t)) { m = {t, v:''}; if (dep !== 'demo' && !me()) setMe(m); }
  wait(); let h; try { h = await api('hello'); } catch (e) { return tErr(e.message, () => teacherStart(d, t, cid)); }
  head(h); if (!m) return tErr('افتح الرابط الخاص بك الذي وصلك من إدارة المدرسة مرة واحدة على هذا الجهاز، وبعدها يفتح لك هذا الرابط مباشرة.');
  if (!m.v) return tVerify(m, cid);
  try { await tLoad(m, cid); } catch (e) { if (/غير مطابقة/.test(e.message)) return tVerify(m, cid); tErr(e.message, () => teacherStart(d, t, cid)); }
}
const tErr = (t, re) => { app.innerHTML = `<div class="wrap nar"><div class="c"><div class="m a">${esc(t)}</div>${re ? '<button class="b p" id="rt">إعادة المحاولة</button>' : ''}</div></div>`; if (re) $('#rt').onclick = re; };
function tVerify(m, cid) {
  app.innerHTML = `<div class="wrap" style="max-width:460px"><form class="c" id="vF"><h2>التحقق</h2><label for="vV">آخر 4 أرقام من جوالك المسجل لدى المدرسة</label><input id="vV" inputmode="numeric" maxlength="4" autocomplete="off" dir="ltr" style="text-align:center;font-size:26px;font-weight:800">${dep === 'demo' ? '<p class="mut">في التجربة اكتب: 0000</p>' : ''}<div id="vM"></div><button class="b p w" id="vB" style="margin-top:12px">دخول</button></form></div>`;
  formGo('#vF', '#vB'); run($('#vB'), async () => { const v = digits($('#vV').value); if (v.length !== 4) throw new Error('اكتب 4 أرقام'); const n = {t:m.t, v}; await tLoad(n, cid); setMe(n); }, '#vM'); $('#vV').focus();
}
async function tLoad(m, cid) { TH = await api('tHome', m); TH.m = m; S = TH.settings; setLast('t', dep); head(S); if (cid && TH.items.some(x => x.cid === cid)) return tOpen(cid); tHomeV(); }
function tHomeV() {
  const nw = TH.items.filter(c => !c.doneAt && c.status === 'open'), old = TH.items.filter(c => !nw.includes(c));
  const li = c => `<button class="c cc" data-c="${esc(c.cid)}"><span class="row"><span class="tag">${KIND[c.kind]}</span>${c.doneAt ? `<span class="tag g">${c.kind === 'sign' ? 'وقّعته' : 'اطّلعت عليه'}</span>` : c.status === 'closed' ? '<span class="tag x">مغلق</span>' : chipDue(c)}</span><b>${esc(c.title)}</b><span class="mut">${esc(c.hdate || greg(pD(c.gdate)))}</span></button>`;
  app.innerHTML = `<div class="wrap nar"><h2>أهلًا أ. ${esc(TH.name)}</h2><h3>${nw.length ? `بانتظارك (${nw.length})` : 'لا يوجد ما ينتظرك'}</h3><div style="display:grid;gap:12px">${nw.map(li).join('')}</div>${old.length ? `<h3 style="margin-top:26px">السابقة</h3><div style="display:grid;gap:12px">${old.map(li).join('')}</div>` : ''}${askBtn()}</div>`;
  $$('[data-c]').forEach(b => b.onclick = () => tOpen(b.dataset.c).catch(e => tErr(e.message, tHomeV))); scrollTo(0, 0);
}
async function tOpen(cid) {
  wait(); const c = await api('tOpen', {...TH.m, cid}), r = c.rec, it = TH.items.find(x => x.cid === cid); let fp = null; const getF = () => fp || (fp = api('tFile', {...TH.m, cid}).catch(e => { fp = null; throw e; }));
  app.innerHTML = `<div class="wrap nar"><button class="b s" id="bk">كل تعاميمي</button><article class="c" style="margin-top:12px"><span class="tag">${KIND[c.kind]}</span><h2 style="margin:8px 0 2px">${esc(c.title)}</h2><p class="mut">${esc(metaLine(c))}</p>${c.body ? `<div class="doc">${esc(c.body)}</div>` : ''}<div id="fv"></div></article><section class="c" style="margin-top:14px" id="ac"></section>${askBtn(c)}</div>`;
  $('#bk').onclick = tHomeV; scrollTo(0, 0);
  const act = () => {
    if (r.doneAt) { $('#ac').innerHTML = `<div class="m" style="margin-top:0">${c.kind === 'sign' ? 'تم توقيعك' : 'تم تسجيل اطلاعك'} · ${esc(when(r.doneAt))}</div>${r.sign ? `<p><span class="sg" style="height:80px">${sigSvg(r.sign)}</span></p>` : ''}<button class="b p w" id="dl">تنزيل نسختي PDF</button><div id="aM"></div>`; run($('#dl'), () => giveCopy(c, r, getF)); return; }
    if (c.status !== 'open') { $('#ac').innerHTML = '<div class="m a" style="margin:0">هذا التعميم مغلق ولا يستقبل ردودًا.</div>'; return; }
    const fin = async p => { const x = await api('tDone', {...TH.m, cid, ...p}); r.doneAt = it.doneAt = x.doneAt; if (p.sign) r.sign = p.sign; act(); $('#ac').scrollIntoView({block:'center'}); };
    if (c.kind === 'view') { $('#ac').innerHTML = '<button class="b p w" id="go">تم الاطلاع</button><div id="aM"></div>'; run($('#go'), () => fin({}), '#aM'); return; }
    $('#ac').innerHTML = `<h3>التوقيع</h3><p>${esc(oath(c, r.name))}</p><canvas id="pad" aria-label="مساحة التوقيع بالإصبع أو الفأرة"></canvas><div class="row" style="margin:8px 0"><span class="mut">وقّع بإصبعك داخل المربع</span><button class="b s sp" id="cl">مسح</button></div><div id="aM"></div><button class="b p w" id="go">اعتماد التوقيع وحفظه</button><p class="mut" style="margin:10px 0 0">بعد الاعتماد لا يمكن تعديل التوقيع.</p>`;
    const pad = signPad($('#pad')); $('#pad').addEventListener('pointerdown', () => msg($('#aM'), '')); $('#cl').onclick = () => pad.clear(); run($('#go'), async () => { if (!pad.ok()) throw new Error('وقّع داخل المربع أولًا'); await fin({sign:pad.get()}); }, '#aM');
  };
  if (c.file) { $('#ac').innerHTML = '<p class="mut" style="margin:0">يظهر زر الإكمال بعد تحميل التعميم.</p>'; const load = async () => { $('#fv').innerHTML = '<p class="mut" role="status">جارٍ تحميل ملف التعميم…</p>'; try { const f = await getF(); if (!$('#fv')) return; await showFile($('#fv'), f); if ($('#ac')) act(); } catch (e) { if (!$('#fv')) return; $('#fv').innerHTML = `<div class="m e">تعذر عرض الملف. ${esc(e.message)}</div><button class="b" id="fr">إعادة المحاولة</button>`; $('#fr').onclick = load; } }; await load(); } else act();
}

/* ===== النسخة التجريبية: تشغّل كود الخادم نفسه داخل المتصفح ===== */
const DSIG = ['M70 150L90 110L112 82L124 96L112 130L104 160L128 150L150 118L160 128L156 150L178 146L200 116L212 124L208 150L236 146L262 108L280 86L288 100L276 140L300 152L340 138L390 128L450 120L520 124M250 180L330 172L420 168M300 70L306 74M322 66L328 70', 'M80 90L100 70L130 74L138 100L120 130L90 150L74 138L96 120L150 112L200 118L228 100L240 80L246 110L240 150L264 140L300 112L340 118L380 108L440 90L500 96M120 180L260 170L460 176', 'M90 160L110 100L134 60L148 80L140 130L132 164L160 130L190 100L204 120L200 154L230 140L250 90L262 60L268 110L262 160L300 150L360 140L430 150L510 130'];
async function demo() {
  const e = document.createElement('script'); e.textContent = 'window.__GS=(()=>{' + $('#shim').textContent + '\n' + $('#gs').textContent + '\nreturn {doPost}})()'; document.head.append(e); GS = window.__GS; dep = 'demo';
  setSess(await api('claim', {school:'مدرسة تجريبية', edu:'إدارة التعليم', principal:'', pass:'demo-demo'}));
  const T = [['أحمد السالم','رياضيات'],['خالد المنصور','لغة عربية'],['سعد العمري','علوم'],['ماجد الحربي','لغة إنجليزية'],['ناصر القحطاني','تربية بدنية'],['يوسف الشمري','دراسات إسلامية'],['عمر الغامدي','مهارات رقمية'],['فيصل الدوسري','موجه طلابي']];
  await adm('importTeachers', {rows:T.map((x, i) => ({name:x[0], job:x[1], phone:'05' + i + '0000000'}))}); const D = await adm('data'), ids = D.teachers.map(t => t.tid), g = today(), h = hij(new Date());
  const v = await adm('publish', {tids:ids, c:{kind:'view', title:'تنظيم الإشراف اليومي والمناوبة', number:'12', gdate:g, hdate:h, body:'الزملاء الكرام،\n\nيبدأ العمل بجدول الإشراف اليومي والمناوبة من الأسبوع القادم. نأمل الاطلاع والتقيد بالمواقع والأوقات المحددة.\n\nمع الشكر والتقدير.'}});
  const s = await adm('publish', {tids:ids, c:{kind:'sign', title:'إقرار بالاطلاع على لائحة الاختبارات', number:'13', gdate:g, hdate:h, body:'أولًا: الحضور إلى لجنة الاختبار قبل بدايته بربع ساعة.\nثانيًا: تسليم أوراق الإجابة إلى لجنة التحكم بعد انتهاء الاختبار مباشرة.\nثالثًا: المحافظة على سرية الأسئلة وعدم تصويرها أو تداولها.'}});
  for (let i = 0; i < 6; i++) { const m = {t:D.teachers[i].token, v:'0000'}; await api('tOpen', {...m, cid:v.cid}); if (i < 5) await api('tDone', {...m, cid:v.cid}); if (i < 5) await api('tOpen', {...m, cid:s.cid}); if (i < 3) await api('tDone', {...m, cid:s.cid, sign:DSIG[i]}); }
  tab = 'home'; await loadAdmin(); scrollTo(0, 0);
}
const leaveDemo = () => { dep = ''; sess = ''; GS = null; delete demoMe.demo; try { history.replaceState(null, '', location.pathname); } catch (e) {} landing(); };
$('#dX').onclick = leaveDemo; $('#dA').onclick = () => { try { history.replaceState(null, '', location.pathname); } catch (e) {} tab = 'home'; loadAdmin().catch(e => note(e.message)); };

/* ===== التوجيه ===== */
async function route() {
  const q = new URLSearchParams(location.hash.slice(1)), s = q.get('s'), a = q.get('a'); closeM();
  if (s && (s === 'demo' || DEP.test(s))) return teacherStart(s, /^[a-f0-9]{40}$/.test(q.get('t') || '') ? q.get('t') : '', q.get('c') || '');
  if (a && DEP.test(a)) { const sv = ls('admin'); if (sv && sv !== a) { landing(); if (!await ask('هذا الرابط لخادم مدرسة غير المدرسة المحفوظة على هذا الجهاز. لا تكمل ولا تكتب كلمة مرورك إلا إذا كنت تعرف مصدره.', 'أعرف المصدر، أكمل', true)) return; }
    const x = (sst('sess') || '').split('|'); sess = x[0] === a ? x[1] : ''; dep = a; return adminStart(a).catch(e => { if (!/الجلسة/.test(e.message)) note(e.message); }); }
  const l = ls('last'); // الفتح من الأيقونة المثبتة: آخر دور استُخدم على هذا الجهاز
  if (!location.hash && installed() && l && DEP.test(l.d || '')) { if (l.r === 't') return teacherStart(l.d, '', ''); const x = (sst('sess') || '').split('|'); sess = x[0] === l.d ? x[1] : ''; return adminStart(l.d).catch(e => console.warn(e)); }
  landing();
}
addEventListener('hashchange', route); route();
