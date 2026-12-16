window.muminLoader && muminLoader.hold();   // Mumin logo until the first PDF page is drawn
/* Read Along — audio + PDF sync PWA. No build step. */
pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';

const $ = (id) => document.getElementById(id);
const audio = $('audio'), viewer = $('viewer'), pagesEl = $('pages'), cursorEl = $('cursor');
const MEDIA_CACHE = 'readalong-media-v1';

const state = {
  pdf: null, pageEls: [], marks: [], history: [], key: '', editing: false,
  followPausedUntil: 0, lastTap: null, source: 'bundled', config: {},
};

/* ---------- helpers ---------- */
const fmt = (s) => {
  if (!isFinite(s)) return '0:00';
  s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`;
};
let toastTimer;
function toast(msg, ms = 2200) {
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}
function status(msg) { const s = $('status'); s.textContent = msg || ''; s.classList.toggle('hidden', !msg); }
const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};

/* ---------- IndexedDB for files picked from the phone ---------- */
function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('readalong', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('files');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function idbGet(k) {
  const db = await idb();
  return new Promise((res, rej) => { const q = db.transaction('files').objectStore('files').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
}
async function idbPut(k, v) {
  const db = await idb();
  return new Promise((res, rej) => { const tx = db.transaction('files', 'readwrite'); tx.objectStore('files').put(v, k); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
}

/* ---------- fetching bundled media (cached for offline) ---------- */
async function fetchCached(url, onProgress) {
  let cache = null;
  try { cache = await caches.open(MEDIA_CACHE); } catch {}
  let resp = cache && await cache.match(url);
  if (!resp) {
    const net = await fetch(url);
    if (!net.ok) throw new Error(`${url} not found (${net.status})`);
    const total = +net.headers.get('content-length') || 0;
    const reader = net.body.getReader(); const chunks = []; let got = 0;
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      chunks.push(value); got += value.length; if (onProgress) onProgress(got, total);
    }
    const blob = new Blob(chunks, { type: net.headers.get('content-type') || '' });
    if (cache) try { await cache.put(url, new Response(blob, { headers: { 'content-type': blob.type } })); } catch {}
    return blob;
  }
  return resp.blob();
}

/* ---------- loading ---------- */
// ?d=<id> opens media/<id>/ (another dua); no param = the default Dua e Kamil in media/
const DUA_ID = (new URLSearchParams(location.search).get('d') || '').replace(/[^a-z0-9_-]/gi, '');
const BASE = DUA_ID ? `media/${DUA_ID}/` : 'media/';
async function loadBundled() {
  status('Loading…');
  let cfg = await fetch(BASE + 'config.json', { cache: 'no-cache' }).then(r => r.json()).catch(() => ({}));
  state.config = cfg = Object.assign({ title: 'Read Along', pdf: 'book.pdf' }, cfg);
  if (cfg.versions && cfg.versions.length) {  // several PDF editions of the same dua, each with its own sync
    const want = ls.get('ver:' + BASE, cfg.versions[0].id);
    const v = cfg.versions.find(x => x.id === want) || cfg.versions[0];
    cfg.pdf = v.pdf; cfg.sync = v.sync; state.version = v.id; renderVersions(cfg.versions, cfg.audios);
  }
  if (cfg.audios && cfg.audios.length) {  // several recordings of the same audio (e.g. original and cleaned-up)
    const wantA = ls.get('aud:' + BASE, cfg.audios[0].id);
    const a = cfg.audios.find(x => x.id === wantA) || cfg.audios[0];
    cfg.audio = a.file; state.audioId = a.id; renderVersions(cfg.versions || [], cfg.audios);
  }
  const mb = (n) => (n / 1048576).toFixed(1);
  const pdfBlob = await fetchCached(BASE + cfg.pdf);
  const audioBlob = !cfg.audio ? null : await fetchCached(BASE + cfg.audio, (g, t) =>
    status(t ? `Audio download: ${Math.round(g / t * 100)}% (${mb(g)} / ${mb(t)} MB)` : `Audio download: ${mb(g)} MB`));
  let fileMarks = null, frames = null;
  let step = false, textData = null, wordTimes = null;
  if (cfg.sync) try { const r = await fetch(BASE + cfg.sync, { cache: 'no-cache' }); if (r.ok) { const j = await r.json(); fileMarks = j.marks; frames = j.frames || null; step = !!j.step; } } catch {}
  const tv = cfg.versions && cfg.versions.find(x => x.id === state.version);
  if (tv && tv.text) {  // retyped Indo-Pak text laid out on the same line positions as the printed pages
    textData = await fetch(BASE + tv.text, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
    if (textData && tv.words) wordTimes = await fetch(BASE + tv.words, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
    if (textData && !(await loadIndoPak())) { textData = null; toast('Font not available offline — showing the PDF', 4000); }
  }
  await openMedia({ title: cfg.title, pdfBlob, audioBlob, key: `bundled:${cfg.pdf}|${cfg.audioKey || cfg.audio}|${tv && tv.text ? 'text' : ''}`, fileMarks, frames, step, textData, wordTimes });
}

async function loadPicked() {
  const rec = await idbGet('current');
  if (!rec) return false;
  await openMedia({ title: rec.title, pdfBlob: rec.pdf, audioBlob: rec.audio, key: rec.key, fileMarks: null });
  return true;
}

async function openMedia({ title, pdfBlob, audioBlob, key, fileMarks, frames, step, textData, wordTimes }) {
  status('Opening PDF…');
  state.key = key; state.text = textData || null; curWordEl = null; state.rep = null; state.curMark = null; wbEl = null; wb = null; wbRow = null; rkBands = []; rkKey = ''; state.rk = []; $('rep').classList.remove('on');
  document.body.classList.toggle('tmode', !!state.text);
  state.frames = frames || null; // per page [left, right] of the printed border, as fractions of page width
  $('title').textContent = title; document.title = title;
  if (audio.src) URL.revokeObjectURL(audio.src);
  document.body.classList.toggle('noaudio', !audioBlob);  // read-only PDF (no recitation available)
  if (audioBlob) audio.src = URL.createObjectURL(audioBlob); else audio.removeAttribute('src');

  const saved = ls.get('sync:' + key, null);
  const useSaved = !!(saved && saved.length);
  state.marks = normalize(useSaved ? saved : (fileMarks || []));
  // dense per-line auto sync: jump line to line (never slide through page gaps); hand-made sparse marks: interpolate
  state.step = !!step && !useSaved;
  // per-word start times (Whisper words matched to the retyped text) belong to the shipped marks only
  state.wordTimes = (!useSaved && textData && wordTimes && wordTimes.length === state.marks.length) ? wordTimes : null;
  state.history = [];

  state.pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await pdfBlob.arrayBuffer()) }).promise;
  await buildPages();
  status('');

  const last = ls.get('pos:' + key, 0);
  audio.addEventListener('loadedmetadata', () => { if (last && last < audio.duration - 2) audio.currentTime = last; tick(true); }, { once: true });
  if (!audioBlob) return;
  setupMediaSession(title);
  if (!state.marks.length) toast('Not synced yet — tap ✎ to sync', 4000);
}

/* ---------- PDF rendering (lazy) ---------- */
let observer;
async function buildPages() {
  pagesEl.querySelectorAll('.page,.lhl,.whl').forEach(e => e.remove());
  state.pageEls = [];
  if (observer) observer.disconnect();
  observer = new IntersectionObserver(onIntersect, { root: viewer, rootMargin: '150% 0px' });
  const N = state.text ? state.text.pages.length : state.pdf.numPages;   // the text version writes the repeated parts out, so it has more pages than the PDF
  for (let i = 1; i <= N; i++) {
    const page = await state.pdf.getPage(Math.min(i, state.pdf.numPages));
    const vp = page.getViewport({ scale: 1 });
    const el = document.createElement('div');
    el.className = 'page'; el.dataset.n = i;
    el.style.aspectRatio = `${vp.width} / ${vp.height}`;
    el.innerHTML = state.text ? textLayer(state.text.pages[i - 1]) + `<span class="num">${i}</span>` : `<canvas></canvas><span class="num">${i}</span>`;
    if (state.text) el.classList.add('tp');
    pagesEl.appendChild(el); state.pageEls.push(el); observer.observe(el);
  }
  if (state.text) { fitText(); buildRuku(); }
  drawTicks();
}

/* ---------- retyped text (Indo-Pak script), laid out on the printed pages' line positions ---------- */
const INDOPAK_URL = 'https://static-cdn.tarteel.ai/qul/fonts/nastaleeq/Hanafi/normal-v4.2.2/with-waqf-lazmi/font.woff2';  // Quran.com / QUL "Indopak Nastaleeq"
async function loadIndoPak() {
  let data = null;
  try {
    const c = await caches.open('quran-fonts-v1'); let r = await c.match(INDOPAK_URL);
    if (!r) { r = await fetch(INDOPAK_URL, { mode: 'cors' }); if (r.ok) await c.put(INDOPAK_URL, r.clone()); }
    if (r.ok) data = await r.arrayBuffer();
  } catch {}
  try { const f = data ? new FontFace('IndoPak', data) : new FontFace('IndoPak', `url(${INDOPAK_URL})`); document.fonts.add(f); await f.load(); return true; } catch { return false; }
}
function textLayer(pg) {
  const esc = (x) => x.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  return pg.lines.map((l, k) => {
    const items = l.t.split(/\s+/).filter(Boolean).map(w => w === '*' ? '<i class="rs"></i>' : `<span>${esc(w)}</span>`).join('');
    return `<div class="tl${l.n ? ' nt' : ''}${l.r ? ' nt rn' : ''}${l.h ? ' hd' + l.h : ''}" style="top:${(pg.ys[k] * 100).toFixed(2)}%">${items}</div>`;
  }).join('');
}
/* word highlight: the sync is per printed line, so inside a line the time is shared out by letter count */
const DIAC = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
let curWordEl = null;
function lineOf(m) {  // the text line a sync mark points at (nearest printed line on that page; headings/notes excluded later)
  if (m._l !== undefined) return m._l;
  const pg = state.text.pages[m.p - 1], el = state.pageEls[m.p - 1];
  let best = -1, bd = 1e9;
  if (pg && el) pg.ys.forEach((y, k) => { if (pg.lines[k].h === 2 || pg.lines[k].r) return; const d = Math.abs(y - m.y); if (d < bd) { bd = d; best = k; } });
  m._l = best >= 0 ? el.querySelectorAll('.tl')[best] : null;
  return m._l;
}
let lastI = -1, lastJ = -1, lastT = 0;
function markWord(t, snap) {
  let target = null;
  const t0 = t; t += 0.2;   // show the word a hair early: reads as 'in time'
  const ms = state.marks;
  if (ms.length) {
    let lo = 0, hi = ms.length - 1, i = -1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (ms[mid].t <= t) { i = mid; lo = mid + 1; } else hi = mid - 1; }
    if (i >= 0) {
      state.curMark = i; const m = ms[i], n = ms[i + 1], row = lineOf(m);
      if (row && !row.classList.contains('nt')) {
        if (!row._w) {
          row._w = [...row.querySelectorAll('span')].map(sp => ({ sp, w: Math.max(1, sp.textContent.replace(DIAC, '').length) }));
          row._tot = row._w.reduce((a, x) => a + x.w, 0);
        }
        const wt = state.wordTimes && state.wordTimes[i];
        if (wt && wt.length === row._w.length) {
          let j = 0; for (let q = 0; q < wt.length; q++) if (wt[q] <= t) j = q;
          if (!snap && i === lastI && t0 >= lastT && t0 - lastT < 0.5 && j < lastJ) j = lastJ;   // never step back inside a line while playing forward
          lastI = i; lastJ = j; target = row._w[j].sp;
        }
        else {
        const dur = (n ? n.t - m.t : 4);
        const f = Math.min(0.999, Math.max(0, (t - m.t) / Math.max(0.3, dur * 0.94)));   // speech ends a little before the next line starts
        let acc = 0; const at = f * row._tot;
        for (const x of row._w) { acc += x.w; if (at < acc) { target = x.sp; break; } }
        }
      }
    }
  }
  lastT = t0;
  curWordEl = target;
  updateHl(!!snap);
}

/* highlight by ruku: the green band covers one ruku (the part between two ○ marks), across lines when it wraps;
   the word box is an optional extra (Menu → Word highlight) */
let wbEl = null, wb = null, wbAt = 0, wbRow = null, rkBands = [], rkKey = '';
let hlOn = ls.get('hlOn', true);     // highlight on/off
let wdOn = ls.get('wdOn', false);    // word box on/off (off by default)
function buildRuku() {   // number every word with its ruku; the ○ marks (and heading lines) close a ruku
  state.rk = []; let id = 0, cur = [];
  const close = () => { if (cur.length) { state.rk[id] = cur; id++; cur = []; } };
  pagesEl.querySelectorAll('.tp .tl').forEach(row => {
    if (row.classList.contains('nt')) return;
    const head = /\bhd\d\b/.test(row.className); if (head) close();
    row.querySelectorAll('span, i.rs').forEach(x => { if (x.tagName === 'I') close(); else { x._rk = id; cur.push(x); } });
    if (head) close();
  });
  close(); rkKey = '';
}
function clearBands(fade) {
  rkBands.forEach(b => { b.style.opacity = '0'; if (fade) setTimeout(() => b.remove(), 320); else b.remove(); });
  rkBands = [];
}
function updateHl(snap) {
  const el = curWordEl;
  if (!wbEl) { wbEl = document.createElement('div'); wbEl.className = 'whl'; pagesEl.appendChild(wbEl); }
  const row = el ? el.parentElement : null;
  if (!row || !hlOn || el._rk === undefined) { clearBands(false); rkKey = ''; wbEl.style.opacity = '0'; wb = null; return; }
  const pr = pagesEl.getBoundingClientRect(), now = performance.now();
  const key = el._rk + ':' + pagesEl.clientWidth;
  if (key !== rkKey) {   // new ruku (or the layout changed): draw its bands, fading the old ones out
    const same = rkKey.split(':')[1] === String(pagesEl.clientWidth);
    clearBands(same && !snap && !audio.paused); rkKey = key;
    const byRow = new Map();
    (state.rk[el._rk] || []).forEach(x => { const r = x.getBoundingClientRect(), o = byRow.get(x.parentElement); if (!o) byRow.set(x.parentElement, [r.left, r.right]); else { o[0] = Math.min(o[0], r.left); o[1] = Math.max(o[1], r.right); } });
    byRow.forEach((xr, rw) => {
      const r = rw.getBoundingClientRect(), d = document.createElement('div');
      d.className = 'lhl rb';
      d.style.transform = `translate(${(xr[0] - pr.left - 5).toFixed(1)}px, ${(r.top - pr.top).toFixed(1)}px)`;
      d.style.width = (xr[1] - xr[0] + 10).toFixed(1) + 'px'; d.style.height = r.height.toFixed(1) + 'px';
      pagesEl.appendChild(d); rkBands.push(d); d.style.opacity = '0';
      requestAnimationFrame(() => requestAnimationFrame(() => { d.style.opacity = '1'; }));
    });
  }
  if (!wdOn) { wbEl.style.opacity = '0'; wb = null; return; }
  // optional word box: glides along the line from word to word
  const rr = row.getBoundingClientRect(), wr = el.getBoundingClientRect();
  const wg = { x: wr.left - pr.left - 3, y: rr.top - pr.top, w: wr.width + 6, h: rr.height };
  const wdt = Math.min(0.1, (now - (wbAt || now)) / 1000); wbAt = now;
  if (!wb || snap || audio.paused) wb = { ...wg };
  else if (row !== wbRow) { wb = { ...wg }; wbEl.classList.remove('pop'); void wbEl.offsetWidth; wbEl.classList.add('pop'); }
  else { const k = 1 - Math.exp(-wdt / 0.27); wb.x += (wg.x - wb.x) * k; wb.w += (wg.w - wb.w) * k; wb.y = wg.y; wb.h = wg.h; }
  wbRow = row;
  wbEl.style.opacity = '1'; wbEl.style.transform = `translate(${wb.x.toFixed(1)}px, ${wb.y.toFixed(1)}px)`;
  wbEl.style.width = wb.w.toFixed(1) + 'px'; wbEl.style.height = wb.h.toFixed(1) + 'px';
}
/* text-mode controls (like the Yaseen reader): tap a line to play from it, previous / next line, repeat the line */
const mLine = (i) => lineOf(state.marks[i]);
const mReal = (i) => { const r = mLine(i); return r && !r.classList.contains('nt'); };
function seekMark(i) { const m = state.marks[i]; if (!m) return; audio.currentTime = m.t + 0.01; if (state.rep) setRep(i); state.followPausedUntil = 0; tick(true); }
function setRep(i) { state.rep = { a: state.marks[i].t, b: (state.marks[i + 1] ? state.marks[i + 1].t : audio.duration) - 0.05 }; }
function jumpLine(d) {
  const ms = state.marks; let ci = state.curMark ?? 0;
  if (d < 0 && audio.currentTime - ms[ci].t > 1.2) { seekMark(ci); return; }     // first press: back to the start of this line
  let j = ci + d;
  while (j >= 0 && j < ms.length && (!mReal(j) || mLine(j) === mLine(ci))) j += d;
  if (j >= 0 && j < ms.length) { seekMark(j); if (audio.paused) audio.play(); }
}
function tapLine(e) {
  const row = e.target.closest('.tl'); if (!row || row.classList.contains('nt')) return false;
  const i = state.marks.findIndex((m, k) => mLine(k) === row); if (i < 0) return false;
  seekMark(i); audio.play(); return true;
}
function fitText() {  // big shared font; each line then adjusts its word gap (0.1–0.3em), and only the very longest lines shrink a little
  if (!state.text) return;
  const els = state.pageEls; if (!els.length) return;
  pagesEl.style.setProperty('--tfs', '100px');
  const rows = [];
  els.forEach((el, i) => {
    const fr = (state.frames && state.frames[i]) || [0.025, 0.975];   // text uses nearly the full page width
    const avail = el.clientWidth * (fr[1] - fr[0]) * 0.97;
    el.style.setProperty('--tl', (fr[0] * 100) + '%'); el.style.setProperty('--tr', ((1 - fr[1]) * 100) + '%');
    el.querySelectorAll('.tl:not(.nt):not(.hd1):not(.hd2)').forEach(r => {
      r.style.fontSize = ''; r.style.removeProperty('--tg');
      const kids = [...r.children], W0 = kids.reduce((a, c) => a + c.getBoundingClientRect().width, 0), n = kids.length;
      if (W0) rows.push({ r, W0, gaps: Math.max(0, n - 1), avail, kmin: avail / (W0 + Math.max(0, n - 1) * 5) * 100 });   // largest size with the tightest gap (0.05em)
    });
  });
  if (!rows.length) return;
  const ks = rows.map(x => x.kmin).sort((a, b) => a - b);
  const lineGap = Math.min(...els.map(el => el.clientHeight)) * 0.06;     // keep the font small enough that neighbouring lines don't touch
  const fs = Math.max(11, Math.min(36, lineGap / 1.5, ks[0]));       // one size for every line: the longest line sets it (gaps flex instead)
  pagesEl.style.setProperty('--tfs', fs + 'px');
  rows.forEach(({ r, W0, gaps, avail, kmin }) => {
    if (kmin >= fs) {                                                           // fits: spread the spare room over the gaps, but never wider than 0.3em
      const g = gaps ? (avail - W0 * fs / 100) / (gaps * fs) : 0.3;
      r.style.setProperty('--tg', Math.max(0.05, Math.min(0.3, g)).toFixed(3) + 'em');
    } else {                                                                     // too long even with tight gaps: shrink just this line
      r.style.setProperty('--tg', '0.05em'); r.style.fontSize = `calc(var(--tfs) * ${(kmin / fs).toFixed(3)})`;
    }
  });
}
window.addEventListener('resize', () => { if (state.text) setTimeout(fitText, 250); });

const rendering = new Map();
function onIntersect(entries) {
  for (const e of entries) {
    const el = e.target, c = el.querySelector('canvas');
    if (state.text) continue;
    if (e.isIntersecting) renderPage(el);
    else if (c.width) { c.width = 0; c.height = 0; el.dataset.rw = ''; } // free memory (iOS limit)
  }
}
async function renderPage(el) {
  const n = +el.dataset.n, w = el.clientWidth;
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const want = Math.round(w * dpr);
  if (!w || +el.dataset.rw === want || rendering.has(el)) return;
  const page = await state.pdf.getPage(n);
  const vp = page.getViewport({ scale: want / page.getViewport({ scale: 1 }).width });
  const off = document.createElement('canvas'); off.width = vp.width; off.height = vp.height;
  const task = page.render({ canvasContext: off.getContext('2d'), viewport: vp });
  rendering.set(el, task);
  try { await task.promise; } catch { rendering.delete(el); return; }
  rendering.delete(el);
  const c = el.querySelector('canvas'); c.width = off.width; c.height = off.height;
  c.getContext('2d').drawImage(off, 0, 0);
  window.muminLoader && muminLoader.done();   // first page drawn → show the dua
  el.dataset.rw = want;
}
let resizeT;
window.addEventListener('resize', () => {
  clearTimeout(resizeT);
  resizeT = setTimeout(() => {
    const vr = viewer.getBoundingClientRect();
    state.pageEls.forEach(el => { const r = el.getBoundingClientRect(); if (r.bottom > vr.top - vr.height && r.top < vr.bottom + vr.height) renderPage(el); });
    tick(true);
  }, 200);
});

/* ---------- sync model ----------
   A mark = { t: seconds, p: page (1-based), y: 0..1 within page }.
   pos = (p-1) + y is a continuous "reading position" through the document. */
const posOf = (m) => (m.p - 1) + m.y;
function normalize(arr) {
  return (arr || []).filter(m => isFinite(m.t) && m.p >= 1).map(m => ({ t: +m.t, p: +m.p, y: Math.min(1, Math.max(0, +m.y || 0)) }))
    .sort((a, b) => a.t - b.t);
}
let anchorCache = null, anchorSrc = null;
function anchors() {
  if (anchorSrc === state.marks && anchorCache && anchorCache.step === state.step) return anchorCache;
  let a = state.marks.map(m => ({ t: m.t, pos: posOf(m) }));
  if (!a.length || a[0].t > 0) a.unshift({ t: 0, pos: 0 });
  if (state.step) {  // drop forward marks that come < 0.6 s before the next one (nothing to glide over)
    const out = [];
    for (let i = 0; i < a.length; i++) {
      const n = a[i + 1];
      if (n && n.t - a[i].t < 0.6 && n.pos >= a[i].pos && i > 0) continue;
      out.push(a[i]);
    }
    a = out;
  }
  a.step = state.step; anchorCache = a; anchorSrc = state.marks;
  return a;
}
function posAt(t) {
  if (!state.marks.length) return null;
  const a = anchors();
  for (let i = a.length - 1; i >= 0; i--) {
    if (t >= a[i].t) {
      const n = a[i + 1];
      if (!n) return a[i].pos;
      const f = (t - a[i].t) / (n.t - a[i].t);
      if (state.step && n.pos < a[i].pos) return a[i].pos;   // repetition: hold, then jump back
      return a[i].pos + (n.pos - a[i].pos) * f;
    }
  }
  return 0;
}
function timeAt(pos) {
  const a = anchors();
  if (a.length < 2) return null;
  for (let i = a.length - 1; i >= 0; i--) {
    if (pos >= a[i].pos) {
      const n = a[i + 1];
      if (!n) return a[i].t;
      return a[i].t + (n.t - a[i].t) * ((pos - a[i].pos) / (n.pos - a[i].pos || 1));
    }
  }
  return 0;
}
function pxOf(pos) {
  const i = Math.min(state.pageEls.length - 1, Math.max(0, Math.floor(pos)));
  const el = state.pageEls[i]; if (!el) return 0;
  return el.offsetTop + (pos - i) * el.offsetHeight;
}

function saveMarks() { ls.set('sync:' + state.key, state.marks); drawTicks(); tick(true); }
function pushHistory() { state.history.push(JSON.stringify(state.marks)); if (state.history.length > 100) state.history.shift(); }
function addMark(t, p, y) {
  pushHistory();
  const pos = (p - 1) + y;
  // keep the mapping monotonic: drop marks that contradict the new one
  state.marks = state.marks.filter(m => (m.t < t - 0.05 && posOf(m) < pos) || (m.t > t + 0.05 && posOf(m) > pos));
  state.marks.push({ t: +t.toFixed(2), p, y: +y.toFixed(4) });
  state.marks.sort((a, b) => a.t - b.t);
  saveMarks();
}
function drawTicks() {
  pagesEl.querySelectorAll('.tick').forEach(e => e.remove());
  state.marks.forEach((m, idx) => {
    const el = state.pageEls[m.p - 1]; if (!el) return;
    const d = document.createElement('div'); d.className = 'tick'; d.style.top = (m.y * 100) + '%';
    d.innerHTML = `<span data-i="${idx}">${fmt(m.t)} ✕</span>`;
    el.appendChild(d);
  });
}

/* ---------- playback UI loop ---------- */
let rafId = 0;
function loop() { tick(false); rafId = audio.paused ? 0 : requestAnimationFrame(loop); }
// audio.currentTime can update in coarse steps; extrapolate between them so motion stays smooth
let lastCT = -1, lastStamp = 0;
function smoothTime() {
  const ct = audio.currentTime || 0, p = performance.now();
  if (audio.paused || ct !== lastCT) { lastCT = ct; lastStamp = p; return ct; }
  return ct + Math.min(0.3, (p - lastStamp) / 1000) * audio.playbackRate;
}
function tick(force) {
  const t = audio.currentTime || 0, d = audio.duration || 0;
  if (state.rep && !audio.paused && t >= state.rep.b) { audio.currentTime = state.rep.a; return; }
  if (!seeking) { $('seek').max = d || 1; $('seek').value = t; }
  $('cur').textContent = fmt(t); $('dur').textContent = fmt(d);
  const pos = posAt(audio.paused ? t : smoothTime());
  if (state.text) markWord(audio.paused ? t : smoothTime(), force || audio.paused);
  const n = state.pageEls.length;
  if (pos == null) { cursorEl.style.display = 'none'; $('pageInfo').textContent = n ? `${visiblePage()} / ${n}` : ''; return; }
  const yRaw = pxOf(pos);
  // low-pass the position (framerate independent): speed changes become gentle ramps instead of jerks
  const nowP = performance.now(), dt = Math.min(0.1, (nowP - (state.lpAt || nowP)) / 1000); state.lpAt = nowP;
  if (state.lpY == null || force || audio.paused || Math.abs(yRaw - state.lpY) > viewer.clientHeight * 1.2) state.lpY = yRaw;
  else state.lpY += (yRaw - state.lpY) * (1 - Math.exp(-dt / 0.8));
  const y = state.lpY;
  cursorEl.style.display = 'block'; cursorEl.style.top = y + 'px';
  placeCursorX(pos);
  $('pageInfo').textContent = `${Math.min(n, Math.floor(pos) + 1)} / ${n}`;
  if ((!audio.paused || force) && Date.now() > state.followPausedUntil) follow(y, force);
  $('follow').style.display = Date.now() > state.followPausedUntil ? 'none' : 'block';
}
// continuous, gentle auto-scroll: every frame move a little toward keeping the highlight ~35% from the top
// teleprompter: the (already smoothed) highlight stays ~35% from the top and the text flows under it
function follow(y, force) {
  const h = viewer.clientHeight;
  const target = Math.max(0, Math.min(y - h * 0.35, viewer.scrollHeight - h));
  const diff = target - viewer.scrollTop;
  if (force || Math.abs(diff) > h * 0.6) { viewer.scrollTop = target; return; }   // seek / resume after manual scroll
  if (Math.abs(diff) > 0.3) viewer.scrollTop = target;
}
// keep the highlight inside the page's printed border (if known), else span the page area
function placeCursorX(pos) {
  const i = Math.min(state.pageEls.length - 1, Math.max(0, Math.floor(pos)));
  const el = state.pageEls[i], fr = state.frames && state.frames[i];
  if (!el || !fr) { cursorEl.style.left = ''; cursorEl.style.width = ''; cursorEl.style.right = ''; return; }
  cursorEl.style.left = (el.offsetLeft + fr[0] * el.offsetWidth) + 'px';
  cursorEl.style.width = ((fr[1] - fr[0]) * el.offsetWidth) + 'px';
  cursorEl.style.right = 'auto';
}
function visiblePage() {
  const mid = viewer.scrollTop + viewer.clientHeight / 3;
  let p = 1; for (const el of state.pageEls) { if (el.offsetTop <= mid) p = +el.dataset.n; else break; }
  return p;
}
const pauseFollow = () => { if (state.marks.length) { state.followPausedUntil = Date.now() + 6000; $('follow').style.display = 'block'; } };
['touchstart', 'wheel'].forEach(ev => viewer.addEventListener(ev, pauseFollow, { passive: true }));
viewer.addEventListener('scroll', () => { if (!state.marks.length || audio.paused) $('pageInfo').textContent = state.pageEls.length ? `${visiblePage()} / ${state.pageEls.length}` : ''; }, { passive: true });
$('follow').onclick = () => { state.followPausedUntil = 0; tick(true); };

/* ---------- taps on the PDF ---------- */
pagesEl.addEventListener('click', (e) => {
  const del = e.target.closest('.tick span');
  if (del) { pushHistory(); state.marks.splice(+del.dataset.i, 1); saveMarks(); toast('Mark removed'); return; }
  if (state.text && !state.editing && tapLine(e)) return;
  const el = e.target.closest('.page'); if (!el) return;
  const r = el.getBoundingClientRect();
  const p = +el.dataset.n, y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
  if (state.editing) {
    addMark(audio.currentTime, p, y);
    toast(`Mark: page ${p} = ${fmt(audio.currentTime)}`);
    return;
  }
  // double-tap to jump the audio to that spot
  const now = Date.now(), lt = state.lastTap;
  if (lt && now - lt.time < 400 && Math.abs(lt.x - e.clientX) < 40 && Math.abs(lt.y - e.clientY) < 40) {
    state.lastTap = null;
    const t = timeAt((p - 1) + y);
    if (t == null) { toast('Sync first (✎)'); return; }
    audio.currentTime = t; state.followPausedUntil = 0; tick(true);
    toast(`Jump → ${fmt(t)}`);
  } else state.lastTap = { time: now, x: e.clientX, y: e.clientY };
});

/* ---------- controls ---------- */
$('prevL').onclick = () => jumpLine(-1);
$('nextL').onclick = () => jumpLine(1);
$('rep').onclick = () => { if (state.rep) { state.rep = null; } else if (state.curMark != null) setRep(state.curMark); $('rep').classList.toggle('on', !!state.rep); };
const playBtn = $('play');
playBtn.onclick = () => audio.paused ? audio.play() : audio.pause();
audio.onplay = () => { playBtn.textContent = '❚❚'; if (!rafId) loop(); };
audio.onpause = () => { playBtn.textContent = '▶'; ls.set('pos:' + state.key, audio.currentTime); };
audio.onseeked = () => tick(false);
audio.onended = () => ls.set('pos:' + state.key, 0);
setInterval(() => { if (!audio.paused) ls.set('pos:' + state.key, audio.currentTime); }, 5000);
$('back').onclick = () => { audio.currentTime = Math.max(0, audio.currentTime - 10); };
$('fwd').onclick = () => { audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + 10); };
let seeking = false;
$('seek').oninput = (e) => { seeking = true; $('cur').textContent = fmt(+e.target.value); };
$('seek').onchange = (e) => { seeking = false; audio.currentTime = +e.target.value; state.followPausedUntil = 0; };
const speeds = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];
$('speed').innerHTML = speeds.map(v => `<option value="${v}">${v}×</option>`).join('');
audio.playbackRate = speeds.includes(ls.get('speed', 1)) ? ls.get('speed', 1) : 1;
$('speed').value = String(audio.playbackRate);
$('speed').onchange = () => { audio.playbackRate = +$('speed').value; ls.set('speed', audio.playbackRate); };
audio.addEventListener('loadedmetadata', () => { audio.playbackRate = +$('speed').value; });
function setEditing(on) {
  state.editing = on; document.body.classList.toggle('editing', on);
  if (on) toast('Sync mode ON — tap the line being recited', 3500);
}
$('syncBtn').onclick = () => setEditing(!state.editing);
$('doneEdit').onclick = () => { setEditing(false); toast(`${state.marks.length} marks saved`); };
$('undo').onclick = () => {
  if (!state.history.length) return toast('Nothing to undo');
  state.marks = JSON.parse(state.history.pop()); saveMarks();
};
$('markNext').onclick = () => {
  const cur = posAt(audio.currentTime) ?? 0;
  const p = Math.floor(cur) + 2;
  if (p > state.pageEls.length) return toast('This is the last page');
  addMark(audio.currentTime, p, 0); toast(`Page ${p} starts at ${fmt(audio.currentTime)}`);
};
document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (e.code === 'Space') { e.preventDefault(); playBtn.click(); }
  else if (e.key === 'ArrowLeft') $('back').click();
  else if (e.key === 'ArrowRight') $('fwd').click();
  else if (e.key === 'n' && state.editing) $('markNext').click();
});

/* ---------- menu ---------- */
function renderVersions(vs, audios) {
  const box = $('versions'); if (!box) return;
  box.innerHTML = vs.map(v => `<button data-ver="${v.id}">📄 ${v.label}${v.id === state.version ? ' ✓' : ''}</button>`).join('') +
    (audios && audios.length ? '<hr>' + audios.map(a => `<button data-aud="${a.id}">🎧 ${a.label}${a.id === state.audioId ? ' ✓' : ''}</button>`).join('') : '');
  box.onclick = e => {
    const b = e.target.closest('[data-ver]'), au = e.target.closest('[data-aud]');
    if (au) { if (au.dataset.aud === state.audioId) return; ls.set('aud:' + BASE, au.dataset.aud); location.reload(); return; }
    if (!b || b.dataset.ver === state.version) return; ls.set('ver:' + BASE, b.dataset.ver); location.reload();
  };
}
function drawHlToggle() { $('hlToggle').textContent = `🖍 Ruku highlight: ${hlOn ? 'On ✓' : 'Off'}`; $('wdToggle').textContent = `🔤 Word highlight: ${wdOn ? 'On ✓' : 'Off'}`; }
$('wdToggle').onclick = () => { wdOn = !wdOn; ls.set('wdOn', wdOn); drawHlToggle(); tick(true); };
$('hlToggle').onclick = () => { hlOn = !hlOn; ls.set('hlOn', hlOn); drawHlToggle(); tick(true); };
drawHlToggle();
$('menuBtn').onclick = (e) => { e.stopPropagation(); $('menu').classList.toggle('open'); };
document.addEventListener('click', () => $('menu').classList.remove('open'));
$('openFiles').onclick = () => $('filePick').click();
$('filePick').onchange = async (e) => {
  const files = [...e.target.files]; e.target.value = '';
  let pdf = files.find(f => /pdf/i.test(f.type) || /\.pdf$/i.test(f.name));
  let aud = files.find(f => /^audio\//.test(f.type) || /\.(mp3|m4a|aac|wav|ogg|opus)$/i.test(f.name));
  if (!pdf || !aud) return toast('Select the audio and the PDF together', 3500);
  const title = (pdf.name || 'Read Along').replace(/\.pdf$/i, '');
  const key = `picked:${pdf.name}:${pdf.size}|${aud.name}:${aud.size}`;
  await idbPut('current', { pdf, audio: aud, title, key });
  ls.set('source', 'picked'); audio.pause();
  await openMedia({ title, pdfBlob: pdf, audioBlob: aud, key, fileMarks: null }).catch(err => status('Error: ' + err.message));
};
$('useBundled').onclick = () => { ls.set('source', 'bundled'); audio.pause(); loadBundled().catch(err => status(err.message)); };
$('exportSync').onclick = () => {
  const blob = new Blob([JSON.stringify({ marks: state.marks }, null, 1)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'sync.json'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
$('importSync').onclick = () => $('syncPick').click();
$('syncPick').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const j = JSON.parse(await f.text()); pushHistory(); state.marks = normalize(j.marks || j); saveMarks(); toast(`${state.marks.length} marks imported`); }
  catch { toast('Invalid sync.json'); }
};
$('clearSync').onclick = () => { if (confirm('Delete all sync marks?')) { pushHistory(); state.marks = []; saveMarks(); } };

/* ---------- lock screen controls ---------- */
function setupMediaSession(title) {
  if (!('mediaSession' in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({ title, artist: 'Read Along', artwork: [{ src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }] });
  const h = { play: () => audio.play(), pause: () => audio.pause(), seekbackward: () => $('back').click(), seekforward: () => $('fwd').click(),
    seekto: (d) => { audio.currentTime = d.seekTime; } };
  for (const [k, fn] of Object.entries(h)) try { navigator.mediaSession.setActionHandler(k, fn); } catch {}
}

/* ---------- full screen (reading mode) ---------- */
function setFull(on) {
  document.body.classList.toggle('fs', on);
  const el = document.documentElement;
  try {
    if (on && el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().catch(() => {});
    if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {});
  } catch {}
  $('fsPlay').textContent = audio.paused ? '▶' : '⏸';
}
$('fsBtn').onclick = () => setFull(true);
$('fsExit').onclick = () => setFull(false);
$('fsPlay').onclick = () => { audio.paused ? audio.play() : audio.pause(); };
audio.addEventListener('play', () => $('fsPlay').textContent = '⏸');
audio.addEventListener('pause', () => $('fsPlay').textContent = '▶');
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.body.classList.contains('fs')) document.body.classList.remove('fs'); });

/* ---------- start ---------- */
if ("serviceWorker" in navigator) {
  // updateViaCache:none + update() on every resume = new versions arrive fast; reload once when a new worker takes over
  const hadSW = !!navigator.serviceWorker.controller; let reloaded = false;
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(r => {
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") r.update().catch(() => {}); });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (hadSW && !reloaded) { reloaded = true; location.reload(); } });
}
(async () => {
  try {
    if (!DUA_ID && ls.get('source', 'bundled') === 'picked' && await loadPicked()) return;
    await loadBundled();
  } catch (err) {
    status('Files not found. Put the audio + PDF in the media/ folder (see media/config.json), or use ⋮ → "Open audio + PDF from phone".\n\n' + err.message);
  }
})();
