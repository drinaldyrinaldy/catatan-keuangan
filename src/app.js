import { parseTransaction, learnCategory } from './parser.js';
import { receiptToSentence } from './receipt.js';
import { ACCOUNTS, INCOME_CATEGORIES, EXPENSE_CATEGORIES } from './data.js';
import {
  load, save, newId, monthKey, balances, monthSummary, budgetStatus, exportJson, importJson,
} from './store.js';

const APP_VERSION = '1.12 (18 Des 2026)';
let state = load();
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const ui = {
  tab: 'home',
  month: monthKey(today()),
  draft: emptyDraft(),
  filters: { account: '', category: '' },
  showBalance: false, // saldo utama disembunyikan setiap kali aplikasi dibuka
};

function emptyDraft() {
  return { text: '', parsed: null, fields: null, touched: new Set() };
}

// ---------- util ----------
const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rp = (n) => (n < 0 ? '-' : '') + 'Rp' + Math.abs(Math.round(n || 0)).toLocaleString('id-ID');
const accName = (id) => state.accounts.find((a) => a.id === id)?.name ?? '?';
const allCats = () => [...state.incomeCategories, ...state.expenseCategories];
const catName = (id) => allCats().find((c) => c.id === id)?.name ?? '-';
const THEMES = {
  navy: { name: 'Navy & Emas', top: '#0b1d4f', swatch: 'linear-gradient(135deg,#0b1d4f,#1e3a8a 70%,#fbbf24)', chart: ['#1e3a8a', '#f59e0b', '#3b82f6', '#e11d48', '#94a3b8'] },
  noir: { name: 'Gelap & Oranye', top: '#0c0c0f', swatch: 'linear-gradient(135deg,#17171c 50%,#ff7a1a)', chart: ['#ff7a1a', '#38bdf8', '#fbbf24', '#fb7185', '#a3a3b0'] },
  ocean: { name: 'Biru Laut', top: '#075985', swatch: 'linear-gradient(135deg,#075985,#0ea5e9)', chart: ['#0369a1', '#f59e0b', '#0ea5e9', '#e11d48', '#6366f1'] },
  sunset: { name: 'Sunset Coral', top: '#c2410c', swatch: 'linear-gradient(135deg,#f97316,#be123c)', chart: ['#e2552d', '#2563eb', '#f59e0b', '#be123c', '#9333ea'] },
};
const theme = () => THEMES[state.theme] ?? THEMES.noir;
const catIcon = (id) => allCats().find((c) => c.id === id)?.icon
  ?? [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES].find((c) => c.id === id)?.icon ?? '📦';

function hashColor(str) {
  let h = 0;
  for (const ch of str) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return `hsl(${h} 55% 42%)`;
}

// Logo akun: lencana warna khas bank, ditimpa logo asli (favicon situsnya) kalau berhasil dimuat.
function accLogo(acc, size = 36) {
  const logo = acc.logo ?? ACCOUNTS.find((a) => a.id === acc.id)?.logo
    ?? { bg: hashColor(acc.name), fg: '#fff', text: acc.name.slice(0, 2).toUpperCase() };
  const img = logo.domain
    ? `<img src="https://www.google.com/s2/favicons?domain=${logo.domain}&sz=128" alt="" loading="lazy" onload="this.naturalWidth<32?this.remove():this.parentNode.classList.add('has-img')" onerror="this.remove()">`
    : '';
  const fs = logo.text.length > 2 ? size * 0.3 : size * 0.4;
  return `<span class="logo" style="width:${size}px;height:${size}px;background:${logo.bg};color:${logo.fg};font-size:${fs}px">${esc(logo.text)}${img}</span>`;
}

const monthLabel = (m) => new Date(`${m}-01T00:00:00`).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
const dayLabel = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });

function persist() { save(state); }

function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove('show'), 2200);
}

