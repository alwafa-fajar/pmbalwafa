/* rapat.js — Catatan Rapat Pekanan (PRD F6) */
'use strict';
(function () {
  const st = { q: '', dari: '', sampai: '', page: 1, per: 5, edit: null, buka: {} };
  const KATEGORI = ['Rapat Evaluasi', 'Koordinasi', 'Publikasi', 'Kick-off', 'Keuangan', 'Lainnya'];
  const list = () => App.data.rapat || [];
  const bolehUbah = c => isAdmin() || c.dibuat_oleh === App.user.username;
  const nama = u => { const x = ((App.data.meta || {}).users || []).find(v => v.username === u); return x ? x.nama : u; };

  registerPage('rapat', {
    title: 'Catatan Rapat', deps: ['rapat'],
    template: () => '<div data-r="head"></div><div class="stat-row" data-r="stats"></div><div class="filter-card" data-r="filter"></div>' +
      '<div class="grid g-half"><div><div class="row-between mb16"><div class="section-title" style="margin:0">Daftar Pertemuan <span class="badge b-peach plain" data-r="jml"></span></div><span class="small muted">Urutkan: terbaru</span></div><div data-r="list"></div></div>' +
      '<div class="desk-only"><div class="card card-pad sticky" data-r="form"></div></div></div><button class="btn btn-primary fab" data-act="baru">' + ic('notebook-pen') + 'Tulis Catatan</button>',
    mount(el) {
      delegate(el, 'click', '[data-act]', b => aksi(el, b));
      delegate(el, 'click', '[data-pg]', b => { if (!b.disabled) { st.page = +b.dataset.pg; renderList(el); } });
      el.addEventListener('input', debounce(e => { if (e.target.matches('[data-q]')) { st.q = e.target.value; st.page = 1; renderList(el); } }, 250));
      delegate(el, 'change', '[data-poin]', c => { const x = c.dataset.poin.split('|'); window.RapatPoin.toggle(x[0], x[1], c.checked); });
      delegate(el, 'change', '[data-tgl]', i => { st[i.dataset.tgl] = i.value; st.page = 1; renderList(el); });
      isiForm(el.querySelector('[data-r="form"]'), null, el);
    },
    render(el) {
      el.querySelector('[data-r="head"]').innerHTML = pageHead({ pill: 'Administrasi Internal PMB', eyebrow: ['TA ' + (S().TAHUN_AKADEMIK || '')], title: 'Catatan Rapat PMB',
        lead: 'Notula resmi, agenda pekanan, dan rekap tindak lanjut panitia penerimaan mahasiswa baru.',
        actions: '<button class="btn btn-white" data-act="notulen">' + ic('file-text') + 'Unduh Notulen (Word/PDF)</button><button class="btn btn-primary desk-only" data-act="baru">' + ic('plus') + 'Tulis Catatan Baru</button>' });
      const L = list(), belum = L.reduce((a, c) => a + (c.poin || []).filter(p => !p.selesai).length, 0);
      el.querySelector('[data-r="stats"]').innerHTML = '<div class="stat"><div class="ico">' + ic('flag') + '</div><div><div class="lbl">Siklus berjalan</div><div class="val">' + esc(S().GELOMBANG_AKTIF || '-') + ' <span class="badge b-peach plain">Aktif</span></div></div></div>' +
        '<div class="stat"><div class="ico">' + ic('book-open') + '</div><div><div class="lbl">Total notula</div><div class="val">' + L.length + ' <small>dokumen tersimpan</small></div></div></div>' +
        '<div class="stat"><div class="ico" style="background:var(--bad-bg);color:var(--bad-fg)">' + ic('list-checks') + '</div><div><div class="lbl">Belum terealisasi</div><div class="val" style="color:var(--bad-fg)">' + belum + ' <small>poin tindak lanjut</small></div></div></div>';
      el.querySelector('[data-r="filter"]').innerHTML = '<div class="toolbar"><div class="input-ico grow">' + ic('search') + '<input class="input" data-q placeholder="Cari kata kunci rapat atau PJ…" value="' + esc(st.q) + '"></div>' +
        '<input class="input" type="date" data-tgl="dari" value="' + esc(st.dari) + '" style="width:auto" aria-label="Dari tanggal"><span class="muted">s.d.</span><input class="input" type="date" data-tgl="sampai" value="' + esc(st.sampai) + '" style="width:auto" aria-label="Sampai tanggal">' +
        '<button class="btn btn-white btn-icon" data-act="reset" title="Reset filter" aria-label="Reset filter">' + ic('rotate-ccw') + '</button></div>' +
        '<div class="callout mt12">' + ic('shield-check', 'sm') + '<div><b>Hak akses:</b> Tim PMB dapat menulis dan mengubah catatan buatannya sendiri. Admin dapat mengubah dan menghapus semua notula.</div></div>';
      renderList(el);
    }
  });
  function saring() {
    const q = st.q.toLowerCase();
    return list().filter(c => (!st.dari || c.tanggal >= st.dari) && (!st.sampai || c.tanggal <= st.sampai) &&
      (!q || [c.judul, teksDari(c.isi), c.keputusan_tindak_lanjut, c.penanggung_jawab, c.kategori].join(' ').toLowerCase().indexOf(q) > -1));
  }
  function renderList(el) {
    const L = saring(), rows = L.slice((st.page - 1) * st.per, st.page * st.per);
    el.querySelector('[data-r="jml"]').textContent = L.length + ' catatan';
    el.querySelector('[data-r="list"]').innerHTML = rows.length ? rows.map(c => '<article class="note"><div class="row-between"><div class="row"><span class="date-chip">' + ic('calendar', 'sm') + F.tgl(c.tanggal) + '</span>' +
      '<span class="small muted">Dibuat oleh: <b>' + esc(nama(c.dibuat_oleh)) + '</b></span>' + (c.kategori ? '<span class="badge b-peach plain">' + esc(c.kategori) + '</span>' : '') + '</div>' +
      '<div class="row" style="gap:2px"><button class="btn btn-ghost btn-icon sm" data-act="notula" data-id="' + c.id + '" title="Cetak notula PDF" aria-label="Cetak notula">' + ic('file-pen-line', 'sm') + '</button>' +
      (bolehUbah(c) ? '<button class="btn btn-ghost btn-icon sm" data-act="edit" data-id="' + c.id + '" aria-label="Ubah">' + ic('pencil', 'sm') + '</button><button class="btn btn-ghost btn-icon sm" data-act="hapus" data-id="' + c.id + '" aria-label="Hapus" style="color:var(--bad-fg)">' + ic('trash-2', 'sm') + '</button>' : '') + '</div></div>' +
      '<h3>' + esc(c.judul) + '</h3><div class="body ' + (adaHtml(c.isi) ? 'rich ' : '') + (st.buka[c.id] ? 'open' : '') + '">' + (adaHtml(c.isi) ? bersihRich(c.isi) : esc(c.isi)) + '</div>' + (teksDari(c.isi).length > 260 || /<(table|ol|ul)\b/i.test(c.isi || '') ? '<button class="btn btn-ghost btn-sm" data-act="buka" data-id="' + c.id + '">' + (st.buka[c.id] ? 'Ringkas' : 'Baca selengkapnya') + '</button>' : '') +
      ((c.poin || []).length ? (() => { const sel = c.poin.filter(p => p.selesai).length;
        return '<div class="decision"><div class="dh">' + ic('circle-check', 'sm') + 'Keputusan & tindak lanjut <span class="badge ' + (sel === c.poin.length ? 'b-ok' : 'b-warn') + '" style="margin-left:auto">' + sel + '/' + c.poin.length + ' terealisasi</span></div><div class="todo-list">' +
          c.poin.map(p => '<label class="todo' + (p.selesai ? ' done' : '') + '"><span class="check"><input type="checkbox" data-poin="' + c.id + '|' + esc(p.id) + '" ' + (p.selesai ? 'checked' : '') + '></span><span><span class="tt">' + esc(p.teks) + '</span>' + (p.pj ? '<small>PJ: <b>' + esc(p.pj) + '</b></small>' : '') +
            (p.selesai ? '<small>✓ ' + esc(nama(p.selesai_oleh)) + (p.selesai_pada ? ' · ' + F.tglJam(p.selesai_pada) : '') + '</small>' : '') + '</span></label>').join('') + '</div></div>'; })() : '') +
      '<div class="note-foot"><span>' + ic('user', 'sm') + ' PJ: <b style="color:var(--text)">' + esc(c.penanggung_jawab || '-') + '</b></span>' +
      (c.lampiran_file_id ? '<button class="attach" data-act="lampiran" data-id="' + esc(c.lampiran_file_id) + '" data-nama="' + esc(c.lampiran_nama) + '">' + ic('paperclip', 'sm') + esc(c.lampiran_nama) + '</button>' : '<span class="small muted">Tanpa lampiran</span>') +
      '<span>' + ic('clock', 'sm') + ' ' + (c.jam || F.jam(c.dibuat)) + ' WIB</span></div></article>').join('') + '<div class="row-between"><span class="small muted">Menampilkan ' + rows.length + ' dari ' + L.length + ' catatan rapat</span>' + pagerHtml(L.length, st.page, st.per) + '</div>'
      : '<div class="card">' + emptyBox('notebook-pen', list().length ? 'Tidak ada yang cocok' : 'Belum ada catatan rapat', list().length ? 'Ubah kata kunci atau rentang tanggal.' : 'Tulis notula rapat pertama panitia PMB.') + '</div>';
  }
  async function aksi(el, b) {
    const a = b.dataset.act, id = b.dataset.id, c = list().find(x => x.id === id);
    if (a === 'baru') bukaForm(el, null);
    if (a === 'edit') bukaForm(el, c);
    if (a === 'buka') { st.buka[id] = !st.buka[id]; renderList(el); }
    if (a === 'lampiran') lihatBerkas(id, b.dataset.nama);
    if (a === 'notula') { if (window.Dok) Dok.buatDari('rapat', id); }
    if (a === 'reset') { st.q = ''; st.dari = ''; st.sampai = ''; st.page = 1; Pages.rapat.render(el); }
    if (a === 'hapus') hapus(c);
    if (a === 'notulen') pilihNotulen(saring());
  }
  async function hapus(c) {
    if (!c || !(await confirmBox({ title: 'Hapus catatan rapat?', pesan: '"' + c.judul + '" (' + F.tgl(c.tanggal) + ') akan dihapus permanen.', ok: 'Hapus', danger: true }))) return false;
    const r = await api('rapatHapus', { id: c.id }); toast(r.message, r.success ? 'ok' : 'err'); return r.success;
  }
  function bukaForm(el, c) {
    if (matchMedia('(min-width: 769px)').matches) { isiForm(el.querySelector('[data-r="form"]'), c, el); el.querySelector('[data-r="form"]').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    const m = modal({ title: c ? 'Ubah catatan rapat' : 'Tulis catatan rapat', body: '<div data-f></div>' });
    isiForm(m.el.querySelector('[data-f]'), c, el, m);
  }
  /** Formulir dipakai di panel desktop dan lembar HP. */
  function isiForm(box, c, el, m) {
    c = c || {}; let berkas = null, hapusLamp = false;
    box.innerHTML = (m ? '' : '<div class="row-between mb16"><div><h3 class="h3">' + (c.id ? 'Ubah' : 'Tulis') + ' Catatan Rapat</h3><p class="sub">Tersimpan langsung ke database internal.</p></div><span class="badge b-peach">' + (c.id ? 'Mode ubah' : 'Mode form aktif') + '</span></div>') +
      '<div class="form-grid"><div class="field"><label>Tanggal rapat *</label><input class="input tinted" type="date" data-i="tanggal" value="' + esc(c.tanggal || F.iso(new Date())) + '"></div>' +
      '<div class="field"><label>Waktu (jam) rapat</label><input class="input tinted" type="time" data-i="jam" value="' + esc(c.jam || (c.id ? '' : F.jam(new Date()))) + '"></div></div>' +
      '<div class="field"><label>Judul catatan rapat *</label><input class="input tinted" data-i="judul" value="' + esc(c.judul || '') + '" placeholder="mis. Evaluasi Pendaftaran Gelombang 1"></div>' +
      '<div class="field"><label>Kategori</label><input class="input tinted" data-i="kategori" list="rKat" value="' + esc(c.kategori || '') + '" placeholder="Rapat Evaluasi"><datalist id="rKat">' + KATEGORI.map(k => '<option>' + k + '</option>').join('') + '</datalist></div>' +
      '<div class="field"><label>Isi pembahasan *</label><div data-rte></div></div>' +
      '<div class="field"><label>Keputusan & tindakan <span class="opt">centang bila terealisasi</span></label><div class="poin-head"><span></span><span>Penanggung jawab</span><span>Keputusan / tindakan</span><span></span></div><div class="poin-ed" data-poin-ed></div>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-f="tambah-poin">' + ic('plus', 'sm') + 'Tambah poin</button></div>' +
      '<div class="field"><label>Penanggung jawab *</label><div class="input-ico">' + ic('user') + '<input class="input tinted" data-i="penanggung_jawab" value="' + esc(c.penanggung_jawab || '') + '"></div></div>' +
      '<div class="field"><label>Lampiran file <span class="opt">opsional, maks. 5 MB</span></label><div data-dz></div><div data-pill class="mt8"></div></div>' +
      '<div class="callout mb16">' + ic('shield-check', 'sm') + '<div><b>Info kewenangan:</b> Tim PMB dapat mengubah/menghapus catatan buatannya sendiri. Admin memiliki akses penuh.</div></div>' +
      '<div class="row" style="justify-content:flex-end"><button class="btn btn-ghost" data-f="batal">Batal</button>' + (c.id && bolehUbah(c) ? '<button class="btn btn-danger" data-f="hapus">' + ic('trash-2') + 'Hapus</button>' : '') +
      '<button class="btn btn-primary" data-f="simpan">' + ic('check') + 'Simpan Catatan</button></div>';
    const pill = () => { const p = box.querySelector('[data-pill]');
      p.innerHTML = berkas ? '<div class="file-pill">' + ic('paperclip', 'sm') + '<span class="grow">' + esc(berkas.nama) + ' · ' + Math.round(berkas.ukuran / 1024) + ' KB</span><button class="btn btn-ghost btn-icon sm" data-rm aria-label="Batalkan lampiran">' + ic('x', 'sm') + '</button></div>'
        : c.lampiran_file_id && !hapusLamp ? '<div class="file-pill">' + ic('paperclip', 'sm') + '<span class="grow">' + esc(c.lampiran_nama) + '</span><button class="btn btn-ghost btn-icon sm" data-rm aria-label="Hapus lampiran">' + ic('x', 'sm') + '</button></div>' : '';
      const rm = p.querySelector('[data-rm]'); if (rm) rm.onclick = () => { if (berkas) berkas = null; else hapusLamp = true; pill(); }; };
    pill();
    const ed = box.querySelector('[data-poin-ed]');
    const barisPoin = p => '<div class="poin-row" data-pid="' + esc(p.id || '') + '"><span class="check"><input type="checkbox" data-pc ' + (p.selesai ? 'checked' : '') + ' aria-label="Terealisasi"></span>' +
      '<input class="input tinted" data-pp value="' + esc(p.pj || '') + '" placeholder="Nama PJ" aria-label="Penanggung jawab tindakan"><input class="input tinted" data-pt value="' + esc(p.teks || '') + '" placeholder="mis. Cetak 2.500 brosur sebelum 10 Maret" aria-label="Keputusan / tindakan"><button type="button" class="btn btn-ghost btn-icon sm" data-f="hapus-poin" aria-label="Hapus poin">' + ic('x', 'sm') + '</button></div>';
    ed.innerHTML = ((c.poin && c.poin.length) ? c.poin : [{}]).map(barisPoin).join('');
    const rte = editorKaya(box.querySelector('[data-rte]'), c.isi || '');
    const tambahPoin = (setelah, teks) => { const t = document.createElement('div'); t.innerHTML = barisPoin({ teks: teks || '' }); const row = t.firstChild;
      if (setelah) setelah.after(row); else ed.appendChild(row); row.querySelector('[data-pt]').focus(); return row; };
    box.querySelector('[data-f="tambah-poin"]').onclick = () => tambahPoin(null);
    ed.addEventListener('click', e => { const b = e.target.closest('[data-f="hapus-poin"]'); if (!b) return; const r = b.closest('.poin-row'); if (ed.children.length > 1) r.remove(); else r.querySelector('[data-pt]').value = ''; });
    ed.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-pt]')) { e.preventDefault(); tambahPoin(e.target.closest('.poin-row')); } });
    ed.addEventListener('paste', e => {          // menempel daftar bernomor → otomatis jadi beberapa poin
      if (!e.target.matches('[data-pt]')) return;
      const baris = (e.clipboardData || window.clipboardData).getData('text').split(/\r?\n/).map(x => x.replace(/^\s*(\d+[.)]|[-•*])\s*/, '').trim()).filter(Boolean);
      if (baris.length < 2) return; e.preventDefault();
      let row = e.target.closest('.poin-row'); e.target.value = baris[0]; baris.slice(1).forEach(t => { row = tambahPoin(row, t); });
    });
    dropzone(box.querySelector('[data-dz]'), { accept: 'image/*,application/pdf,.docx,.xlsx', info: 'Mendukung PDF, DOCX, XLSX, gambar (hingga 5 MB)' }, async f => { try { berkas = await bacaBerkas(f); hapusLamp = false; pill(); } catch (e) { toast(e.message, 'err'); } });
    box.querySelector('[data-f="batal"]').onclick = () => { if (m) m.close(); else isiForm(box, null, el); };
    const h = box.querySelector('[data-f="hapus"]'); if (h) h.onclick = async () => { if (await hapus(c)) { if (m) m.close(); else isiForm(box, null, el); } };
    box.querySelector('[data-f="simpan"]').onclick = async e => {
      const d = { id: c.id || '' }; $$('[data-i]', box).forEach(i => { d[i.dataset.i] = i.value; });
      d.poin = $$('.poin-row', ed).map(r => ({ id: r.dataset.pid, pj: r.querySelector('[data-pp]').value.trim(), teks: r.querySelector('[data-pt]').value.trim(), selesai: r.querySelector('[data-pc]').checked })).filter(p => p.teks);
      d.isi = rte.ambil();
      if (!d.judul.trim() || !teksDari(d.isi).trim() || !d.tanggal) return toast('Tanggal, judul, dan isi pembahasan wajib diisi.', 'warn');
      const payload = { rapat: d, hapusLampiran: hapusLamp }; if (berkas) payload.file = berkas;
      busy(e.currentTarget, true, berkas ? 'Mengunggah…' : 'Menyimpan…');
      const r = await api('rapatSimpan', payload, { timeout: 120000 });
      busy(box.querySelector('[data-f="simpan"]'), false); toast(r.message, r.success ? 'ok' : 'err');
      if (r.success) { if (m) m.close(); else isiForm(box, null, el); }
    };
  }
})();

