/**
 * ============================================================
 * SIMASET Desa — Frontend (JavaScript.html)
 * Frontend statis (GitHub Pages) yang memanggil GAS REST API lewat fetch().
 * Instan: data dari cache perangkat tampil seketika, disegarkan di latar (stale-while-revalidate).
 * Pustaka berat (grafik, PDF, Excel, QR, kamera) dimuat hanya saat dibutuhkan agar ringan.
 * ============================================================
 */
(function () {
'use strict';

// ════════════════════════════════════════════════════════
// BAGIAN 1: KONSTANTA, STATE, UTILITAS
// ════════════════════════════════════════════════════════
const WR = ['SuperAdmin', 'Admin'];
const KONDISI = ['Baik', 'Rusak Ringan', 'Rusak Berat'];
const JP = ['Warga', 'RT/RW/Lembaga', 'Perangkat Desa'];
const JENIS_PML = ['Servis', 'Perbaikan', 'Perawatan Rutin', 'Penggantian Suku Cadang', 'Lainnya'];
const MUT_JENIS = ['Pindah Lokasi', 'Ganti PJ', 'Hapus: Rusak Berat', 'Hapus: Hilang', 'Hapus: Dijual', 'Hapus: Dihibahkan'];
const GOL = { '01': 'Tanah', '02': 'Peralatan dan Mesin', '03': 'Gedung dan Bangunan', '04': 'Jalan, Irigasi dan Jaringan', '05': 'Aset Tetap Lainnya', '06': 'Konstruksi dalam Pengerjaan' };
const MENU = [
  { id: 'dashboard', t: 'Beranda', i: 'bi-house-door' },
  { id: 'aset', t: 'Data Aset', i: 'bi-box-seam' },
  { id: 'scan', t: 'Scan QR', i: 'bi-qr-code-scan' },
  { id: 'pinjam', t: 'Peminjaman', i: 'bi-arrow-left-right' },
  { id: 'pemeliharaan', t: 'Pemeliharaan', i: 'bi-tools' },
  { id: 'mutasi', t: 'Mutasi & Hapus', i: 'bi-shuffle', r: WR },
  { id: 'cekfisik', t: 'Cek Fisik', i: 'bi-clipboard-check', r: WR },
  { id: 'label', t: 'Cetak Label', i: 'bi-tags', r: WR },
  { id: 'laporan', t: 'Laporan', i: 'bi-file-earmark-bar-graph' },
  { id: 'master', t: 'Master Data', i: 'bi-collection', r: WR },
  { id: 'pengaturan', t: 'Pengaturan', i: 'bi-gear' }
];
const LIBS = {
  chart: 'https://cdn.jsdelivr.net/npm/chart.js@4.4.4/dist/chart.umd.min.js',
  qr: 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js',
  scan: 'https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js',
  xlsx: 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
  pdf: 'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js',
  pdft: 'https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js'
};

const S = { token: null, user: null, cfg: {}, page: '', cleanup: null, cek: null };
const DB = { Kategori: [], Lokasi: [], SumberDana: [], Satuan: [], PenanggungJawab: [], Aset: [], Peminjaman: [], Pemeliharaan: [], Mutasi: [], CekFisik: [], Users: [] };
const M = { kat: {}, lok: {}, pj: {}, aset: {} };
const UI = {
  aset: { q: '', kat: '', lok: '', kond: '', stat: 'aktif', n: 30 },
  pinjam: { tab: 'aktif', q: '' },
  pml: { tab: 'semua', q: '' },
  mut: { q: '' },
  master: { tab: 'Kategori' },
  rep: {}
};
const ACT = {}, FORMS = {}, CHG = {}, INP = {}, PAGES = {};
let uid = 0, busyN = 0;

const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = n => Number(n || 0).toLocaleString('id-ID');
const rp = n => 'Rp ' + num(Math.round(Number(n) || 0));
const rpk = n => {
  n = Number(n) || 0;
  if (n >= 1e9) return 'Rp ' + (n / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' M';
  if (n >= 1e6) return 'Rp ' + (n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt';
  return rp(n);
};
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const BLN_L = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const tgl = s => { if (!s) return '-'; const p = String(s).slice(0, 10).split('-'); return p.length < 3 ? s : (+p[2]) + ' ' + BLN[+p[1] - 1] + ' ' + p[0]; };
const tglL = s => { const p = String(s).slice(0, 10).split('-'); return (+p[2]) + ' ' + BLN_L[+p[1] - 1] + ' ' + p[0]; };
const pad2 = n => String(n).padStart(2, '0');
const isoOf = d => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
const today = () => isoOf(new Date());
const addDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return isoOf(d); };
const isW = () => !!S.user && WR.indexOf(S.user.role) >= 0;
const isSA = () => !!S.user && S.user.role === 'SuperAdmin';
const susOn = () => S.cfg.penyusutanAktif === 'Y';
const byKode = (a, b) => String(a.KodeRegister).localeCompare(String(b.KodeRegister));
const debounce = (fn, ms) => { let t; return function () { const a = arguments, c = this; clearTimeout(t); t = setTimeout(() => fn.apply(c, a), ms); }; };
const store = {
  get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* abaikan */ } }
};
const sess = {
  get: k => store.get(k),
  set: (k, v) => store.set(k, v),
  del: k => { try { localStorage.removeItem(k); } catch (e) { /* abaikan */ } }
};
const hashStr = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h + ':' + s.length; };
const CK = 'simaset_db_v2:';
const cacheKey = () => CK + String(S.token || '').slice(-24);
function saveCache() {
  const snap = Object.assign({ Config: S.cfg, me: S.user }, DB);
  const s = JSON.stringify(snap);
  try {
    Object.keys(localStorage).filter(k => k.indexOf(CK) === 0 && k !== cacheKey()).forEach(k => localStorage.removeItem(k));
    localStorage.setItem(cacheKey(), s);
  } catch (e) { /* kuota penuh: aplikasi tetap jalan tanpa cache */ }
  return hashStr(s);
}
function readCache() { try { const v = localStorage.getItem(cacheKey()); return v ? JSON.parse(v) : null; } catch (e) { return null; } }

// ── Pemuat pustaka (lazy) ──
const _lp = {};
function lib(name) {
  if (!_lp[name]) {
    _lp[name] = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = LIBS[name];
      s.onload = () => res();
      s.onerror = () => { delete _lp[name]; rej(new Error('Gagal memuat pustaka (' + name + '). Periksa koneksi internet.')); };
      document.head.appendChild(s);
    });
  }
  return _lp[name];
}
async function libPdf() { await lib('pdf'); await lib('pdft'); }

// ── Panggilan server (fetch ke GAS REST API) ──
const Perf = { rows: [], add(a, total, server) { this.rows.push({ aksi: a, total: total, server: server == null ? null : server, jaringan: server == null ? null : total - server }); if (this.rows.length > 100) this.rows.shift(); }, table() { console.table(this.rows.slice(-30)); } };
window.Perf = Perf; // ketik Perf.table() di Console untuk melihat waktu tiap panggilan
const READ_ACTIONS = /^(apiGetData|apiLogin)$/;
function bump(d) { busyN += d; const el = $('#topProgress'); if (el) el.classList.toggle('on', busyN > 0); }
const gasReady = () => typeof GAS_URL === 'string' && /^https:\/\/script\.google\.com\//.test(GAS_URL) && GAS_URL.indexOf('XXXX') < 0;
function waitOnline(ms) {
  return new Promise(res => {
    if (navigator.onLine !== false) return res();
    const t = setTimeout(done, ms);
    function done() { clearTimeout(t); removeEventListener('online', done); res(); }
    addEventListener('online', done);
  });
}
async function apiOnce(action, args, timeout, reqId) {
  const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), timeout), t0 = performance.now();
  try {
    const res = await fetch(GAS_URL, {
      method: 'POST', redirect: 'follow', signal: ctrl.signal,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // text/plain: menghindari preflight CORS yang ditolak GAS
      body: JSON.stringify({ action: action, token: S.token || '', reqId: reqId, args: args || [] })
    });
    const text = await res.text();
    try {
      const j = JSON.parse(text);
      Perf.add(action, Math.round(performance.now() - t0), j.ms);
      return j;
    } catch (e) {
      return { success: false, network: true, retryable: res.status >= 500 || res.status === 429 || res.status === 0, message: 'Server membalas HTTP ' + res.status + ' (bukan JSON). Pastikan deployment GAS: akses "Anyone" dan URL /exec benar.' };
    }
  } catch (err) {
    const off = navigator.onLine === false;
    return { success: false, network: true, retryable: true, message: err && err.name === 'AbortError' ? 'Server terlalu lama merespons. Coba lagi.' : (off ? 'Anda sedang offline. Periksa internet.' : 'Tidak dapat menghubungi backend. Periksa: (1) GAS_URL di js/config.js benar dan berakhiran /exec, (2) deployment GAS "Who has access" = Anyone.') };
  } finally { clearTimeout(timer); }
}
async function api(action, args) {
  if (!gasReady()) throw new Error('URL backend belum diisi. Edit file js/config.js dan isi GAS_URL.');
  const isRead = READ_ACTIONS.test(action);
  const reqId = isRead ? '' : ((window.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now() + '-' + Math.random());
  const tries = isRead ? 3 : 2; // aksi tulis aman diulang: reqId sama = server tidak menggandakan
  bump(1);
  try {
    let res;
    for (let i = 0; i < tries; i++) {
      if (i) { await new Promise(r => setTimeout(r, 1200 * i)); if (navigator.onLine === false) await waitOnline(15000); }
      res = await apiOnce(action, args, isRead ? (i ? 40000 : 25000) : 90000, reqId);
      if (res.success || !res.retryable) break;
    }
    if (res.success) return res.data;
    const e = new Error(res.message || 'Terjadi kesalahan.');
    e.code = res.code || '';
    e.network = !!res.network;
    if (e.code === 'AUTH' && action !== 'apiLogin') sessionExpired();
    throw e;
  } finally { bump(-1); }
}
const call = (fn, ...args) => api(fn, args);
function warmUp() { if (gasReady()) fetch(GAS_URL, { mode: 'no-cors' }).catch(() => {}); }
let lastSeen = Date.now();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (Date.now() - lastSeen > 120000) warmUp(); // bangunkan server setelah lama di latar belakang
  lastSeen = Date.now();
});
addEventListener('online', () => { if (S.token) toast('Kembali online.', 'ok'); });
addEventListener('offline', () => toast('Anda sedang offline. Data tersimpan terakhir tetap bisa dilihat.', 'warn'));

// ── Toast, tombol sibuk ──
function toast(msg, type) {
  type = type || 'info';
  const ic = { ok: 'bi-check-circle-fill', bad: 'bi-x-octagon-fill', warn: 'bi-exclamation-triangle-fill', info: 'bi-info-circle-fill' }[type];
  const t = document.createElement('div');
  t.className = 'toast-x ' + type;
  t.setAttribute('role', type === 'bad' ? 'alert' : 'status');
  t.innerHTML = '<i class="bi ' + ic + '"></i><span>' + esc(msg) + '</span>';
  $('#toastHost').appendChild(t);
  setTimeout(() => t.classList.add('out'), type === 'bad' ? 5200 : 3200);
  setTimeout(() => t.remove(), type === 'bad' ? 5600 : 3600);
}
async function withBtn(btn, fn) {
  if (btn && btn.disabled) return;
  const html = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spin"></span> Memproses...'; }
  try { return await fn(); }
  catch (e) { toast(e.message || 'Terjadi kesalahan.', 'bad'); }
  finally { if (btn && btn.isConnected) { btn.disabled = false; btn.innerHTML = html; } }
}

// ── Sheet / modal bertumpuk ──
const sheets = [];
function openSheet(o) {
  const back = document.createElement('div');
  back.className = 'sheet-back';
  const title = o.title || '';
  back.innerHTML = '<div class="sheet ' + (o.wide ? 'wide ' : '') + (o.narrow ? 'narrow' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
    '<div class="sheet-head"><h3>' + esc(title) + '</h3><button class="icon-btn" data-act="closeTop" aria-label="Tutup" type="button"><i class="bi bi-x-lg"></i></button></div>' +
    '<div class="sheet-body">' + (o.body || '') + '</div><div class="sheet-foot">' + (o.foot || '') + '</div></div>';
  back.addEventListener('mousedown', e => { if (e.target === back) closeSheet(h); });
  const h = { el: back, onClose: o.onClose, body: $('.sheet-body', back) };
  sheets.push(h);
  $('#sheetHost').appendChild(back);
  document.body.classList.add('noscroll');
  const f = $('input:not([type=hidden]),select,textarea', back);
  if (f && !o.noFocus && window.matchMedia('(min-width:768px)').matches) setTimeout(() => f.focus(), 60);
  return h;
}
function closeSheet(h) {
  const i = sheets.indexOf(h);
  if (i < 0) return;
  sheets.splice(i, 1);
  h.el.remove();
  if (!sheets.length) document.body.classList.remove('noscroll');
  if (h.onClose) { try { h.onClose(); } catch (e) { /* abaikan */ } }
}
function closeTop() { if (sheets.length) closeSheet(sheets[sheets.length - 1]); }
function closeAllSheets() { while (sheets.length) closeSheet(sheets[sheets.length - 1]); }
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeTop(); });
function confirmBox(o) {
  return new Promise(res => {
    let done = false;
    const fin = v => { if (!done) { done = true; res(v); } };
    const h = openSheet({
      title: o.title || 'Konfirmasi', narrow: true, noFocus: true,
      body: '<p class="mb-0">' + esc(o.text) + '</p>',
      foot: '<button class="btn btn-line" type="button" data-act="cfNo">Batal</button><button class="btn ' + (o.danger ? 'btn-danger-soft' : 'btn-primary') + '" type="button" data-act="cfYes">' + esc(o.ok || 'Ya, lanjutkan') + '</button>',
      onClose: () => fin(false)
    });
    h.el.addEventListener('click', e => {
      const b = e.target.closest('[data-act="cfYes"],[data-act="cfNo"]');
      if (!b) return;
      e.stopPropagation();
      fin(b.dataset.act === 'cfYes');
      closeSheet(h);
    }, true);
  });
}

// ── Pembuat form generik ──
function optList(list, val) {
  return (list || []).map(o => {
    const v = typeof o === 'object' ? o.v : o, l = typeof o === 'object' ? o.l : o;
    return '<option value="' + esc(v) + '"' + (String(v) === String(val == null ? '' : val) ? ' selected' : '') + '>' + esc(l) + '</option>';
  }).join('');
}
const mapOpts = (list, v, l) => list.map(x => ({ v: x[v], l: typeof l === 'function' ? l(x) : x[l] }));
function fld(f, v) {
  const val = v == null ? '' : v, id = 'f_' + f.n + '_' + uid, col = f.col || 12;
  const colc = col === 12 ? 'col-12' : 'col-12 col-sm-' + col;
  const hint = f.hint ? '<div class="hint">' + f.hint + '</div>' : '';
  const lab = '<label class="form-label" for="' + id + '">' + esc(f.l) + (f.req ? ' <span class="req">*</span>' : '') + '</label>';
  if (f.t === 'switch') {
    return '<div class="col-12"><label class="switch-row"><span><b>' + esc(f.l) + '</b>' + (f.hint ? '<small>' + f.hint + '</small>' : '') + '</span>' +
      '<input type="checkbox" class="sw" name="' + f.n + '"' + (val === 'Y' ? ' checked' : '') + '></label></div>';
  }
  let inp;
  if (f.t === 'select') {
    inp = '<select class="form-select" name="' + f.n + '" id="' + id + '"' + (f.req ? ' required' : '') + (f.ro ? ' disabled' : '') + (f.chg ? ' data-chg="' + f.chg + '"' : '') + '>' +
      '<option value="">' + (f.req ? 'Pilih...' : '-') + '</option>' + optList(f.o, val) + '</select>';
  } else if (f.t === 'textarea') {
    inp = '<textarea class="form-control" name="' + f.n + '" id="' + id + '" rows="' + (f.rows || 2) + '"' + (f.req ? ' required' : '') + ' maxlength="' + (f.max || 500) + '" placeholder="' + esc(f.ph || '') + '">' + esc(val) + '</textarea>';
  } else if (f.t === 'file') {
    inp = '<input class="form-control" type="file" name="' + f.n + '" id="' + id + '" accept="' + esc(f.accept || '') + '">';
  } else {
    inp = '<input class="form-control" type="' + (f.t || 'text') + '" name="' + f.n + '" id="' + id + '" value="' + esc(val) + '"' +
      (f.req ? ' required' : '') + (f.ro ? ' readonly' : '') + (f.min != null ? ' min="' + f.min + '"' : '') + (f.max != null && f.t === 'number' ? ' max="' + f.max + '"' : '') +
      (f.step ? ' step="' + f.step + '"' : '') + (f.pat ? ' pattern="' + f.pat + '"' : '') + ((f.maxlen) ? ' maxlength="' + f.maxlen + '"' : ' maxlength="200"') +
      (f.ac ? ' autocomplete="' + f.ac + '"' : '') + (f.inputmode ? ' inputmode="' + f.inputmode + '"' : '') +
      ' placeholder="' + esc(f.ph || '') + '"' + (f.chg ? ' data-chg="' + f.chg + '"' : '') + '>';
  }
  return '<div class="' + colc + '">' + lab + inp + hint + '</div>';
}
function readForm(form) {
  const o = {};
  Array.from(form.elements).forEach(el => {
    if (!el.name || el.type === 'file' || el.disabled) return;
    o[el.name] = el.type === 'checkbox' ? (el.checked ? 'Y' : 'N') : String(el.value).trim();
  });
  return o;
}
function formSheet(o) {
  const fid = 'frm' + (++uid);
  const h = openSheet({
    title: o.title, wide: o.wide,
    body: '<form id="' + fid + '" data-form="generic" autocomplete="off"><div class="row g-3">' + o.fields.map(f => fld(f, o.values && o.values[f.n])).join('') + (o.extra || '') + '</div></form>',
    foot: '<button class="btn btn-line" type="button" data-act="closeTop">Batal</button><button class="btn btn-primary" type="submit" form="' + fid + '">' + (o.submit || 'Simpan') + '</button>'
  });
  $('#' + fid).__submit = o.onSubmit;
  return h;
}
FORMS.generic = (f, e) => {
  const btn = (e && e.submitter) || document.querySelector('button[type=submit][form="' + f.id + '"]');
  withBtn(btn, () => f.__submit(f, readForm(f)));
};

// ── Event delegasi global ──
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = ACT[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el, e); }
});
document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-form]');
  if (!f) return;
  e.preventDefault();
  const h = FORMS[f.dataset.form];
  if (h) h(f, e);
});
document.addEventListener('change', e => {
  const el = e.target.closest('[data-chg]');
  if (el && CHG[el.dataset.chg]) CHG[el.dataset.chg](el, e);
});
document.addEventListener('input', e => {
  const el = e.target.closest('[data-inp]');
  if (el && INP[el.dataset.inp]) INP[el.dataset.inp](el, e);
});
document.addEventListener('error', e => {
  const t = e.target;
  if (t && t.tagName === 'IMG' && t.closest('.thumb')) t.remove();
}, true);
ACT.closeTop = () => closeTop();