function shiftMonth(m, delta) {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(y, mo - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function accountOptions(selected, placeholder = '— pilih akun —') {
  return `<option value="">${placeholder}</option>` + state.accounts
    .map((a) => `<option value="${a.id}" ${a.id === selected ? 'selected' : ''}>${esc(a.name)}</option>`).join('');
}

function categoryOptions(type, selected) {
  const cats = type === 'income' ? state.incomeCategories : state.expenseCategories;
  return cats.map((c) => `<option value="${c.id}" ${c.id === selected ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
}

function txLine(t) {
  const sign = t.type === 'income' ? '+' : t.type === 'expense' ? '-' : '';
  const title = t.type === 'transfer' ? `Transfer ${accName(t.fromAccountId)} → ${accName(t.toAccountId)}` : catName(t.categoryId);
  const sub = t.type === 'transfer' ? esc(t.note) : `${esc(accName(t.accountId))} · ${esc(t.note)}`;
  const icon = t.type === 'transfer' ? '⇄' : catIcon(t.categoryId);
  return `<li data-id="${t.id}">
    <span class="tx-icon ${t.type}">${icon}</span>
    <div class="tx-main"><div>${esc(title)}</div><small>${sub}</small></div>
    <div class="tx-amount ${t.type}">${sign}${rp(t.amount)}</div>
  </li>`;
}

function validate(f) {
  const errors = [];
  if (!f.amount || f.amount <= 0) errors.push('Nominal belum terbaca. Tulis misalnya "20rb" atau isi di bawah.');
  if (f.type === 'transfer') {
    if (!f.fromAccountId || !f.toAccountId) errors.push('Cantumkan akun asal dan tujuan, misalnya "dari BNI ke BCA".');
    else if (f.fromAccountId === f.toAccountId) errors.push('Akun asal dan tujuan tidak boleh sama.');
  } else if (!f.accountId) {
    errors.push('Cantumkan akun dulu: tulis di kalimat (misalnya "dari BCA") atau pilih di atas.');
  }
  return errors;
}

function budgetWarning(f, ignoreId) {
  if (f.type !== 'expense' || !f.categoryId) return null;
  const limit = state.budgets[f.categoryId];
  if (!limit) return null;
  const m = monthKey(f.date);
  const spent = state.transactions
    .filter((t) => t.id !== ignoreId && t.type === 'expense' && t.categoryId === f.categoryId && monthKey(t.date) === m)
    .reduce((s, t) => s + t.amount, 0);
  const after = spent + (f.amount || 0);
  const st = budgetStatus(after, limit);
  if (st.level === 'ok') return null;
  const name = catName(f.categoryId);
  return st.level === 'over'
    ? `Budget ${name} bulan ini lewat ${rp(after - limit)} (terpakai ${rp(after)} dari ${rp(limit)}).`
    : `Budget ${name} sudah terpakai ${Math.round(st.pct * 100)}% (sisa ${rp(limit - after)}).`;
}

// ---------- beranda ----------
function donut(income, expense) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const total = income + expense;
  const incLen = total ? (income / total) * c : 0;
  const gap = total && income && expense ? 3 : 0;
  const ring = total
    ? `<circle r="${r}" cx="70" cy="70" fill="none" stroke="var(--income)" stroke-width="18"
         stroke-dasharray="${Math.max(incLen - gap, 0)} ${c}" transform="rotate(-90 70 70)"/>
       <circle r="${r}" cx="70" cy="70" fill="none" stroke="var(--expense)" stroke-width="18"
         stroke-dasharray="${Math.max(c - incLen - gap, 0)} ${c}" stroke-dashoffset="${-incLen}" transform="rotate(-90 70 70)"/>`
    : '';
  const used = income ? Math.round((expense / income) * 100) : null;
  return `<svg viewBox="0 0 140 140" class="donut" role="img" aria-label="Pemasukan ${rp(income)}, pengeluaran ${rp(expense)}">
    <circle r="${r}" cx="70" cy="70" fill="none" stroke="var(--line)" stroke-width="18"/>
    ${ring}
    <text x="70" y="64" text-anchor="middle" class="donut-small">${total ? 'Terpakai' : 'Belum ada'}</text>
    <text x="70" y="84" text-anchor="middle" class="donut-big">${total ? (used === null ? '—' : `${used}%`) : 'data'}</text>
  </svg>`;
}

function renderHome() {
  const bal = balances(state);
  const sum = monthSummary(state, ui.month);
  const total = Object.values(bal).reduce((a, b) => a + b, 0);
  const recent = [...state.transactions].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt).slice(0, 6);
  const topCats = Object.entries(sum.byCategory).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const maxCat = topCats[0]?.[1] ?? 1;

  return `
  <section class="hero" data-action="toggle-balance" role="button" aria-label="${ui.showBalance ? 'Sembunyikan' : 'Tampilkan'} saldo">
    <small>Total saldo <span class="eye">${ui.showBalance ? '🙈 sembunyikan' : '👁 ketuk untuk lihat'}</span></small>
    <div class="hero-amount">${ui.showBalance ? rp(total) : 'Rp •••••••'}</div>
    <div class="hero-sub">${state.accounts.length} akun · ${esc(monthLabel(ui.month))}</div>
  </section>

  ${state.setupDone ? '' : `<div class="card"><div class="alert warn">Isi saldo awal tiap akun dulu biar saldonya akurat.</div>
    <p class="actions" style="margin:10px 0 0"><button class="btn" data-goto="settings">Isi saldo awal</button>
    <button class="btn ghost" data-action="skip-setup">Nanti saja</button></p></div>`}

  <section class="card composer">
    <div class="composer-row">
      <textarea id="input" rows="2" placeholder='Contoh: beli makan di solaria 20rb dari BCA' enterkeyhint="done">${esc(ui.draft.text)}</textarea>
      <button type="button" class="cam-btn" data-action="scan-menu" aria-label="Scan struk" title="Scan struk"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.5-2h6l1.5 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="13" r="3.5"/></svg></button>
    </div>
    <div class="scan-menu" ${ui.scanMenu ? '' : 'hidden'}>
      <label><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.5-2h6l1.5 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="13" r="3.5"/></svg>Foto struk<input type="file" class="scan-file" accept="image/*" capture="environment" hidden></label>
      <label><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><circle cx="9" cy="9.5" r="1.5"/><path d="m20 15-4.5-4.5L6 20"/></svg>Ambil dari galeri / screenshot<input type="file" class="scan-file" accept="image/*" hidden></label>
    </div>
    <p class="hint" id="scan-status">Ketik pemasukan, pengeluaran atau transfer dalam satu kalimat, lalu Enter. Atau ketuk ikon kamera untuk scan struk atau screenshot pesanan online.</p>
    <div id="preview"></div>
  </section>

  <section class="card">
    <h2>Pemasukan vs pengeluaran</h2>
    <div class="donut-wrap">
      ${donut(sum.income, sum.expense)}
      <div class="legend">
        <div><i style="background:var(--income)"></i><span>Pemasukan</span><b class="income">${rp(sum.income)}</b></div>
        <div><i style="background:var(--expense)"></i><span>Pengeluaran</span><b class="expense">${rp(sum.expense)}</b></div>
        <div class="legend-net"><span>Selisih</span><b class="${sum.net >= 0 ? 'income' : 'expense'}">${sum.net > 0 ? '+' : ''}${rp(sum.net)}</b></div>
      </div>
    </div>
  </section>

  <section class="card">
    <h2>5 pengeluaran terbanyak</h2>
    ${topCats.length ? topCats.map(([id, v], i) => `<div class="top-row">
        <span class="tx-icon">${catIcon(id)}</span>
        <div class="top-body">
          <div class="top"><span>${esc(catName(id))}</span><b>${rp(v)}</b></div>
          <div class="bar"><i style="width:${(v / maxCat) * 100}%;background:${theme().chart[i]}"></i></div>
          <small>${Math.round((v / sum.expense) * 100)}% dari total pengeluaran</small>
        </div>
      </div>`).join('') : '<p class="empty">Belum ada pengeluaran bulan ini.</p>'}
  </section>

  <section class="card">
    <h2>Akun</h2>
    <div class="accounts">
      ${state.accounts.map((a) => `<div class="account">${accLogo(a)}<div><small>${esc(a.name)}</small><b class="${bal[a.id] < 0 ? 'expense' : ''}">${rp(bal[a.id])}</b></div></div>`).join('')}
    </div>
  </section>

  <section class="card">
    <h2>Terakhir dicatat</h2>
    ${recent.length ? `<ul class="tx-list">${recent.map(txLine).join('')}</ul>` : '<p class="empty">Belum ada transaksi.</p>'}
  </section>`;
}

function updateDraft(text) {
  const d = ui.draft;
  d.text = text;
  if (!text.trim()) {
    d.parsed = null;
    d.fields = null;
    d.touched = new Set();
    return;
  }
  d.parsed = parseTransaction(text, {
    accounts: state.accounts,
    incomeCategories: state.incomeCategories,
    expenseCategories: state.expenseCategories,
    learned: state.learned,
  });
  const next = { ...d.parsed };
  for (const k of d.touched) next[k] = d.fields[k];
  if (d.touched.has('type') && next.type !== d.parsed.type && next.type !== 'transfer' && !d.touched.has('categoryId')) {
    next.categoryId = next.type === 'income' ? 'pemasukan-lain' : 'lain-lain';
  }
  d.fields = next;
}

function renderPreview() {
  const box = $('#preview');
  if (!box) return;
  const f = ui.draft.fields;
  if (!f) { box.innerHTML = ''; return; }
  const errors = validate(f);
  const warn = budgetWarning(f);
  const miss = (cond) => (cond ? 'missing' : '');
  box.innerHTML = `<div class="preview">
    <div class="type-switch">
      ${[['expense', 'Pengeluaran'], ['income', 'Pemasukan'], ['transfer', 'Transfer']]
        .map(([t, l]) => `<button type="button" data-type="${t}" class="${f.type === t ? 'on' : ''}">${l}</button>`).join('')}
    </div>
    <div class="row ${miss(!f.amount)}"><label>Nominal</label><input type="number" inputmode="numeric" data-field="amount" value="${f.amount ?? ''}" placeholder="0"></div>
    ${f.type === 'transfer' ? `
      <div class="row ${miss(!f.fromAccountId)}"><label>Dari</label><select data-field="fromAccountId">${accountOptions(f.fromAccountId)}</select></div>
      <div class="row ${miss(!f.toAccountId)}"><label>Ke</label><select data-field="toAccountId">${accountOptions(f.toAccountId)}</select></div>
    ` : `
      <div class="row ${miss(!f.accountId)}"><label>Akun</label><select data-field="accountId">${accountOptions(f.accountId)}</select></div>
      <div class="row"><label>Kategori</label><select data-field="categoryId">${categoryOptions(f.type, f.categoryId)}</select></div>
    `}
    <div class="row"><label>Tanggal</label><input type="date" data-field="date" value="${f.date}"></div>
    ${errors.map((e) => `<div class="alert error">${esc(e)}</div>`).join('')}
    ${warn ? `<div class="alert warn">${esc(warn)}</div>` : ''}
    <button class="btn block" id="save-btn" ${errors.length ? 'disabled' : ''}>Simpan</button>
  </div>`;
}

function saveDraft() {
  const d = ui.draft;
  const f = d.fields;
  if (!f || validate(f).length) return;
  const tx = {
    id: newId(),
    type: f.type,
    amount: Number(f.amount),
    accountId: f.type === 'transfer' ? null : f.accountId,
    fromAccountId: f.type === 'transfer' ? f.fromAccountId : null,
    toAccountId: f.type === 'transfer' ? f.toAccountId : null,
    categoryId: f.type === 'transfer' ? null : f.categoryId,
    date: f.date,
    note: d.text.trim(),
    createdAt: Date.now(),
  };
  if (tx.type !== 'transfer' && d.touched.has('categoryId') && tx.categoryId !== d.parsed.categoryId) {
    state.learned = learnCategory(state.learned, d.text, tx.type, tx.categoryId, { accounts: state.accounts });
  }
  state.transactions.push(tx);
  persist();
  ui.draft = emptyDraft();
  toast(`Tersimpan: ${tx.type === 'transfer' ? 'Transfer' : catName(tx.categoryId)} ${rp(tx.amount)}`);
  render();
  $('#input')?.focus();
}

let scanning = false;
async function handleScan(file) {
  if (scanning) return;
  scanning = true;
  const status = () => $('#scan-status');
  const label = { 'loading tesseract core': 'Memuat pembaca struk', 'loading language traineddata': 'Memuat data bahasa', 'initializing api': 'Menyiapkan', 'recognizing text': 'Membaca struk' };
  document.querySelector('.cam-btn')?.classList.add('busy');
  try {
    const { scanReceipt } = await import('./scan.js');
    const r = await scanReceipt(file, (m) => {
      const el = status();
      if (el) el.textContent = `${label[m.status] ?? 'Memproses'}… ${Math.round((m.progress ?? 0) * 100)}%`;
    });
    const sentence = receiptToSentence(r);
    const p = parseTransaction(sentence, {
      accounts: state.accounts, incomeCategories: state.incomeCategories,
      expenseCategories: state.expenseCategories, learned: state.learned,
    });
    const guessed = p.type === 'expense' ? p.categoryId : 'lain-lain';
    openTxForm({ ...p, type: 'expense', categoryId: guessed, accountId: p.accountId ?? p.fromAccountId, date: r.date ?? p.date, note: r.merchant ? `Struk ${r.merchant}` : 'Struk belanja' }, {
      title: r.total ? 'Konfirmasi struk' : 'Total tidak terbaca, isi manual',
      photo: URL.createObjectURL(file),
      saveLabel: 'Simpan ke catatan',
      onSave(clean) {
        if (clean.categoryId !== guessed) {
          state.learned = learnCategory(state.learned, sentence, clean.type, clean.categoryId, { accounts: state.accounts });
        }
        state.transactions.push({ ...clean, id: newId(), createdAt: Date.now() });
        persist();
        toast(`Tersimpan: ${catName(clean.categoryId)} ${rp(clean.amount)}`);
        render();
      },
    });
  } catch (err) {
    toast(err.message || 'Gagal membaca struk');
  } finally {
    scanning = false;
    if (ui.tab === 'home') render();
  }
}

// ---------- riwayat ----------
function renderHistory() {
  const { account, category } = ui.filters;
  const list = state.transactions
    .filter((t) => monthKey(t.date) === ui.month)
    .filter((t) => !account || [t.accountId, t.fromAccountId, t.toAccountId].includes(account))
    .filter((t) => !category || (category === '_transfer' ? t.type === 'transfer' : t.categoryId === category))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  const byDay = {};
  for (const t of list) (byDay[t.date] ??= []).push(t);
  return `<div class="filters">
      <select id="filter-account">${accountOptions(account, 'Semua akun')}</select>
      <select id="filter-category"><option value="">Semua kategori</option>
        <option value="_transfer" ${category === '_transfer' ? 'selected' : ''}>Transfer</option>
        ${allCats().map((c) => `<option value="${c.id}" ${c.id === category ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
      </select>
    </div>
    <section class="card">
      ${list.length ? Object.entries(byDay).map(([day, txs]) => `<div class="day-label">${esc(dayLabel(day))}</div>
        <ul class="tx-list">${txs.map(txLine).join('')}</ul>`).join('') : '<p class="empty">Tidak ada transaksi di bulan ini.</p>'}
    </section>`;
}

// Dialog isian transaksi, dipakai untuk ubah transaksi dan konfirmasi hasil scan struk.
function openTxForm(initial, { title, photo, saveLabel = 'Simpan', onSave, onDelete }) {
  const dlg = $('#edit-dialog');
  const f = { ...initial };
  const draw = () => {
    const errors = validate(f);
    const warn = budgetWarning(f, initial.id);
    dlg.innerHTML = `<h3>${esc(title)}</h3>
      ${photo ? `<img class="receipt-thumb" src="${photo}" alt="Foto struk">` : ''}
      <div class="preview">
        <div class="type-switch">
          ${[['expense', 'Pengeluaran'], ['income', 'Pemasukan'], ['transfer', 'Transfer']]
            .map(([ty, l]) => `<button type="button" data-type="${ty}" class="${f.type === ty ? 'on' : ''}">${l}</button>`).join('')}
        </div>
        <div class="row ${!f.amount ? 'missing' : ''}"><label>Nominal</label><input type="number" inputmode="numeric" data-field="amount" value="${f.amount ?? ''}" placeholder="0"></div>
        ${f.type === 'transfer' ? `
          <div class="row ${!f.fromAccountId ? 'missing' : ''}"><label>Dari</label><select data-field="fromAccountId">${accountOptions(f.fromAccountId)}</select></div>
          <div class="row ${!f.toAccountId ? 'missing' : ''}"><label>Ke</label><select data-field="toAccountId">${accountOptions(f.toAccountId)}</select></div>` : `
          <div class="row ${!f.accountId ? 'missing' : ''}"><label>Akun</label><select data-field="accountId">${accountOptions(f.accountId)}</select></div>
          <div class="row"><label>Kategori</label><select data-field="categoryId">${categoryOptions(f.type, f.categoryId)}</select></div>`}
        <div class="row"><label>Tanggal</label><input type="date" data-field="date" value="${f.date}"></div>
        <div class="row"><label>Catatan</label><input type="text" data-field="note" value="${esc(f.note)}"></div>
        ${errors.map((e) => `<div class="alert error">${esc(e.replace('tulis di kalimat (misalnya "dari BCA") atau pilih di atas', 'pilih di atas'))}</div>`).join('')}
        ${warn ? `<div class="alert warn">${esc(warn)}</div>` : ''}
        <div class="actions">
          <button class="btn" data-act="save" ${errors.length ? 'disabled' : ''}>${esc(saveLabel)}</button>
          <button class="btn ghost" data-act="cancel">Batal</button>
          ${onDelete ? '<button class="btn danger" data-act="delete" style="margin-left:auto">Hapus</button>' : ''}
        </div>
      </div>`;
  };
  draw();
  dlg.onclick = (e) => {
    const typeBtn = e.target.closest('[data-type]');
    if (typeBtn) {
      const ty = typeBtn.dataset.type;
      if (ty !== f.type) {
        if (ty === 'transfer') { f.fromAccountId = f.fromAccountId ?? f.accountId; }
        else {
          f.accountId = f.accountId ?? f.fromAccountId;
          const cats = ty === 'income' ? state.incomeCategories : state.expenseCategories;
          if (!cats.some((c) => c.id === f.categoryId)) f.categoryId = ty === 'income' ? 'pemasukan-lain' : 'lain-lain';
        }
        f.type = ty;
        draw();
      }
      return;
    }
    const btn = e.target.closest('[data-act]');
    const act = btn?.dataset.act;
    if (act === 'cancel') dlg.close();
    if (act === 'save' && !validate(f).length) {
      const clean = { ...f, amount: Number(f.amount) };
      if (clean.type === 'transfer') { clean.accountId = null; clean.categoryId = null; }
      else { clean.fromAccountId = null; clean.toAccountId = null; }
      dlg.close();
      onSave(clean);
    }
    if (act === 'delete') {
      if (btn.dataset.confirm) { dlg.close(); onDelete(); }
      else { btn.dataset.confirm = '1'; btn.textContent = 'Yakin hapus?'; }
    }
  };
  dlg.onchange = (e) => {
    const el = e.target.closest('[data-field]');
    if (!el) return;
    f[el.dataset.field] = el.dataset.field === 'amount' ? Number(el.value) : el.value || null;
    draw();
  };
  dlg.onclose = () => { if (photo) URL.revokeObjectURL(photo); };
  dlg.showModal();
}

function openEdit(id) {
  const t = state.transactions.find((x) => x.id === id);
  if (!t) return;
  openTxForm(t, {
    title: 'Ubah transaksi',
    onSave(clean) {
      if (clean.type !== 'transfer' && clean.categoryId !== t.categoryId) {
        state.learned = learnCategory(state.learned, clean.note, clean.type, clean.categoryId, { accounts: state.accounts });
      }
      Object.assign(t, clean);
      persist();
      toast('Perubahan disimpan');
      render();
    },
    onDelete() {
      state.transactions = state.transactions.filter((x) => x.id !== id);
      persist();
      toast('Transaksi dihapus');
      render();
    },
  });
}

// ---------- budget ----------
function renderBudget() {
  const sum = monthSummary(state, ui.month);
  const cats = state.expenseCategories;
  const totalLimit = cats.reduce((s, c) => s + (Number(state.budgets[c.id]) || 0), 0);
  const totalSpent = cats.reduce((s, c) => s + (state.budgets[c.id] ? sum.byCategory[c.id] ?? 0 : 0), 0);
  const tot = budgetStatus(totalSpent, totalLimit);
  return `<section class="card">
      <h2>Total budget ${esc(monthLabel(ui.month))}</h2>
      ${totalLimit ? `<div class="budget-row"><div class="top"><span>${rp(totalSpent)} dari ${rp(totalLimit)}</span><small>sisa ${rp(totalLimit - totalSpent)}</small></div>
        <div class="bar"><i class="${tot.level}" style="width:${Math.min(tot.pct, 1) * 100}%"></i></div></div>`
        : '<p class="hint">Isi budget per kategori di bawah. Budget berlaku tiap bulan sampai diubah.</p>'}
    </section>
    <section class="card">
      <h2>Per kategori</h2>
      ${cats.map((c) => {
        const spent = sum.byCategory[c.id] ?? 0;
        const limit = Number(state.budgets[c.id]) || 0;
        const st = budgetStatus(spent, limit);
        return `<div class="budget-row">
          <div class="top"><span>${esc(c.name)}<br><small>${rp(spent)}${limit ? ` dari ${rp(limit)}` : ' (belum ada budget)'}</small></span>
            <input class="budget-input" type="number" inputmode="numeric" placeholder="Budget" data-budget="${c.id}" value="${limit || ''}"></div>
          ${limit ? `<div class="bar"><i class="${st.level}" style="width:${Math.min(st.pct, 1) * 100}%"></i></div>` : ''}
        </div>`;
      }).join('')}
    </section>`;
}

// ---------- pengaturan ----------
function renderSettings() {
  return `<section class="card">
      <h2>Tema</h2>
      <div class="themes">
        ${Object.entries(THEMES).map(([id, t]) => `<button class="theme-opt ${(state.theme ?? 'noir') === id ? 'on' : ''}" data-theme-pick="${id}">
          <i style="background:${t.swatch}"></i>${esc(t.name)}</button>`).join('')}
      </div>
    </section>
    <section class="card">
      <h2>Saldo awal</h2>
      <p class="hint" style="margin-top:0">Saldo tiap akun sebelum mulai mencatat.</p>
      <div class="form">
        ${state.accounts.map((a) => `<div class="row"><span>${esc(a.name)}</span>
          <input type="number" inputmode="numeric" data-initial="${a.id}" value="${a.initial || ''}" placeholder="0"></div>`).join('')}
        <button class="btn" data-action="save-initial">Simpan saldo awal</button>
      </div>
    </section>
    <section class="card">
      <h2>Tambah akun</h2>
      <div class="form">
        <input id="new-acc-name" placeholder="Nama akun, misalnya OVO">
        <select id="new-acc-kind"><option value="bank">Bank</option><option value="ewallet">E-wallet</option><option value="cash">Tunai</option></select>
        <button class="btn" data-action="add-account">Tambah</button>
      </div>
    </section>
    <section class="card">
      <h2>Backup</h2>
      <p class="hint" style="margin-top:0">Data hanya tersimpan di HP ini. Backup rutin supaya aman kalau ganti HP atau data browser terhapus.</p>
      <div class="actions">
        <button class="btn" data-action="export">Unduh backup</button>
        <label class="btn ghost">Pulihkan dari file<input type="file" id="import-file" accept="application/json,.json" hidden></label>
      </div>
    </section>
    <section class="card">
      <h2>Versi aplikasi</h2>
      <p class="hint" style="margin-top:0">${APP_VERSION} · tutup lalu buka lagi aplikasinya untuk mengambil versi terbaru.</p>
    </section>
    <section class="card">
      <h2>Hapus semua data</h2>
      <button class="btn danger" data-action="reset">Hapus semua data</button>
    </section>`;
}

// ---------- render & events ----------
function render() {
  document.documentElement.dataset.theme = state.theme ?? 'noir';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme().top);
  $('#month-label').textContent = monthLabel(ui.month);
  document.querySelectorAll('.tabbar button').forEach((b) => b.classList.toggle('active', b.dataset.tab === ui.tab));
  const views = { home: renderHome, history: renderHistory, budget: renderBudget, settings: renderSettings };
  $('#view').innerHTML = views[ui.tab]();
  if (ui.tab === 'home') renderPreview();
}

function goto(tab) {
  ui.tab = tab;
  render();
  window.scrollTo(0, 0);
}

document.querySelector('.tabbar').addEventListener('click', (e) => {
  const b = e.target.closest('[data-tab]');
  if (b) goto(b.dataset.tab);
});
$('#prev-month').onclick = () => { ui.month = shiftMonth(ui.month, -1); render(); };
$('#next-month').onclick = () => { ui.month = shiftMonth(ui.month, 1); render(); };

const view = $('#view');

view.addEventListener('input', (e) => {
  if (e.target.id === 'input') {
    updateDraft(e.target.value);
    renderPreview();
  }
});

view.addEventListener('keydown', (e) => {
  if (e.target.id === 'input' && e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    saveDraft();
  }
});

view.addEventListener('change', async (e) => {
  const el = e.target;
  if (el.closest('#preview') && el.dataset.field) {
    const d = ui.draft;
    d.fields[el.dataset.field] = el.dataset.field === 'amount' ? Number(el.value) : el.value || null;
    d.touched.add(el.dataset.field);
    renderPreview();
  } else if (el.id === 'filter-account') { ui.filters.account = el.value; render(); }
  else if (el.id === 'filter-category') { ui.filters.category = el.value; render(); }
  else if (el.dataset.budget) {
    const v = Number(el.value);
    if (v > 0) state.budgets[el.dataset.budget] = v; else delete state.budgets[el.dataset.budget];
    persist();
    render();
  } else if (el.classList.contains('scan-file') && el.files[0]) {
    ui.scanMenu = false;
    $('.scan-menu')?.setAttribute('hidden', '');
    handleScan(el.files[0]);
    el.value = '';
  } else if (el.id === 'import-file' && el.files[0]) {
    try {
      state = importJson(await el.files[0].text());
      persist();
      toast('Data berhasil dipulihkan');
      render();
    } catch (err) {
      toast(err.message || 'Gagal membaca file');
    }
  }
});

view.addEventListener('click', (e) => {
  const typeBtn = e.target.closest('#preview [data-type]');
  if (typeBtn) {
    const d = ui.draft;
    d.fields.type = typeBtn.dataset.type;
    d.touched.add('type');
    if (d.fields.type !== 'transfer') {
      d.fields.accountId = d.fields.accountId ?? d.fields.fromAccountId ?? d.fields.toAccountId;
      const cats = d.fields.type === 'income' ? state.incomeCategories : state.expenseCategories;
      if (!cats.some((c) => c.id === d.fields.categoryId)) d.fields.categoryId = d.fields.type === 'income' ? 'pemasukan-lain' : 'lain-lain';
    } else {
      d.fields.fromAccountId = d.fields.fromAccountId ?? d.fields.accountId;
    }
    renderPreview();
    return;
  }
  if (e.target.closest('#save-btn')) { saveDraft(); return; }
  const li = e.target.closest('.tx-list li');
  if (li) { openEdit(li.dataset.id); return; }
  const pick = e.target.closest('[data-theme-pick]');
  if (pick) { state.theme = pick.dataset.themePick; persist(); render(); return; }
  const go = e.target.closest('[data-goto]');
  if (go) { goto(go.dataset.goto); return; }

  const action = e.target.closest('[data-action]');
  if (!action) return;
  switch (action.dataset.action) {
    case 'scan-menu':
      ui.scanMenu = !ui.scanMenu;
      $('.scan-menu')?.toggleAttribute('hidden', !ui.scanMenu);
      break;
    case 'toggle-balance':
      ui.showBalance = !ui.showBalance; render(); break;
    case 'skip-setup':
      state.setupDone = true; persist(); render(); break;
    case 'save-initial':
      document.querySelectorAll('[data-initial]').forEach((inp) => {
        const a = state.accounts.find((x) => x.id === inp.dataset.initial);
        if (a) a.initial = Number(inp.value) || 0;
      });
      state.setupDone = true; persist(); toast('Saldo awal disimpan'); render(); break;
    case 'add-account': {
      const name = $('#new-acc-name').value.trim();
      if (!name) { toast('Isi nama akun dulu'); break; }
      const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      if (state.accounts.some((a) => a.id === id)) { toast('Akun itu sudah ada'); break; }
      state.accounts.push({ id, name, kind: $('#new-acc-kind').value, aliases: [name.toLowerCase()], initial: 0 });
      persist(); toast(`Akun ${name} ditambahkan`); render(); break;
    }
    case 'export': {
      const blob = new Blob([exportJson(state)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `catatan-keuangan-${today()}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
      break;
    }
    case 'reset':
      if (action.dataset.confirm) {
        localStorage.clear();
        state = load();
        ui.draft = emptyDraft();
        toast('Semua data dihapus');
        render();
      } else {
        action.dataset.confirm = '1';
        action.textContent = 'Tekan sekali lagi untuk menghapus';
      }
      break;
    default:
  }
});

render();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