/* ===== v1.1 — centang poin tindak lanjut (dipakai Catatan Rapat & Dasbor) ===== */
window.RapatPoin = {
  async toggle(cid, pid, selesai) {
    const c = (App.data.rapat || []).find(x => x.id === cid), p = c && (c.poin || []).find(x => x.id === pid); if (!p) return;
    const lama = Object.assign({}, p);
    Object.assign(p, { selesai, selesai_oleh: selesai ? App.user.username : '', selesai_pada: selesai ? new Date().toISOString() : '' });
    emit('data', ['rapat']);                                   // tampilan langsung berubah (optimistis)
    const r = await api('rapatPoin', { id: cid, poinId: pid, selesai });
    if (!r.success) { Object.assign(p, lama); emit('data', ['rapat']); toast(r.message, 'err'); }
  }
};
/* ===== v1.2 — Editor teks berformat (tebal, miring, garis bawah, penomoran, poin, tabel) ===== */
const RT_TAG = { B: 1, STRONG: 1, I: 1, EM: 1, U: 1, P: 1, BR: 1, DIV: 1, OL: 1, UL: 1, LI: 1, TABLE: 1, THEAD: 1, TBODY: 1, TR: 1, TD: 1, TH: 1 };
const adaHtml = s => /<\/?(p|div|br|b|strong|i|em|u|ol|ul|li|table)\b/i.test(String(s || ''));
/** Bersihkan HTML (juga tempelan dari Word/Google Docs): hanya format teks, daftar, dan tabel; semua atribut dibuang. */
function bersihRich(html) {
  const doc = new DOMParser().parseFromString('<div>' + String(html || '') + '</div>', 'text/html'), akar = doc.body.firstChild;
  (function jalan(n) {
    Array.from(n.childNodes).forEach(c => {
      if (c.nodeType === 3) return;
      if (c.nodeType !== 1) { c.remove(); return; }
      const T = c.tagName, gaya = (c.getAttribute('style') || '').toLowerCase();
      if (/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|SVG|MATH|META|LINK|IMG|VIDEO|AUDIO|TITLE|HEAD|O:P)$/.test(T)) { c.remove(); return; }
      if ((T === 'B' || T === 'STRONG') && /font-weight\s*:\s*(normal|400)/.test(gaya)) { jalan(c); while (c.firstChild) c.before(c.firstChild); c.remove(); return; }   // pembungkus Google Docs
      if (!RT_TAG[T] && gaya) {                            // span bergaya → tag
        [[/font-weight\s*:\s*(bold|[6-9]00)/, 'b'], [/font-style\s*:\s*italic/, 'i'], [/text-decoration[^;]*underline/, 'u']].forEach(x => { if (x[0].test(gaya)) { const w = doc.createElement(x[1]); while (c.firstChild) w.appendChild(c.firstChild); c.appendChild(w); } });
      }
      jalan(c);
      if (!RT_TAG[T]) { if (/^(H[1-6])$/.test(T)) { const p = doc.createElement('p'), b = doc.createElement('b'); while (c.firstChild) b.appendChild(c.firstChild); p.appendChild(b); c.replaceWith(p); return; }
        while (c.firstChild) c.before(c.firstChild); c.remove(); return; }
      Array.from(c.attributes).forEach(a => { if (!((T === 'TD' || T === 'TH') && /^(colspan|rowspan)$/i.test(a.name) && /^\d{1,2}$/.test(a.value))) c.removeAttribute(a.name); });
    });
  })(akar);
  const kosong = n => n.nodeType === 3 ? !n.textContent.trim() : !n.textContent.trim() && !/^(TABLE|OL|UL)$/.test(n.tagName) && !(n.querySelector && n.querySelector('table,li'));
  while (akar.lastChild && kosong(akar.lastChild)) akar.lastChild.remove();       // buang paragraf kosong di akhir
  return akar.innerHTML.trim();
}
const teksDari = s => adaHtml(s) ? (new DOMParser().parseFromString('<div>' + s + '</div>', 'text/html').body.textContent || '') : String(s || '');
function editorKaya(wadah, html) {
  const B = (cmd, ikon, judul) => '<button type="button" class="rte-b" data-cmd="' + cmd + '" title="' + judul + '" aria-label="' + judul + '">' + ikon + '</button>';
  wadah.innerHTML = '<div class="rte"><div class="rte-bar" role="toolbar" aria-label="Format teks">' +
    B('bold', '<b>B</b>', 'Tebal (Ctrl+B)') + B('italic', '<i>I</i>', 'Miring (Ctrl+I)') + B('underline', '<u>U</u>', 'Garis bawah (Ctrl+U)') + '<span class="rte-sep"></span>' +
    B('insertOrderedList', ic('list-ordered', 'sm'), 'Penomoran') + B('insertUnorderedList', ic('list', 'sm'), 'Poin (bullets)') + B('outdent', ic('arrow-left', 'sm'), 'Kurangi indentasi') + B('indent', ic('arrow-right', 'sm'), 'Tambah indentasi') + '<span class="rte-sep"></span>' +
    '<button type="button" class="rte-b" data-tbl="menu" title="Tabel" aria-label="Tabel">' + ic('table', 'sm') + ' Tabel</button>' + B('removeFormat', ic('rotate-ccw', 'sm'), 'Hapus format') +
    '<div class="rte-pop" hidden><label>Baris <input type="number" min="1" max="30" value="3" data-tb="r"></label><label>Kolom <input type="number" min="1" max="10" value="3" data-tb="c"></label>' +
    '<button type="button" class="btn btn-primary btn-sm" data-tbl="baru">Sisipkan tabel</button><span class="rte-sep"></span><button type="button" class="btn btn-ghost btn-sm" data-tbl="baris">+ Baris</button><button type="button" class="btn btn-ghost btn-sm" data-tbl="kolom">+ Kolom</button>' +
    '<button type="button" class="btn btn-ghost btn-sm" data-tbl="-baris">− Baris</button><button type="button" class="btn btn-ghost btn-sm" data-tbl="-kolom">− Kolom</button></div></div>' +
    '<div class="rte-isi rich" contenteditable="true" spellcheck="true" role="textbox" aria-multiline="true" aria-label="Isi pembahasan"></div></div>';
  const bar = wadah.querySelector('.rte-bar'), isi = wadah.querySelector('.rte-isi'), pop = wadah.querySelector('.rte-pop');
  isi.innerHTML = adaHtml(html) ? bersihRich(html) : (html ? esc(html).replace(/\n/g, '<br>') : '<p><br></p>');
  let simpanRange = null;
  const ingat = () => { const s = getSelection(); if (s.rangeCount && isi.contains(s.anchorNode)) simpanRange = s.getRangeAt(0).cloneRange(); };
  const pulih = () => { isi.focus(); if (simpanRange) { const s = getSelection(); s.removeAllRanges(); s.addRange(simpanRange); } };
  const sel = () => { const s = getSelection(); const n = s.anchorNode && (s.anchorNode.nodeType === 3 ? s.anchorNode.parentNode : s.anchorNode); return n && isi.contains(n) ? n : null; };
  const status = () => $$('[data-cmd]', bar).forEach(b => { try { b.classList.toggle('on', /bold|italic|underline|List/.test(b.dataset.cmd) && document.queryCommandState(b.dataset.cmd)); } catch (e) { } });
  isi.addEventListener('keyup', () => { ingat(); status(); }); isi.addEventListener('mouseup', () => { ingat(); status(); }); isi.addEventListener('blur', ingat);
  bar.addEventListener('mousedown', e => { if (e.target.closest('button') && !e.target.closest('input')) e.preventDefault(); });
  bar.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.cmd) { pulih(); document.execCommand(b.dataset.cmd, false, null); ingat(); status(); return; }
    const t = b.dataset.tbl; if (!t) return;
    if (t === 'menu') { pop.hidden = !pop.hidden; return; }
    pulih();
    if (t === 'baru') {
      const r = Math.min(30, Math.max(1, +pop.querySelector('[data-tb="r"]').value || 3)), k = Math.min(10, Math.max(1, +pop.querySelector('[data-tb="c"]').value || 3));
      document.execCommand('insertHTML', false, '<table data-baru="1"><tbody>' + Array.from({ length: r }, () => '<tr>' + '<td><br></td>'.repeat(k) + '</tr>').join('') + '</tbody></table><p><br></p>');
      const tb = isi.querySelector('table[data-baru]');                // kursor langsung masuk ke sel pertama tabel baru
      if (tb) { tb.removeAttribute('data-baru'); const c0 = tb.querySelector('td'), rg = document.createRange(); rg.setStart(c0, 0); rg.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(rg); ingat(); }
      pop.hidden = true; return;
    }
    const td = sel() && sel().closest('td,th'); if (!td) return toast('Letakkan kursor di dalam tabel terlebih dahulu.', 'warn');
    const tr = td.parentNode, tbl = td.closest('table'), ci = Array.from(tr.children).indexOf(td);
    if (t === 'baris') { const n = tr.cloneNode(true); n.querySelectorAll('td,th').forEach(c => { c.innerHTML = '<br>'; }); tr.after(n); }
    if (t === 'kolom') tbl.querySelectorAll('tr').forEach(row => { const ref = row.children[ci], c = document.createElement(ref && ref.tagName === 'TH' ? 'th' : 'td'); c.innerHTML = '<br>'; if (ref) ref.after(c); else row.appendChild(c); });
    if (t === '-baris') { if (tbl.querySelectorAll('tr').length > 1) tr.remove(); else tbl.remove(); }
    if (t === '-kolom') { if (tr.children.length > 1) tbl.querySelectorAll('tr').forEach(row => { if (row.children[ci]) row.children[ci].remove(); }); else tbl.remove(); }
  });
  isi.addEventListener('paste', e => {
    const cd = e.clipboardData || window.clipboardData, h = cd.getData('text/html'), t = cd.getData('text/plain');
    e.preventDefault();
    if (h) document.execCommand('insertHTML', false, bersihRich(h)); else document.execCommand('insertText', false, t);
  });
  return { ambil: () => bersihRich(isi.innerHTML), isi };
}