// ════════════════════════════════════════════════════════
// BAGIAN 2: DATA, INDEKS & PERHITUNGAN
// ════════════════════════════════════════════════════════
function indexData() {
  M.kat = {}; M.lok = {}; M.pj = {}; M.aset = {};
  DB.Kategori.forEach(x => { M.kat[x.ID] = x; });
  DB.Lokasi.forEach(x => { M.lok[x.ID] = x; });
  DB.PenanggungJawab.forEach(x => { M.pj[x.ID] = x; });
  const out = {};
  DB.Peminjaman.forEach(p => { if (p.Status === 'Dipinjam') out[p.AsetID] = (out[p.AsetID] || 0) + (Number(p.Jumlah) || 0); });
  DB.Aset.forEach(a => {
    a._kat = M.kat[a.KategoriID] || null;
    a._lok = M.lok[a.LokasiID] || null;
    a._pj = M.pj[a.PJID] || null;
    a._out = out[a.ID] || 0;
    a._tersedia = Math.max((Number(a.Jumlah) || 0) - a._out, 0);
    M.aset[a.ID] = a;
  });
}
function applyBoot(d) {
  Object.keys(DB).forEach(k => { if (d[k]) DB[k] = d[k]; });
  if (!d.Users) DB.Users = [];
  S.cfg = d.Config || {};
  S.user = d.me || S.user;
  indexData();
}
/** Muat semua data dari server. Mengembalikan true bila isinya berbeda dari cache perangkat. */
async function loadAll() {
  const before = (readCache() ? hashStr(JSON.stringify(readCache())) : '');
  applyBoot(await call('apiGetData'));
  return saveCache() !== before;
}
async function refresh(names) {
  const d = await call('apiGetData', names);
  names.forEach(n => { if (n === 'Config') S.cfg = d.Config || {}; else if (d[n]) DB[n] = d[n]; });
  if (d.me) S.user = d.me;
  indexData();
  saveCache();
}

/** Penyusutan garis lurus per bulan penuh. */
function susut(a, asOf) {
  const base = { aktif: false, akum: 0, buku: Number(a.Nilai) || 0, beban: 0, sisa: 0, masa: 0 };
  const k = a._kat;
  if (!susOn() || !k || k.Disusutkan !== 'Y' || !(k.MasaManfaat > 0) || !a.TglPerolehan) return base;
  const nilai = Number(a.Nilai) || 0;
  const sisa = nilai * (Number(k.NilaiSisaPersen) || 0) / 100;
  const depr = nilai - sisa;
  const perBulan = depr / (k.MasaManfaat * 12);
  const bulan = (d1, d2) => {
    const x = d1.split('-').map(Number), y = d2.split('-').map(Number);
    let m = (y[0] - x[0]) * 12 + (y[1] - x[1]);
    if (y[2] < x[2]) m -= 1;
    return Math.max(m, 0);
  };
  const akumAt = dt => Math.min(perBulan * bulan(a.TglPerolehan, dt), depr);
  const akum = akumAt(asOf);
  const awal = akumAt(asOf.slice(0, 4) + '-01-01');
  return { aktif: true, akum: Math.round(akum), buku: Math.round(nilai - akum), beban: Math.round(akum - awal), sisa: Math.round(sisa), masa: k.MasaManfaat };
}

const activeAset = () => DB.Aset.filter(a => a.Status !== 'Dihapus');
const kondCls = k => ({ 'Baik': 'ok', 'Rusak Ringan': 'warn', 'Rusak Berat': 'bad' }[k] || 'mute');
const kondBadge = k => '<span class="badge-x ' + kondCls(k) + '">' + esc(k || '-') + '</span>';
function statusBadge(a) {
  if (a.Status === 'Dihapus') return '<span class="badge-x mute">Dihapus</span>';
  if (a._out > 0) return '<span class="badge-x info"><i class="bi bi-arrow-left-right"></i> Dipinjam ' + a._out + '</span>';
  return '';
}
const gdrive = {
  thumb: (id, w) => 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w' + (w || 400),
  preview: id => 'https://drive.google.com/file/d/' + encodeURIComponent(id) + '/preview',
  dl: id => 'https://drive.google.com/uc?export=download&id=' + encodeURIComponent(id)
};
function thumb(a, big) {
  return '<span class="thumb' + (big ? ' thumb-lg' : '') + '"' + (big && a.FotoID ? ' data-act="fotoPreview" data-id="' + esc(a.ID) + '" role="button" aria-label="Lihat foto"' : '') + '><i class="bi bi-box-seam"></i>' +
    (a.FotoID ? '<img loading="lazy" alt="" src="' + gdrive.thumb(a.FotoID, big ? 800 : 200) + '">' : '') + '</span>';
}
function lateLoans() { const t = today(); return DB.Peminjaman.filter(p => p.Status === 'Dipinjam' && p.TglRencanaKembali && p.TglRencanaKembali < t); }
function dueList() {
  const lim = addDays(14), latest = {};
  DB.Pemeliharaan.forEach(p => {
    const c = latest[p.AsetID];
    if (!c || p.Tanggal > c.Tanggal) latest[p.AsetID] = p;
  });
  const res = [];
  Object.keys(latest).forEach(id => {
    const p = latest[id], a = M.aset[id];
    if (a && a.Status !== 'Dihapus' && p.JadwalBerikutnya && p.JadwalBerikutnya <= lim) res.push({ a: a, due: p.JadwalBerikutnya });
  });
  return res.sort((x, y) => x.due.localeCompare(y.due));
}
function stats() {
  const o = { reg: 0, unit: 0, nilai: 0, buku: 0, out: 0, kond: { 'Baik': 0, 'Rusak Ringan': 0, 'Rusak Berat': 0 }, gol: {}, golNilai: {}, sd: {}, thn: {}, noFoto: 0 };
  const asOf = today();
  activeAset().forEach(a => {
    const u = Number(a.Jumlah) || 0, nl = Number(a.Nilai) || 0;
    o.reg++; o.unit += u; o.nilai += nl; o.out += a._out;
    o.buku += susut(a, asOf).buku;
    o.kond[a.Kondisi] = (o.kond[a.Kondisi] || 0) + u;
    const g = a._kat ? a._kat.KodeGolongan : '??';
    o.gol[g] = (o.gol[g] || 0) + u;
    o.golNilai[g] = (o.golNilai[g] || 0) + nl;
    const sd = a.SumberDana || 'Tidak diisi';
    o.sd[sd] = (o.sd[sd] || 0) + nl;
    const th = a.Tahun || '-';
    o.thn[th] = (o.thn[th] || 0) + u;
    if (!a.FotoID) o.noFoto++;
  });
  return o;
}
function insights(st, due, late) {
  const r = [];
  if (!st.reg) return ['Belum ada aset tercatat. Mulai dengan menambahkan aset melalui menu Data Aset.'];
  const rusak = (st.kond['Rusak Berat'] || 0), rr = (st.kond['Rusak Ringan'] || 0);
  if (st.unit) {
    const pb = rusak / st.unit * 100;
    if (rusak) r.push(pb.toFixed(1).replace('.', ',') + '% unit aset (' + rusak + ' unit) dalam kondisi rusak berat. Pertimbangkan usulan perbaikan atau penghapusan pada APBDes berikutnya.');
    else if (rr) r.push(rr + ' unit aset rusak ringan. Perbaikan lebih awal mencegah kerusakan berat.');
    else r.push('Seluruh aset dalam kondisi baik. Pertahankan dengan pemeliharaan berkala.');
  }
  const gk = Object.keys(st.golNilai).sort((a, b) => st.golNilai[b] - st.golNilai[a])[0];
  if (gk && st.nilai > 0) r.push('Golongan "' + (GOL[gk] || gk) + '" mendominasi nilai aset (' + (st.golNilai[gk] / st.nilai * 100).toFixed(0) + '% dari ' + rpk(st.nilai) + ').');
  if (due.length) { const od = due.filter(x => x.due < today()).length; r.push(due.length + ' aset perlu pemeliharaan dalam 14 hari' + (od ? ' (' + od + ' sudah lewat jadwal)' : '') + '.'); }
  if (late.length) r.push(late.length + ' peminjaman melewati batas waktu kembali. Segera hubungi peminjam.');
  if (susOn() && st.nilai > 0) r.push('Nilai buku saat ini ' + rpk(st.buku) + ' (' + (st.buku / st.nilai * 100).toFixed(0) + '% dari nilai perolehan).');
  if (st.noFoto) r.push(st.noFoto + ' aset belum memiliki foto. Foto memudahkan identifikasi saat cek fisik.');
  return r.slice(0, 6);
}

// ════════════════════════════════════════════════════════
// BAGIAN 3: TEMA, NAVIGASI, SESI
// ════════════════════════════════════════════════════════
function applyTheme(t) {
  document.documentElement.setAttribute('data-theme', t);
  const ic = $('#themeIcon');
  if (ic) ic.className = 'bi ' + (t === 'dark' ? 'bi-sun' : 'bi-moon-stars');
}
ACT.theme = () => {
  const t = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  store.set('simaset_theme', t);
  applyTheme(t);
  if (S.page === 'dashboard') drawCharts();
};
function menuFor() { return MENU.filter(m => !m.r || m.r.indexOf(S.user.role) >= 0); }
function renderNav() {
  const u = S.user, cur = S.page, ms = menuFor();
  const nm = S.cfg.namaDesa ? 'Desa ' + S.cfg.namaDesa : 'Aset & Peralatan Desa';
  const logo = S.cfg.logoUrl ? '<img alt="" src="' + esc(S.cfg.logoUrl) + '">' : '<i class="bi bi-buildings"></i>';
  $('#sidebar').innerHTML = '<div class="brand"><span class="logo-mark">' + logo + '</span><div><b>' + esc(S.cfg.appName || 'SIMASET Desa') + '</b><small>' + esc(nm) + '</small></div></div>' +
    '<nav class="side-nav">' + ms.map(m => '<button type="button" data-act="nav" data-p="' + m.id + '" class="' + (cur === m.id ? 'on' : '') + '"' + (cur === m.id ? ' aria-current="page"' : '') + '><i class="bi ' + m.i + '"></i>' + esc(m.t) + '</button>').join('') + '</nav>' +
    '<div class="side-foot"><div class="user-chip"><span class="avatar">' + esc((u.nama || '?').charAt(0).toUpperCase()) + '</span><div><b>' + esc(u.nama) + '</b><small>' + esc(u.role) + '</small></div></div>' +
    '<button class="btn btn-line btn-sm-x" data-act="theme" type="button"><i class="bi bi-moon-stars"></i> Mode terang/gelap</button>' +
    '<button class="btn btn-danger-soft btn-sm-x" data-act="logout" type="button"><i class="bi bi-box-arrow-left"></i> Keluar</button></div>';
  const main = ['dashboard', 'aset', 'scan', 'pinjam'];
  const bn = (id, t, i) => '<button type="button" class="bn ' + (cur === id ? 'on' : '') + '" data-act="nav" data-p="' + id + '"><i class="bi ' + i + '"></i><span>' + t + '</span></button>';
  $('#bottomnav').innerHTML = bn('dashboard', 'Beranda', 'bi-house-door') + bn('aset', 'Aset', 'bi-box-seam') +
    '<button type="button" class="bn bn-fab ' + (cur === 'scan' ? 'on' : '') + '" data-act="nav" data-p="scan" aria-label="Scan QR"><span class="fab-c"><i class="bi bi-qr-code-scan"></i></span><small>Scan</small></button>' +
    bn('pinjam', 'Pinjam', 'bi-arrow-left-right') +
    '<button type="button" class="bn ' + (main.indexOf(cur) < 0 ? 'on' : '') + '" data-act="more"><i class="bi bi-grid"></i><span>Lainnya</span></button>';
  const m = MENU.find(x => x.id === cur);
  $('#pageTitle').textContent = m ? m.t : 'SIMASET Desa';
  document.title = (S.cfg.appName || 'SIMASET Desa');
}
ACT.nav = el => go(el.dataset.p);
ACT.more = () => {
  const ms = menuFor().filter(m => ['dashboard', 'aset', 'scan', 'pinjam'].indexOf(m.id) < 0);
  const h = openSheet({
    title: 'Menu Lainnya', narrow: true,
    body: '<div class="menu-grid">' + ms.map(m => '<button type="button" data-act="nav" data-p="' + m.id + '"><i class="bi ' + m.i + '"></i>' + esc(m.t) + '</button>').join('') + '</div>' +
      '<div class="btn-row mt-3"><button class="btn btn-line" type="button" data-act="theme"><i class="bi bi-moon-stars"></i> Mode gelap</button><button class="btn btn-danger-soft" type="button" data-act="logout"><i class="bi bi-box-arrow-left"></i> Keluar</button></div>'
  });
  h.el.addEventListener('click', e => { if (e.target.closest('[data-act="nav"]')) closeSheet(h); });
};
function go(p) {
  if (S.cleanup) { try { S.cleanup(); } catch (e) { /* abaikan */ } S.cleanup = null; }
  closeAllSheets();
  const m = MENU.find(x => x.id === p);
  if (!m || (m.r && m.r.indexOf(S.user.role) < 0)) p = 'dashboard';
  S.page = p;
  renderNav();
  PAGES[p]();
  window.scrollTo(0, 0);
}
function rerender() { const y = window.scrollY; if (S.cleanup) { try { S.cleanup(); } catch (e) { /* abaikan */ } S.cleanup = null; } renderNav(); PAGES[S.page](); window.scrollTo(0, y); }
ACT.refresh = async el => {
  try { await loadAll(); rerender(); toast('Data diperbarui.', 'ok'); } catch (e) { if (e.code !== 'AUTH') toast(e.message, 'bad'); }
};
function sessionExpired() {
  if (!S.token) return;
  try { localStorage.removeItem(cacheKey()); } catch (e) { /* abaikan */ }
  S.token = null; sess.del('simaset_tok');
  closeAllSheets();
  showLogin();
  toast('Sesi berakhir, silakan login kembali.', 'warn');
}
ACT.logout = async () => {
  try { localStorage.removeItem(cacheKey()); } catch (e) { /* abaikan */ }
  S.token = null; sess.del('simaset_tok'); S.cek = null;
  Object.keys(DB).forEach(k => { DB[k] = []; });
  closeAllSheets();
  showLogin();
};
function head(title, sub, actions) {
  return '<div class="page-head"><div style="flex:1;min-width:150px"><h2>' + esc(title) + '</h2>' + (sub ? '<p>' + esc(sub) + '</p>' : '') + '</div>' + (actions || '') + '</div>';
}
const container = () => $('#app-container');
const emptyBox = (ic, t) => '<div class="empty"><i class="bi ' + ic + '"></i>' + esc(t) + '</div>';

// ════════════════════════════════════════════════════════
// BAGIAN 4: LOGIN
// ════════════════════════════════════════════════════════
function showLogin() {
  document.body.classList.remove('authed');
  S.page = 'login';
  container().innerHTML = '<div class="login-wrap"><div class="login-card"><div class="logo-mark" aria-hidden="true"><i class="bi bi-buildings"></i></div>' +
    '<h2 class="text-center mb-1" style="font-size:1.4rem">SIMASET Desa</h2><p class="text-center muted mb-4 small-x">Sistem Informasi Manajemen Aset &amp; Peralatan Desa</p>' +
    '<form data-form="login" autocomplete="on"><div class="mb-3"><label class="form-label" for="lgU">Username</label>' +
    '<input class="form-control" id="lgU" name="u" type="text" required autocomplete="username" autocapitalize="none" spellcheck="false"></div>' +
    '<div class="mb-3"><label class="form-label" for="lgP">Password</label><div class="pw-wrap"><input class="form-control" id="lgP" name="p" type="password" required autocomplete="current-password">' +
    '<button type="button" class="icon-btn" data-act="showPw" aria-label="Tampilkan password"><i class="bi bi-eye"></i></button></div></div>' +
    '<button class="btn btn-primary w-100" type="submit" style="min-height:48px"><i class="bi bi-box-arrow-in-right"></i> Masuk</button></form></div></div>';
}
ACT.showPw = el => {
  const i = $('#lgP'), show = i.type === 'password';
  i.type = show ? 'text' : 'password';
  el.innerHTML = '<i class="bi ' + (show ? 'bi-eye-slash' : 'bi-eye') + '"></i>';
};
FORMS.login = (f, e) => {
  const btn = e.submitter || $('button[type=submit]', f);
  withBtn(btn, async () => {
    const d = await api('apiLogin', [f.elements.u.value, f.elements.p.value]);
    S.token = d.token; sess.set('simaset_tok', d.token);
    S.user = d.user;
    applyBoot(d.boot); // login sudah membawa seluruh data: tidak perlu panggilan kedua
    saveCache();
    startApp();
  });
};
function startApp() {
  document.body.classList.add('authed');
  S.cek = null;
  go('dashboard');
  toast('Selamat datang, ' + S.user.nama + '!', 'ok');
}

// ════════════════════════════════════════════════════════
// BAGIAN 5: DASHBOARD
// ════════════════════════════════════════════════════════
let charts = [];
PAGES.dashboard = function () {
  const st = stats(), due = dueList(), late = lateLoans(), on = susOn();
  const rusak = (st.kond['Rusak Ringan'] || 0) + (st.kond['Rusak Berat'] || 0);
  const cards = [
    { i: 'bi-box-seam', v: num(st.unit), l: 'Total Aset (unit) · ' + st.reg + ' register' },
    { i: 'bi-cash-stack', v: rpk(st.nilai), l: 'Nilai Perolehan' },
    on ? { i: 'bi-graph-down-arrow', v: rpk(st.buku), l: 'Nilai Buku' } : { i: 'bi-check2-circle', v: num(st.kond.Baik), l: 'Kondisi Baik', c: 'ok' },
    { i: 'bi-arrow-left-right', v: num(st.out), l: 'Sedang Dipinjam' },
    { i: 'bi-exclamation-triangle', v: num(rusak), l: 'Unit Rusak (ringan + berat)', c: (st.kond['Rusak Berat'] ? 'bad' : (rusak ? 'warn' : 'ok')) },
    { i: 'bi-tools', v: num(due.length), l: 'Pemeliharaan Jatuh Tempo', c: due.length ? 'warn' : 'ok' }
  ];
  const ins = insights(st, due, late);
  const todo = due.slice(0, 5).map(x => '<button class="todo-item" type="button" data-act="asetDetail" data-id="' + x.a.ID + '"><span class="badge-x ' + (x.due < today() ? 'bad' : 'warn') + '"><i class="bi bi-tools"></i></span><span class="grow"><b>' + esc(x.a.Nama) + '</b><br><span class="muted small-x">Pemeliharaan ' + (x.due < today() ? 'terlambat sejak ' : 'dijadwalkan ') + tgl(x.due) + '</span></span><i class="bi bi-chevron-right muted"></i></button>').join('') +
    late.slice(0, 5).map(p => { const a = M.aset[p.AsetID]; return '<button class="todo-item" type="button" data-act="nav" data-p="pinjam"><span class="badge-x bad"><i class="bi bi-clock-history"></i></span><span class="grow"><b>' + esc(a ? a.Nama : '-') + '</b> · ' + esc(p.Nama) + '<br><span class="muted small-x">Harus kembali ' + tgl(p.TglRencanaKembali) + '</span></span><i class="bi bi-chevron-right muted"></i></button>'; }).join('');
  container().innerHTML = '<div class="page">' + head('Beranda', 'Ringkasan aset & peralatan ' + (S.cfg.namaDesa ? 'Desa ' + S.cfg.namaDesa : 'desa')) +
    '<div class="grid-stats">' + cards.map(c => '<div class="stat ' + (c.c || '') + '"><span class="ic"><i class="bi ' + c.i + '"></i></span><div class="v">' + esc(c.v) + '</div><div class="l">' + esc(c.l) + '</div></div>').join('') + '</div>' +
    '<div class="card-x insight"><div class="card-t"><i class="bi bi-stars"></i> Analisis Otomatis</div><ul>' + ins.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul></div>' +
    '<div class="grid-2 mt-3"><div class="card-x"><div class="card-t"><i class="bi bi-pie-chart"></i> Kondisi Aset</div><div class="chart-box"><canvas id="chK" role="img" aria-label="Grafik kondisi aset"></canvas></div></div>' +
    '<div class="card-x"><div class="card-t"><i class="bi bi-bar-chart"></i> Aset per Golongan (unit)</div><div class="chart-box"><canvas id="chG" role="img" aria-label="Grafik aset per golongan"></canvas></div></div></div>' +
    '<div class="grid-2 mt-3"><div class="card-x"><div class="card-t"><i class="bi bi-wallet2"></i> Nilai per Sumber Dana</div><div class="chart-box"><canvas id="chS" role="img" aria-label="Grafik nilai per sumber dana"></canvas></div></div>' +
    '<div class="card-x"><div class="card-t"><i class="bi bi-graph-up"></i> Perolehan per Tahun (unit)</div><div class="chart-box"><canvas id="chT" role="img" aria-label="Grafik perolehan per tahun"></canvas></div></div></div>' +
    '<div class="card-x mt-3"><div class="card-t"><i class="bi bi-bell"></i> Perlu Tindakan</div>' + (todo || '<div class="muted small-x">Tidak ada pemeliharaan jatuh tempo atau peminjaman terlambat.</div>') + '</div></div>';
  drawCharts();
};
async function drawCharts() {
  if (S.page !== 'dashboard' || !$('#chK')) return;
  try { await lib('chart'); } catch (e) { toast(e.message, 'warn'); return; }
  if (S.page !== 'dashboard' || !$('#chK')) return;
  charts.forEach(c => c.destroy()); charts = [];
  const st = stats(), cs = getComputedStyle(document.documentElement);
  const tx = cs.getPropertyValue('--muted').trim(), ln = cs.getPropertyValue('--line').trim();
  const pal = ['#2563EB', '#0EA5E9', '#6366F1', '#14B8A6', '#F59E0B', '#8B5CF6'];
  const base = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } };
  const axes = { x: { ticks: { color: tx }, grid: { display: false } }, y: { ticks: { color: tx, precision: 0 }, grid: { color: ln }, beginAtZero: true } };
  charts.push(new Chart($('#chK'), {
    type: 'doughnut',
    data: { labels: KONDISI, datasets: [{ data: KONDISI.map(k => st.kond[k] || 0), backgroundColor: ['#16A34A', '#F59E0B', '#DC2626'], borderWidth: 0 }] },
    options: Object.assign({}, base, { cutout: '62%', plugins: { legend: { display: true, position: 'bottom', labels: { color: tx, usePointStyle: true } } } })
  }));
  const gk = Object.keys(st.gol).sort();
  charts.push(new Chart($('#chG'), {
    type: 'bar',
    data: { labels: gk.map(k => k + ' ' + (GOL[k] || '')), datasets: [{ data: gk.map(k => st.gol[k]), backgroundColor: '#2563EB', borderRadius: 8 }] },
    options: Object.assign({}, base, { indexAxis: 'y', scales: { x: axes.y, y: { ticks: { color: tx }, grid: { display: false } } } })
  }));
  const sk = Object.keys(st.sd).sort((a, b) => st.sd[b] - st.sd[a]);
  charts.push(new Chart($('#chS'), {
    type: 'bar',
    data: { labels: sk, datasets: [{ data: sk.map(k => st.sd[k]), backgroundColor: pal, borderRadius: 8 }] },
    options: Object.assign({}, base, { scales: { x: axes.x, y: { ticks: { color: tx, callback: v => rpk(v) }, grid: { color: ln }, beginAtZero: true } } })
  }));
  const tk = Object.keys(st.thn).sort();
  charts.push(new Chart($('#chT'), {
    type: 'line',
    data: { labels: tk, datasets: [{ data: tk.map(k => st.thn[k]), borderColor: '#2563EB', backgroundColor: 'rgba(37,99,235,.15)', fill: true, tension: .3, pointRadius: 4 }] },
    options: Object.assign({}, base, { scales: axes })
  }));
}

// ════════════════════════════════════════════════════════
// BAGIAN 6: DATA ASET
// ════════════════════════════════════════════════════════
PAGES.aset = function () {
  const u = UI.aset;
  container().innerHTML = '<div class="page">' + head('Data Aset', 'Daftar peralatan dan aset desa') +
    '<div class="toolbar"><div class="searchbar"><i class="bi bi-search"></i><input class="form-control" type="search" placeholder="Cari nama, kode, atau merk..." value="' + esc(u.q) + '" data-inp="asetQ" aria-label="Cari aset"></div>' +
    '<div class="filters"><select class="form-select" data-chg="asetF" data-k="kat" aria-label="Kategori"><option value="">Semua kategori</option>' + optList(mapOpts(DB.Kategori.slice().sort((a, b) => (a.KodeGolongan + a.KodeSub).localeCompare(b.KodeGolongan + b.KodeSub)), 'ID', k => k.KodeGolongan + '.' + k.KodeSub + ' ' + k.Nama), u.kat) + '</select>' +
    '<select class="form-select" data-chg="asetF" data-k="lok" aria-label="Lokasi"><option value="">Semua lokasi</option>' + optList(mapOpts(DB.Lokasi, 'ID', 'Nama'), u.lok) + '</select>' +
    '<select class="form-select" data-chg="asetF" data-k="kond" aria-label="Kondisi"><option value="">Semua kondisi</option>' + optList(KONDISI, u.kond) + '</select>' +
    '<select class="form-select" data-chg="asetF" data-k="stat" aria-label="Status">' + optList([{ v: 'aktif', l: 'Aktif' }, { v: 'dipinjam', l: 'Sedang dipinjam' }, { v: 'dihapus', l: 'Dihapus' }, { v: 'semua', l: 'Semua status' }], u.stat) + '</select></div></div>' +
    '<div id="asetList"></div></div>' +
    (isW() ? '<button class="fab" type="button" data-act="asetNew"><i class="bi bi-plus-lg"></i> Tambah Aset</button>' : '');
  renderAsetList();
};
function asetFiltered() {
  const u = UI.aset, q = u.q.trim().toLowerCase();
  return DB.Aset.filter(a => {
    if (u.stat === 'aktif' && a.Status === 'Dihapus') return false;
    if (u.stat === 'dihapus' && a.Status !== 'Dihapus') return false;
    if (u.stat === 'dipinjam' && !(a._out > 0)) return false;
    if (u.kat && a.KategoriID !== u.kat) return false;
    if (u.lok && a.LokasiID !== u.lok) return false;
    if (u.kond && a.Kondisi !== u.kond) return false;
    if (q && (a.Nama + ' ' + a.KodeRegister + ' ' + a.MerkTipe).toLowerCase().indexOf(q) < 0) return false;
    return true;
  }).sort(byKode);
}
function asetItem(a) {
  return '<button class="item" type="button" data-act="asetDetail" data-id="' + esc(a.ID) + '">' + thumb(a) + '<div class="grow"><div class="it-t">' + esc(a.Nama) + '</div>' +
    '<div class="it-s"><span class="mono">' + esc(a.KodeRegister) + '</span> · ' + esc(a._kat ? a._kat.Nama : '-') + '</div>' +
    '<div class="it-s">' + esc(a._lok ? a._lok.Nama : 'Lokasi belum diisi') + ' · ' + num(a.Jumlah) + ' ' + esc(a.Satuan) + '</div>' +
    '<div class="it-r">' + kondBadge(a.Kondisi) + statusBadge(a) + '</div></div></button>';
}
function renderAsetList() {
  const list = asetFiltered(), n = UI.aset.n, box = $('#asetList');
  if (!box) return;
  box.innerHTML = list.length
    ? '<div class="small-x muted mb-2">' + num(list.length) + ' aset ditemukan</div><div class="list-grid">' + list.slice(0, n).map(asetItem).join('') + '</div>' +
      (list.length > n ? '<div class="more-row"><button class="btn btn-line" type="button" data-act="asetMore">Tampilkan lebih banyak (' + (list.length - n) + ')</button></div>' : '')
    : emptyBox('bi-inboxes', 'Tidak ada aset yang cocok dengan filter.');
}
INP.asetQ = debounce(el => { UI.aset.q = el.value; UI.aset.n = 30; renderAsetList(); }, 180);
CHG.asetF = el => { UI.aset[el.dataset.k] = el.value; UI.aset.n = 30; renderAsetList(); };
ACT.asetMore = () => { UI.aset.n += 30; renderAsetList(); };
ACT.asetNew = () => openAsetForm();
ACT.fotoPreview = el => { const a = M.aset[el.dataset.id]; if (a && a.FotoID) previewDrive(a.FotoID, 'Foto ' + a.Nama, true); };

function previewDrive(id, title, isImg) {
  openSheet({
    title: title || 'Pratinjau', wide: true,
    body: isImg ? '<img class="preview-img" alt="' + esc(title) + '" src="' + gdrive.thumb(id, 1600) + '">' : '<iframe class="preview-frame" src="' + gdrive.preview(id) + '" title="' + esc(title) + '"></iframe>',
    foot: '<button class="btn btn-line" type="button" data-act="closeTop"><i class="bi bi-x-lg"></i> Tutup</button><a class="btn btn-primary" href="' + gdrive.dl(id) + '" target="_blank" rel="noopener"><i class="bi bi-download"></i> Unduh</a>'
  });
}
ACT.docPreview = el => { const a = M.aset[el.dataset.id]; if (a && a.DokumenID) previewDrive(a.DokumenID, a.DokumenNama || 'Dokumen', /\.(jpe?g|png|webp)$/i.test(a.DokumenNama || '')); };

// ── Detail aset ──
function qrObj(t) { const q = window.qrcode(0, 'M'); q.addData(String(t)); q.make(); return q; }
function qrSvg(t, px) {
  const q = qrObj(t), n = q.getModuleCount();
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + c + ',' + r + 'h1v1h-1z';
  return '<svg viewBox="-2 -2 ' + (n + 4) + ' ' + (n + 4) + '" width="' + px + '" height="' + px + '" shape-rendering="crispEdges" role="img" aria-label="QR ' + esc(t) + '"><rect x="-2" y="-2" width="' + (n + 4) + '" height="' + (n + 4) + '" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
}
const kv = (k, v) => '<div><span>' + esc(k) + '</span><span>' + (v == null || v === '' ? '-' : v) + '</span></div>';
ACT.asetDetail = el => openAsetDetail(el.dataset.id);
function openAsetDetail(id, opt) {
  const a = M.aset[id];
  if (!a) return toast('Aset tidak ditemukan. Muat ulang data.', 'warn');
  const s = susut(a, today()), w = isW(), gone = a.Status === 'Dihapus';
  const pj = DB.Peminjaman.filter(p => p.AsetID === id).sort((x, y) => String(y.TglPinjam).localeCompare(x.TglPinjam));
  const pm = DB.Pemeliharaan.filter(p => p.AsetID === id).sort((x, y) => String(y.Tanggal).localeCompare(x.Tanggal));
  const mt = DB.Mutasi.filter(p => p.AsetID === id).sort((x, y) => String(y.Tanggal).localeCompare(x.Tanggal));
  const body = thumb(a, true) +
    '<div class="d-flex gap-2 flex-wrap mb-3">' + kondBadge(a.Kondisi) + statusBadge(a) + (a.DapatDipinjam === 'Y' ? '<span class="badge-x info">Dapat dipinjam</span>' : '') + '</div>' +
    '<div class="kv two">' + kv('Kode register', '<span class="mono">' + esc(a.KodeRegister) + '</span>') + kv('Kategori', esc(a._kat ? a._kat.KodeGolongan + '.' + a._kat.KodeSub + ' ' + a._kat.Nama : '-')) +
    kv('Golongan', esc(a._kat ? (GOL[a._kat.KodeGolongan] || '') : '-')) + kv('Merk / tipe', esc(a.MerkTipe)) + kv('Spesifikasi', esc(a.Spesifikasi)) +
    kv('Jumlah', num(a.Jumlah) + ' ' + esc(a.Satuan)) + (a.DapatDipinjam === 'Y' ? kv('Tersedia', num(a._tersedia) + ' ' + esc(a.Satuan)) : '') +
    kv('Tanggal perolehan', tgl(a.TglPerolehan)) + kv('Nilai perolehan', rp(a.Nilai)) + kv('Sumber dana', esc(a.SumberDana)) +
    kv('Lokasi', esc(a._lok ? a._lok.Nama : '')) + kv('Penanggung jawab', esc(a._pj ? a._pj.Nama : '')) + kv('Keterangan', esc(a.Keterangan)) + '</div>' +
    (s.aktif ? '<div class="card-x mt-3" style="box-shadow:none"><div class="card-t"><i class="bi bi-graph-down-arrow"></i> Penyusutan (per ' + tgl(today()) + ')</div><div class="kv two">' +
      kv('Masa manfaat', s.masa + ' tahun') + kv('Nilai sisa', rp(s.sisa)) + kv('Akumulasi penyusutan', rp(s.akum)) + kv('Beban tahun berjalan', rp(s.beban)) + kv('Nilai buku', '<b>' + rp(s.buku) + '</b>') + '</div></div>' : '') +
    (a.DokumenID ? '<button class="btn btn-soft w-100 mt-3" type="button" data-act="docPreview" data-id="' + esc(a.ID) + '"><i class="bi bi-file-earmark-text"></i> Lihat dokumen: ' + esc(a.DokumenNama || 'Dokumen') + '</button>' : '') +
    '<div class="card-x mt-3" style="box-shadow:none"><div class="card-t"><i class="bi bi-qr-code"></i> Label QR</div><div class="qr-box"><div id="qrBox"><span class="spin"></span></div><div><div class="mono mb-2">' + esc(a.KodeRegister) + '</div><button class="btn btn-soft btn-sm-x" type="button" data-act="labelOne" data-id="' + esc(a.ID) + '"><i class="bi bi-printer"></i> Cetak label (PDF)</button></div></div></div>' +
    '<details class="acc"><summary><i class="bi bi-arrow-left-right"></i> Riwayat peminjaman (' + pj.length + ')</summary><div class="acc-b">' + (pj.slice(0, 6).map(p => '<div class="hist"><b>' + esc(p.Nama) + '</b> · ' + num(p.Jumlah) + ' · ' + tgl(p.TglPinjam) + ' → ' + tgl(p.TglKembali || p.TglRencanaKembali) + ' <span class="badge-x ' + (p.Status === 'Dipinjam' ? 'info' : 'ok') + '">' + esc(p.Status) + '</span></div>').join('') || '<span class="muted">Belum ada.</span>') + '</div></details>' +
    '<details class="acc"><summary><i class="bi bi-tools"></i> Riwayat pemeliharaan (' + pm.length + ')</summary><div class="acc-b">' + (pm.slice(0, 6).map(p => '<div class="hist"><b>' + esc(p.Jenis || 'Pemeliharaan') + '</b> · ' + tgl(p.Tanggal) + ' · ' + rp(p.Biaya) + '<br>' + esc(p.Uraian) + '</div>').join('') || '<span class="muted">Belum ada.</span>') + '</div></details>' +
    '<details class="acc"><summary><i class="bi bi-shuffle"></i> Riwayat mutasi (' + mt.length + ')</summary><div class="acc-b">' + (mt.slice(0, 6).map(p => '<div class="hist"><b>' + esc(p.Jenis) + '</b> · ' + tgl(p.Tanggal) + '<br>' + esc(p.Dari) + ' → ' + esc(p.Ke) + '<br><span class="muted">' + esc(p.Alasan) + '</span></div>').join('') || '<span class="muted">Belum ada.</span>') + '</div></details>';
  let foot = '';
  if (w && !gone) {
    foot = '<button class="btn btn-primary" type="button" data-act="asetEdit" data-id="' + esc(id) + '"><i class="bi bi-pencil"></i> Ubah</button>' +
      '<button class="btn btn-soft" type="button" data-act="pmlNew" data-id="' + esc(id) + '"><i class="bi bi-tools"></i> Pemeliharaan</button>' +
      ((a.DapatDipinjam === 'Y' && a._tersedia > 0 && a.Kondisi !== 'Rusak Berat') ? '<button class="btn btn-soft" type="button" data-act="pjNew" data-id="' + esc(id) + '"><i class="bi bi-arrow-left-right"></i> Pinjamkan</button>' : '') +
      '<button class="btn btn-line" type="button" data-act="mutNew" data-id="' + esc(id) + '"><i class="bi bi-shuffle"></i> Mutasi</button>';
  }
  const h = openSheet({ title: a.Nama, wide: true, body: body, foot: foot, onClose: opt && opt.onClose, noFocus: true });
  lib('qr').then(() => { const b = $('#qrBox', h.el); if (b) b.innerHTML = qrSvg(a.KodeRegister, 120); }).catch(() => { const b = $('#qrBox', h.el); if (b) b.innerHTML = '<span class="muted small-x">QR gagal dimuat</span>'; });
}

// ── Unggah file (kompres gambar) ──
function readFile(file) {
  return new Promise((res, rej) => {
    const okType = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (okType.indexOf(file.type) < 0) return rej(new Error('Tipe file tidak didukung. Gunakan JPG, PNG, WEBP, atau PDF.'));
    if (file.size > 20 * 1024 * 1024) return rej(new Error('Ukuran file terlalu besar (maks 20 MB).'));
    if (file.type === 'application/pdf') {
      if (file.size > 6 * 1024 * 1024) return rej(new Error('Ukuran PDF maksimal 6 MB.'));
      const r = new FileReader();
      r.onload = () => res({ b64: String(r.result).split(',')[1], mime: file.type, name: file.name });
      r.onerror = () => rej(new Error('Gagal membaca file.'));
      return r.readAsDataURL(file);
    }
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const sc = Math.min(1, 1400 / Math.max(img.width, img.height));
      const w = Math.round(img.width * sc), h = Math.round(img.height * sc);
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      res({ b64: c.toDataURL('image/jpeg', 0.82).split(',')[1], mime: 'image/jpeg', name: file.name.replace(/\.\w+$/, '') + '.jpg' });
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('File gambar tidak dapat dibaca.')); };
    img.src = url;
  });
}
async function uploadFrom(input, kind) {
  const f = input && input.files && input.files[0];
  if (!f) return null;
  const p = await readFile(f);
  return await call('apiUploadFile', p.b64, p.name, p.mime, kind);
}