/* ===== v1.2 — Notulen: Word (.docx asli) & PDF (cetak) ===== */
function pilihNotulen(L) {
  if (!L.length) return toast('Tidak ada catatan pada filter ini.', 'warn');
  const m = modal({ title: 'Unduh notulen rapat', sub: L.length + ' catatan sesuai filter saat ini', size: 'narrow',
    body: '<label class="check mb8"><input type="checkbox" id="nIsi" checked> Sertakan isi pembahasan</label>' +
      '<p class="help mb16">Notulen memuat hari/tanggal, waktu, kategori, penanggung jawab, isi pembahasan (lengkap dengan format, daftar, dan tabel), serta tabel keputusan: PJ, tindakan, status, dan keterangan realisasi.</p>' +
      '<div class="grid g2" style="gap:10px"><button class="btn btn-white" data-n="docx">' + ic('file-text') + 'Word (.docx)</button><button class="btn btn-primary" data-n="pdf">' + ic('printer') + 'PDF / Cetak</button></div>' });
  m.el.addEventListener('click', async e => { const b = e.target.closest('[data-n]'); if (!b) return; const isi = $('#nIsi').checked;
    if (b.dataset.n === 'docx') { busy(b, true, 'Menyusun…'); try { await notulenDocx(L, isi); m.close(); } catch (x) { busy(b, false); toast('Gagal membuat Word: ' + x.message, 'err'); } }
    else { buatNotulen(L, 'pdf', isi); m.close(); } });
}
function dataNotulen(L) {
  const s = S(), HR = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', "Jum'at", 'Sabtu'];
  const nm = u => { const x = ((App.data.meta || {}).users || []).find(v => v.username === u); return x ? x.nama : u; };
  const urut = L.slice().sort((a, b) => String(a.tanggal + (a.jam || '')).localeCompare(String(b.tanggal + (b.jam || ''))));
  return { s, nm, urut, hari: d => d ? HR[d.getDay()] + ', ' + F.tglP(d) : '-', periode: F.tglP(urut[0].tanggal) + (urut.length > 1 ? ' – ' + F.tglP(urut[urut.length - 1].tanggal) : ''),
    nama: 'Notulen-Rapat-PMB-' + urut[0].tanggal + (urut.length > 1 ? '_' + urut[urut.length - 1].tanggal : ''),
    ket: p => p.selesai ? 'Terealisasi' + (p.selesai_pada ? ' ' + F.tglP(p.selesai_pada) : '') + (p.selesai_oleh ? ' oleh ' + nm(p.selesai_oleh) : '') : 'Menunggu realisasi' };
}
async function notulenDocx(L, denganIsi) {
  if (!window.docx) await loadScript(window.DOCX_URL || 'https://cdn.jsdelivr.net/npm/docx@8.5.0/build/index.umd.js');
  const D = window.docx, N = dataNotulen(L), FONT = 'Times New Roman', SZ = 24, LEBAR = 9026;     // A4, margin 2,54 cm
  const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType, BorderStyle, LevelFormat, ShadingType, Footer, PageNumber, VerticalAlign } = D;
  const run = (t, o) => new TextRun(Object.assign({ text: String(t == null ? '' : t), font: FONT, size: SZ }, o || {}));
  const para = (runs, o) => new Paragraph(Object.assign({ children: [].concat(runs), spacing: { after: 80, line: 276 } }, o || {}));
  const g = { style: BorderStyle.SINGLE, size: 4, color: '000000' }, tg = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const B4 = b => ({ top: b, bottom: b, left: b, right: b });
  let inst = 0;
  const runsDari = (node, gaya) => { const r = []; node.childNodes.forEach(c => {
    if (c.nodeType === 3) { const t = c.textContent.replace(/\s+/g, ' '); if (t) r.push(run(t, gaya)); return; }
    if (c.nodeType !== 1) return; const T = c.tagName;
    if (T === 'BR') r.push(new TextRun({ break: 1 }));
    else if (T === 'B' || T === 'STRONG') r.push(...runsDari(c, Object.assign({}, gaya, { bold: true })));
    else if (T === 'I' || T === 'EM') r.push(...runsDari(c, Object.assign({}, gaya, { italics: true })));
    else if (T === 'U') r.push(...runsDari(c, Object.assign({}, gaya, { underline: {} })));
    else if (!/^(OL|UL|TABLE)$/.test(T)) r.push(...runsDari(c, gaya)); }); return r; };
  function blok(parent, out, lvl) {
    let buf = [];
    const flush = () => { if (buf.length) { out.push(para(buf, { alignment: AlignmentType.JUSTIFIED })); buf = []; } };
    parent.childNodes.forEach(c => {
      if (c.nodeType === 3) { const t = c.textContent.replace(/\s+/g, ' '); if (t.trim()) buf.push(run(t)); return; }
      if (c.nodeType !== 1) return; const T = c.tagName;
      if (T === 'BR') { flush(); return; }
      if (T === 'P' || T === 'DIV') { flush(); if (c.querySelector('ol,ul,table')) blok(c, out, lvl); else { const r = runsDari(c, {}); if (r.length) out.push(para(r, { alignment: AlignmentType.JUSTIFIED })); } return; }
      if (T === 'OL' || T === 'UL') { flush(); const n = ++inst;
        Array.from(c.children).forEach(li => { if (li.tagName !== 'LI') return;
          out.push(new Paragraph({ children: runsDari(li, {}), spacing: { after: 40, line: 276 }, numbering: T === 'OL' ? { reference: 'nomor', level: Math.min(lvl, 2), instance: n } : { reference: 'poin', level: Math.min(lvl, 2) } }));
          Array.from(li.children).filter(x => x.tagName === 'OL' || x.tagName === 'UL').forEach(sub => { const w = document.createElement('div'); w.appendChild(sub.cloneNode(true)); blok(w, out, lvl + 1); }); });
        return; }
      if (T === 'TABLE') { flush(); out.push(tabel(c)); out.push(para(run(''), { spacing: { after: 60 } })); return; }
      buf.push(...runsDari(c, {}));
    });
    flush();
  }
  function tabel(tb) {
    const rows = Array.from(tb.querySelectorAll('tr')); if (!rows.length) return para(run(''));
    return new Table({ width: { size: LEBAR, type: WidthType.DXA }, rows: rows.map(tr => new TableRow({ children: Array.from(tr.children).map(td => { const o = []; blok(td, o, 0);
      return new TableCell({ columnSpan: +td.getAttribute('colspan') || 1, rowSpan: +td.getAttribute('rowspan') || 1, borders: B4(g), margins: { top: 60, bottom: 60, left: 100, right: 100 },
        shading: td.tagName === 'TH' ? { type: ShadingType.CLEAR, color: 'auto', fill: 'EEEEEE' } : undefined, children: o.length ? o : [para(run(''))] }); }) })) });
  }
  const sel = (t, w, o) => new TableCell(Object.assign({ width: { size: w, type: WidthType.DXA }, borders: B4(g), margins: { top: 60, bottom: 60, left: 100, right: 100 }, verticalAlign: VerticalAlign.CENTER,
    children: [para(run(t, (o || {}).r), { spacing: { after: 0 }, alignment: (o || {}).a })] }, (o || {}).shade ? { shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F2E3D5' } } : {}));
  const isi = [
    para(run('NOTULEN RAPAT PANITIA PENERIMAAN MAHASISWA BARU', { bold: true, size: 28 }), { alignment: AlignmentType.CENTER, spacing: { after: 40 } }),
    para(run(String(N.s.NAMA_INSTITUSI || '').toUpperCase(), { bold: true, size: 26 }), { alignment: AlignmentType.CENTER, spacing: { after: 40 } }),
    para(run('Tahun Akademik ' + (N.s.TAHUN_AKADEMIK || '') + ' · Periode ' + N.periode, { size: 22 }), { alignment: AlignmentType.CENTER, spacing: { after: 200 },
      border: { bottom: { style: BorderStyle.DOUBLE, size: 6, color: '000000', space: 6 } } })];
  N.urut.forEach((c, i) => {
    const d = tglObj(c.tanggal), poin = c.poin || [];
    isi.push(para(run((i + 1) + '. ' + c.judul, { bold: true, size: 26 }), { spacing: { before: 280, after: 120 }, keepNext: true }));
    const info = [['Hari / tanggal', N.hari(d)], ['Waktu', (c.jam || F.jam(c.dibuat)) + ' WIB']].concat(c.kategori ? [['Kategori', c.kategori]] : [])
      .concat([['Penanggung jawab', c.penanggung_jawab || '-'], ['Notulis', N.nm(c.dibuat_oleh)]]).concat(c.lampiran_nama ? [['Lampiran', c.lampiran_nama]] : []);
    isi.push(new Table({ width: { size: LEBAR, type: WidthType.DXA }, columnWidths: [2300, 300, 6426], borders: { top: tg, bottom: tg, left: tg, right: tg, insideHorizontal: tg, insideVertical: tg },
      rows: info.map(x => new TableRow({ children: [x[0], ':', x[1]].map((t, k) => new TableCell({ width: { size: [2300, 300, 6426][k], type: WidthType.DXA }, borders: B4(tg), children: [para(run(t), { spacing: { after: 20 } })] })) })) }));
    if (denganIsi) {
      isi.push(para(run('Pembahasan', { bold: true }), { spacing: { before: 200, after: 80 }, keepNext: true }));
      const w = document.createElement('div'); w.innerHTML = adaHtml(c.isi) ? bersihRich(c.isi) : esc(c.isi || '-').replace(/\n/g, '<br>');
      const o = []; blok(w, o, 0); isi.push(...(o.length ? o : [para(run('-'))]));
    }
    isi.push(para(run('Keputusan & Tindak Lanjut', { bold: true }), { spacing: { before: 200, after: 80 }, keepNext: true }));
    if (poin.length) {
      const W = [600, 2000, 3626, 1300, 1500];
      isi.push(new Table({ width: { size: LEBAR, type: WidthType.DXA }, columnWidths: W, rows: [new TableRow({ tableHeader: true, children: ['No', 'Penanggung Jawab', 'Keputusan / Tindakan', 'Status', 'Keterangan'].map((t, k) => sel(t, W[k], { r: { bold: true, size: 22 }, a: AlignmentType.CENTER, shade: true })) })]
        .concat(poin.map((p, j) => new TableRow({ children: [sel(j + 1, W[0], { a: AlignmentType.CENTER, r: { size: 22 } }), sel(p.pj || c.penanggung_jawab || '-', W[1], { r: { size: 22 } }), sel(p.teks, W[2], { r: { size: 22 } }),
          sel(p.selesai ? '✔ Terealisasi' : '☐ Belum', W[3], { r: { size: 22, bold: !!p.selesai } }), sel(N.ket(p), W[4], { r: { size: 20 } })] }))) }));
    } else isi.push(para(run('-')));
  });
  isi.push(para(run('Dicetak dari Laporan Admin PMB pada ' + F.tglJam(new Date()) + ' oleh ' + App.user.nama + '.', { size: 18, italics: true, color: '666666' }), { spacing: { before: 360 } }));
  const lv = (fmt, teks) => [0, 1, 2].map(l => ({ level: l, format: fmt[l] || fmt[0], text: teks[l], alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 567 * (l + 1), hanging: 340 } } } }));
  const dok = new Document({
    creator: 'Laporan Admin PMB', title: 'Notulen Rapat PMB', styles: { default: { document: { run: { font: FONT, size: SZ } } } },
    numbering: { config: [{ reference: 'nomor', levels: lv([LevelFormat.DECIMAL, LevelFormat.LOWER_LETTER, LevelFormat.LOWER_ROMAN], ['%1.', '%2.', '%3.']) },
      { reference: 'poin', levels: lv([LevelFormat.BULLET], ['•', '◦', '▪']) }] },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [run('Notulen Rapat PMB · Halaman ', { size: 18 }), new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 18 }), run(' dari ', { size: 18 }), new TextRun({ children: [PageNumber.TOTAL_PAGES], font: FONT, size: 18 })] })] }) },
      children: isi }]
  });
  const blob = await Packer.toBlob(dok), url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = N.nama + '.docx'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast('Notulen Word diunduh: ' + N.nama + '.docx');
  api('logDownload', { jenis: 'Notulen rapat (DOCX)', baris: L.length }).catch(() => { });
}
function buatNotulen(L, fmt, denganIsi) {
  const N = dataNotulen(L);
  const isi = N.urut.map((c, i) => {
    const d = tglObj(c.tanggal), poin = c.poin || [];
    return '<div class="rapat"><h2>' + (i + 1) + '. ' + esc(c.judul) + '</h2><table class="meta">' +
      '<tr><td>Hari / tanggal</td><td>: ' + N.hari(d) + '</td></tr><tr><td>Waktu</td><td>: ' + esc(c.jam || F.jam(c.dibuat)) + ' WIB</td></tr>' +
      (c.kategori ? '<tr><td>Kategori</td><td>: ' + esc(c.kategori) + '</td></tr>' : '') + '<tr><td>Penanggung jawab</td><td>: ' + esc(c.penanggung_jawab || '-') + '</td></tr>' +
      '<tr><td>Notulis</td><td>: ' + esc(N.nm(c.dibuat_oleh)) + '</td></tr>' + (c.lampiran_nama ? '<tr><td>Lampiran</td><td>: ' + esc(c.lampiran_nama) + '</td></tr>' : '') + '</table>' +
      (denganIsi ? '<h3>Pembahasan</h3><div class="isi">' + (adaHtml(c.isi) ? bersihRich(c.isi) : esc(c.isi).replace(/\n/g, '<br>')) + '</div>' : '') +
      '<h3>Keputusan &amp; Tindak Lanjut</h3>' + (poin.length ? '<table class="poin"><tr><th style="width:28px">No</th><th style="width:120px">Penanggung Jawab</th><th>Keputusan / tindakan</th><th style="width:90px">Status</th><th style="width:150px">Keterangan</th></tr>' +
        poin.map((p, j) => '<tr><td style="text-align:center">' + (j + 1) + '</td><td>' + esc(p.pj || c.penanggung_jawab || '-') + '</td><td>' + esc(p.teks) + '</td><td>' + (p.selesai ? '✔ Terealisasi' : '☐ Belum') + '</td><td>' + esc(N.ket(p)) + '</td></tr>').join('') + '</table>' : '<p>-</p>') + '</div>';
  }).join('');
  const css = '@page{size:A4;margin:2.2cm 2cm}body{font-family:"Times New Roman",serif;font-size:12pt;color:#000;line-height:1.45}h1{font-size:14pt;text-align:center;margin:0}.sub{text-align:center;margin:2pt 0 10pt;font-size:11pt;border-bottom:3px double #000;padding-bottom:8pt}' +
    'h2{font-size:13pt;margin:16pt 0 6pt}h3{font-size:12pt;margin:10pt 0 4pt}table{border-collapse:collapse;width:100%}.meta td{padding:1pt 4pt;vertical-align:top}.meta td:first-child{width:130px}' +
    '.poin td,.poin th,.isi td,.isi th{border:1px solid #000;padding:4pt 6pt;vertical-align:top;font-size:11pt}.poin th,.isi th{background:#eee}.isi{text-align:justify}.isi ol,.isi ul{margin:4pt 0 4pt 18pt;padding:0}.rapat{page-break-inside:avoid}.kaki{margin-top:24pt;font-size:9pt;color:#555}';
  const html = '<!doctype html><html><head><meta charset="utf-8"><title>Notulen Rapat PMB</title><style>' + css + '</style></head><body>' +
    '<h1>NOTULEN RAPAT PANITIA PENERIMAAN MAHASISWA BARU</h1><h1>' + esc(String(N.s.NAMA_INSTITUSI || '').toUpperCase()) + '</h1><p class="sub">Tahun Akademik ' + esc(N.s.TAHUN_AKADEMIK || '') + ' · Periode ' + N.periode + '</p>' + isi +
    '<p class="kaki">Dicetak dari Laporan Admin PMB pada ' + F.tglJam(new Date()) + ' oleh ' + esc(App.user.nama) + '.</p></body></html>';
  const w = window.open('', '_blank');
  if (!w) return toast('Izinkan pop-up untuk mencetak / menyimpan PDF.', 'warn');
  w.document.write(html.replace('</body>', '<script>setTimeout(function(){window.print()},300)<\/script></body>')); w.document.close();
  api('logDownload', { jenis: 'Notulen rapat (PDF)', baris: L.length }).catch(() => { });
}