// ── Form aset ──
ACT.asetEdit = el => openAsetForm(el.dataset.id);
function openAsetForm(id) {
  const a = id ? M.aset[id] : null;
  const kats = DB.Kategori.slice().sort((x, y) => (x.KodeGolongan + x.KodeSub).localeCompare(y.KodeGolongan + y.KodeSub));
  const fields = [
    { n: 'Nama', l: 'Nama aset / peralatan', req: true, ph: 'contoh: Tenda terop 4x6 m' },
    { n: 'KategoriID', l: 'Kategori (Permendagri 1/2016)', t: 'select', req: true, ro: !!a, o: mapOpts(kats, 'ID', k => k.KodeGolongan + '.' + k.KodeSub + ' ' + k.Nama), hint: a ? 'Kategori terkunci karena kode register sudah terbit.' : 'Kode register dibuat otomatis dari kategori.' },
    { n: 'MerkTipe', l: 'Merk / tipe', col: 6 },
    { n: 'Jumlah', l: 'Jumlah', t: 'number', req: true, min: 1, step: 1, col: 3, inputmode: 'numeric' },
    { n: 'Satuan', l: 'Satuan', t: 'select', req: true, col: 3, o: mapOpts(DB.Satuan, 'Nama', 'Nama') },
    { n: 'Spesifikasi', l: 'Spesifikasi', t: 'textarea' },
    { n: 'TglPerolehan', l: 'Tanggal perolehan', t: 'date', req: true, col: 6 },
    { n: 'Nilai', l: 'Nilai perolehan (Rp)', t: 'number', min: 0, step: 1, col: 6, inputmode: 'numeric', hint: 'Total untuk Jumlah di samping. Jika dicatat sebagai beberapa unit terpisah, isi nilai per unit.' },
    ] .concat(a ? [] : [{ n: 'Salin', l: 'Catat sebagai beberapa unit terpisah', t: 'number', min: 1, max: 50, step: 1, inputmode: 'numeric', hint: 'Isi 1 untuk satu baris biasa. Isi 5 untuk membuat <b>5 baris terpisah</b> (masing-masing Jumlah 1, kode register berurutan, nilai perolehan sama per unit). Cocok untuk laptop, printer, dll.' }]).concat([
    { n: 'SumberDana', l: 'Sumber dana', t: 'select', col: 6, o: mapOpts(DB.SumberDana, 'Nama', 'Nama') },
    { n: 'LokasiID', l: 'Lokasi', t: 'select', col: 6, o: mapOpts(DB.Lokasi, 'ID', 'Nama') },
    { n: 'PJID', l: 'Penanggung jawab', t: 'select', col: 6, o: mapOpts(DB.PenanggungJawab, 'ID', 'Nama') },
    { n: 'Kondisi', l: 'Kondisi', t: 'select', req: true, col: 6, o: KONDISI },
    { n: 'DapatDipinjam', l: 'Dapat dipinjam warga/lembaga', t: 'switch', hint: 'Aktifkan untuk barang seperti tenda, kursi, sound system.' },
    { n: 'foto', l: 'Foto aset' + (a && a.FotoID ? ' (kosongkan jika tidak diganti)' : ''), t: 'file', accept: 'image/*', hint: 'Dari kamera atau galeri. Otomatis dikecilkan agar hemat kuota.' },
    { n: 'dok', l: 'Dokumen bukti (kuitansi/BAST/sertifikat)' + (a && a.DokumenID ? ' (kosongkan jika tidak diganti)' : ''), t: 'file', accept: 'application/pdf,image/*', hint: 'PDF atau gambar.' },
    { n: 'Keterangan', l: 'Keterangan', t: 'textarea' }
  ]);
  const vals = a ? a : { Jumlah: 1, TglPerolehan: today(), Kondisi: 'Baik', Satuan: DB.Satuan.length ? DB.Satuan[0].Nama : '', LokasiID: '', DapatDipinjam: 'N' };
  formSheet({
    title: a ? 'Ubah Aset' : 'Tambah Aset', wide: true, fields: fields, values: vals,
    onSubmit: async (form, rec) => {
      if (a) rec.ID = a.ID;
      const fi = form.elements.foto, di = form.elements.dok;
      const fo = await uploadFrom(fi, 'foto');
      if (fo) rec.FotoID = fo.id;
      const dk = await uploadFrom(di, 'dok');
      if (dk) { rec.DokumenID = dk.id; rec.DokumenNama = dk.name; }
      const n = a ? 1 : Math.floor(Number(rec.Salin) || 1);
      if (n > 50) throw new Error('Maksimal 50 unit sekaligus.');
      let msg;
      if (n > 1) {
        const r = await call('apiSaveBatch', rec, n);
        msg = r.jumlah + ' unit ditambahkan: ' + r.kodeAwal + ' s.d. ' + r.kodeAkhir;
      } else {
        const saved = await call('apiSave', 'Aset', rec);
        msg = a ? 'Aset diperbarui.' : 'Aset ditambahkan: ' + saved.KodeRegister;
      }
      await refresh(['Aset']);
      closeAllSheets();
      rerender();
      toast(msg, 'ok');
    }
  });
}

// ════════════════════════════════════════════════════════
// BAGIAN 7: SCAN QR
// ════════════════════════════════════════════════════════
async function startScan(elId, onCode) {
  await lib('scan');
  const h = new Html5Qrcode(elId);
  let last = '', lt = 0;
  await h.start({ facingMode: 'environment' }, { fps: 10, qrbox: (w, hh) => { const s = Math.floor(Math.min(w, hh) * 0.7); return { width: s, height: s }; } },
    txt => {
      const n = Date.now();
      if (txt === last && n - lt < 2500) return;
      last = txt; lt = n;
      if (navigator.vibrate) navigator.vibrate(60);
      onCode(String(txt).trim());
    }, () => {});
  return { stop: async () => { try { await h.stop(); h.clear(); } catch (e) { /* abaikan */ } } };
}
const findByKode = k => DB.Aset.find(a => String(a.KodeRegister).toLowerCase() === String(k).trim().toLowerCase());
PAGES.scan = function () {
  container().innerHTML = '<div class="page">' + head('Scan QR', 'Arahkan kamera ke label QR pada aset') +
    '<div class="card-x"><div id="qrReader"></div><div class="btn-row mt-3" id="scanBtns"></div><div class="hint mt-2" id="scanMsg"></div></div>' +
    '<div class="card-x"><div class="card-t"><i class="bi bi-keyboard"></i> Atau ketik kode register</div><form data-form="scanManual" class="d-flex gap-2"><input class="form-control" name="k" placeholder="contoh: 02.05.0001" required autocomplete="off" aria-label="Kode register"><button class="btn btn-primary" type="submit"><i class="bi bi-search"></i></button></form>' +
    '<div class="mt-3"><label class="btn btn-line btn-sm-x w-100"><i class="bi bi-image"></i> Pindai dari foto QR<input type="file" accept="image/*" hidden data-chg="scanFile"></label></div></div></div>';
  S.scan = null;
  startCamera();
  S.cleanup = () => { if (S.scan) { S.scan.stop(); S.scan = null; } };
};
async function startCamera() {
  const msg = $('#scanMsg'), btns = $('#scanBtns');
  if (!msg) return;
  msg.textContent = 'Menyalakan kamera...';
  btns.innerHTML = '';
  try {
    const sc = await startScan('qrReader', code => {
      const a = findByKode(code);
      if (!a) return toast('Kode "' + code + '" tidak ditemukan di data aset.', 'warn');
      if (S.scan) { S.scan.stop(); S.scan = null; }
      openAsetDetail(a.ID, { onClose: () => { if (S.page === 'scan') startCamera(); } });
    });
    if (S.page !== 'scan') { sc.stop(); return; }
    S.scan = sc;
    msg.textContent = 'Kamera aktif. Arahkan ke kode QR.';
  } catch (e) {
    if (!$('#scanMsg')) return;
    $('#scanMsg').innerHTML = '<span style="color:var(--bad)">Kamera tidak dapat dibuka (' + esc(e && e.message ? e.message : e) + '). Izinkan akses kamera, atau gunakan input manual / foto QR di bawah.</span>';
    $('#scanBtns').innerHTML = '<button class="btn btn-soft btn-sm-x" type="button" data-act="scanRetry"><i class="bi bi-arrow-repeat"></i> Coba lagi</button>';
  }
}
ACT.scanRetry = () => startCamera();
FORMS.scanManual = f => {
  const a = findByKode(f.elements.k.value);
  if (!a) return toast('Kode tidak ditemukan.', 'warn');
  openAsetDetail(a.ID);
};
CHG.scanFile = async el => {
  const f = el.files[0];
  if (!f) return;
  try {
    await lib('scan');
    if (S.scan) { await S.scan.stop(); S.scan = null; }
    const h = new Html5Qrcode('qrReader');
    const txt = await h.scanFile(f, false);
    try { h.clear(); } catch (e) { /* abaikan */ }
    const a = findByKode(txt);
    if (!a) toast('Kode "' + txt + '" tidak ditemukan.', 'warn'); else openAsetDetail(a.ID);
  } catch (e) { toast('QR tidak terbaca dari foto. Coba foto yang lebih jelas.', 'warn'); }
  el.value = '';
};

// ════════════════════════════════════════════════════════
// BAGIAN 8: PEMINJAMAN
// ════════════════════════════════════════════════════════
PAGES.pinjam = function () {
  const u = UI.pinjam, late = lateLoans().length, out = DB.Peminjaman.filter(p => p.Status === 'Dipinjam').length;
  container().innerHTML = '<div class="page">' + head('Peminjaman', 'Peminjaman peralatan desa kepada warga dan lembaga') +
    '<div class="toolbar"><div class="seg" role="tablist">' + [['aktif', 'Sedang dipinjam (' + out + ')'], ['telat', 'Terlambat (' + late + ')'], ['riwayat', 'Riwayat']].map(t => '<button type="button" role="tab" class="' + (u.tab === t[0] ? 'on' : '') + '" data-act="pjTab" data-t="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>' +
    '<div class="searchbar"><i class="bi bi-search"></i><input class="form-control" type="search" placeholder="Cari peminjam atau barang..." value="' + esc(u.q) + '" data-inp="pjQ" aria-label="Cari peminjaman"></div></div><div id="pjList"></div></div>' +
    (isW() ? '<button class="fab" type="button" data-act="pjNew"><i class="bi bi-plus-lg"></i> Pinjam Baru</button>' : '');
  renderPjList();
};
ACT.pjTab = el => { UI.pinjam.tab = el.dataset.t; PAGES.pinjam(); };
INP.pjQ = debounce(el => { UI.pinjam.q = el.value; renderPjList(); }, 180);
function renderPjList() {
  const u = UI.pinjam, q = u.q.trim().toLowerCase(), t = today(), box = $('#pjList');
  if (!box) return;
  let list = DB.Peminjaman.filter(p => {
    if (u.tab === 'aktif' && p.Status !== 'Dipinjam') return false;
    if (u.tab === 'telat' && !(p.Status === 'Dipinjam' && p.TglRencanaKembali < t)) return false;
    if (u.tab === 'riwayat' && p.Status === 'Dipinjam') return false;
    const a = M.aset[p.AsetID];
    return !q || (p.Nama + ' ' + p.Instansi + ' ' + (a ? a.Nama : '')).toLowerCase().indexOf(q) >= 0;
  }).sort((x, y) => String(y.TglPinjam).localeCompare(x.TglPinjam));
  box.innerHTML = list.length ? '<div class="list-grid">' + list.slice(0, 60).map(p => {
    const a = M.aset[p.AsetID], late = p.Status === 'Dipinjam' && p.TglRencanaKembali < t;
    return '<div class="item" style="cursor:default"><span class="thumb"><i class="bi bi-person-badge"></i></span><div class="grow"><div class="it-t">' + esc(a ? a.Nama : '(aset dihapus)') + ' <span class="muted">× ' + num(p.Jumlah) + '</span></div>' +
      '<div class="it-s"><b>' + esc(p.Nama) + '</b> · ' + esc(p.JenisPeminjam) + (p.Instansi ? ' · ' + esc(p.Instansi) : '') + '</div>' +
      '<div class="it-s">' + tgl(p.TglPinjam) + ' → ' + tgl(p.Status === 'Dipinjam' ? p.TglRencanaKembali : p.TglKembali) + '</div>' +
      '<div class="it-r">' + (p.Status === 'Dipinjam' ? (late ? '<span class="badge-x bad">Terlambat</span>' : '<span class="badge-x info">Dipinjam</span>') : '<span class="badge-x ok">Dikembalikan · ' + esc(p.KondisiKembali) + '</span>') +
      '<button class="btn btn-line btn-sm-x" type="button" data-act="pjBukti" data-id="' + esc(p.ID) + '"><i class="bi bi-file-earmark-pdf"></i> Bukti</button>' +
      (isW() && p.Status === 'Dipinjam' ? '<button class="btn btn-primary btn-sm-x" type="button" data-act="pjBack" data-id="' + esc(p.ID) + '"><i class="bi bi-box-arrow-in-down"></i> Kembalikan</button>' : '') + '</div></div></div>';
  }).join('') + '</div>' : emptyBox('bi-arrow-left-right', 'Belum ada data pada tab ini.');
}
ACT.pjNew = el => openPinjamForm(el.dataset ? el.dataset.id : null);
function openPinjamForm(asetId) {
  const cand = DB.Aset.filter(a => a.Status !== 'Dihapus' && a.DapatDipinjam === 'Y' && a.Kondisi !== 'Rusak Berat' && a._tersedia > 0).sort(byKode);
  if (!cand.length) return toast('Belum ada aset yang dapat dipinjam. Aktifkan "Dapat dipinjam" pada data aset.', 'warn');
  const fields = [
    { n: 'AsetID', l: 'Barang yang dipinjam', t: 'select', req: true, chg: 'pjAset', o: mapOpts(cand, 'ID', a => a.Nama + ' (tersedia ' + a._tersedia + ' ' + a.Satuan + ')') },
    { n: 'Jumlah', l: 'Jumlah', t: 'number', req: true, min: 1, step: 1, col: 4, inputmode: 'numeric', hint: '<span id="pjHint"></span>' },
    { n: 'JenisPeminjam', l: 'Jenis peminjam', t: 'select', req: true, col: 8, o: JP },
    { n: 'Nama', l: 'Nama peminjam', req: true, col: 6 },
    { n: 'NoHP', l: 'No. HP / WA', t: 'tel', col: 6, inputmode: 'tel', ph: '08xxxxxxxxxx' },
    { n: 'NIK', l: 'NIK (opsional)', col: 6, pat: '\\d{16}', inputmode: 'numeric', maxlen: 16, hint: '16 digit bila diisi.' },
    { n: 'Instansi', l: 'RT/RW / Instansi', col: 6 },
    { n: 'TglPinjam', l: 'Tanggal pinjam', t: 'date', req: true, col: 6 },
    { n: 'TglRencanaKembali', l: 'Rencana kembali', t: 'date', req: true, col: 6 },
    { n: 'Keperluan', l: 'Keperluan', t: 'textarea' }
  ];
  const h = formSheet({
    title: 'Peminjaman Baru', fields: fields, submit: 'Simpan Peminjaman',
    values: { AsetID: asetId || '', Jumlah: 1, JenisPeminjam: 'Warga', TglPinjam: today(), TglRencanaKembali: addDays(3) },
    onSubmit: async (form, rec) => {
      const p = await call('apiPinjam', rec);
      await refresh(['Peminjaman']);
      closeAllSheets(); UI.pinjam.tab = 'aktif'; go('pinjam');
      toast('Peminjaman tercatat.', 'ok');
      return p;
    }
  });
  CHG.pjAset(h.el.querySelector('[name=AsetID]'));
}
CHG.pjAset = el => {
  if (!el || !el.form) return;
  const a = M.aset[el.value], j = el.form.elements.Jumlah, hint = $('#pjHint', el.form);
  if (a) { j.max = a._tersedia; if (hint) hint.textContent = 'Maks. ' + a._tersedia + ' ' + a.Satuan; } else { j.removeAttribute('max'); if (hint) hint.textContent = ''; }
};
ACT.pjBack = el => {
  const p = DB.Peminjaman.find(x => x.ID === el.dataset.id), a = p && M.aset[p.AsetID];
  if (!p) return;
  formSheet({
    title: 'Pengembalian Barang', submit: 'Catat Pengembalian', values: { Kondisi: a ? a.Kondisi : 'Baik', Tgl: today() },
    fields: [
      { n: 'Kondisi', l: 'Kondisi barang saat kembali', t: 'select', req: true, o: KONDISI, hint: (a ? esc(a.Nama) : '') + ' × ' + num(p.Jumlah) + ' dari ' + esc(p.Nama) },
      { n: 'Tgl', l: 'Tanggal kembali', t: 'date', req: true },
      { n: 'Catatan', l: 'Catatan (kerusakan, dll.)', t: 'textarea' }
    ],
    onSubmit: async (form, rec) => {
      await call('apiKembali', p.ID, rec.Kondisi, rec.Catatan, rec.Tgl);
      await refresh(['Peminjaman']);
      closeAllSheets(); rerender();
      toast('Pengembalian tercatat.', 'ok');
    }
  });
};

// ════════════════════════════════════════════════════════
// BAGIAN 9: PEMELIHARAAN
// ════════════════════════════════════════════════════════
PAGES.pemeliharaan = function () {
  const u = UI.pml, due = dueList().length;
  container().innerHTML = '<div class="page">' + head('Pemeliharaan', 'Riwayat servis, perbaikan, dan jadwal perawatan aset') +
    '<div class="toolbar"><div class="seg">' + [['semua', 'Semua riwayat'], ['due', 'Jatuh tempo (' + due + ')']].map(t => '<button type="button" class="' + (u.tab === t[0] ? 'on' : '') + '" data-act="pmlTab" data-t="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>' +
    '<div class="searchbar"><i class="bi bi-search"></i><input class="form-control" type="search" placeholder="Cari aset atau uraian..." value="' + esc(u.q) + '" data-inp="pmlQ" aria-label="Cari pemeliharaan"></div></div><div id="pmlList"></div></div>' +
    (isW() ? '<button class="fab" type="button" data-act="pmlNew"><i class="bi bi-plus-lg"></i> Catat</button>' : '');
  renderPml();
};
ACT.pmlTab = el => { UI.pml.tab = el.dataset.t; PAGES.pemeliharaan(); };
INP.pmlQ = debounce(el => { UI.pml.q = el.value; renderPml(); }, 180);
function renderPml() {
  const u = UI.pml, q = u.q.trim().toLowerCase(), box = $('#pmlList');
  if (!box) return;
  if (u.tab === 'due') {
    const d = dueList();
    box.innerHTML = d.length ? '<div class="list-grid">' + d.map(x => '<button class="item" type="button" data-act="asetDetail" data-id="' + x.a.ID + '">' + thumb(x.a) + '<div class="grow"><div class="it-t">' + esc(x.a.Nama) + '</div><div class="it-s mono">' + esc(x.a.KodeRegister) + '</div><div class="it-r"><span class="badge-x ' + (x.due < today() ? 'bad' : 'warn') + '">' + (x.due < today() ? 'Terlambat · ' : 'Jadwal · ') + tgl(x.due) + '</span></div></div></button>').join('') + '</div>' : emptyBox('bi-check2-circle', 'Tidak ada pemeliharaan yang jatuh tempo dalam 14 hari.');
    return;
  }
  const list = DB.Pemeliharaan.filter(p => { const a = M.aset[p.AsetID]; return !q || ((a ? a.Nama : '') + ' ' + p.Uraian + ' ' + p.Jenis).toLowerCase().indexOf(q) >= 0; })
    .sort((x, y) => String(y.Tanggal).localeCompare(x.Tanggal));
  box.innerHTML = list.length ? '<div class="list-grid">' + list.slice(0, 80).map(p => {
    const a = M.aset[p.AsetID];
    return '<div class="item" style="cursor:default"><span class="thumb"><i class="bi bi-tools"></i></span><div class="grow"><div class="it-t">' + esc(a ? a.Nama : '-') + '</div><div class="it-s">' + esc(p.Jenis) + ' · ' + tgl(p.Tanggal) + ' · ' + rp(p.Biaya) + '</div><div class="it-s">' + esc(p.Uraian) + '</div>' +
      (p.JadwalBerikutnya ? '<div class="it-s">Jadwal berikutnya: ' + tgl(p.JadwalBerikutnya) + '</div>' : '') +
      (isW() ? '<div class="it-r"><button class="btn btn-line btn-sm-x" type="button" data-act="pmlEdit" data-id="' + esc(p.ID) + '"><i class="bi bi-pencil"></i> Ubah</button><button class="btn btn-danger-soft btn-sm-x" type="button" data-act="pmlDel" data-id="' + esc(p.ID) + '"><i class="bi bi-trash"></i></button></div>' : '') + '</div></div>';
  }).join('') + '</div>' : emptyBox('bi-tools', 'Belum ada riwayat pemeliharaan.');
}
ACT.pmlNew = el => openPmlForm(null, el.dataset ? el.dataset.id : null);
ACT.pmlEdit = el => openPmlForm(DB.Pemeliharaan.find(p => p.ID === el.dataset.id));
function openPmlForm(rec, asetId) {
  const as = activeAset().sort(byKode);
  formSheet({
    title: rec ? 'Ubah Pemeliharaan' : 'Catat Pemeliharaan', values: rec || { AsetID: asetId || '', Tanggal: today(), Jenis: 'Servis' },
    fields: [
      { n: 'AsetID', l: 'Aset', t: 'select', req: true, ro: !!rec, o: mapOpts(as, 'ID', a => a.KodeRegister + ' · ' + a.Nama) },
      { n: 'Tanggal', l: 'Tanggal', t: 'date', req: true, col: 6 },
      { n: 'Jenis', l: 'Jenis', t: 'select', req: true, col: 6, o: JENIS_PML },
      { n: 'Uraian', l: 'Uraian pekerjaan', t: 'textarea', req: true },
      { n: 'Biaya', l: 'Biaya (Rp)', t: 'number', min: 0, step: 1, col: 6, inputmode: 'numeric' },
      { n: 'Pelaksana', l: 'Pelaksana / bengkel', col: 6 },
      { n: 'JadwalBerikutnya', l: 'Jadwal pemeliharaan berikutnya', t: 'date', hint: 'Isi agar muncul pengingat di Beranda.' }
    ],
    onSubmit: async (form, r) => {
      if (rec) { r.ID = rec.ID; r.AsetID = rec.AsetID; }
      await call('apiSave', 'Pemeliharaan', r);
      await refresh(['Pemeliharaan']);
      closeAllSheets(); rerender();
      toast('Pemeliharaan tersimpan.', 'ok');
    }
  });
}
ACT.pmlDel = async el => {
  if (!await confirmBox({ title: 'Hapus catatan?', text: 'Catatan pemeliharaan ini akan dihapus permanen.', danger: true, ok: 'Hapus' })) return;
  try { await call('apiDelete', 'Pemeliharaan', el.dataset.id); await refresh(['Pemeliharaan']); rerender(); toast('Catatan dihapus.', 'ok'); } catch (e) { toast(e.message, 'bad'); }
};

// ════════════════════════════════════════════════════════
// BAGIAN 10: MUTASI & PENGHAPUSAN
// ════════════════════════════════════════════════════════
PAGES.mutasi = function () {
  container().innerHTML = '<div class="page">' + head('Mutasi & Penghapusan', 'Pindah lokasi, ganti penanggung jawab, dan penghapusan aset') +
    '<div class="toolbar"><div class="searchbar"><i class="bi bi-search"></i><input class="form-control" type="search" placeholder="Cari aset atau alasan..." value="' + esc(UI.mut.q) + '" data-inp="mutQ" aria-label="Cari mutasi"></div></div><div id="mutList"></div></div>' +
    '<button class="fab" type="button" data-act="mutNew"><i class="bi bi-plus-lg"></i> Mutasi Baru</button>';
  renderMut();
};
INP.mutQ = debounce(el => { UI.mut.q = el.value; renderMut(); }, 180);
function renderMut() {
  const q = UI.mut.q.trim().toLowerCase(), box = $('#mutList');
  if (!box) return;
  const list = DB.Mutasi.filter(m => { const a = M.aset[m.AsetID]; return !q || ((a ? a.Nama : '') + ' ' + m.Alasan + ' ' + m.Jenis).toLowerCase().indexOf(q) >= 0; })
    .sort((x, y) => String(y.Tanggal).localeCompare(x.Tanggal));
  box.innerHTML = list.length ? '<div class="list-grid">' + list.slice(0, 80).map(m => {
    const a = M.aset[m.AsetID], hapus = String(m.Jenis).indexOf('Hapus') === 0;
    return '<div class="item" style="cursor:default"><span class="thumb"><i class="bi ' + (hapus ? 'bi-trash3' : 'bi-shuffle') + '"></i></span><div class="grow"><div class="it-t">' + esc(a ? a.Nama : '-') + '</div><div class="it-s">' + esc(m.Dari) + ' → ' + esc(m.Ke) + '</div><div class="it-s">' + esc(m.Alasan) + '</div>' +
      '<div class="it-r"><span class="badge-x ' + (hapus ? 'bad' : 'info') + '">' + esc(m.Jenis) + '</span><span class="muted small-x">' + tgl(m.Tanggal) + ' · ' + esc(m.Petugas) + '</span>' +
      (m.DokumenID ? '<button class="btn btn-line btn-sm-x" type="button" data-act="mutDoc" data-id="' + esc(m.ID) + '"><i class="bi bi-file-earmark-text"></i> Berita acara</button>' : '') + '</div></div></div>';
  }).join('') + '</div>' : emptyBox('bi-shuffle', 'Belum ada riwayat mutasi.');
}
ACT.mutDoc = el => { const m = DB.Mutasi.find(x => x.ID === el.dataset.id); if (m && m.DokumenID) previewDrive(m.DokumenID, m.DokumenNama || 'Berita acara', /\.(jpe?g|png|webp)$/i.test(m.DokumenNama || '')); };
ACT.mutNew = el => {
  const as = activeAset().sort(byKode);
  const h = formSheet({
    title: 'Mutasi / Penghapusan Aset', submit: 'Simpan Mutasi', extra: '<div class="col-12" id="mutTarget"></div>',
    values: { AsetID: el.dataset && el.dataset.id || '', Jenis: 'Pindah Lokasi', Tanggal: today() },
    fields: [
      { n: 'AsetID', l: 'Aset', t: 'select', req: true, chg: 'mutRef', o: mapOpts(as, 'ID', a => a.KodeRegister + ' · ' + a.Nama) },
      { n: 'Jenis', l: 'Jenis mutasi', t: 'select', req: true, col: 7, chg: 'mutRef', o: MUT_JENIS },
      { n: 'Tanggal', l: 'Tanggal', t: 'date', req: true, col: 5 },
      { n: 'Alasan', l: 'Alasan / keterangan', t: 'textarea', req: true },
      { n: 'dok', l: 'Berita acara (opsional)', t: 'file', accept: 'application/pdf,image/*' }
    ],
    onSubmit: async (form, rec) => {
      if (rec.Jenis.indexOf('Hapus') === 0) {
        const ok = await confirmBox({ title: 'Hapus aset?', text: 'Aset akan dikeluarkan dari daftar aktif dan tidak dihitung di dashboard. Riwayatnya tetap tersimpan.', danger: true, ok: 'Ya, hapus' });
        if (!ok) return;
      }
      const dk = await uploadFrom(form.elements.dok, 'dok');
      if (dk) { rec.DokumenID = dk.id; rec.DokumenNama = dk.name; }
      rec.KeID = form.elements.KeID ? form.elements.KeID.value : '';
      await call('apiMutasi', rec);
      await refresh(['Aset', 'Mutasi']);
      closeAllSheets(); rerender();
      toast('Mutasi tersimpan.', 'ok');
    }
  });
  CHG.mutRef(h.el.querySelector('[name=Jenis]'));
};
CHG.mutRef = el => {
  const f = el && el.form;
  if (!f) return;
  const a = M.aset[f.elements.AsetID.value], j = f.elements.Jenis.value, box = $('#mutTarget', f);
  if (!box) return;
  if (j === 'Pindah Lokasi') {
    box.innerHTML = '<label class="form-label" for="mt_ke">Lokasi tujuan <span class="req">*</span></label><select class="form-select" name="KeID" id="mt_ke" required><option value="">Pilih...</option>' + optList(mapOpts(DB.Lokasi.filter(l => !a || l.ID !== a.LokasiID), 'ID', 'Nama')) + '</select>';
  } else if (j === 'Ganti PJ') {
    box.innerHTML = '<label class="form-label" for="mt_ke">Penanggung jawab baru <span class="req">*</span></label><select class="form-select" name="KeID" id="mt_ke" required><option value="">Pilih...</option>' + optList(mapOpts(DB.PenanggungJawab.filter(l => !a || l.ID !== a.PJID), 'ID', 'Nama')) + '</select>';
  } else {
    box.innerHTML = '<div class="badge-x warn" style="white-space:normal">Aset akan dihapus dari daftar aktif. Pastikan tidak sedang dipinjam.</div>';
  }
};

// ════════════════════════════════════════════════════════
// BAGIAN 11: CEK FISIK (STOCK OPNAME)
// ════════════════════════════════════════════════════════
function defaultPeriode() { const d = new Date(); return 'Semester ' + (d.getMonth() < 6 ? 1 : 2) + ' ' + d.getFullYear(); }
function loadCekPeriode() {
  S.cek.items = {};
  DB.CekFisik.filter(c => c.Periode === S.cek.periode).forEach(c => { S.cek.items[c.AsetID] = { Ditemukan: c.Ditemukan, Kondisi: c.Kondisi, Catatan: c.Catatan }; });
}
PAGES.cekfisik = function () {
  if (!S.cek) { S.cek = { periode: defaultPeriode(), items: {}, q: '' }; loadCekPeriode(); }
  const per = Array.from(new Set(DB.CekFisik.map(c => c.Periode)));
  container().innerHTML = '<div class="page">' + head('Cek Fisik Aset', 'Pencocokan data dengan kondisi nyata di lapangan') +
    '<div class="card-x"><label class="form-label" for="cekP">Periode cek fisik</label><input class="form-control" id="cekP" list="cekPL" value="' + esc(S.cek.periode) + '" data-chg="cekPeriode" maxlength="80"><datalist id="cekPL">' + per.map(p => '<option value="' + esc(p) + '">').join('') + '</datalist>' +
    '<div class="hint">Ketik periode baru atau pilih periode sebelumnya untuk melanjutkan.</div><div class="btn-row mt-3"><button class="btn btn-soft" type="button" data-act="cekScan"><i class="bi bi-qr-code-scan"></i> Scan QR</button><button class="btn btn-primary" type="button" data-act="cekSave"><i class="bi bi-save"></i> Simpan Hasil</button></div></div>' +
    '<div class="sticky-bar"><div class="chip-row mb-2" id="cekSum"></div><div class="searchbar"><i class="bi bi-search"></i><input class="form-control" type="search" placeholder="Cari aset..." value="' + esc(S.cek.q) + '" data-inp="cekQ" aria-label="Cari aset"></div></div><div class="list-grid" id="cekList"></div></div>';
  renderCekList();
};
function cekRow(a) {
  const it = S.cek.items[a.ID] || {}, cls = it.Ditemukan === 'Y' ? 'y' : it.Ditemukan === 'T' ? 't' : '';
  return '<div class="cek-row ' + cls + '" data-rid="' + esc(a.ID) + '"><div class="d-flex gap-2">' + thumb(a) + '<div style="min-width:0"><div class="it-t">' + esc(a.Nama) + '</div><div class="it-s"><span class="mono">' + esc(a.KodeRegister) + '</span> · ' + esc(a._lok ? a._lok.Nama : '-') + ' · ' + num(a.Jumlah) + ' ' + esc(a.Satuan) + '</div></div></div>' +
    '<div class="yn"><button type="button" class="y ' + (it.Ditemukan === 'Y' ? 'on' : '') + '" data-act="cekSet" data-id="' + esc(a.ID) + '" data-v="Y"><i class="bi bi-check-lg"></i> Ada</button><button type="button" class="t ' + (it.Ditemukan === 'T' ? 'on' : '') + '" data-act="cekSet" data-id="' + esc(a.ID) + '" data-v="T"><i class="bi bi-x-lg"></i> Tidak ada</button></div>' +
    (it.Ditemukan ? '<div class="row g-2">' + (it.Ditemukan === 'Y' ? '<div class="col-12 col-sm-5"><select class="form-select" data-chg="cekKond" data-id="' + esc(a.ID) + '" aria-label="Kondisi">' + optList(KONDISI, it.Kondisi || a.Kondisi) + '</select></div>' : '') +
      '<div class="col-12 ' + (it.Ditemukan === 'Y' ? 'col-sm-7' : '') + '"><input class="form-control" placeholder="Catatan (opsional)" maxlength="200" value="' + esc(it.Catatan || '') + '" data-inp="cekNote" data-id="' + esc(a.ID) + '" aria-label="Catatan"></div></div>' : '') + '</div>';
}
function cekSummary() {
  const act = activeAset(), it = S.cek.items;
  let y = 0, t = 0;
  act.forEach(a => { const v = it[a.ID]; if (v && v.Ditemukan === 'Y') y++; else if (v && v.Ditemukan === 'T') t++; });
  const el = $('#cekSum');
  if (el) el.innerHTML = '<span class="badge-x ok">Ada ' + y + '</span><span class="badge-x bad">Tidak ada ' + t + '</span><span class="badge-x mute">Belum dicek ' + (act.length - y - t) + '</span>';
}
function renderCekList() {
  const q = S.cek.q.trim().toLowerCase(), box = $('#cekList');
  if (!box) return;
  const list = activeAset().filter(a => !q || (a.Nama + ' ' + a.KodeRegister).toLowerCase().indexOf(q) >= 0).sort(byKode);
  box.innerHTML = list.length ? list.slice(0, 100).map(cekRow).join('') + (list.length > 100 ? '<div class="muted small-x">Menampilkan 100 dari ' + list.length + '. Gunakan pencarian.</div>' : '') : emptyBox('bi-clipboard', 'Tidak ada aset.');
  cekSummary();
}
function cekRefreshRow(id) {
  const old = $('[data-rid="' + id + '"]'), a = M.aset[id];
  if (old && a) { const t = document.createElement('div'); t.innerHTML = cekRow(a); old.replaceWith(t.firstChild); }
  cekSummary();
}
CHG.cekPeriode = el => {
  const v = el.value.trim();
  if (!v) { el.value = S.cek.periode; return; }
  S.cek.periode = v; loadCekPeriode(); renderCekList();
};
INP.cekQ = debounce(el => { S.cek.q = el.value; renderCekList(); }, 180);
ACT.cekSet = el => {
  const id = el.dataset.id, v = el.dataset.v, a = M.aset[id], cur = S.cek.items[id];
  if (cur && cur.Ditemukan === v) delete S.cek.items[id];
  else S.cek.items[id] = { Ditemukan: v, Kondisi: (cur && cur.Kondisi) || a.Kondisi, Catatan: (cur && cur.Catatan) || '' };
  cekRefreshRow(id);
};
CHG.cekKond = el => { const it = S.cek.items[el.dataset.id]; if (it) it.Kondisi = el.value; };
INP.cekNote = el => { const it = S.cek.items[el.dataset.id]; if (it) it.Catatan = el.value; };
ACT.cekSave = el => withBtn(el, async () => {
  const items = Object.keys(S.cek.items).map(id => Object.assign({ AsetID: id }, S.cek.items[id])).filter(x => x.Ditemukan);
  if (!items.length) throw new Error('Belum ada aset yang ditandai.');
  const r = await call('apiSaveCekFisik', S.cek.periode, items);
  await refresh(['CekFisik', 'Aset']);
  rerender();
  toast('Tersimpan: ' + r.tersimpan + ' aset' + (r.kondisiDiperbarui ? ', ' + r.kondisiDiperbarui + ' kondisi diperbarui.' : '.'), 'ok');
});
ACT.cekScan = () => {
  let sc = null;
  const h = openSheet({
    title: 'Scan Aset Ditemukan', narrow: true, noFocus: true,
    body: '<div id="qrReader2" style="width:100%;border-radius:16px;overflow:hidden;background:#000;min-height:240px"></div><div class="hint mt-2" id="cekScanMsg">Menyalakan kamera...</div><div class="mt-2 small-x" id="cekScanLast"></div>',
    foot: '<button class="btn btn-primary" type="button" data-act="closeTop">Selesai</button>',
    onClose: () => { if (sc) sc.stop(); renderCekList(); }
  });
  startScan('qrReader2', code => {
    const a = findByKode(code);
    if (!a || a.Status === 'Dihapus') return toast('Kode "' + code + '" tidak dikenal.', 'warn');
    const cur = S.cek.items[a.ID];
    S.cek.items[a.ID] = { Ditemukan: 'Y', Kondisi: (cur && cur.Kondisi) || a.Kondisi, Catatan: (cur && cur.Catatan) || '' };
    const l = $('#cekScanLast', h.el);
    if (l) l.innerHTML = '<i class="bi bi-check-circle-fill" style="color:var(--ok)"></i> <b>' + esc(a.Nama) + '</b> ditandai ada.';
  }).then(s => { if (!h.el.isConnected) { s.stop(); return; } sc = s; const m = $('#cekScanMsg', h.el); if (m) m.textContent = 'Arahkan ke label QR. Aset otomatis ditandai "Ada".'; })
    .catch(e => { const m = $('#cekScanMsg', h.el); if (m) m.innerHTML = '<span style="color:var(--bad)">Kamera tidak dapat dibuka: ' + esc(e && e.message ? e.message : e) + '</span>'; });
};

// ════════════════════════════════════════════════════════
// BAGIAN 12: LAPORAN (PDF & EXCEL) + LABEL QR
// ════════════════════════════════════════════════════════
const FILT = {
  gol: k => '<div class="col-6"><label class="form-label">Golongan</label><select class="form-select" id="rf_' + k + '_gol"><option value="">Semua</option>' + Object.keys(GOL).map(g => '<option value="' + g + '">' + g + ' ' + GOL[g] + '</option>').join('') + '</select></div>',
  lok: k => '<div class="col-6"><label class="form-label">Lokasi</label><select class="form-select" id="rf_' + k + '_lok"><option value="">Semua</option>' + optList(mapOpts(DB.Lokasi, 'ID', 'Nama')) + '</select></div>',
  dari: k => '<div class="col-6"><label class="form-label">Dari tanggal</label><input class="form-control" type="date" id="rf_' + k + '_dari" value="' + today().slice(0, 4) + '-01-01"></div>',
  sampai: k => '<div class="col-6"><label class="form-label">Sampai tanggal</label><input class="form-control" type="date" id="rf_' + k + '_sampai" value="' + today() + '"></div>',
  periode: k => '<div class="col-12"><label class="form-label">Periode cek fisik</label><select class="form-select" id="rf_' + k + '_periode">' + optList(Array.from(new Set(DB.CekFisik.map(c => c.Periode)))) + '</select></div>',
  asof: k => '<div class="col-12"><label class="form-label">Per tanggal</label><input class="form-control" type="date" id="rf_' + k + '_asof" value="' + today() + '"></div>'
};
const REPORTS = [
  { k: 'inventaris', t: 'Buku Inventaris Aset Desa', d: 'Daftar seluruh aset aktif lengkap dengan nilai dan kondisi.', f: ['gol', 'lok'], ic: 'bi-journal-text' },
  { k: 'rekap', t: 'Rekapitulasi per Golongan', d: 'Jumlah, nilai, dan kondisi aset per golongan Permendagri.', f: [], ic: 'bi-table' },
  { k: 'peminjaman', t: 'Laporan Peminjaman', d: 'Rekap peminjaman peralatan dalam rentang tanggal.', f: ['dari', 'sampai'], ic: 'bi-arrow-left-right' },
  { k: 'pemeliharaan', t: 'Laporan Pemeliharaan', d: 'Riwayat servis dan biaya pemeliharaan.', f: ['dari', 'sampai'], ic: 'bi-tools' },
  { k: 'cekfisik', t: 'Laporan Cek Fisik', d: 'Hasil pencocokan aset pada satu periode.', f: ['periode'], ic: 'bi-clipboard-check' },
  { k: 'susut', t: 'Rekap Penyusutan Aset', d: 'Akumulasi penyusutan dan nilai buku (garis lurus).', f: ['asof'], ic: 'bi-graph-down-arrow', needSus: true },
  { k: 'label', t: 'Cetak Label QR (semua hasil filter)', d: 'Mencetak label untuk semua aset sesuai filter, memakai pengaturan kertas dari menu Cetak Label. Untuk memilih aset manual, gunakan menu Cetak Label.', f: ['gol', 'lok'], ic: 'bi-qr-code', pdfOnly: true }
];
PAGES.laporan = function () {
  const list = REPORTS.filter(r => !r.needSus || susOn());
  container().innerHTML = '<div class="page">' + head('Laporan', 'Cetak dan ekspor laporan aset desa (PDF / Excel)') +
    '<div class="list-grid" style="grid-template-columns:repeat(auto-fill,minmax(300px,1fr))">' + list.map(r => '<div class="card-x report-card" style="margin:0"><div class="card-t"><i class="bi ' + r.ic + '"></i> ' + esc(r.t) + '</div><p class="muted small-x">' + esc(r.d) + '</p>' +
      (r.f.length ? '<div class="row g-2 mb-3">' + r.f.map(f => FILT[f](r.k)).join('') + '</div>' : '') +
      '<div class="btn-row"><button class="btn btn-primary" type="button" data-act="repPdf" data-k="' + r.k + '"><i class="bi bi-file-earmark-pdf"></i> PDF</button>' + (r.pdfOnly ? '' : '<button class="btn btn-soft" type="button" data-act="repXls" data-k="' + r.k + '"><i class="bi bi-file-earmark-excel"></i> Excel</button>') + '</div></div>').join('') + '</div>' +
    (susOn() ? '' : '<p class="muted small-x mt-3"><i class="bi bi-info-circle"></i> Laporan penyusutan muncul jika fitur penyusutan diaktifkan di Pengaturan.</p>') + '</div>';
};
const rv = (k, f) => { const el = $('#rf_' + k + '_' + f); return el ? el.value : ''; };
const asOfOf = v => v || today();
const BUILD = {
  inventaris(k) {
    const gol = rv(k, 'gol'), lok = rv(k, 'lok'), on = susOn(), asOf = today();
    const list = activeAset().filter(a => (!gol || (a._kat && a._kat.KodeGolongan === gol)) && (!lok || a.LokasiID === lok)).sort(byKode);
    const head = ['No', 'Kode Register', 'Nama Barang', 'Merk/Tipe', 'Tahun', 'Jml', 'Satuan', 'Nilai Perolehan (Rp)'].concat(on ? ['Akum. Susut (Rp)', 'Nilai Buku (Rp)'] : []).concat(['Kondisi', 'Lokasi', 'Sumber Dana']);
    let tn = 0, ta = 0, tb = 0, tj = 0;
    const body = list.map((a, i) => {
      const s = susut(a, asOf); tn += Number(a.Nilai) || 0; ta += s.akum; tb += s.buku; tj += Number(a.Jumlah) || 0;
      return [i + 1, a.KodeRegister, a.Nama, a.MerkTipe || '-', a.Tahun || '-', Number(a.Jumlah) || 0, a.Satuan, Number(a.Nilai) || 0].concat(on ? [s.akum, s.buku] : []).concat([a.Kondisi, a._lok ? a._lok.Nama : '-', a.SumberDana || '-']);
    });
    const foot = ['', '', 'TOTAL', '', '', tj, '', tn].concat(on ? [ta, tb] : []).concat(['', '', '']);
    const nc = on ? [5, 7, 8, 9] : [5, 7];
    return { title: 'Buku Inventaris Aset Desa', sub: 'Per ' + tglL(today()) + (gol ? ' · Golongan ' + gol + ' ' + GOL[gol] : '') + (lok && M.lok[lok] ? ' · ' + M.lok[lok].Nama : ''), head: head, body: body, foot: foot, num: nc, landscape: true, fs: 7.5, file: 'Buku_Inventaris_Aset' };
  },
  rekap() {
    const on = susOn(), asOf = today(), g = {};
    activeAset().forEach(a => {
      const c = a._kat ? a._kat.KodeGolongan : '??';
      const o = g[c] = g[c] || { reg: 0, unit: 0, nilai: 0, b: 0, rr: 0, rb: 0, buku: 0 };
      const u = Number(a.Jumlah) || 0;
      o.reg++; o.unit += u; o.nilai += Number(a.Nilai) || 0; o.buku += susut(a, asOf).buku;
      if (a.Kondisi === 'Baik') o.b += u; else if (a.Kondisi === 'Rusak Ringan') o.rr += u; else o.rb += u;
    });
    const keys = Object.keys(g).sort();
    const T = { reg: 0, unit: 0, nilai: 0, b: 0, rr: 0, rb: 0, buku: 0 };
    const body = keys.map(c => { const o = g[c]; Object.keys(T).forEach(k => { T[k] += o[k]; }); return [c, GOL[c] || 'Lainnya', o.reg, o.unit, o.nilai].concat(on ? [o.buku] : []).concat([o.b, o.rr, o.rb]); });
    return { title: 'Rekapitulasi Aset per Golongan', sub: 'Per ' + tglL(today()), head: ['Kode', 'Golongan', 'Register', 'Unit', 'Nilai Perolehan (Rp)'].concat(on ? ['Nilai Buku (Rp)'] : []).concat(['Baik', 'Rusak Ringan', 'Rusak Berat']), body: body, foot: ['', 'TOTAL', T.reg, T.unit, T.nilai].concat(on ? [T.buku] : []).concat([T.b, T.rr, T.rb]), num: on ? [2, 3, 4, 5, 6, 7, 8] : [2, 3, 4, 5, 6, 7], file: 'Rekap_Aset_per_Golongan' };
  },
  peminjaman(k) {
    const d = rv(k, 'dari'), s = rv(k, 'sampai');
    const list = DB.Peminjaman.filter(p => (!d || p.TglPinjam >= d) && (!s || p.TglPinjam <= s)).sort((x, y) => String(x.TglPinjam).localeCompare(y.TglPinjam));
    return { title: 'Laporan Peminjaman Peralatan', sub: 'Periode ' + (d ? tglL(d) : '-') + ' s.d. ' + (s ? tglL(s) : '-'), landscape: true,
      head: ['No', 'Tgl Pinjam', 'Peminjam', 'Jenis', 'Instansi', 'Barang', 'Jml', 'Rencana Kembali', 'Tgl Kembali', 'Kondisi Kembali', 'Status'],
      body: list.map((p, i) => { const a = M.aset[p.AsetID]; return [i + 1, tgl(p.TglPinjam), p.Nama, p.JenisPeminjam, p.Instansi || '-', a ? a.Nama : '-', Number(p.Jumlah) || 0, tgl(p.TglRencanaKembali), p.TglKembali ? tgl(p.TglKembali) : '-', p.KondisiKembali || '-', p.Status]; }), num: [6], file: 'Laporan_Peminjaman' };
  },
  pemeliharaan(k) {
    const d = rv(k, 'dari'), s = rv(k, 'sampai');
    const list = DB.Pemeliharaan.filter(p => (!d || p.Tanggal >= d) && (!s || p.Tanggal <= s)).sort((x, y) => String(x.Tanggal).localeCompare(y.Tanggal));
    let tot = 0;
    const body = list.map((p, i) => { const a = M.aset[p.AsetID]; tot += Number(p.Biaya) || 0; return [i + 1, tgl(p.Tanggal), a ? a.KodeRegister : '-', a ? a.Nama : '-', p.Jenis, p.Uraian, Number(p.Biaya) || 0, p.Pelaksana || '-']; });
    return { title: 'Laporan Pemeliharaan Aset', sub: 'Periode ' + (d ? tglL(d) : '-') + ' s.d. ' + (s ? tglL(s) : '-'), landscape: true,
      head: ['No', 'Tanggal', 'Kode', 'Aset', 'Jenis', 'Uraian', 'Biaya (Rp)', 'Pelaksana'], body: body, foot: ['', '', '', '', '', 'TOTAL BIAYA', tot, ''], num: [6], file: 'Laporan_Pemeliharaan' };
  },
  cekfisik(k) {
    const per = rv(k, 'periode');
    if (!per) throw new Error('Belum ada data cek fisik. Lakukan cek fisik terlebih dahulu.');
    const map = {};
    DB.CekFisik.filter(c => c.Periode === per).forEach(c => { map[c.AsetID] = c; });
    const body = activeAset().sort(byKode).map((a, i) => { const c = map[a.ID]; return [i + 1, a.KodeRegister, a.Nama, a._lok ? a._lok.Nama : '-', c ? (c.Ditemukan === 'Y' ? 'Ada' : 'Tidak ada') : 'Belum dicek', c && c.Kondisi ? c.Kondisi : '-', c ? (c.Catatan || '-') : '-', c ? c.Petugas : '-', c ? tgl(c.Tanggal) : '-']; });
    return { title: 'Laporan Cek Fisik Aset', sub: 'Periode: ' + per, landscape: true, head: ['No', 'Kode', 'Nama Aset', 'Lokasi', 'Hasil', 'Kondisi', 'Catatan', 'Petugas', 'Tanggal'], body: body, num: [], file: 'Laporan_Cek_Fisik' };
  },
  susut(k) {
    const asOf = asOfOf(rv(k, 'asof'));
    let t = { n: 0, s: 0, a: 0, b: 0, e: 0 };
    const body = activeAset().filter(a => a._kat && a._kat.Disusutkan === 'Y').sort(byKode).map((a, i) => {
      const s = susut(a, asOf); t.n += Number(a.Nilai) || 0; t.s += s.sisa; t.a += s.akum; t.b += s.buku; t.e += s.beban;
      return [i + 1, a.KodeRegister, a.Nama, tgl(a.TglPerolehan), Number(a.Nilai) || 0, s.masa, s.sisa, s.akum, s.beban, s.buku];
    });
    return { title: 'Rekapitulasi Penyusutan Aset', sub: 'Metode garis lurus · per ' + tglL(asOf), landscape: true, fs: 8,
      head: ['No', 'Kode', 'Nama Aset', 'Tgl Perolehan', 'Nilai Perolehan (Rp)', 'Masa (th)', 'Nilai Sisa (Rp)', 'Akum. Susut (Rp)', 'Beban Th. Berjalan (Rp)', 'Nilai Buku (Rp)'],
      body: body, foot: ['', '', 'TOTAL', '', t.n, '', t.s, t.a, t.e, t.b], num: [4, 6, 7, 8, 9], file: 'Rekap_Penyusutan' };
  }
};
const fmtBody = (def, rows) => rows.map(r => r.map((c, i) => (def.num && def.num.indexOf(i) >= 0 && typeof c === 'number') ? num(c) : c));
function letterhead(doc, W) {
  const c = S.cfg, up = s => String(s || '').toUpperCase();
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
  doc.text('PEMERINTAH KABUPATEN ' + up(c.kabupaten), W / 2, 12, { align: 'center' });
  doc.text('KECAMATAN ' + up(c.kecamatan), W / 2, 17, { align: 'center' });
  doc.setFontSize(14); doc.text('DESA ' + up(c.namaDesa), W / 2, 23, { align: 'center' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5);
  doc.text(String(c.alamatDesa || ''), W / 2, 28, { align: 'center' });
  doc.setLineWidth(0.7); doc.line(12, 31, W - 12, 31); doc.setLineWidth(0.2); doc.line(12, 32, W - 12, 32);
  return 38;
}
function sigBlock(doc, x, y, l1, l2, name) {
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
  doc.text(l1, x, y, { align: 'center' }); doc.text(l2, x, y + 4.5, { align: 'center' });
  const nm = name || '( ........................ )';
  doc.setFont('helvetica', 'bold'); doc.text(nm, x, y + 26, { align: 'center' });
  const w = doc.getTextWidth(nm); doc.line(x - w / 2, y + 27, x + w / 2, y + 27);
}
function signatures(doc, W, y, left, right) {
  const H = doc.internal.pageSize.getHeight();
  if (y + 40 > H - 10) { doc.addPage(); y = 20; }
  sigBlock(doc, W * 0.22, y, left[0], left[1], left[2]);
  sigBlock(doc, W * 0.78, y, right[0], right[1], right[2]);
}
async function makePdf(def) {
  await libPdf();
  const jsPDF = window.jspdf.jsPDF;
  const doc = new jsPDF({ orientation: def.landscape ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  let y = letterhead(doc, W);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(12);
  doc.text(def.title.toUpperCase(), W / 2, y + 2, { align: 'center' }); y += 7;
  if (def.sub) { doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(def.sub, W / 2, y, { align: 'center' }); y += 4; }
  const cs = {};
  (def.num || []).forEach(i => { cs[i] = { halign: 'right' }; });
  doc.autoTable({
    startY: y + 2, head: [def.head], body: fmtBody(def, def.body), foot: def.foot ? [fmtBody(def, [def.foot])[0]] : undefined, showFoot: 'lastPage',
    theme: 'grid', styles: { fontSize: def.fs || 8, cellPadding: 1.5, lineColor: [200, 210, 230], lineWidth: 0.1, overflow: 'linebreak', textColor: [15, 27, 51] },
    headStyles: { fillColor: [37, 99, 235], textColor: 255, halign: 'center' }, footStyles: { fillColor: [234, 241, 255], textColor: [15, 27, 51], fontStyle: 'bold' },
    columnStyles: cs, margin: { left: 12, right: 12, bottom: 16 }
  });
  const fy = (doc.lastAutoTable ? doc.lastAutoTable.finalY : y) + 10;
  const c = S.cfg;
  signatures(doc, W, fy, ['Mengetahui,', 'Kepala Desa ' + (c.namaDesa || ''), c.namaKades], [(c.namaDesa || '') + ', ' + tglL(today()), 'Kaur TU dan Umum', c.namaKaur]);
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(120); doc.text('SIMASET Desa · Halaman ' + i + ' dari ' + n, W - 12, H - 7, { align: 'right' }); }
  return doc;
}
function showPdf(doc, filename) {
  const url = URL.createObjectURL(doc.output('blob'));
  const desk = window.matchMedia('(min-width:768px)').matches;
  openSheet({
    title: filename, wide: true, noFocus: true,
    body: desk ? '<iframe class="preview-frame" src="' + url + '" title="Pratinjau PDF"></iframe>' : '<div class="empty"><i class="bi bi-file-earmark-pdf"></i>PDF siap. Ketuk <b>Unduh</b> untuk menyimpan, lalu buka dengan aplikasi PDF.</div>',
    foot: '<button class="btn btn-line" type="button" data-act="closeTop"><i class="bi bi-x-lg"></i> Tutup</button><a class="btn btn-primary" href="' + url + '" download="' + esc(filename) + '"><i class="bi bi-download"></i> Unduh</a>',
    onClose: () => setTimeout(() => URL.revokeObjectURL(url), 1500)
  });
}
ACT.repPdf = el => withBtn(el, async () => {
  const k = el.dataset.k;
  if (k === 'label') {
    const gol = rv(k, 'gol'), lok = rv(k, 'lok');
    return labelPdf(activeAset().filter(a => (!gol || (a._kat && a._kat.KodeGolongan === gol)) && (!lok || a.LokasiID === lok)).sort(byKode));
  }
  const def = BUILD[k](k);
  if (!def.body.length) throw new Error('Tidak ada data untuk laporan ini.');
  showPdf(await makePdf(def), def.file + '_' + today() + '.pdf');
});
ACT.repXls = el => withBtn(el, async () => {
  const def = BUILD[el.dataset.k](el.dataset.k);
  if (!def.body.length) throw new Error('Tidak ada data untuk laporan ini.');
  await lib('xlsx');
  const c = S.cfg;
  const rows = [['DESA ' + String(c.namaDesa || '').toUpperCase()], [def.title.toUpperCase()], [def.sub || ''], [], def.head].concat(def.body);
  if (def.foot) rows.push(def.foot);
  const ws = window.XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = def.head.map((h, i) => ({ wch: Math.max(String(h).length + 2, 12) }));
  const wb = window.XLSX.utils.book_new();
  window.XLSX.utils.book_append_sheet(wb, ws, 'Laporan');
  window.XLSX.writeFile(wb, def.file + '_' + today() + '.xlsx');
  toast('File Excel diunduh.', 'ok');
});
// ── Cetak label: pengaturan kertas + pilih aset manual ──
const PAPER = { A4: [210, 297], F4: [215, 330], Letter: [215.9, 279.4], A5: [148, 210] };
const mm1 = v => Math.round(v * 10) / 10;
function mkPreset(t, paper, lw, lh, cols, rows) {
  const d = PAPER[paper];
  return { t: t, paper: paper, lw: lw, lh: lh, ml: mm1((d[0] - cols * lw) / 2), mt: mm1((d[1] - rows * lh) / 2), gx: 0, gy: 0 };
}
const LBL_PRESETS = {
  p24: mkPreset('24 label/lembar (3 x 8), 64 x 34 mm', 'A4', 64, 34, 3, 8),
  p21: mkPreset('21 label/lembar (3 x 7), 63,5 x 38,1 mm', 'A4', 63.5, 38.1, 3, 7),
  p40: mkPreset('40 label/lembar (4 x 10), 48,5 x 25,4 mm', 'A4', 48.5, 25.4, 4, 10),
  p65: mkPreset('65 label/lembar (5 x 13), 38,1 x 21,2 mm', 'A4', 38.1, 21.2, 5, 13),
  p12: mkPreset('12 label/lembar (2 x 6), 99,1 x 42,3 mm', 'A4', 99.1, 42.3, 2, 6)
};
const LBL_DEF = { preset: 'p24', paper: 'A4', pw: 210, ph: 297, orient: 'portrait', lw: 64, lh: 34, mt: 12.5, ml: 9, gx: 0, gy: 0,
  qr: 24, layout: 'kiri', font: 8, instansi: '', logo: '', show: { logo: true, instansi: true, nama: true, kode: true, tahun: true, sumber: true, lokasi: false }, border: true, start: 1, copies: 1 };
function lblCfg() {
  if (S.lbl) return S.lbl;
  let c = {};
  try { c = JSON.parse(store.get('simaset_label_v1') || '{}'); } catch (e) { c = {}; }
  S.lbl = Object.assign({}, LBL_DEF, c, { show: Object.assign({}, LBL_DEF.show, c.show || {}) });
  return S.lbl;
}
function lblSave() { store.set('simaset_label_v1', JSON.stringify(S.lbl)); }
function lblGrid(c) {
  const b = c.paper === 'Custom' ? [Number(c.pw) || 210, Number(c.ph) || 297] : PAPER[c.paper] || PAPER.A4;
  const sh = Math.min(b[0], b[1]), lg = Math.max(b[0], b[1]);
  const W = c.orient === 'landscape' ? lg : sh, H = c.orient === 'landscape' ? sh : lg;
  const lw = Number(c.lw) || 0, lh = Number(c.lh) || 0, gx = Number(c.gx) || 0, gy = Number(c.gy) || 0, ml = Number(c.ml) || 0, mt = Number(c.mt) || 0;
  const cols = lw > 0 ? Math.floor((W - 2 * ml + gx + 0.01) / (lw + gx)) : 0;
  const rows = lh > 0 ? Math.floor((H - 2 * mt + gy + 0.01) / (lh + gy)) : 0;
  return { W: W, H: H, cols: Math.max(cols, 0), rows: Math.max(rows, 0), per: Math.max(cols, 0) * Math.max(rows, 0) };
}
function lblInstansi(c) { return String(c.instansi || '').trim() || (S.cfg.namaDesa ? 'Pemerintah Desa ' + S.cfg.namaDesa : 'Pemerintah Desa'); }
function drawLabel(doc, a, x, y, c) {
  const w = Number(c.lw), h = Number(c.lh), pad = Math.min(2, w / 15), fs = Number(c.font) || 8, atas = c.layout === 'atas';
  if (c.border) { doc.setDrawColor(150, 170, 210); doc.setLineWidth(0.2); doc.roundedRect(x, y, w, h, 1.5, 1.5); }
  // ── kepala: logo + nama instansi ──
  const useLogo = !!(c.show.logo && c.logo), useInst = !!c.show.instansi;
  let hh = 0;
  if (useLogo || useInst) {
    const ls = Math.min(8, h * 0.22);
    hh = ls + pad * 1.4;
    let tx0 = x + pad;
    if (useLogo) { try { doc.addImage(c.logo, 'PNG', x + pad, y + pad * 0.7, ls, ls); tx0 += ls + pad * 0.8; } catch (e) { /* logo rusak: lewati */ } }
    if (useInst) {
      const f = Math.max(fs - 1.5, 5);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(f); doc.setTextColor(15, 27, 51);
      const lines = doc.splitTextToSize(lblInstansi(c).toUpperCase(), x + w - pad - tx0).slice(0, 2), lh2 = f * 0.3528 * 1.2;
      let ty = y + pad * 0.7 + (ls - lines.length * lh2) / 2;
      lines.forEach(t => { doc.text(t, tx0, ty, { baseline: 'top' }); ty += lh2; });
    }
    doc.setDrawColor(190, 205, 235); doc.setLineWidth(0.2); doc.line(x + pad, y + hh, x + w - pad, y + hh);
  }
  // ── isi: QR + keterangan ──
  const bx = x, by = y + hh, bw = w, bh = h - hh;
  const qrS = Math.max(6, atas ? Math.min(Number(c.qr), bh * 0.48, bw - 2 * pad) : Math.min(Number(c.qr), bh - 2 * pad, bw * 0.6));
  const q = qrObj(a.KodeRegister), n = q.getModuleCount(), cell = qrS / (n + 2);
  const qx = atas ? bx + (bw - qrS) / 2 : bx + pad, qy = atas ? by + pad * 0.6 : by + (bh - qrS) / 2;
  doc.setFillColor(0, 0, 0);
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) doc.rect(qx + cell + k * cell, qy + cell + r * cell, cell + 0.02, cell + 0.02, 'F');
  const tx = atas ? bx + bw / 2 : qx + qrS + pad, tw = atas ? bw - 2 * pad : bx + bw - pad - (qx + qrS + pad);
  const ty0 = atas ? qy + qrS + pad * 0.4 : by + pad * 0.6, bottom = y + h - pad * 0.5;
  const parts = [];
  if (c.show.nama) parts.push({ t: a.Nama, s: fs + 0.5, b: true, wrap: true });
  if (c.show.kode) parts.push({ t: a.KodeRegister, s: fs, mono: true });
  const meta = [];
  if (c.show.tahun && a.Tahun) meta.push('Tahun ' + a.Tahun);
  if (c.show.sumber && a.SumberDana) meta.push(a.SumberDana);
  if (meta.length) parts.push({ t: meta.join(' | '), s: Math.max(fs - 1, 5), g: true, wrap: true });
  if (c.show.lokasi && a._lok) parts.push({ t: a._lok.Nama, s: Math.max(fs - 1.5, 5), g: true, wrap: true });
  const lines = [];
  parts.forEach(p => {
    doc.setFont(p.mono ? 'courier' : 'helvetica', p.b ? 'bold' : 'normal'); doc.setFontSize(p.s);
    (p.wrap ? doc.splitTextToSize(String(p.t), tw) : [String(p.t)]).slice(0, p.b ? 3 : 2).forEach(t => lines.push({ t: t, b: p.b, m: p.mono, s: p.s, g: p.g, h: p.s * 0.3528 * 1.22 }));
  });
  let total = 0;
  lines.forEach(l => { total += l.h; });
  let ty = atas ? ty0 : Math.max(ty0, by + (bh - Math.min(total, bottom - ty0)) / 2);
  lines.forEach(l => {
    if (ty + l.h > bottom + 0.2) return; // tidak muat: baris berprioritas rendah dibuang
    doc.setFont(l.m ? 'courier' : 'helvetica', l.b ? 'bold' : 'normal'); doc.setFontSize(l.s);
    if (l.g) doc.setTextColor(90, 107, 140); else doc.setTextColor(15, 27, 51);
    doc.text(l.t, tx, ty, { align: atas ? 'center' : 'left', baseline: 'top' });
    ty += l.h;
  });
  doc.setTextColor(0, 0, 0);
}
async function labelPdf(list, opt) {
  opt = opt || {};
  const c = lblCfg(), g = lblGrid(c);
  if (g.per < 1) throw new Error('Ukuran label tidak muat di kertas. Periksa lebar/tinggi label dan margin.');
  if (!opt.test && !list.length) throw new Error('Pilih minimal satu aset.');
  const skip = Math.max(0, (Math.floor(Number(c.start)) || 1) - 1);
  if (!opt.test && skip >= g.per) throw new Error('Posisi mulai (' + (skip + 1) + ') melebihi jumlah label per lembar (' + g.per + ').');
  await lib('qr'); await libPdf();
  const doc = new window.jspdf.jsPDF({ orientation: g.W > g.H ? 'landscape' : 'portrait', unit: 'mm', format: [Math.min(g.W, g.H), Math.max(g.W, g.H)] });
  const items = [], copies = Math.max(1, Math.min(100, Math.floor(Number(c.copies)) || 1));
  if (opt.test) { for (let i = 0; i < g.per; i++) items.push(null); }
  else list.forEach(a => { for (let i = 0; i < copies; i++) items.push(a); });
  let slot = opt.test ? 0 : skip;
  items.forEach(a => {
    if (slot >= g.per) { doc.addPage(); slot = 0; }
    const x = Number(c.ml) + (slot % g.cols) * (Number(c.lw) + Number(c.gx)), y = Number(c.mt) + Math.floor(slot / g.cols) * (Number(c.lh) + Number(c.gy));
    if (a) drawLabel(doc, a, x, y, c);
    else {
      doc.setDrawColor(37, 99, 235); doc.setLineWidth(0.2); doc.setLineDashPattern([1, 1], 0);
      doc.rect(x, y, Number(c.lw), Number(c.lh)); doc.setLineDashPattern([], 0);
      doc.setFontSize(7); doc.setTextColor(120); doc.text(String(slot + 1), x + 1.5, y + 3.5); doc.setTextColor(0);
    }
    slot++;
  });
  showPdf(doc, (opt.test ? 'Uji_Kertas_Label_' : 'Label_QR_Aset_') + today() + '.pdf');
}
ACT.labelOne = el => withBtn(el, async () => { const a = M.aset[el.dataset.id]; if (a) await labelPdf([a]); });

async function buktiPinjam(id) {
  const p = DB.Peminjaman.find(x => x.ID === id), a = p && M.aset[p.AsetID];
  if (!p) return;
  await libPdf();
  const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), W = 210;
  let y = letterhead(doc, W);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text('BUKTI PEMINJAMAN BARANG', W / 2, y + 3, { align: 'center' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text('No. ' + String(p.ID).slice(0, 8).toUpperCase(), W / 2, y + 9, { align: 'center' });
  const rows = [['Nama peminjam', p.Nama], ['Jenis peminjam', p.JenisPeminjam], ['No. HP', p.NoHP || '-'], ['RT/RW / Instansi', p.Instansi || '-'], ['Barang', a ? a.Nama + ' (' + a.KodeRegister + ')' : '-'], ['Jumlah', num(p.Jumlah) + ' ' + (a ? a.Satuan : '')],
    ['Tanggal pinjam', tglL(p.TglPinjam)], ['Rencana kembali', tglL(p.TglRencanaKembali)], ['Keperluan', p.Keperluan || '-'], ['Status', p.Status + (p.TglKembali ? ' (kembali ' + tglL(p.TglKembali) + ', kondisi ' + p.KondisiKembali + ')' : '')]];
  doc.autoTable({ startY: y + 14, body: rows, theme: 'plain', styles: { fontSize: 10, cellPadding: 2 }, columnStyles: { 0: { cellWidth: 48, fontStyle: 'bold' } }, margin: { left: 20, right: 20 } });
  let fy = doc.lastAutoTable.finalY + 6;
  doc.setFontSize(9); doc.setFont('helvetica', 'normal');
  const t = ['Ketentuan:', '1. Barang dipakai sesuai keperluan dan dijaga dengan baik.', '2. Barang dikembalikan tepat waktu dalam kondisi seperti saat dipinjam.', '3. Kerusakan atau kehilangan menjadi tanggung jawab peminjam.'];
  t.forEach((l, i) => { doc.text(l, 20, fy + i * 5); });
  signatures(doc, W, fy + 26, ['', 'Peminjam', p.Nama], [(S.cfg.namaDesa || '') + ', ' + tglL(p.TglPinjam), 'Petugas (Kaur TU dan Umum)', p.Petugas || S.cfg.namaKaur]);
  showPdf(doc, 'Bukti_Peminjaman_' + String(p.Nama).replace(/\W+/g, '_') + '.pdf');
}
ACT.pjBukti = el => withBtn(el, () => buktiPinjam(el.dataset.id));

// ════════════════════════════════════════════════════════
// BAGIAN 12b: HALAMAN CETAK LABEL
// ════════════════════════════════════════════════════════
UI.lbl = { q: '', kat: '', lok: '', n: 60, sel: {} };
function lblFiltered() {
  const u = UI.lbl, q = u.q.trim().toLowerCase();
  return activeAset().filter(a => (!u.kat || a.KategoriID === u.kat) && (!u.lok || a.LokasiID === u.lok) &&
    (!q || (a.Nama + ' ' + a.KodeRegister + ' ' + a.MerkTipe).toLowerCase().indexOf(q) >= 0)).sort(byKode);
}
function lblNum(k, label, attrs) {
  const c = lblCfg();
  return '<div class="col-6 col-sm-3"><label class="form-label small-x" for="lb_' + k + '">' + label + '</label><input class="form-control" id="lb_' + k + '" type="number" inputmode="decimal" ' + (attrs || 'step="0.1" min="0"') + ' data-inp="lblSet" data-k="' + k + '" value="' + esc(c[k]) + '"></div>';
}
function lblSel(k, label, opts, cls) {
  const c = lblCfg();
  return '<div class="' + (cls || 'col-6 col-sm-3') + '"><label class="form-label small-x" for="lb_' + k + '">' + label + '</label><select class="form-select" id="lb_' + k + '" data-chg="lblSelect" data-k="' + k + '">' + optList(opts, c[k]) + '</select></div>';
}
PAGES.label = function () {
  const c = lblCfg(), u = UI.lbl;
  const chk = (k, l) => '<label class="switch-row" style="min-height:46px"><span>' + l + '</span><input type="checkbox" class="sw" data-chg="lblCheck" data-k="' + k + '"' + ((k === 'border' ? c.border : c.show[k]) ? ' checked' : '') + '></label>';
  container().innerHTML = '<div class="page">' + head('Cetak Label QR', 'Pilih aset secara manual, atur ukuran kertas label, lalu cetak') +
    '<div class="sticky-bar"><div class="card-x" style="padding:10px 12px"><div class="d-flex align-items-center gap-2 flex-wrap"><div id="lblInfoSel" class="grow" style="flex:1;min-width:150px"></div>' +
    '<button class="btn btn-primary" type="button" data-act="lblPrint"><i class="bi bi-printer"></i> Cetak PDF</button></div></div></div>' +
    '<div class="card-x"><div class="card-t"><i class="bi bi-check2-square"></i> 1. Pilih aset</div>' +
    '<div class="toolbar" style="margin-bottom:8px"><div class="searchbar"><i class="bi bi-search"></i><input class="form-control" type="search" placeholder="Cari nama, kode, atau merk..." value="' + esc(u.q) + '" data-inp="lblQ" aria-label="Cari aset"></div>' +
    '<div class="filters" style="grid-template-columns:repeat(2,1fr)"><select class="form-select" data-chg="lblF" data-k="kat" aria-label="Kategori"><option value="">Semua kategori</option>' + optList(mapOpts(DB.Kategori.slice().sort((a, b) => (a.KodeGolongan + a.KodeSub).localeCompare(b.KodeGolongan + b.KodeSub)), 'ID', k => k.KodeGolongan + '.' + k.KodeSub + ' ' + k.Nama), u.kat) + '</select>' +
    '<select class="form-select" data-chg="lblF" data-k="lok" aria-label="Lokasi"><option value="">Semua lokasi</option>' + optList(mapOpts(DB.Lokasi, 'ID', 'Nama'), u.lok) + '</select></div></div>' +
    '<div class="btn-row mb-3"><button class="btn btn-soft btn-sm-x" type="button" data-act="lblAll"><i class="bi bi-check-all"></i> Pilih semua hasil</button><button class="btn btn-line btn-sm-x" type="button" data-act="lblNone"><i class="bi bi-x-circle"></i> Kosongkan pilihan</button></div>' +
    '<div id="lblList"></div></div>' +
    '<div class="card-x"><div class="card-t"><i class="bi bi-file-earmark-ruled"></i> 2. Pengaturan kertas label</div><div class="row g-3">' +
    lblSel('preset', 'Ukuran bawaan', Object.keys(LBL_PRESETS).map(k => ({ v: k, l: LBL_PRESETS[k].t })).concat([{ v: 'custom', l: 'Kustom (isi sendiri)' }]), 'col-12') +
    lblSel('paper', 'Kertas', ['A4', 'F4', 'Letter', 'A5', 'Custom']) + lblSel('orient', 'Arah', [{ v: 'portrait', l: 'Tegak' }, { v: 'landscape', l: 'Mendatar' }]) +
    (c.paper === 'Custom' ? lblNum('pw', 'Lebar kertas (mm)') + lblNum('ph', 'Tinggi kertas (mm)') : '') +
    lblNum('lw', 'Lebar label (mm)') + lblNum('lh', 'Tinggi label (mm)') + lblNum('ml', 'Margin kiri (mm)') + lblNum('mt', 'Margin atas (mm)') +
    lblNum('gx', 'Jarak antar kolom (mm)') + lblNum('gy', 'Jarak antar baris (mm)') + lblNum('qr', 'Ukuran QR (mm)') + lblNum('font', 'Ukuran huruf (pt)', 'step="0.5" min="4" max="20"') +
    lblSel('layout', 'Tata letak', [{ v: 'kiri', l: 'QR kiri, teks kanan' }, { v: 'atas', l: 'QR atas, teks bawah' }], 'col-12 col-sm-6') +
    lblNum('start', 'Mulai dari label ke-', 'step="1" min="1"') + lblNum('copies', 'Salinan per aset', 'step="1" min="1" max="100"') +
    '</div><div id="lblInfo" class="mt-3"></div>' +
    '<div class="label mt-3 form-label">Isi label</div><div class="row g-2">' +
    '<div class="col-12 col-sm-6">' + chk('logo', 'Logo') + '</div><div class="col-12 col-sm-6">' + chk('instansi', 'Nama instansi') + '</div><div class="col-12 col-sm-6">' + chk('nama', 'Nama barang') + '</div>' +
    '<div class="col-12 col-sm-6">' + chk('kode', 'Kode barang') + '</div><div class="col-12 col-sm-6">' + chk('tahun', 'Tahun perolehan') + '</div><div class="col-12 col-sm-6">' + chk('sumber', 'Sumber dana') + '</div>' +
    '<div class="col-12 col-sm-6">' + chk('lokasi', 'Lokasi') + '</div><div class="col-12 col-sm-6">' + chk('border', 'Garis tepi label') + '</div></div>' +
    '<div class="row g-3 mt-1"><div class="col-12"><label class="form-label small-x" for="lb_instansi">Nama instansi di label</label><input class="form-control" id="lb_instansi" type="text" maxlength="80" placeholder="' + esc(lblInstansi({})) + '" data-inp="lblText" data-k="instansi" value="' + esc(c.instansi) + '"><div class="hint">Kosongkan untuk memakai "Pemerintah Desa ..." dari Pengaturan.</div></div>' +
    '<div class="col-12"><label class="form-label small-x" for="lb_logo">Logo</label><div class="d-flex align-items-center gap-2 flex-wrap">' + (c.logo ? '<img src="' + c.logo + '" alt="Logo" style="width:48px;height:48px;object-fit:contain;border:1px solid var(--line);border-radius:8px;background:#fff"><button class="btn btn-line btn-sm-x" type="button" data-act="lblLogoDel"><i class="bi bi-trash"></i> Hapus logo</button>' : '') + '<input class="form-control" id="lb_logo" type="file" accept="image/png,image/jpeg" data-chg="lblLogo" style="max-width:300px"></div><div class="hint">Pilih gambar PNG atau JPG, sebaiknya persegi. Logo tersimpan di perangkat ini; di HP lain perlu dipilih lagi.</div></div></div>' +
    '<div class="btn-row mt-3"><button class="btn btn-soft" type="button" data-act="lblTest"><i class="bi bi-grid-3x3"></i> Cetak halaman uji</button><button class="btn btn-line" type="button" data-act="lblReset"><i class="bi bi-arrow-counterclockwise"></i> Atur ulang</button></div>' +
    '<div class="hint mt-2">Halaman uji mencetak kotak kosong bernomor. Cetak di kertas biasa lalu tumpuk di atas lembar stiker (arahkan ke cahaya) untuk memastikan posisinya pas. Cetak dengan skala <b>100% / Actual size</b>, bukan "Fit to page".</div></div></div>';
  renderLblList(); updateLblInfo();
};
function renderLblList() {
  const box = $('#lblList'), list = lblFiltered(), n = UI.lbl.n;
  if (!box) return;
  box.innerHTML = list.length ? '<div class="small-x muted mb-2">' + num(list.length) + ' aset</div><div class="list-grid">' + list.slice(0, n).map(a =>
    '<label class="item lbl-row"><input type="checkbox" data-chg="lblPick" data-id="' + esc(a.ID) + '"' + (UI.lbl.sel[a.ID] ? ' checked' : '') + ' aria-label="Pilih ' + esc(a.Nama) + '">' + thumb(a) +
    '<div class="grow"><div class="it-t">' + esc(a.Nama) + '</div><div class="it-s"><span class="mono">' + esc(a.KodeRegister) + '</span> - ' + esc(a._lok ? a._lok.Nama : '-') + '</div></div></label>').join('') + '</div>' +
    (list.length > n ? '<div class="more-row"><button class="btn btn-line" type="button" data-act="lblMore">Tampilkan lebih banyak (' + (list.length - n) + ')</button></div>' : '') : emptyBox('bi-inboxes', 'Tidak ada aset yang cocok.');
}
function updateLblInfo() {
  const c = lblCfg(), g = lblGrid(c), ids = Object.keys(UI.lbl.sel).filter(id => UI.lbl.sel[id] && M.aset[id] && M.aset[id].Status !== 'Dihapus');
  const copies = Math.max(1, Math.floor(Number(c.copies)) || 1), total = ids.length * copies, skip = Math.max(0, (Math.floor(Number(c.start)) || 1) - 1);
  const pages = g.per ? Math.ceil((skip + total) / g.per) : 0;
  const a = $('#lblInfoSel'), b = $('#lblInfo');
  if (a) a.innerHTML = '<b>' + ids.length + '</b> aset dipilih' + (total ? ' <span class="muted small-x">- ' + total + ' label, ' + pages + ' lembar</span>' : '');
  if (b) b.innerHTML = g.per > 0 ? '<div class="badge-x info" style="white-space:normal"><i class="bi bi-info-circle"></i> Muat ' + g.cols + ' kolom x ' + g.rows + ' baris = ' + g.per + ' label per lembar (kertas ' + mm1(g.W) + ' x ' + mm1(g.H) + ' mm)</div>'
    : '<div class="badge-x bad" style="white-space:normal"><i class="bi bi-exclamation-triangle"></i> Label tidak muat di kertas. Perkecil ukuran label atau margin.</div>';
}
INP.lblQ = debounce(el => { UI.lbl.q = el.value; UI.lbl.n = 60; renderLblList(); }, 180);
CHG.lblF = el => { UI.lbl[el.dataset.k] = el.value; UI.lbl.n = 60; renderLblList(); };
CHG.lblPick = el => { if (el.checked) UI.lbl.sel[el.dataset.id] = true; else delete UI.lbl.sel[el.dataset.id]; updateLblInfo(); };
ACT.lblMore = () => { UI.lbl.n += 60; renderLblList(); };
ACT.lblAll = () => { lblFiltered().forEach(a => { UI.lbl.sel[a.ID] = true; }); renderLblList(); updateLblInfo(); };
ACT.lblNone = () => { UI.lbl.sel = {}; renderLblList(); updateLblInfo(); };
function lblSetCustom() { const c = lblCfg(); c.preset = 'custom'; const s = $('#lb_preset'); if (s) s.value = 'custom'; }
INP.lblSet = el => {
  const c = lblCfg(), k = el.dataset.k, v = Number(el.value);
  if (el.value === '' || isNaN(v)) return;
  c[k] = v;
  if (['lw', 'lh', 'ml', 'mt', 'gx', 'gy', 'pw', 'ph'].indexOf(k) >= 0) lblSetCustom();
  lblSave(); updateLblInfo();
};
CHG.lblSelect = el => {
  const c = lblCfg(), k = el.dataset.k;
  if (k === 'preset') {
    if (el.value !== 'custom') { const p = LBL_PRESETS[el.value]; Object.assign(c, { preset: el.value, paper: p.paper, lw: p.lw, lh: p.lh, ml: p.ml, mt: p.mt, gx: p.gx, gy: p.gy, orient: 'portrait' }); }
    else c.preset = 'custom';
    lblSave(); PAGES.label(); return;
  }
  c[k] = el.value;
  if (k === 'paper' || k === 'orient') lblSetCustom();
  lblSave();
  if (k === 'paper') { PAGES.label(); return; }
  updateLblInfo();
};
INP.lblText = el => { const c = lblCfg(); c[el.dataset.k] = el.value; lblSave(); };
CHG.lblLogo = el => {
  const f = el.files && el.files[0];
  if (!f) return;
  if (f.size > 4 * 1024 * 1024) { toast('Ukuran gambar maksimal 4 MB.', 'bad'); el.value = ''; return; }
  const rd = new FileReader();
  rd.onload = () => {
    const img = new Image();
    img.onload = () => {
      const m = 200, r = Math.min(1, m / Math.max(img.width, img.height)), cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(img.width * r)); cv.height = Math.max(1, Math.round(img.height * r));
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      const c = lblCfg(); c.logo = cv.toDataURL('image/png'); c.show.logo = true; lblSave(); PAGES.label(); toast('Logo disimpan.', 'ok');
    };
    img.onerror = () => toast('Gambar tidak dapat dibaca.', 'bad');
    img.src = rd.result;
  };
  rd.readAsDataURL(f);
};
ACT.lblLogoDel = () => { const c = lblCfg(); c.logo = ''; lblSave(); PAGES.label(); };
CHG.lblCheck = el => { const c = lblCfg(); if (el.dataset.k === 'border') c.border = el.checked; else c.show[el.dataset.k] = el.checked; lblSave(); };
ACT.lblPrint = el => withBtn(el, async () => {
  const list = Object.keys(UI.lbl.sel).map(id => M.aset[id]).filter(a => a && a.Status !== 'Dihapus').sort(byKode);
  await labelPdf(list);
});
ACT.lblTest = el => withBtn(el, () => labelPdf([], { test: true }));
ACT.lblReset = () => { S.lbl = null; store.set('simaset_label_v1', '{}'); PAGES.label(); toast('Pengaturan label dikembalikan ke bawaan.', 'ok'); };

// ════════════════════════════════════════════════════════
// BAGIAN 13: MASTER DATA
// ════════════════════════════════════════════════════════
const MASTER = [
  { k: 'Kategori', t: 'Kategori', ic: 'bi-diagram-3', list: () => DB.Kategori.slice().sort((a, b) => (a.KodeGolongan + a.KodeSub).localeCompare(b.KodeGolongan + b.KodeSub)),
    title: r => r.KodeGolongan + '.' + r.KodeSub + ' ' + r.Nama, sub: r => (GOL[r.KodeGolongan] || '') + (r.Disusutkan === 'Y' ? ' · susut ' + r.MasaManfaat + ' th, sisa ' + r.NilaiSisaPersen + '%' : ' · tidak disusutkan'),
    fields: () => [
      { n: 'KodeGolongan', l: 'Golongan', t: 'select', req: true, col: 6, o: Object.keys(GOL).map(g => ({ v: g, l: g + ' ' + GOL[g] })) },
      { n: 'KodeSub', l: 'Kode sub-kelompok (2 digit)', req: true, col: 6, pat: '\\d{2}', maxlen: 2, inputmode: 'numeric', ph: '05' },
      { n: 'Nama', l: 'Nama kategori', req: true },
      { n: 'MasaManfaat', l: 'Masa manfaat (tahun)', t: 'number', min: 0, max: 100, step: 1, col: 6, hint: 'Dipakai bila penyusutan aktif.' },
      { n: 'NilaiSisaPersen', l: 'Nilai sisa (%)', t: 'number', min: 0, max: 100, step: 1, col: 6 },
      { n: 'Disusutkan', l: 'Disusutkan', t: 'switch', hint: 'Matikan untuk tanah atau aset yang tidak disusutkan.' }] },
  { k: 'Lokasi', t: 'Lokasi', ic: 'bi-geo-alt', list: () => DB.Lokasi, title: r => r.Nama, sub: r => r.Keterangan || '', fields: () => [{ n: 'Nama', l: 'Nama lokasi / ruangan', req: true }, { n: 'Keterangan', l: 'Keterangan' }] },
  { k: 'SumberDana', t: 'Sumber Dana', ic: 'bi-wallet2', list: () => DB.SumberDana, title: r => r.Nama, sub: () => '', fields: () => [{ n: 'Nama', l: 'Nama sumber dana', req: true }] },
  { k: 'Satuan', t: 'Satuan', ic: 'bi-123', list: () => DB.Satuan, title: r => r.Nama, sub: () => '', fields: () => [{ n: 'Nama', l: 'Nama satuan', req: true }] },
  { k: 'PenanggungJawab', t: 'Penanggung Jawab', ic: 'bi-person-badge', list: () => DB.PenanggungJawab, title: r => r.Nama, sub: r => (r.Jabatan || '') + (r.NoHP ? ' · ' + r.NoHP : ''),
    fields: () => [{ n: 'Nama', l: 'Nama', req: true }, { n: 'Jabatan', l: 'Jabatan' }, { n: 'NoHP', l: 'No. HP', t: 'tel', inputmode: 'tel' }] }
];
PAGES.master = function () {
  const cur = MASTER.find(m => m.k === UI.master.tab) || MASTER[0], list = cur.list();
  container().innerHTML = '<div class="page">' + head('Master Data', 'Data referensi yang dipakai pada form aset') +
    '<div class="toolbar"><div class="seg">' + MASTER.map(m => '<button type="button" class="' + (cur.k === m.k ? 'on' : '') + '" data-act="msTab" data-k="' + m.k + '"><i class="bi ' + m.ic + '"></i> ' + m.t + '</button>').join('') + '</div></div>' +
    (list.length ? '<div class="list-grid">' + list.map(r => '<div class="item" style="cursor:default"><span class="thumb"><i class="bi ' + cur.ic + '"></i></span><div class="grow"><div class="it-t">' + esc(cur.title(r)) + '</div><div class="it-s">' + esc(cur.sub(r)) + '</div>' +
      '<div class="it-r"><button class="btn btn-line btn-sm-x" type="button" data-act="msEdit" data-id="' + esc(r.ID) + '"><i class="bi bi-pencil"></i> Ubah</button><button class="btn btn-danger-soft btn-sm-x" type="button" data-act="msDel" data-id="' + esc(r.ID) + '"><i class="bi bi-trash"></i></button></div></div></div>').join('') + '</div>' : emptyBox('bi-inbox', 'Belum ada data.')) +
    '</div><button class="fab" type="button" data-act="msNew"><i class="bi bi-plus-lg"></i> Tambah ' + esc(cur.t) + '</button>';
};
ACT.msTab = el => { UI.master.tab = el.dataset.k; PAGES.master(); };
function openMasterForm(rec) {
  const cur = MASTER.find(m => m.k === UI.master.tab);
  formSheet({
    title: (rec ? 'Ubah ' : 'Tambah ') + cur.t, fields: cur.fields(), values: rec || (cur.k === 'Kategori' ? { Disusutkan: 'Y', MasaManfaat: 5, NilaiSisaPersen: 0 } : {}),
    onSubmit: async (form, r) => {
      if (rec) r.ID = rec.ID;
      await call('apiSave', cur.k, r);
      await refresh([cur.k]);
      closeAllSheets(); rerender();
      toast('Data tersimpan.', 'ok');
    }
  });
}
ACT.msNew = () => openMasterForm(null);
ACT.msEdit = el => { const cur = MASTER.find(m => m.k === UI.master.tab); openMasterForm(cur.list().find(r => r.ID === el.dataset.id)); };
ACT.msDel = async el => {
  const cur = MASTER.find(m => m.k === UI.master.tab);
  if (!await confirmBox({ title: 'Hapus data?', text: 'Data master ini akan dihapus. Data yang masih dipakai aset tidak dapat dihapus.', danger: true, ok: 'Hapus' })) return;
  try { await call('apiDelete', cur.k, el.dataset.id); await refresh([cur.k]); rerender(); toast('Data dihapus.', 'ok'); } catch (e) { toast(e.message, 'bad'); }
};

// ════════════════════════════════════════════════════════
// BAGIAN 14: PENGATURAN
// ════════════════════════════════════════════════════════
PAGES.pengaturan = function () {
  const c = S.cfg, sa = isSA(), u = S.user;
  const idF = [['appName', 'Nama aplikasi'], ['namaDesa', 'Nama desa'], ['kecamatan', 'Kecamatan'], ['kabupaten', 'Kabupaten'], ['alamatDesa', 'Alamat kantor desa'], ['namaKades', 'Nama Kepala Desa'], ['namaKaur', 'Nama Kaur TU dan Umum'], ['logoUrl', 'URL logo (opsional)']];
  container().innerHTML = '<div class="page">' + head('Pengaturan') +
    '<div class="card-x"><div class="card-t"><i class="bi bi-person-circle"></i> Akun Saya</div><div class="kv">' + kv('Nama', esc(u.nama)) + kv('Username', esc(u.username)) + kv('Peran', esc(u.role)) + '</div>' +
    '<div class="btn-row mt-3"><button class="btn btn-soft" type="button" data-act="pwChange"><i class="bi bi-key"></i> Ganti Password</button><button class="btn btn-line" type="button" data-act="theme"><i class="bi bi-moon-stars"></i> Mode terang/gelap</button></div></div>' +
    (sa ? '<div class="card-x"><div class="card-t"><i class="bi bi-graph-down-arrow"></i> Penyusutan Aset</div><label class="switch-row"><span><b>Aktifkan penyusutan (garis lurus)</b><small>Menampilkan nilai buku, akumulasi penyusutan, dan laporan penyusutan. Dapat dimatikan kapan saja tanpa menghapus data.</small></span><input type="checkbox" class="sw" data-chg="susut"' + (susOn() ? ' checked' : '') + '></label></div>' +
      '<div class="card-x"><div class="card-t"><i class="bi bi-building"></i> Identitas Desa</div><form data-form="cfg" autocomplete="off"><div class="row g-3">' + idF.map(f => fld({ n: f.n, l: f[1], t: f.n === 'logoUrl' ? 'url' : 'text', maxlen: 300, hint: f.n === 'logoUrl' ? 'Tautan gambar langsung (https://...). Dipakai di menu samping.' : '' }, c[f.n])).join('') + '</div><button class="btn btn-primary mt-3" type="submit"><i class="bi bi-save"></i> Simpan Identitas</button></form></div>' +
      '<div class="card-x"><div class="card-t"><i class="bi bi-people"></i> Pengguna</div><div id="userList"></div><button class="btn btn-soft mt-3" type="button" data-act="userNew"><i class="bi bi-person-plus"></i> Tambah Pengguna</button></div>' : '') +
    '<div class="card-x"><div class="card-t"><i class="bi bi-info-circle"></i> Tentang</div><p class="muted small-x mb-0">SIMASET Desa v1.0 · Data tersimpan di Google Sheets, foto dan dokumen di Google Drive milik pengelola aplikasi.</p></div></div>';
  if (sa) renderUsers();
};
FORMS.cfg = (f, e) => withBtn(e.submitter || $('button[type=submit]', f), async () => {
  S.cfg = await call('apiSetConfig', readForm(f));
  renderNav();
  toast('Identitas desa disimpan.', 'ok');
});
CHG.susut = async el => {
  try { S.cfg = await call('apiSetConfig', { penyusutanAktif: el.checked ? 'Y' : 'N' }); toast('Penyusutan ' + (el.checked ? 'diaktifkan.' : 'dinonaktifkan.'), 'ok'); }
  catch (e) { el.checked = !el.checked; toast(e.message, 'bad'); }
};
function renderUsers() {
  const box = $('#userList');
  if (!box) return;
  box.innerHTML = '<div class="list-grid">' + DB.Users.map(u => '<div class="item" style="cursor:default"><span class="avatar">' + esc((u.Nama || '?').charAt(0).toUpperCase()) + '</span><div class="grow"><div class="it-t">' + esc(u.Nama) + '</div><div class="it-s">@' + esc(u.Username) + '</div><div class="it-r"><span class="badge-x info">' + esc(u.Role) + '</span>' + (u.Aktif === 'N' ? '<span class="badge-x mute">Nonaktif</span>' : '') +
    '<button class="btn btn-line btn-sm-x" type="button" data-act="userEdit" data-id="' + esc(u.ID) + '"><i class="bi bi-pencil"></i></button><button class="btn btn-danger-soft btn-sm-x" type="button" data-act="userDel" data-id="' + esc(u.ID) + '"><i class="bi bi-trash"></i></button></div></div></div>').join('') + '</div>';
}
function openUserForm(rec) {
  formSheet({
    title: rec ? 'Ubah Pengguna' : 'Tambah Pengguna', values: rec || { Role: 'Admin', Aktif: 'Y' },
    fields: [
      { n: 'Nama', l: 'Nama lengkap', req: true },
      { n: 'Username', l: 'Username', req: true, pat: '[A-Za-z0-9._\\-]{3,30}', ac: 'off', hint: '3-30 karakter: huruf, angka, titik, minus, garis bawah.' },
      { n: 'Role', l: 'Peran', t: 'select', req: true, o: [{ v: 'SuperAdmin', l: 'SuperAdmin (semua akses)' }, { v: 'Admin', l: 'Admin (Kaur TU dan Umum)' }, { v: 'Pimpinan', l: 'Pimpinan (hanya melihat)' }] },
      { n: 'Password', l: rec ? 'Password baru (kosongkan jika tidak diganti)' : 'Password awal', t: 'password', req: !rec, ac: 'new-password', hint: 'Minimal 6 karakter.' },
      { n: 'Aktif', l: 'Akun aktif', t: 'switch' }
    ],
    onSubmit: async (form, r) => {
      if (rec) r.ID = rec.ID;
      await call('apiSave', 'Users', r);
      await refresh(['Users']);
      closeAllSheets(); rerender();
      toast('Pengguna tersimpan.', 'ok');
    }
  });
}
ACT.userNew = () => openUserForm(null);
ACT.userEdit = el => openUserForm(DB.Users.find(u => u.ID === el.dataset.id));
ACT.userDel = async el => {
  if (!await confirmBox({ title: 'Hapus pengguna?', text: 'Akun ini akan dihapus permanen.', danger: true, ok: 'Hapus' })) return;
  try { await call('apiDelete', 'Users', el.dataset.id); await refresh(['Users']); renderUsers(); toast('Pengguna dihapus.', 'ok'); } catch (e) { toast(e.message, 'bad'); }
};
ACT.pwChange = () => formSheet({
  title: 'Ganti Password', narrow: true, submit: 'Ganti Password',
  fields: [{ n: 'lama', l: 'Password lama', t: 'password', req: true, ac: 'current-password' }, { n: 'baru', l: 'Password baru', t: 'password', req: true, ac: 'new-password', hint: 'Minimal 6 karakter.' }, { n: 'ulang', l: 'Ulangi password baru', t: 'password', req: true, ac: 'new-password' }],
  onSubmit: async (form, r) => {
    if (r.baru !== r.ulang) throw new Error('Konfirmasi password tidak sama.');
    await call('apiChangePassword', r.lama, r.baru);
    closeAllSheets();
    toast('Password berhasil diganti.', 'ok');
  }
});

// ════════════════════════════════════════════════════════
// BAGIAN 15: BOOT (instan dari cache perangkat, lalu segarkan di latar)
// ════════════════════════════════════════════════════════
function hideBoot() { const b = $('#boot'); if (b) { b.classList.add('off'); setTimeout(() => b.remove(), 400); } }
function setupNotice() {
  document.body.classList.remove('authed');
  container().innerHTML = '<div class="login-wrap"><div class="login-card"><div class="logo-mark" aria-hidden="true"><i class="bi bi-gear"></i></div>' +
    '<h2 class="text-center mb-2" style="font-size:1.25rem">Backend belum disambungkan</h2><p class="muted small-x mb-0">Buka file <b>js/config.js</b>, isi <b>GAS_URL</b> dengan URL Web App (berakhiran <span class="mono">/exec</span>) dari Google Apps Script, lalu simpan dan unggah ulang ke GitHub.</p></div></div>';
}
(async function boot() {
  applyTheme(document.documentElement.getAttribute('data-theme') || 'light');
  if (!gasReady()) { setupNotice(); hideBoot(); return; }
  warmUp();
  const tok = sess.get('simaset_tok');
  if (!tok) { showLogin(); hideBoot(); return; }
  S.token = tok;
  const c = readCache();
  if (c) {
    // Instan: tampilkan dari cache perangkat, lalu cek perubahan di server
    applyBoot(c);
    document.body.classList.add('authed');
    go('dashboard');
    hideBoot();
    try { if (await loadAll() && S.token) rerender(); }
    catch (e) { if (e.network && S.token) toast('Menampilkan data tersimpan. Belum bisa menyegarkan: ' + e.message, 'warn'); }
    return;
  }
  try { await loadAll(); document.body.classList.add('authed'); go('dashboard'); }
  catch (e) {
    S.token = null; sess.del('simaset_tok'); showLogin();
    if (e && e.code !== 'AUTH') toast(e.message, 'bad');
  }
  hideBoot();
})();

})();
