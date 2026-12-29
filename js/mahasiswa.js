/* mahasiswa.js — Data Mahasiswa: tempel, pisah otomatis, cari, filter, respon (PRD F3, F4) */
'use strict';
(function () {
  /* v1.2: filter dari MASTER DATA — Prodi, Program Kelas, Pembayaran, Tahfiz, Respon */
  const st = { f: { prodi: '', kelas: '', bayar: '', tahfiz: '', respon: '' }, q: '', page: 1, per: 20, sel: new Set() };
  const KOMP = [['registrasi', 'Registrasi'], ['pangkal', 'Uang Pangkal'], ['ukt', 'UKT']];

  registerPage('mahasiswa', {
    title: 'Data Mahasiswa', deps: ['pendaftar', 'meta'],
    template: () => '<div data-r="head"></div><div class="filter-card" data-r="filters"></div><div data-r="list"></div><div data-r="bulk"></div><div data-r="danger"></div>',
    mount(el) {
      delegate(el, 'click', '[data-pg]', b => { if (b.disabled) return; st.page = +b.dataset.pg; renderList(el); el.querySelector('[data-r="filters"]').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
      delegate(el, 'click', '[data-act]', b => aksi(el, b));
      delegate(el, 'change', '[data-resp]', s => ubahRespon([s.dataset.resp], s.value));
      delegate(el, 'change', '[data-cek]', c => { c.checked ? st.sel.add(c.dataset.cek) : st.sel.delete(c.dataset.cek); renderBulk(el); const tr = c.closest('tr'); if (tr) tr.classList.toggle('sel', c.checked); });
      delegate(el, 'change', '[data-cekall]', c => { halaman().forEach(p => c.checked ? st.sel.add(p.id) : st.sel.delete(p.id)); renderList(el); renderBulk(el); });
      delegate(el, 'change', '[data-f]', s => { st.f[s.dataset.f] = s.value; st.page = 1; st.sel.clear(); renderFilter(el); renderList(el); renderBulk(el); });
      el.addEventListener('input', debounce(e => { if (e.target.matches('[data-q]')) { st.q = e.target.value; st.page = 1; renderList(el); } }, 250));
      delegate(el, 'click', 'tr[data-id] td:not(.no-open), .mcard [data-open]', t => { const x = t.closest('[data-id]'); if (x) detail(x.dataset.id); });
    },
    render(el) {
      const admin = isAdmin(), s = S();
      el.querySelector('[data-r="head"]').innerHTML = pageHead({
        pill: 'Sistem PMB ' + (s.TAHUN_AKADEMIK || ''), eyebrow: ['Semua angkatan'], title: 'Data Mahasiswa',
        lead: 'Kelola data pendaftar, pencarian, respon tindak lanjut, dan status pembayaran calon mahasiswa baru.',
        actions: '<button class="btn btn-white" data-act="excel">' + ic('file-spreadsheet') + 'Unduh Excel (.xlsx)</button>' +
          (admin ? '<button class="btn btn-soft" data-act="wa">' + ic('send') + 'Kirim WA</button><button class="btn btn-soft" data-act="tempel">' + ic('clipboard-paste') + 'Tempel</button>' +
            '<button class="btn btn-primary" data-act="impor">' + ic('file-up') + 'Import Excel <span class="admin-tag">ADMIN</span></button>' : '')
      });
      renderFilter(el); renderList(el); renderBulk(el);
      el.querySelector('[data-r="danger"]').innerHTML = admin && App.P.length ? '<div class="row mt22" style="justify-content:flex-end"><button class="btn btn-ghost btn-sm" data-act="kosongkan">' + ic('trash-2', 'sm') + 'Kosongkan semua data pendaftar</button></div>' : '';
    },
    show(el) { if (App.prefill.tempel) { App.prefill.tempel = false; bukaImpor(); } }
  });

  const opsi = (L, pilih, semua) => '<option value="">' + semua + '</option>' + L.map(x => '<option value="' + esc(x[0]) + '" ' + (pilih === x[0] ? 'selected' : '') + '>' + esc(x[1]) + '</option>').join('');
  function renderFilter(el) {
    const f = st.f, kuota = (MASTER.prodi.find(x => x.kode === f.prodi) || {}).kuota;
    const sel = (k, label, html) => '<div class="field" style="margin:0"><label>' + label + '</label><select class="select" data-f="' + k + '">' + html + '</select></div>';
    el.querySelector('[data-r="filters"]').innerHTML = '<div class="filter-grid">' +
      sel('prodi', 'Prodi', opsi(MASTER.prodi.filter(x => x.aktif || x.kode === f.prodi).map(x => [x.kode, x.kode + ' — ' + x.nama]), f.prodi, 'Semua prodi')) +
      sel('kelas', 'Program kelas', opsi(MASTER.kelas.filter(x => x.aktif || x.kode === f.kelas).map(x => [x.kode, x.nama]), f.kelas, 'Semua program kelas')) +
      sel('bayar', 'Pembayaran', '<option value="">Semua status pembayaran</option>' + KOMP.map(k => '<optgroup label="' + k[1] + '">' + MASTER.bayar.filter(x => x.aktif).map(b => { const v = k[0] + '|' + b.kode;
        return '<option value="' + esc(v) + '" ' + (f.bayar === v ? 'selected' : '') + '>' + esc(k[1] + ': ' + b.nama) + '</option>'; }).join('') + '</optgroup>').join('')) +
      sel('tahfiz', 'Tahfiz', opsi([['ya', 'Ikut Tahfiz'], ['tidak', 'Tidak ikut']], f.tahfiz, 'Semua')) +
      sel('respon', 'Respon', opsi(MASTER.respon.filter(x => x.aktif !== false).map(x => [x.kode, x.nama]), f.respon, 'Semua respon')) + '</div>' +
      '<div class="toolbar mt12"><div class="input-ico grow">' + ic('search') + '<input class="input" data-q placeholder="Cari nama atau nomor HP…" value="' + esc(st.q) + '" aria-label="Cari"></div>' +
      (Object.values(f).some(Boolean) || st.q ? '<button class="btn btn-ghost" data-act="reset">' + ic('rotate-ccw', 'sm') + 'Reset filter</button>' : '') +
      (kuota ? '<span class="chip soft-on">' + ic('circle-check', 'sm') + 'Target kuota ' + esc(f.prodi) + ': ' + kuota + ' kursi</span>' : '') +
      '<button class="btn btn-white btn-icon" data-act="refresh" title="Segarkan" aria-label="Segarkan">' + ic('refresh-cw') + '</button></div><div class="mini-kpis mt16" data-r="kpi"></div>';
    renderKpi(el);
  }
  const dasar = () => App.P.filter(p => (!st.f.prodi || p.prodi === st.f.prodi) && (!st.f.kelas || p.jalur === st.f.kelas));
  function cocokBayar(p, val) {
    const [k, kode] = val.split('|'), it = MASTER.bayar.find(x => x.kode === kode); if (!it) return true;
    const cur = cariM('bayar', p[k]); if (cur) return cur.kode === it.kode;
    return artiBayar(p[k]) === it.arti && MASTER.bayar.find(x => x.arti === it.arti) === it;     // nilai lama (v, nominal, kosong) dibaca dari maknanya
  }
  function saring() {
    const q = st.q.trim().toLowerCase(), qd = q.replace(/\D/g, ''), f = st.f;
    return dasar().filter(p => {
      if (q && p.nama.toLowerCase().indexOf(q) < 0 && !(qd.length >= 3 && hp08(p.no_hp).indexOf(hp08(qd) || qd) > -1)) return false;
      if (f.respon && p.respon !== f.respon) return false;
      if (f.bayar && !cocokBayar(p, f.bayar)) return false;
      if (f.tahfiz === 'ya' && !p.f.T) return false; if (f.tahfiz === 'tidak' && p.f.T) return false;
      return true;
    });
  }
  const halaman = () => saring().slice((st.page - 1) * st.per, st.page * st.per);
  function renderKpi(el) {
    const b = dasar(), n = k => b.filter(p => p.f[k]).length, tot = b.length, box = el.querySelector('[data-r="kpi"]'); if (!box) return;
    const K = [['k1', 'Jumlah Pendaftar|Jumlah', 'users', tot, 'mhs'], ['k2', 'Registrasi|Registrasi', 'user-check', n('R'), 'mhs'], ['k3', 'Daftar Ulang (UP Lunas)|Daftar Ulang', 'wallet', n('D'), 'mhs'],
      ['k4', 'Bayar UKT|UKT', 'banknote', n('K'), 'mhs'], ['k5', 'Lunas UKT|Lunas', 'circle-check', n('L'), F.pct(n('L'), tot)], ['k6', 'Undur Diri|Undur Diri', 'user-x', n('U'), 'mundur']];
    box.innerHTML = K.map(k => '<div class="mk ' + k[0] + '"><div class="l"><span class="desk-only">' + k[1].split('|')[0] + '</span><span class="mob-only">' + k[1].split('|')[1] + '</span>' + ic(k[2], 'sm') + '</div><div class="v">' + F.n(k[3]) + '<small class="desk-only">' + k[4] + '</small></div></div>').join('');
  }
  const respSel = p => '<select class="select resp-sel badge ' + (RESPON_STYLE[p.respon] || (p.respon && p.respon !== '-' ? 'b-info' : 'b-mute')) + '" data-resp="' + p.id + '" aria-label="Ubah respon ' + esc(p.nama) + '">' +
    '<option value="">Otomatis' + (p.respon_manual ? '' : ': ' + esc(responNama(p.respon))) + '</option>' + MASTER.respon.filter(x => x.aktif !== false).map(o => '<option value="' + esc(o.kode) + '" ' + ((p.respon_manual || '') === o.kode ? 'selected' : '') + '>' + esc(o.nama) + '</option>').join('') + '</select>';
  const angGel = p => (p.angkatan ? 'Angk. ' + p.angkatan : '') + (p.gelombang ? ' · ' + p.gelombang.replace('Gelombang', 'Gel.') : '');
  function renderList(el) {
    const semua = saring(), rows = halaman(), admin = isAdmin(), off = (st.page - 1) * st.per, box = el.querySelector('[data-r="list"]');
    if (!App.P.length) { box.innerHTML = '<div class="card">' + emptyBox('file-up', 'Belum ada data pendaftar', 'Import file Excel dari aplikasi pendaftaran. Aplikasi mengambil kolom yang diperlukan saja.', admin ? '<button class="btn btn-primary" data-act="impor">' + ic('file-up') + 'Import Excel</button>' : '') + '</div>'; return; }
    if (!semua.length) { box.innerHTML = '<div class="card">' + emptyBox('search', 'Tidak ada yang cocok', 'Ubah kata kunci atau filter untuk melihat data lain.', '<button class="btn btn-soft" data-act="reset">Reset filter</button>') + '</div>'; return; }
    const tbl = '<div class="table-card desk-only"><div class="table-wrap"><table class="t"><thead><tr>' + (admin ? '<th class="c"><label class="check"><input type="checkbox" data-cekall aria-label="Pilih semua di halaman"></label></th>' : '') +
      '<th>No</th><th>Nama Lengkap</th><th>No. HP / WhatsApp</th><th>Status Ujian</th><th class="c">Daftar Ulang</th><th>Pembayaran</th><th>Respon</th><th>Catatan</th><th>Asrama</th><th>Sumber Info</th>' + (admin ? '<th class="c">Aksi</th>' : '') + '</tr></thead><tbody>' +
      rows.map((p, i) => '<tr data-id="' + p.id + '" class="clickable ' + (st.sel.has(p.id) ? 'sel' : '') + '">' + (admin ? '<td class="c no-open"><label class="check"><input type="checkbox" data-cek="' + p.id + '" ' + (st.sel.has(p.id) ? 'checked' : '') + '></label></td>' : '') +
        '<td class="r muted">' + String(off + i + 1).padStart(2, '0') + '</td>' +
        '<td><div class="person"><span class="avatar sm">' + esc(F.inisial(p.nama)) + '</span><div><div class="nm">' + esc(p.nama) + (p.f.T ? ' <span class="badge b-info plain">Tahfiz</span>' : '') + '</div><div class="sm">' + esc(p.prodi + ' · ' + kelasLabel(p.jalur)) + (angGel(p) ? ' · ' + esc(angGel(p)) : '') + '</div></div></div></td>' +
        '<td class="no-open">' + (hpValid(p.no_hp) ? '<a class="hp" href="' + waLink(p.no_hp) + '" target="_blank" rel="noopener">' + ic('phone', 'sm') + fmtHp(p.no_hp) + '</a> ' + waBadge(p.status_wa) : '<span class="badge b-bad plain">' + esc(p.no_hp || 'kosong') + ' · tidak valid</span>') + '</td>' +
        '<td>' + ujianBadge(p.f) + '</td><td class="c"><span class="tick ' + (p.f.D ? 'y' : 'n') + '" title="Daftar ulang = Uang Pangkal lunas">' + ic(p.f.D ? 'check' : 'x', 'sm') + '</span></td>' +
        '<td>' + bayarMini(p) + '</td><td class="no-open">' + (admin ? respSel(p) : responBadge(p.respon)) + '</td>' +
        '<td>' + (p.catatan ? '<span class="tag-mini clamp2" style="max-width:180px;white-space:normal">' + esc(p.catatan) + '</span>' : '<span class="muted">—</span>') + '</td>' +
        '<td>' + esc(p.asrama || '—') + '</td><td>' + (p.info ? '<span class="tag-mini">' + esc(p.info) + '</span>' : '—') + '</td>' +
        (admin ? '<td class="c no-open"><button class="btn btn-ghost btn-icon sm" data-act="ubah" data-id="' + p.id + '" title="Ubah data" aria-label="Ubah data ' + esc(p.nama) + '">' + ic('pencil', 'sm') + '</button></td>' : '') + '</tr>').join('') + '</tbody></table></div>' +
      '<div class="table-foot"><span>Menampilkan <b>' + (off + 1) + '–' + (off + rows.length) + '</b> dari <b>' + F.n(semua.length) + '</b> data</span>' + pagerHtml(semua.length, st.page, st.per) + '</div></div>';
    const lbl = v => { const a = artiBayar(v); return '<b style="color:var(' + (a === 'lunas' ? '--ok-fg' : a === 'cicil' ? '--warn-fg' : '--muted') + ')">' + esc(v || 'Belum') + '</b>'; };
    const kartu = '<div class="mlist">' + rows.map(p => '<div class="mcard" data-id="' + p.id + '"><div class="top"><div data-open style="min-width:0;cursor:pointer"><div class="nm">' + esc(p.nama) + ' ' + (p.respon !== '-' ? responBadge(p.respon) : '') + '</div>' +
      '<div class="sub">' + esc(prodiLabel(p.prodi)) + ' (' + p.prodi + ') · ' + esc(kelasLabel(p.jalur)) + '</div></div>' +
      '<div class="acts">' + (hpValid(p.no_hp) ? '<a class="round-btn call" href="tel:' + hp08(p.no_hp) + '" aria-label="Telepon">' + ic('phone', 'sm') + '</a><a class="round-btn wa" href="' + waLink(p.no_hp) + '" target="_blank" rel="noopener" aria-label="WhatsApp">' + ic('message-circle', 'sm') + '</a>' : '') + '</div></div>' +
      '<div class="kv" data-open><div><span>Ujian</span><b>' + (p.f.u === '1' ? '<span style="color:var(--ok-fg)">Lulus</span>' : p.f.u === '0' ? '<span style="color:var(--bad-fg)">Tidak lulus</span>' : 'Belum tes') + '</b></div>' +
      '<div><span>Registrasi</span>' + lbl(p.registrasi) + '</div><div><span>Uang Pangkal</span>' + lbl(p.pangkal) + '</div><div><span>UKT</span>' + lbl(p.ukt) + '</div></div>' +
      '<div class="chips">' + (angGel(p) ? '<span class="tag-mini">' + ic('calendar', 'sm') + esc(angGel(p)) + '</span>' : '') + (p.asrama ? '<span class="tag-mini">' + ic('house', 'sm') + esc(p.asrama) + '</span>' : '') + (p.info ? '<span class="tag-mini">' + esc(p.info) + '</span>' : '') +
      (p.f.T ? '<span class="tag-mini">' + ic('book-open', 'sm') + 'Tahfiz</span>' : '') + (p.catatan ? '<span class="tag-mini">' + esc(p.catatan.slice(0, 40)) + '</span>' : '') + '</div>' +
      (admin ? '<div class="row mt12"><label class="check"><input type="checkbox" data-cek="' + p.id + '" ' + (st.sel.has(p.id) ? 'checked' : '') + '> Pilih</label><button class="btn btn-soft btn-sm" data-act="ubah" data-id="' + p.id + '">' + ic('pencil', 'sm') + 'Ubah</button><div style="margin-left:auto;max-width:52%">' + respSel(p) + '</div></div>' : '') + '</div>').join('') +
      '<div class="row" style="justify-content:center">' + pagerHtml(semua.length, st.page, st.per) + '</div><p class="small muted" style="text-align:center">Menampilkan ' + (off + 1) + '–' + (off + rows.length) + ' dari ' + F.n(semua.length) + ' data</p></div>';
    box.innerHTML = tbl + kartu;
  }
  function renderBulk(el) {
    const box = el.querySelector('[data-r="bulk"]'), n = st.sel.size, total = saring().length;
    box.innerHTML = n && isAdmin() ? '<div class="bulkbar"><b>' + n + ' dipilih</b>' + (n < total ? '<button class="btn btn-ghost btn-sm" style="color:#fff;text-decoration:underline" data-act="pilih-semua">Pilih semua ' + F.n(total) + ' hasil filter</button>' : '') +
      '<button class="btn btn-ok btn-sm" data-act="bayar-sel">' + ic('wallet', 'sm') + 'Set pembayaran</button>' +
      '<select class="select" data-act-sel style="width:auto;min-height:36px;color:var(--text)"><option value="">Ubah respon…</option>' + MASTER.respon.filter(x => x.aktif !== false).map(o => '<option value="' + esc(o.kode) + '">' + esc(o.nama) + '</option>').join('') + '<option value="__auto">Kembalikan otomatis</option></select>' +
      '<button class="btn btn-soft btn-sm" data-act="wa-sel">' + ic('send', 'sm') + 'Kirim WA</button><button class="btn btn-soft btn-sm" data-act="surat-sel">' + ic('file-pen-line', 'sm') + 'Buat surat</button>' +
      '<button class="btn btn-danger btn-sm" data-act="hapus-sel">' + ic('trash-2', 'sm') + 'Hapus</button><button class="btn btn-ghost btn-sm" style="color:#fff" data-act="batal-sel">Batal</button></div>' : '';
    const s = box.querySelector('[data-act-sel]'); if (s) s.onchange = () => { if (s.value) ubahRespon(Array.from(st.sel), s.value === '__auto' ? '' : s.value); };
  }
  async function aksi(el, b) {
    const a = b.dataset.act;
    if (a === 'tempel') bukaTempel();
    if (a === 'impor') bukaImpor();
    if (a === 'excel') eksporData();
    if (a === 'refresh') syncNow().then(r => r.success && toast('Data sudah terbaru.'));
    if (a === 'reset') { st.f = { prodi: '', kelas: '', bayar: '', tahfiz: '', respon: '' }; st.q = ''; st.page = 1; Pages.mahasiswa.render(el); }
    if (a === 'wa' || a === 'wa-sel') {
      const ids = a === 'wa-sel' ? Array.from(st.sel) : saring().map(p => p.id);
      if (!ids.length) return toast('Tidak ada penerima pada filter ini.', 'warn');
      App.prefill.blast = { respon: st.f.respon && st.f.respon !== '-' ? st.f.respon : 'Umum', jalur: st.f.kelas ? [st.f.kelas] : [], prodi: st.f.prodi ? [st.f.prodi] : [], ids: a === 'wa-sel' || st.q || st.f.bayar || st.f.tahfiz || st.f.respon === 'Belum Daftar Ulang' ? ids : null };
      go('blast');
    }
    if (a === 'surat-sel') { App.prefill.massal = { ids: Array.from(st.sel) }; go('dokumen', 'massal'); }
    if (a === 'batal-sel') { st.sel.clear(); renderList(el); renderBulk(el); }
    if (a === 'pilih-semua') { saring().forEach(p => st.sel.add(p.id)); renderList(el); renderBulk(el); }
    if (a === 'ubah') formUbah(App.P.find(p => p.id === b.dataset.id));
    if (a === 'bayar-sel') bayarMassal(el);
    if (a === 'hapus-sel') {
      if (!(await confirmBox({ title: 'Hapus ' + st.sel.size + ' pendaftar?', pesan: 'Data terpilih dihapus permanen dari database. Tindakan ini tercatat di log.', ok: 'Hapus', danger: true }))) return;
      const r = await api('pendaftarHapus', { ids: Array.from(st.sel) }); toast(r.message, r.success ? 'ok' : 'err'); if (r.success) { st.sel.clear(); renderBulk(el); }
    }
    if (a === 'kosongkan') {
      if (!(await confirmBox({ title: 'Kosongkan semua data pendaftar?', pesan: 'Seluruh ' + App.P.length + ' baris akan dihapus. Snapshot grafik lama tetap tersimpan.', ketik: 'HAPUS SEMUA', ok: 'Kosongkan', danger: true }))) return;
      const r = await api('pendaftarHapus', { semua: true, konfirmasi: 'HAPUS SEMUA' }); toast(r.message, r.success ? 'ok' : 'err');
    }
  }
  /** v1.2: centang banyak nama → set Lunas sekaligus untuk Registrasi / Uang Pangkal / UKT */
  function bayarMassal(el) {
    const ids = Array.from(st.sel), lunas = (MASTER.bayar.find(x => x.arti === 'lunas') || {}).nama || 'Lunas';
    const sel = k => '<select class="select" data-bk="' + k + '"><option value="__tetap__">— tidak diubah —</option>' + MASTER.bayar.filter(x => x.aktif).map(x => '<option>' + esc(x.nama) + '</option>').join('') + '</select>';
    const m = modal({ title: 'Set pembayaran ' + ids.length + ' pendaftar', size: 'narrow',
      body: '<div class="row mb16"><button class="btn btn-ok btn-sm" data-q="semua">' + ic('check', 'sm') + 'Semua ' + esc(lunas) + '</button><button class="btn btn-soft btn-sm" data-q="pangkal">Uang Pangkal ' + esc(lunas) + '</button><button class="btn btn-soft btn-sm" data-q="ukt">UKT ' + esc(lunas) + '</button></div>' +
        KOMP.map(k => '<div class="field"><label>' + k[1] + '</label>' + sel(k[0]) + '</div>').join('') +
        '<div class="help">Uang Pangkal berstatus ' + esc(lunas) + ' otomatis terhitung <b>Daftar Ulang</b> di Dasbor.</div>',
      foot: '<button class="btn btn-ghost" data-x>Batal</button><button class="btn btn-primary" id="bkOk">' + ic('check') + 'Terapkan</button>' });
    m.el.addEventListener('click', e => { const q = e.target.closest('[data-q]'); if (!q) return;
      KOMP.forEach(k => { m.el.querySelector('[data-bk="' + k[0] + '"]').value = q.dataset.q === 'semua' || q.dataset.q === k[0] ? lunas : '__tetap__'; }); });
    $('#bkOk').onclick = async e => {
      const set = {}; KOMP.forEach(k => { const v = m.el.querySelector('[data-bk="' + k[0] + '"]').value; if (v !== '__tetap__') set[k[0]] = v; });
      if (!Object.keys(set).length) return toast('Pilih status minimal untuk satu komponen.', 'warn');
      busy(e.currentTarget, true, 'Menyimpan…'); const r = await api('pendaftarBayar', { ids, set }); busy($('#bkOk'), false);
      toast(r.message, r.success ? 'ok' : 'err'); if (r.success) { m.close(); st.sel.clear(); renderBulk(el); }
    };
  }
  async function ubahRespon(ids, nilai) {
    const simpan = ids.map(id => { const p = App.P.find(x => x.id === id); return p && [p, p.respon, p.respon_manual]; }).filter(Boolean);
    simpan.forEach(([p]) => { p.respon_manual = nilai; if (nilai) p.respon = nilai; });
    const el = $('.page[data-page="mahasiswa"]'); if (el) renderList(el);
    const r = await api('pendaftarRespon', { ids, respon: nilai });
    if (!r.success) { simpan.forEach(([p, a, b]) => { p.respon = a; p.respon_manual = b; }); if (el) renderList(el); toast(r.message, 'err'); }
    else toast(r.message);
  }
  function detail(id) {
    const p = App.P.find(x => x.id === id); if (!p) return;
    let ek = {}; try { ek = p.ekstra ? JSON.parse(p.ekstra) : {}; } catch (e) { }
    const baris = [['Program kelas', kelasLabel(p.jalur)], ['Prodi', prodiLabel(p.prodi) + ' (' + p.prodi + ')'], ['Angkatan', p.angkatan || '-'], ['Gelombang', p.gelombang || '-'],
      ['No HP', fmtHp(p.no_hp) + (hpValid(p.no_hp) ? '' : ' (tidak valid)')], ['Status WA', p.status_wa || 'Belum dicek'], ['Ujian', p.ujian || 'Belum Tes'], ['Registrasi', p.registrasi || 'Belum'],
      ['Uang pangkal', p.pangkal || 'Belum'], ['UKT', p.ukt || 'Belum'], ['Depo', p.depo || '-'], ['Asrama', p.asrama || '-'], ['Sumber info', p.info || '-'], ['Tahfiz', p.tahfizh || '-'],
      ['Tanggal daftar', p.tanggal_daftar ? F.tgl(p.tanggal_daftar) : '-'], ['Catatan', p.catatan || '-'], ['Respon', responNama(p.respon) + (p.respon_manual ? ' (diubah manual)' : ' (otomatis)')], ['Diperbarui', F.tglJam(p.diperbarui)]]
      .concat(Object.keys(ek).map(k => [k.replace(/_/g, ' '), ek[k]]));
    const m = modal({ drawer: true, title: esc(p.nama), sub: bayarBadge(p.f) + ' ' + responBadge(p.respon),
      body: '<dl class="kv-list">' + baris.map(b => '<dt>' + esc(b[0]) + '</dt><dd>' + esc(b[1]) + '</dd>').join('') + '</dl>',
      foot: (hpValid(p.no_hp) ? '<a class="btn btn-white" href="tel:' + hp08(p.no_hp) + '">' + ic('phone') + 'Telepon</a><a class="btn btn-ok" href="' + waLink(p.no_hp, "Assalamu'alaikum " + p.nama + ',') + '" target="_blank" rel="noopener">' + ic('message-circle') + 'WhatsApp</a>' : '') +
        (isAdmin() ? '<button class="btn btn-soft" data-surat>' + ic('file-pen-line') + 'Buat surat</button><button class="btn btn-primary" data-ubah>' + ic('pencil') + 'Ubah data</button>' : '') });
    const ub = m.el.querySelector('[data-ubah]'); if (ub) ub.onclick = () => { m.close(); formUbah(p); };
    const su = m.el.querySelector('[data-surat]'); if (su) su.onclick = () => { m.close(); if (window.Dok) Dok.buatDari('pendaftar', p.id); };
  }
  function eksporData() {
    const rows = saring(); if (!rows.length) return toast('Tidak ada data pada filter ini.', 'warn');
    const KOL = ['No', 'Angkatan', 'Gelombang', 'Program Kelas', 'Prodi', 'Nama', 'No HP', 'Ujian', 'Registrasi', 'Uang Pangkal', 'UKT', 'Catatan', 'Depo', 'Asrama', 'Sumber Info', 'Tahfiz', 'Respon', 'Respon Manual', 'Status WA', 'Tanggal Daftar', 'Diperbarui'];
    const aoa = [KOL].concat(rows.map((p, i) => [i + 1, p.angkatan, p.gelombang, kelasLabel(p.jalur), p.prodi, p.nama, p.no_hp, p.ujian || 'Belum Tes', p.registrasi, p.pangkal, p.ukt, p.catatan, p.depo, p.asrama, p.info, p.tahfizh, responNama(p.respon), p.respon_manual, p.status_wa, p.tanggal_daftar, F.tglJam(p.diperbarui)]));
    unduhXlsx('Data-Mahasiswa-' + (st.f.kelas || 'Semua').replace(/\W+/g, '') + (st.f.prodi ? '-' + st.f.prodi : '') + '-' + tglFile() + '.xlsx', [{ nama: 'Data Mahasiswa', aoa }], 'Data Mahasiswa (' + rows.length + ' baris, filter aktif)');
  }

  /* =========================== TEMPEL DATA =========================== */
  const ALIAS = {
    nama: ['nama', 'namalengkap', 'name', 'namamahasiswa', 'namacalon', 'namapendaftar', 'namacalonmahasiswa', 'namasiswa'],
    no_hp: ['nohp', 'hp', 'nomorhp', 'nowa', 'wa', 'whatsapp', 'notelp', 'telepon', 'telp', 'nomorwa', 'nohpwa', 'kontak', 'nomorwhatsapp', 'hpwa', 'notlp', 'nohandphone'],
    jalur: ['programkelas', 'program', 'kelas', 'jeniskelas', 'kelaskuliah', 'waktukuliah', 'jalurkelas', 'jalur', 'jalurmasuk'],
    prodi: ['prodi', 'programstudi', 'jurusan', 'studi', 'pilihanprodi', 'pilihan1'],
    ujian: ['ujian', 'tes', 'test', 'statusujian', 'hasiltes', 'hasilujian', 'seleksi', 'hasilseleksi', 'statustes', 'nilaiujian'],
    registrasi: ['registrasi', 'daftarulang', 'reg', 'herregistrasi', 'regis', 'du', 'statusregistrasi'],
    pangkal: ['pangkal', 'uangpangkal', 'up', 'uangmasuk'], ukt: ['ukt', 'spp', 'uangkuliah', 'bayarukt', 'pembayaranukt'],
    lunas: ['lunas', 'statuslunas', 'pelunasan', 'statuspembayaran'], catatan: ['catatan', 'keterangan', 'ket', 'note', 'notes', 'status'],
    depo: ['depo', 'deposit', 'dp', 'nominaldepo'], asrama: ['asrama', 'kamar', 'pilihanasrama'],
    info: ['info', 'sumberinfo', 'sumberinformasi', 'tahudari', 'informasi', 'sumber', 'infodari'],
    tahfizh: ['tahfizh', 'tahfidz', 'tahfiz', 'programtahfizh', 'tahfidzh', 'hafalan'],
    tanggal_daftar: ['tanggaldaftar', 'tgldaftar', 'tanggal', 'waktudaftar', 'timestamp', 'tglpendaftaran', 'tanggalpendaftaran', 'tgl']
  };
  const FIELD = [['', '(abaikan kolom)'], ['nama', 'Nama'], ['no_hp', 'No HP / WA'], ['jalur', 'Program Kelas'], ['prodi', 'Prodi'], ['ujian', 'Ujian'], ['registrasi', 'Registrasi'], ['pangkal', 'Uang Pangkal'],
    ['ukt', 'UKT'], ['lunas', 'Lunas'], ['catatan', 'Catatan'], ['depo', 'Depo'], ['asrama', 'Asrama'], ['info', 'Sumber Info'], ['tahfizh', 'Tahfizh'], ['tanggal_daftar', 'Tanggal Daftar'], ['ekstra', 'Simpan sebagai info tambahan']];
  const nh = h => String(h || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  function normJalur(v) { const it = cariM('kelas', v); if (it) return it.kode; const l = normJalurLama(v); return l && JALUR.indexOf(l) > -1 ? l : ''; }
  function normProdi(v) { const it = cariM('prodi', v); if (it) return it.kode; const l = normProdiLama(v); return l && PRODI.indexOf(l) > -1 ? l : ''; }
  function normJalurLama(v) { const s = String(v || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); if (!s) return '';
    if (/akhwat|putri|perempuan|banat/.test(s)) return 'Inter Akhwat'; if (/ikhwan|putra|laki|banin/.test(s)) return 'Inter Ikhwan';
    if (/sore|karyawan|malam|eksekutif|^h$|^s$|hybrid/.test(s)) return 'Sore'; if (/reg|pagi|siang|^r$|^a$/.test(s)) return 'Reguler'; return ''; }
  function normProdiLama(v) { const s = String(v || '').toLowerCase().replace(/[^a-z' ]/g, ' ').replace(/\s+/g, ' ').trim(); if (!s) return '';
    if (s === 'hes' || /hukum ekonomi|muamalah|hukum bisnis/.test(s)) return 'HES'; if (s === 'ei' || s === 'es' || /ekonomi (islam|syariah)|perbankan/.test(s)) return 'EI';
    if (s === 'pai' || /pendidikan agama|tarbiyah/.test(s)) return 'PAI'; if (s === 'iat' || /tafsir|al ?qur|quran/.test(s)) return 'IAT'; return ''; }
  const KOSONG = /^(|0|-|–|—|x|no|n|tidak|tdk|belum|blm|false|kosong|tidak ada|batal|null)$/i;

  function parseTabel(teks) {
    teks = String(teks || '').replace(/\r\n?/g, '\n');
    const awal = teks.split('\n').slice(0, 20), adaTab = awal.some(l => l.indexOf('\t') > -1), l0 = awal.find(l => /[;,]/.test(l)) || '';   // judul tanpa tab di baris 1 tidak boleh menentukan pemisah
    const delim = adaTab ? '\t' : (l0.split(';').length > l0.split(',').length ? ';' : ',');
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < teks.length; i++) {
      const c = teks[i];
      if (q) { if (c === '"') { if (teks[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"' && cell === '') q = true;
      else if (c === delim) { row.push(cell); cell = ''; }
      else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.map(r => r.map(x => String(x).trim())).filter(r => r.some(x => x !== ''));
  }
  function tebakPeta(rows, adaHeader) {
    const lebar = Math.max(...rows.map(r => r.length)), peta = new Array(lebar).fill(''), dipakai = {};
    if (adaHeader) {
      // v1.2: bila dua judul cocok untuk kolom yang sama (mis. "Jalur" seleksi & "Program" kelas), pilih yang isinya dikenali master data
      const data = rows.slice(1, 60), kenal = (i, k) => data.filter(r => { const v = r[i]; return v && (k === 'jalur' ? normJalur(v) : k === 'prodi' ? normProdi(v) : true); }).length, kand = {};
      rows[0].forEach((h, i) => { const n = nh(h), f = Object.keys(ALIAS).find(k => ALIAS[k].indexOf(n) > -1); if (f) (kand[f] = kand[f] || []).push(i); else if (n && !/^no$|^nomor$/.test(n)) peta[i] = 'ekstra'; });
      Object.keys(kand).forEach(f => { const L = kand[f], best = L.length > 1 ? L.slice().sort((a, b) => kenal(b, f) - kenal(a, f) || a - b)[0] : L[0]; L.forEach(i => { peta[i] = i === best ? f : 'ekstra'; }); });
    }
    else {
      const contoh = rows.slice(0, 30);
      for (let i = 0; i < lebar; i++) {
        const v = contoh.map(r => r[i] || '').filter(Boolean), r = fn => v.length && v.filter(fn).length / v.length >= .6;
        if (!dipakai.no_hp && r(x => hpValid(x))) { peta[i] = 'no_hp'; dipakai.no_hp = 1; }
        else if (!dipakai.prodi && r(x => normProdi(x))) { peta[i] = 'prodi'; dipakai.prodi = 1; }
        else if (!dipakai.jalur && r(x => normJalur(x) && x.length > 2)) { peta[i] = 'jalur'; dipakai.jalur = 1; }
        else if (!dipakai.nama && r(x => /^[A-Za-z][A-Za-z.' ]{3,}$/.test(x))) { peta[i] = 'nama'; dipakai.nama = 1; }
      }
    }
    return peta;
  }
  /* =============== v1.2: UBAH DATA SATU PENDAFTAR (pilihan dari master data) =============== */
  const tertanda = v => { const s = String(v == null ? '' : v).trim(); return !!s && !KOSONG.test(s); };
  function ujianSt(v) { const it = cariM('ujian', v); if (it && it.arti) return it.arti === 'lulus' ? 'LULUS' : it.arti === 'tidak_lulus' ? 'TL' : 'BELUM';
    const s = String(v || '').trim().toLowerCase(); if (!s || KOSONG.test(s)) return 'BELUM'; if (/tidak\s*lulus|tdk\s*lulus|gagal|^tl$|tidak lolos|ditolak/.test(s)) return 'TL'; return 'LULUS'; }
  function responAuto(d) {
    if (/(mengundurkan|undur)\s*diri|mundur|resign|batal\s*(daftar|kuliah)/i.test(d.catatan || '')) return 'Mengundurkan Diri';
    const u = ujianSt(d.ujian); if (u === 'BELUM') return 'Belum Tes'; if (u === 'LULUS' && artiBayar(d.pangkal) !== 'lunas') return 'Belum Daftar Ulang'; return '-';
  }
  function formUbah(p) {
    if (!p || !isAdmin()) return;
    const pilihan = (L, cur, kosong) => { const ada = L.some(x => nk(x[0]) === nk(cur)); return (kosong !== undefined ? '<option value="">' + kosong + '</option>' : '') +
      L.map(x => '<option value="' + esc(x[0]) + '" ' + (nk(x[0]) === nk(cur) && cur ? 'selected' : '') + '>' + esc(x[1]) + '</option>').join('') + (cur && !ada ? '<option selected value="' + esc(cur) + '">' + esc(cur) + ' (nilai lama)</option>' : ''); };
    const inp = (f, l, t) => '<div class="field"><label for="u_' + f + '">' + l + '</label><input class="input" id="u_' + f + '" data-u="' + f + '" type="' + (t || 'text') + '" value="' + esc(p[f] || '') + '"></div>';
    const sel = (f, l, html) => '<div class="field"><label for="u_' + f + '">' + l + '</label><select class="select" id="u_' + f + '" data-u="' + f + '">' + html + '</select></div>';
    const ujianCur = cariM('ujian', p.ujian) ? cariM('ujian', p.ujian).nama : (ujianSt(p.ujian) === 'BELUM' ? '' : p.ujian);
    const bayar = f => sel(f, { registrasi: 'Registrasi', pangkal: 'Uang Pangkal', ukt: 'UKT' }[f], pilihan(MASTER.bayar.filter(x => x.aktif || nk(x.nama) === nk(p[f])).map(x => [x.nama, x.nama]), cariM('bayar', p[f]) ? cariM('bayar', p[f]).nama : p[f], '— Belum —'));
    const kat = (App.data.meta || {}).infoKat || [];
    const m = modal({ drawer: true, title: 'Ubah data pendaftar', sub: esc(p.nama) + (p.angkatan ? ' · Angkatan ' + esc(p.angkatan) + (p.gelombang ? ' · ' + esc(p.gelombang) : '') : ''),
      body: '<div class="form-grid">' + inp('nama', 'Nama lengkap *') + inp('no_hp', 'No HP / WhatsApp', 'tel') +
        sel('jalur', 'Program kelas *', pilihan(MASTER.kelas.filter(x => x.aktif || x.kode === p.jalur).map(x => [x.kode, x.nama]), p.jalur)) +
        sel('prodi', 'Prodi *', pilihan(MASTER.prodi.filter(x => x.aktif || x.kode === p.prodi).map(x => [x.kode, x.kode + ' — ' + x.nama]), p.prodi)) +
        sel('ujian', 'Status ujian', pilihan(MASTER.ujian.filter(x => x.aktif && x.arti !== 'belum').map(x => [x.nama, x.nama]), ujianCur, (MASTER.ujian.find(x => x.arti === 'belum') || {}).nama || 'Belum Tes')) +
        inp('tanggal_daftar', 'Tanggal daftar', 'date') + '</div>' +
        '<hr class="divider"><div class="flabel mb8">Pembayaran <span class="opt">Uang Pangkal lunas = terhitung Daftar Ulang</span></div><div class="form-grid">' + bayar('registrasi') + bayar('pangkal') + bayar('ukt') + inp('depo', 'Depo') + '</div>' +
        '<hr class="divider"><div class="form-grid">' + sel('asrama', 'Asrama', pilihan(MASTER.asrama.filter(x => x.aktif || nk(x.nama) === nk(p.asrama)).map(x => [x.nama, x.nama]), cariM('asrama', p.asrama) ? cariM('asrama', p.asrama).nama : p.asrama, '—')) +
        sel('info', 'Sumber informasi', pilihan(kat.map(k => [k, k]), p.info, '—')) + '</div>' +
        '<div class="field"><label>Program Tahfiz</label><label class="check"><span class="switch"><input type="checkbox" id="u_thf" ' + (tertanda(p.tahfizh) ? 'checked' : '') + '></span> Ikut program Tahfiz</label></div>' +
        '<div class="field"><label>Catatan</label><textarea class="textarea" data-u="catatan" rows="3">' + esc(p.catatan || '') + '</textarea><div class="help">Tulis "mengundurkan diri" agar status otomatis menjadi Mengundurkan Diri.</div></div>' +
        '<div class="field"><label>Respon tindak lanjut</label><select class="select" data-u-resp><option value="">Otomatis (ikuti data)</option>' + MASTER.respon.filter(x => x.aktif !== false || x.kode === p.respon_manual)
          .map(o => '<option value="' + esc(o.kode) + '" ' + ((p.respon_manual || '') === o.kode ? 'selected' : '') + '>' + esc(o.nama) + '</option>').join('') + '</select><div class="help" id="uPrev"></div></div>',
      foot: '<button class="btn btn-danger" data-hapus>' + ic('trash-2') + 'Hapus</button><button class="btn btn-ghost" data-x>Batal</button><button class="btn btn-primary" data-simpan>' + ic('check') + 'Simpan perubahan</button>' });
    const ambil = () => { const d = {}; $$('[data-u]', m.el).forEach(i => { d[i.dataset.u] = i.value.trim(); }); d.tahfizh = $('#u_thf').checked ? (tertanda(p.tahfizh) ? p.tahfizh : 'ya') : ''; return d; };
    const prev = () => { const d = ambil(), man = m.el.querySelector('[data-u-resp]').value, auto = responAuto(d);
      $('#uPrev').innerHTML = 'Respon setelah disimpan: ' + responBadge(man || auto) + (man ? ' <span class="muted">(manual)</span>' : ' <span class="muted">(otomatis dari data)</span>'); };
    m.el.addEventListener('change', prev); m.el.addEventListener('input', prev); prev();
    m.el.querySelector('[data-simpan]').onclick = async e => {
      const d = ambil(); if (!d.nama) return toast('Nama wajib diisi.', 'warn');
      busy(e.currentTarget, true, 'Menyimpan…');
      const r = await api('pendaftarUbah', { id: p.id, data: d, respon_manual: m.el.querySelector('[data-u-resp]').value });
      busy(m.el.querySelector('[data-simpan]'), false); toast(r.message, r.success ? 'ok' : 'err'); if (r.success) m.close();
    };
    m.el.querySelector('[data-hapus]').onclick = async () => {
      if (!(await confirmBox({ title: 'Hapus ' + p.nama + '?', pesan: 'Data pendaftar ini dihapus permanen dari database. Tindakan ini tercatat di log.', ok: 'Hapus', danger: true }))) return;
      const r = await api('pendaftarHapus', { ids: [p.id] }); toast(r.message, r.success ? 'ok' : 'err'); if (r.success) { st.sel.delete(p.id); m.close(); }
    };
  }

  /* =============== v1.1: TEMPEL DATA — PER KOLOM ATAU TABEL =============== */
  const KOLOM = [['nama', 'Nama *'], ['no_hp', 'No HP / WA'], ['jalur', 'Program Kelas'], ['prodi', 'Prodi'], ['ujian', 'Ujian'], ['registrasi', 'Registrasi'], ['pangkal', 'Uang Pangkal'],
    ['ukt', 'UKT'], ['lunas', 'Lunas'], ['catatan', 'Catatan'], ['depo', 'Depo'], ['asrama', 'Asrama'], ['info', 'Sumber Info'], ['tahfizh', 'Tahfizh'], ['tanggal_daftar', 'Tgl Daftar']];
  /** Satu kolom dari Excel → array nilai. Sel kosong DIPERTAHANKAN agar baris tetap sejajar antarkolom. */
  function parseKolom(teks) {
    teks = String(teks || '').replace(/\r\n?/g, '\n');
    const out = []; let cell = '', q = false;
    for (let i = 0; i < teks.length; i++) {
      const c = teks[i];
      if (q) { if (c === '"') { if (teks[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"' && cell === '') q = true;
      else if (c === '\n') { out.push(cell); cell = ''; }
      else cell += c;
    }
    out.push(cell);
    if (out.length && out[out.length - 1] === '') out.pop();              // hanya baris baru penutup dari Excel
    if (out.every(x => !x.trim())) return [];
    return out.map(x => x.replace(/\t/g, ' ').replace(/\s*\n\s*/g, ' ').trim());
  }
  /** Tabel utuh (dengan/tanpa judul, judul boleh di baris ke-2/3) → isi per kolom + kolom lain yang perlu dipilih tujuannya. */
  function tabelKeKolom(teks) {
    const rows = parseTabel(teks); if (!rows.length) return null;
    let hi = -1;
    for (let i = 0; i < Math.min(15, rows.length); i++) if (rows[i].filter(h => Object.keys(ALIAS).some(k => ALIAS[k].indexOf(nh(h)) > -1)).length >= 2) { hi = i; break; }
    const data = hi >= 0 ? rows.slice(hi + 1) : rows, H = hi >= 0 ? rows[hi] : [], lebar = Math.max(...rows.map(r => r.length));
    const peta = hi >= 0 ? tebakPeta([H].concat(data), true) : tebakPeta(data, false), kol = {}, ekstra = [];
    for (let c = 0; c < lebar; c++) {
      const nilai = data.map(r => (r[c] == null ? '' : String(r[c]).replace(/\s*\n\s*/g, ' '))), f = peta[c];
      if (f && f !== 'ekstra' && !kol[f]) kol[f] = nilai.join('\n');
      else if (nilai.some(v => v.trim())) { const judul = String(H[c] || '').trim() || 'Kolom ' + (c + 1); ekstra.push({ judul, teks: nilai.join('\n'), tujuan: /^no\.?$|^nomor$|^#$/i.test(judul) ? 'abaikan' : 'ekstra' }); }
    }
    return { kol, ekstra, judulBaris: hi + 1, baris: data.length };
  }
  function nilaiItems(list, bJ, bP) {
    const items = list.map(({ i, src }) => {
      const j = normJalur(src.jalur) || normJalur(bJ), p = normProdi(src.prodi) || normProdi(bP) || ((MASTER.kelas.find(k => k.kode === j) || {}).arti || '');
      return { i, src, j, p, nama: String(src.nama || '').trim(), hp: hp08(src.no_hp), st: 'ok', pesan: [] };
    });
    const perNama = {}, perKunci = {}, perHp = {};
    items.forEach(it => { const kn = it.nama.toLowerCase().replace(/[^a-z]/g, ''); (perNama[kn] = perNama[kn] || []).push(it);
      const k = (hpValid(it.hp) ? it.hp : 'x') + '|' + kn; (perKunci[k] = perKunci[k] || []).push(it); if (hpValid(it.hp)) (perHp[it.hp] = perHp[it.hp] || []).push(it); });
    items.forEach(it => {
      const bad = m => { it.st = 'bad'; it.pesan.push(m); }, warn = m => { if (it.st !== 'bad') it.st = 'warn'; it.pesan.push(m); };
      if (!it.nama) bad('Nama kosong'); else if (/^(jumlah|total|sub ?total|rekap)$/i.test(it.nama)) bad('Baris jumlah/total');
      if (!it.j) bad('Program kelas tidak dikenali' + (it.src.jalur ? ' ("' + it.src.jalur + '") — tambahkan di Master Data atau sebagai alias' : ' — isi kolom Program Kelas atau pilih bawaan'));
      if (!it.p) bad('Prodi tidak dikenali' + (it.src.prodi ? ' ("' + it.src.prodi + '")' : ' — isi kolom Prodi atau pilih Prodi bawaan'));
      const kn = it.nama.toLowerCase().replace(/[^a-z]/g, ''), k = (hpValid(it.hp) ? it.hp : 'x') + '|' + kn;
      if (it.nama && perKunci[k].length > 1 && perKunci[k][0] !== it) bad('Duplikat baris ' + (perKunci[k][0].i + 1));
      if (!hpValid(it.hp)) warn(it.hp ? 'Nomor HP tidak valid' : 'Nomor HP kosong');
      else if (perHp[it.hp].length > 1 && perHp[it.hp].some(x => x.nama.toLowerCase().replace(/[^a-z]/g, '') !== kn)) warn('Nomor HP dipakai pendaftar lain');
      if (it.nama && perNama[kn].length > 1 && perKunci[k].length === 1) warn('Nama kembar');
      if (it.src.tahfizh && !KOSONG.test(it.src.tahfizh) && it.j && it.j !== 'Sore') warn('Tahfizh di luar kelas Sore');
    });
    return items;
  }
  function bukaTempel() {
    if (!isAdmin()) return;
    const T = { mode: 'kolom', kol: {}, ekstra: [], tabel: '', bJalur: '', bProdi: '', simpan: 'timpa', items: [] };
    const m = modal({ title: 'Tempel data pendaftar', sub: 'Salin dari Excel per kolom (paling aman) atau satu tabel sekaligus.', size: 'xwide', body: '<div data-step></div>', foot: '<div data-foot class="row" style="width:100%;justify-content:flex-end"></div>' });
    const body = m.el.querySelector('[data-step]'), foot = m.el.querySelector('[data-foot]');
    const optJ = v => '<option value="">— dari kolom Program Kelas —</option>' + JALUR.map(j => '<option value="' + esc(j) + '" ' + (v === j ? 'selected' : '') + '>' + esc(kelasLabel(j)) + '</option>').join('');
    const optP = v => '<option value="">— dari kolom Prodi —</option>' + PRODI.map(p => '<option value="' + p + '" ' + (v === p ? 'selected' : '') + '>' + p + ' — ' + esc(prodiLabel(p)) + '</option>').join('');
    const jumlah = () => { let n = 0; KOLOM.forEach(([f]) => { n = Math.max(n, parseKolom(T.kol[f]).length); }); T.ekstra.filter(e => e.tujuan === 'ekstra').forEach(e => { n = Math.max(n, parseKolom(e.teks).length); }); return n; };
    function infoBaris() {
      const n = jumlah(), box = body.querySelector('[data-r="jml"]'); if (!box) return;
      const beda = KOLOM.filter(([f]) => { const c = parseKolom(T.kol[f]).length; return c && c !== n; }).map(([f, l]) => l.replace(' *', '') + ' (' + parseKolom(T.kol[f]).length + ')');
      KOLOM.forEach(([f]) => { const c = parseKolom(T.kol[f]).length, b = body.querySelector('[data-n="' + f + '"]'), card = b && b.closest('.kol-card');
        if (b) b.textContent = c ? c + ' baris' : 'kosong'; if (card) { card.classList.toggle('isi', !!c); card.classList.toggle('beda', !!c && c !== n); } });
      box.innerHTML = '<b>' + F.n(n) + '</b> baris terdeteksi' + (beda.length ? ' <span class="badge b-warn plain">Jumlah baris berbeda: ' + esc(beda.join(', ')) + ' — periksa sel yang terlewat</span>' : (n ? ' <span class="badge b-ok plain">semua kolom sejajar</span>' : ''));
    }
    function langkah1() {
      body.innerHTML = '<div class="tabs mb16"><button class="tab ' + (T.mode === 'kolom' ? 'on' : '') + '" data-mode="kolom">' + ic('layers', 'sm') + 'Isi per kolom</button><button class="tab ' + (T.mode === 'tabel' ? 'on' : '') + '" data-mode="tabel">' + ic('clipboard-paste', 'sm') + 'Tempel tabel sekaligus</button></div>' +
        '<div class="form-grid"><div class="field"><label>Program kelas bawaan <span class="opt">bila kolom Program Kelas dikosongkan</span></label><select class="select" id="tJ">' + optJ(T.bJalur) + '</select></div>' +
        '<div class="field"><label>Prodi bawaan <span class="opt">mis. menempel isi sheet R-HES</span></label><select class="select" id="tP">' + optP(T.bProdi) + '</select></div></div>' +
        (T.mode === 'tabel' ? '<div class="field"><label>Tabel dari Excel <span class="opt">blok tabel termasuk judul kolom → Ctrl+C → Ctrl+V</span></label><textarea class="textarea paste-area" id="tTabel" placeholder="NAMA&#9;NO HP&#9;JALUR&#9;PRODI&#9;UJIAN&#9;…">' + esc(T.tabel) + '</textarea></div>' +
          '<div class="callout info">' + ic('info', 'sm') + '<div>Setelah dibaca, setiap kolom dipindahkan ke kotak per kolom. Kolom yang tidak dikenali bisa Anda arahkan sendiri, dan kolom yang kurang bisa ditempel terpisah.</div></div>'
          : '<div class="callout info mb16">' + ic('info', 'sm') + '<div><b>Cara:</b> di Excel blok <b>isi satu kolom</b> (mis. semua nama, tanpa judul) → Ctrl+C → klik kotak <b>Nama</b> → Ctrl+V. Ulangi untuk kolom lain. Baris ke-1 di setiap kotak adalah orang yang sama, jadi salin dari baris awal yang sama.</div></div>' +
            (T.ekstra.length ? '<div class="card card-pad mb16" style="background:var(--canvas)"><div class="flabel mb8">Kolom lain dari tabel — pilih tujuannya</div>' + T.ekstra.map((e, k) => { const v = parseKolom(e.teks);
              return '<div class="row mb8" style="flex-wrap:nowrap"><span style="flex:1;min-width:0"><b>' + esc(e.judul) + '</b> <span class="small muted">' + v.length + ' baris · contoh: ' + esc(v.filter(Boolean).slice(0, 2).join(', ').slice(0, 60)) + '</span></span>' +
                '<select class="select" style="max-width:240px" data-ek="' + k + '"><option value="ekstra" ' + (e.tujuan === 'ekstra' ? 'selected' : '') + '>Simpan sebagai info tambahan</option><option value="abaikan" ' + (e.tujuan === 'abaikan' ? 'selected' : '') + '>Abaikan</option>' +
                KOLOM.map(([f, l]) => '<option value="' + f + '">→ Masukkan ke ' + l.replace(' *', '') + '</option>').join('') + '</select></div>'; }).join('') + '</div>' : '') +
            '<div class="kol-grid">' + KOLOM.map(([f, l]) => '<div class="kol-card"><div class="row-between"><label for="k_' + f + '">' + l + '</label><span class="small muted" data-n="' + f + '"></span></div>' +
              '<textarea class="textarea paste-area" id="k_' + f + '" data-kol="' + f + '" rows="6" spellcheck="false" placeholder="Tempel kolom ' + esc(l.replace(' *', '')) + '…">' + esc(T.kol[f] || '') + '</textarea></div>').join('') + '</div>' +
            '<div class="row mt12 small" data-r="jml"></div>');
      foot.innerHTML = (T.mode === 'kolom' ? '<button class="btn btn-ghost" data-b="contoh">' + ic('file-text') + 'Isi contoh</button><button class="btn btn-ghost" data-b="kosong">' + ic('rotate-ccw') + 'Kosongkan</button>' : '') +
        '<button class="btn btn-ghost" data-b="batal">Batal</button>' + (T.mode === 'tabel' ? '<button class="btn btn-primary" data-b="baca">Baca tabel ' + ic('arrow-right') + '</button>' : '<button class="btn btn-primary" data-b="periksa">Periksa data ' + ic('arrow-right') + '</button>');
      $('#tJ').onchange = e => { T.bJalur = e.target.value; }; $('#tP').onchange = e => { T.bProdi = e.target.value; };
      $$('[data-mode]', body).forEach(b => b.onclick = () => { if (T.mode === 'tabel') T.tabel = $('#tTabel').value; T.mode = b.dataset.mode; langkah1(); });
      $$('[data-ek]', body).forEach(s => s.onchange = async () => {
        const e = T.ekstra[+s.dataset.ek], v = s.value;
        if (v === 'ekstra' || v === 'abaikan') { e.tujuan = v; infoBaris(); return; }
        if ((T.kol[v] || '').trim() && !(await confirmBox({ title: 'Ganti isi kolom?', pesan: 'Kotak ' + v + ' sudah berisi data. Ganti dengan kolom "' + e.judul + '"?', ok: 'Ganti' }))) { s.value = e.tujuan; return; }
        T.kol[v] = e.teks; T.ekstra.splice(+s.dataset.ek, 1); langkah1();
      });
      $$('[data-kol]', body).forEach(t => {
        t.addEventListener('input', () => { T.kol[t.dataset.kol] = t.value; infoBaris(); });
        t.addEventListener('paste', e => {
          const txt = (e.clipboardData || window.clipboardData).getData('text');
          if (/\t/.test(txt.split(/\r?\n/)[0] || '')) {             // yang ditempel ternyata beberapa kolom → baca sebagai tabel
            e.preventDefault(); bacaTabel(txt, t.dataset.kol); return;
          }
          setTimeout(() => {                                        // buang judul kolom bila ikut tersalin
            const baris = t.value.split(/\r?\n/), f = t.dataset.kol, h = nh(baris[0]);
            if (baris.length > 1 && h && ((ALIAS[f] || []).indexOf(h) > -1 || h === nh((KOLOM.find(k => k[0] === f) || [])[1]))) { t.value = baris.slice(1).join('\n'); toast('Judul kolom "' + baris[0] + '" dibuang otomatis.', 'info', 2500); }
            T.kol[f] = t.value; infoBaris();
          }, 0);
        });
      });
      foot.querySelector('[data-b="batal"]').onclick = m.close;
      const bb = foot.querySelector('[data-b="baca"]'); if (bb) bb.onclick = () => bacaTabel($('#tTabel').value);
      const bp = foot.querySelector('[data-b="periksa"]'); if (bp) bp.onclick = langkah2;
      const bc = foot.querySelector('[data-b="contoh"]'); if (bc) bc.onclick = () => { Object.assign(T.kol, { nama: 'Ahmad Fauzi\nSiti Aminah\nMuhammad Farhan', no_hp: '0812-3456-7890\n089876543210\n085612345678', jalur: 'Reguler\nSore\nReguler', prodi: 'HES\nEI\nPAI', ujian: 'Lulus\nLulus\n', registrasi: 'v\n\n', ukt: 'v\ncicil 2x\n', info: 'Instagram\nTeman\nBrosur' }); langkah1(); };
      const bk = foot.querySelector('[data-b="kosong"]'); if (bk) bk.onclick = () => { T.kol = {}; T.ekstra = []; langkah1(); };
      infoBaris();
    }
    function bacaTabel(teks, mulaiDari) {
      const h = tabelKeKolom(teks); if (!h) return toast('Tempel tabel terlebih dahulu.', 'warn');
      if (mulaiDari && h.judulBaris === 0) {                        // tanpa judul: kolom ke-1 masuk kotak yang diklik, berikutnya ke kotak di sebelahnya
        const awal = KOLOM.findIndex(k => k[0] === mulaiDari), rows = parseTabel(teks); h.kol = {}; h.ekstra = [];
        const lebar = Math.max(...rows.map(r => r.length));
        for (let c = 0; c < lebar; c++) { const k = KOLOM[awal + c]; const v = rows.map(r => r[c] || '').join('\n'); if (k) h.kol[k[0]] = v; else h.ekstra.push({ judul: 'Kolom ' + (c + 1), teks: v, tujuan: 'ekstra' }); }
      }
      Object.keys(h.kol).forEach(f => { T.kol[f] = h.kol[f]; }); T.ekstra = h.ekstra; T.mode = 'kolom';
      langkah1();
      const dibaca = Object.keys(h.kol).map(f => (KOLOM.find(k => k[0] === f) || [f, f])[1].replace(' *', ''));
      toast('Terbaca ' + dibaca.length + ' kolom' + (h.judulBaris ? ' (judul di baris ' + h.judulBaris + ')' : '') + ': ' + dibaca.join(', ') + (h.ekstra.length ? '. ' + h.ekstra.length + ' kolom lain perlu dipilih tujuannya.' : '.'), h.ekstra.length ? 'warn' : 'ok', 7000);
    }
    function daftarSrc() {
      const L = {}; let n = 0;
      KOLOM.forEach(([f]) => { L[f] = parseKolom(T.kol[f]); n = Math.max(n, L[f].length); });
      const ek = T.ekstra.filter(e => e.tujuan === 'ekstra').map(e => ({ j: e.judul, v: parseKolom(e.teks) })); ek.forEach(e => { n = Math.max(n, e.v.length); });
      const out = [];
      for (let i = 0; i < n; i++) {
        const src = { ekstra: {} }; let isi = false;
        KOLOM.forEach(([f]) => { if (L[f][i]) { src[f] = L[f][i]; isi = true; } }); ek.forEach(e => { if (e.v[i]) { src.ekstra[e.j] = e.v[i]; isi = true; } });
        if (isi) out.push({ i, src });
      }
      return out;
    }
    function langkah2() {
      const list = daftarSrc(); if (!list.length) return toast('Belum ada data. Tempel minimal kolom Nama.', 'warn');
      if (!parseKolom(T.kol.nama).length) return toast('Kolom Nama masih kosong.', 'warn');
      T.items = nilaiItems(list, T.bJalur, T.bProdi);
      const ok = T.items.filter(x => x.st !== 'bad'), bad = T.items.filter(x => x.st === 'bad'), warn = T.items.filter(x => x.st === 'warn'), dist = {};
      ok.forEach(x => { const k = kelasLabel(x.j) + ' · ' + x.p; dist[k] = (dist[k] || 0) + 1; });
      body.innerHTML = '<div class="stat-row"><div class="stat"><div class="ico">' + ic('list') + '</div><div><div class="lbl">Baris terbaca</div><div class="val">' + F.n(T.items.length) + '</div></div></div>' +
        '<div class="stat"><div class="ico" style="background:var(--ok-bg);color:var(--ok-fg)">' + ic('circle-check') + '</div><div><div class="lbl">Siap disimpan</div><div class="val">' + F.n(ok.length) + '</div></div></div>' +
        '<div class="stat"><div class="ico" style="background:var(--warn-bg);color:var(--warn-fg)">' + ic('triangle-alert') + '</div><div><div class="lbl">Peringatan</div><div class="val">' + F.n(warn.length) + '</div></div></div>' +
        '<div class="stat"><div class="ico" style="background:var(--bad-bg);color:var(--bad-fg)">' + ic('circle-x') + '</div><div><div class="lbl">Tidak disimpan</div><div class="val">' + F.n(bad.length) + '</div></div></div></div>' +
        '<div class="chips mb16"><span class="chip-row-label">Terpisah otomatis:</span>' + Object.keys(dist).sort().map(k => '<span class="chip soft-on">' + esc(k) + ' <span class="n">' + dist[k] + '</span></span>').join('') + '</div>' +
        (bad.length || warn.length ? '<details class="mb16" ' + (bad.length ? 'open' : '') + '><summary class="bold" style="cursor:pointer">Baris bermasalah (' + (bad.length + warn.length) + ') — perbaiki di kotak kolom lalu periksa ulang</summary><div class="table-wrap mt8" style="max-height:200px"><table class="t"><tbody>' +
          bad.concat(warn).slice(0, 150).map(x => '<tr class="' + x.st + '"><td class="muted">Baris ' + (x.i + 1) + '</td><td class="bold">' + esc(x.nama || '(tanpa nama)') + '</td><td>' + esc(x.pesan.join(' · ')) + '</td><td>' + (x.st === 'bad' ? '<span class="badge b-bad">Tidak disimpan</span>' : '<span class="badge b-warn">Tetap disimpan</span>') + '</td></tr>').join('') + '</tbody></table></div></details>' : '') +
        '<div class="flabel mb8">Pratinjau 30 baris pertama</div><div class="table-card mb16"><div class="table-wrap" style="max-height:300px"><table class="t"><thead><tr><th>#</th><th>Nama</th><th>No HP</th><th>Program Kelas</th><th>Prodi</th><th>Ujian</th><th>Registrasi</th><th>Pangkal</th><th>UKT</th><th>Lunas</th><th>Catatan</th><th>Info</th></tr></thead><tbody>' +
        T.items.slice(0, 30).map(x => '<tr class="' + (x.st === 'ok' ? '' : x.st) + '"><td class="muted">' + (x.i + 1) + '</td><td class="bold">' + esc(x.nama) + '</td><td>' + esc(x.hp || x.src.no_hp || '') + '</td><td>' + esc(x.j || '?') + '</td><td>' + esc(x.p || '?') + '</td>' +
          ['ujian', 'registrasi', 'pangkal', 'ukt', 'lunas', 'catatan', 'info'].map(f => '<td>' + esc(x.src[f] || '') + '</td>').join('') + '</tr>').join('') + '</tbody></table></div></div>' +
        '<div class="grid g2"><label class="card card-pad check" style="align-items:flex-start"><input type="radio" name="tMode" value="timpa" ' + (T.simpan === 'timpa' ? 'checked' : '') + '><div><b>Timpa seluruh data</b> <span class="badge b-peach plain">Sinkronisasi penuh</span><div class="help mt8">Data di aplikasi diganti dengan tempelan ini. Pendaftar yang tidak ada di tempelan akan dihapus. Respon manual & status WA tetap dipertahankan (dicocokkan lewat nomor HP).</div></div></label>' +
        '<label class="card card-pad check" style="align-items:flex-start"><input type="radio" name="tMode" value="tambah" ' + (T.simpan === 'tambah' ? 'checked' : '') + '><div><b>Tambahkan data baru</b><div class="help mt8">Hanya pendaftar yang belum ada yang ditambahkan. Data lama tidak diubah.</div></div></label></div>' +
        '<label class="check mt16" id="tKonf"><input type="checkbox" id="tYakin"> Saya sudah memeriksa pratinjau' + (App.P.length ? ' dan paham <b>&nbsp;' + F.n(App.P.length) + ' data lama&nbsp;</b> akan disinkronkan' : '') + '.</label>';
      foot.innerHTML = '<button class="btn btn-ghost" data-back>' + ic('arrow-left') + 'Kembali ke kolom</button><button class="btn btn-primary" data-save ' + (ok.length ? '' : 'disabled') + '>' + ic('cloud-upload') + 'Simpan ' + F.n(ok.length) + ' baris</button>';
      $$('[name=tMode]', body).forEach(r => r.onchange = () => { T.simpan = r.value; });
      foot.querySelector('[data-back]').onclick = langkah1;
      foot.querySelector('[data-save]').onclick = () => { if (!$('#tYakin').checked) { toast('Centang konfirmasi pemeriksaan terlebih dahulu.', 'warn'); $('#tKonf').scrollIntoView({ block: 'center' }); return; } simpan(ok); };
    }
    async function simpan(ok) {
      const kirim = ok.map(x => Object.assign({}, x.src, { _baris: x.i + 1 })), bawaan = { jalur: T.bJalur, prodi: T.bProdi };
      body.innerHTML = '<div class="empty"><span class="spin"></span><b id="tProg">Mengirim data…</b><div class="progress" style="width:min(420px,80vw)"><i id="tBar" style="width:5%"></i></div><div class="help">Jangan tutup halaman ini. Data dikirim bertahap agar aman di jaringan HP.</div></div>';
      foot.innerHTML = '';
      let r;
      if (kirim.length <= 500) { $('#tBar').style.width = '40%'; r = await api('pendaftarSimpan', { mode: T.simpan, bawaan, rows: kirim }); }
      else {
        const sid = Date.now().toString(36), PER = 400, parts = Math.ceil(kirim.length / PER);
        for (let i = 0; i < parts; i++) {
          $('#tProg').textContent = 'Mengirim potongan ' + (i + 1) + ' dari ' + parts + '…'; $('#tBar').style.width = Math.round((i + 1) * 80 / parts) + '%';
          const s = await api('pendaftarStage', { sid, part: i, rows: kirim.slice(i * PER, (i + 1) * PER) });
          if (!s.success) { r = s; break; }
        }
        if (!r) { $('#tProg').textContent = 'Menyimpan & menghitung ulang dasbor…'; r = await api('pendaftarSimpan', { mode: T.simpan, bawaan, sid, parts }); }
      }
      $('#tBar').style.width = '100%';
      if (!r.success) { body.innerHTML = '<div class="callout bad">' + ic('circle-x') + '<div><b>Gagal menyimpan.</b> ' + esc(r.message) + '</div></div>'; foot.innerHTML = '<button class="btn btn-ghost" data-back>Kembali ke pratinjau</button>'; foot.querySelector('[data-back]').onclick = langkah2; return; }
      const d = r.data;
      body.innerHTML = '<div class="callout ok mb16">' + ic('circle-check') + '<div><b>' + esc(r.message) + '</b><div class="help">Dasbor, grafik, dan snapshot harian sudah diperbarui.</div></div></div>' +
        '<div class="stat-row">' + [['Ditambah', d.ditambah, 'user-check'], ['Diperbarui', d.diperbarui, 'refresh-cw'], ['Tidak berubah', d.tetap, 'check'], ['Dihapus', d.dihapus, 'trash-2'], ['Dilewati server', d.dilewati, 'ban']]
          .map(s => '<div class="stat"><div class="ico">' + ic(s[2]) + '</div><div><div class="lbl">' + s[0] + '</div><div class="val">' + F.n(s[1]) + '</div></div></div>').join('') + '</div>' +
        (d.masalah && d.masalah.length ? '<div class="flabel mb8">Catatan server</div><ul class="small">' + d.masalah.slice(0, 50).map(x => '<li>Baris ' + x.baris + ': ' + esc(x.pesan) + '</li>').join('') + '</ul>' : '');
      foot.innerHTML = '<button class="btn btn-white" data-dash>' + ic('layout-dashboard') + 'Lihat Dasbor</button><button class="btn btn-primary" data-x>Selesai</button>';
      foot.querySelector('[data-x]').onclick = m.close; foot.querySelector('[data-dash]').onclick = () => { m.close(); go('dasbor'); };
    }
    langkah1();
  }
  /* =============== v1.2: IMPORT EXCEL DARI APLIKASI PENDAFTARAN =============== */
  /** Hanya kolom ini yang diambil — judul dicocokkan persis (setelah huruf kecil & tanpa spasi) agar "Nama Ayah", "No HP Ayah", "Jalur", "Gelombang" tidak ikut. */
  const IMPOR_KOL = {
    nama: [['nama', 'namalengkap', 'namapendaftar', 'namacalon', 'namacalonmahasiswa', 'namamahasiswa', 'namasiswa'], 'Nama'],
    no_hp: [['nohp', 'hp', 'nomorhp', 'nowa', 'wa', 'whatsapp', 'nomorwa', 'nohpwa', 'notelp', 'notelepon', 'telepon', 'nohandphone', 'nomorwhatsapp'], 'No HP'],
    kelas: [['program', 'programkelas', 'kelas', 'jeniskelas', 'kelaskuliah'], 'Program Kelas'],
    prodi: [['pilihan1', 'prodi', 'programstudi', 'pilihanprodi', 'pilihanprodi1', 'pilihanpertama', 'jurusan'], 'Program Studi'],
    info: [['sumberinformasi', 'sumberinfo', 'infodari', 'tahudari', 'info'], 'Sumber Informasi'],
    tanggal_daftar: [['tanggaldaftar', 'tgldaftar', 'tanggalpendaftaran', 'tglpendaftaran', 'waktudaftar', 'tanggal'], 'Tanggal Daftar']
  };
  function tglImpor(v) {
    if (v instanceof Date && !isNaN(v)) return F.iso(v);
    const s = String(v == null ? '' : v).trim(); let m;
    if (/^\d{5}(\.\d+)?$/.test(s)) return F.iso(new Date(Math.round((+s - 25569) * 864e5)));
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return +m[1] ? m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0') : '';
    if ((m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/))) return (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
    return '';
  }
  /** Pindai semua sheet, cari baris judul (≤ 15 baris pertama) dengan kolom Nama + (No HP / Program). */
  function pindaiExcel(wb) {
    let terbaik = null;
    wb.SheetNames.forEach(nm => {
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[nm], { header: 1, raw: true, defval: '' });
      for (let i = 0; i < Math.min(15, rows.length); i++) {
        const peta = {}; (rows[i] || []).forEach((h, c) => { const n = nh(h); Object.keys(IMPOR_KOL).forEach(f => { if (peta[f] === undefined && IMPOR_KOL[f][0].indexOf(n) > -1) peta[f] = c; }); });
        const skor = Object.keys(peta).length;
        if (peta.nama !== undefined && (peta.no_hp !== undefined || peta.kelas !== undefined) && (!terbaik || skor > terbaik.skor)) terbaik = { sheet: nm, rows, hi: i, peta, skor };
      }
    });
    if (!terbaik) return null;
    const H = terbaik.rows[terbaik.hi].map(String), dipakai = Object.values(terbaik.peta), data = [];
    terbaik.rows.slice(terbaik.hi + 1).forEach((r, k) => {
      const ambil = f => terbaik.peta[f] === undefined ? '' : r[terbaik.peta[f]];
      const nama = String(ambil('nama') || '').trim(); if (!nama) return;
      data.push({ nama, no_hp: hp08(ambil('no_hp')), kelas: String(ambil('kelas') || '').trim(), prodi: String(ambil('prodi') || '').trim(),
        info: String(ambil('info') || '').trim(), tanggal_daftar: tglImpor(ambil('tanggal_daftar')), _baris: terbaik.hi + k + 2 });
    });
    return { sheet: terbaik.sheet, H, peta: terbaik.peta, abaikan: H.filter((h, c) => h && dipakai.indexOf(c) < 0), data };
  }
  function bukaImpor() {
    if (!isAdmin()) return;
    const T = { berkas: '', hasil: null, peta: { kelas: {}, prodi: {} }, bKelas: '', bProdi: '' };
    const m = modal({ title: 'Import Excel pendaftar', sub: 'Pilih file Excel dari aplikasi pendaftaran apa adanya — aplikasi mengambil kolom yang diperlukan saja.', size: 'xwide', body: '<div data-step></div>', foot: '<div data-foot class="row" style="width:100%;justify-content:flex-end"></div>' });
    const body = m.el.querySelector('[data-step]'), foot = m.el.querySelector('[data-foot]');
    function langkah1() {
      body.innerHTML = '<div data-dz></div><div class="callout info mt16">' + ic('info', 'sm') + '<div>Yang diambil: <b>' + Object.values(IMPOR_KOL).map(x => x[1]).join(', ') + '</b> (Program = Program Kelas, Pilihan 1 = Program Studi). ' +
        'Kolom lain seperti NIK, alamat, data orang tua, Jalur seleksi, dan Gelombang di Excel diabaikan. Angkatan & gelombang dihitung otomatis dari Tanggal Daftar (atur periodenya di Master Data).</div></div>' +
        '<div class="callout mt12">' + ic('refresh-cw', 'sm') + '<div>Pendaftar yang sudah ada (nama & No HP sama) <b>diperbarui</b> hanya kolom dari Excel. Status ujian, pembayaran, asrama, catatan, dan respon manual yang sudah Anda isi <b>tidak tertimpa</b>.</div></div>';
      foot.innerHTML = '<button class="btn btn-ghost" data-x>Batal</button>'; foot.querySelector('[data-x]').onclick = m.close;
      dropzone(body.querySelector('[data-dz]'), { accept: '.xlsx,.xls,.csv', info: 'File .xlsx / .xls / .csv' }, async f => {
        body.querySelector('[data-dz]').innerHTML = '<div class="empty"><span class="spin"></span><div>Memindai ' + esc(f.name) + '…</div></div>';
        try {
          if (!window.XLSX) await loadScript(window.XLSX_URL || 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js');
          const wb = XLSX.read(await f.arrayBuffer(), { type: 'array', cellDates: true });
          const h = pindaiExcel(wb);
          if (!h) { toast('Kolom Nama dan No HP/Program tidak ditemukan di 15 baris pertama file ini.', 'err', 8000); langkah1(); return; }
          if (!h.data.length) { toast('File terbaca, tetapi tidak ada baris pendaftar (kolom Nama kosong).', 'warn'); langkah1(); return; }
          T.berkas = f.name; T.hasil = h; T.peta = { kelas: {}, prodi: {} }; langkah2();
        } catch (e) { toast('File tidak bisa dibaca: ' + e.message, 'err'); langkah1(); }
      });
    }
    const kunciP = (nama, hp) => (hpValid(hp) ? hp08(hp) : 'x') + '|' + String(nama || '').toLowerCase().replace(/[^a-z]/g, '');
    function resolusi(jenis, raw) {                     // kode master atau '' bila belum dikenal
      if (!raw) return ''; const it = cariM(jenis, raw); if (it) return it.kode;
      const l = jenis === 'kelas' ? normJalurLama(raw) : normProdiLama(raw); return l && (jenis === 'kelas' ? JALUR : PRODI).indexOf(l) > -1 && jenis === 'prodi' ? l : '';
    }
    function langkah2() {
      const h = T.hasil, ada = {}, adaHp = {}; App.P.forEach(p => { ada[kunciP(p.nama, p.no_hp)] = p; if (hpValid(p.no_hp)) adaHp[hp08(p.no_hp)] = p; });
      const unik = { kelas: {}, prodi: {} };
      h.data.forEach(r => { ['kelas', 'prodi'].forEach(j => { const v = r[j] || ''; if (v && !resolusi(j, v)) unik[j][v] = (unik[j][v] || 0) + 1; }); });
      ['kelas', 'prodi'].forEach(j => Object.keys(unik[j]).forEach(v => { if (!T.peta[j][v]) T.peta[j][v] = '__baru__'; }));
      const items = h.data.map(r => {
        const kk = resolusi('kelas', r.kelas) || (r.kelas ? (T.peta.kelas[r.kelas] === '__baru__' ? '★ ' + r.kelas : T.peta.kelas[r.kelas]) : T.bKelas);
        const kItem = MASTER.kelas.find(x => x.kode === kk), pp = resolusi('prodi', r.prodi) || (r.prodi ? (T.peta.prodi[r.prodi] === '__baru__' ? '★ ' + r.prodi : T.peta.prodi[r.prodi]) : (T.bProdi || (kItem && kItem.arti) || ''));
        const lama = ada[kunciP(r.nama, r.no_hp)] || (hpValid(r.no_hp) && adaHp[hp08(r.no_hp)]), ang = angkatanDari(r.tanggal_daftar || F.iso(new Date()));
        return Object.assign({}, r, { k: kk, p: pp, ang, gel: gelombangDari(r.tanggal_daftar || F.iso(new Date()), ang), st: !kk || !pp ? 'bad' : lama ? 'upd' : 'baru' });
      });
      const n = s => items.filter(x => x.st === s).length, dist = {};
      items.filter(x => x.st !== 'bad').forEach(x => { const k = 'Angkatan ' + (x.ang || '?') + (x.gel ? ' · ' + x.gel : ''); dist[k] = (dist[k] || 0) + 1; });
      const pilihPeta = (j, v) => '<select class="select" style="max-width:300px" data-peta="' + j + '" data-raw="' + esc(v) + '"><option value="__baru__" ' + (T.peta[j][v] === '__baru__' ? 'selected' : '') + '>➕ Tambahkan sebagai ' + (j === 'kelas' ? 'program kelas' : 'prodi') + ' baru</option>' +
        (j === 'kelas' ? MASTER.kelas : MASTER.prodi).filter(x => x.aktif).map(x => '<option value="' + esc(x.kode) + '" ' + (T.peta[j][v] === x.kode ? 'selected' : '') + '>= sama dengan ' + esc(x.nama) + '</option>').join('') + '</select>';
      const belum = ['kelas', 'prodi'].reduce((a, j) => a + Object.keys(unik[j]).length, 0);
      body.innerHTML = '<div class="row-between mb16"><div><b>' + esc(T.berkas) + '</b> <span class="small muted">· sheet "' + esc(h.sheet) + '" · ' + F.n(h.data.length) + ' pendaftar</span></div><button class="btn btn-ghost btn-sm" data-ganti>' + ic('rotate-ccw', 'sm') + 'Ganti file</button></div>' +
        '<div class="chips mb8"><span class="chip-row-label">Kolom diambil:</span>' + Object.keys(IMPOR_KOL).map(f => h.peta[f] !== undefined ? '<span class="chip soft-on">' + esc(IMPOR_KOL[f][1]) + ' ← ' + esc(h.H[h.peta[f]]) + '</span>' : '<span class="chip">' + esc(IMPOR_KOL[f][1]) + ': tidak ada</span>').join('') + '</div>' +
        '<p class="small muted mb16">' + h.abaikan.length + ' kolom diabaikan: ' + esc(h.abaikan.slice(0, 12).join(', ')) + (h.abaikan.length > 12 ? ', …' : '') + '</p>' +
        (h.peta.kelas === undefined || h.peta.prodi === undefined ? '<div class="form-grid">' + (h.peta.kelas === undefined ? '<div class="field"><label>Program kelas untuk semua baris</label><select class="select" id="iK"><option value="">— pilih —</option>' + MASTER.kelas.filter(x => x.aktif).map(x => '<option value="' + esc(x.kode) + '" ' + (T.bKelas === x.kode ? 'selected' : '') + '>' + esc(x.nama) + '</option>').join('') + '</select></div>' : '') +
          (h.peta.prodi === undefined ? '<div class="field"><label>Prodi untuk semua baris</label><select class="select" id="iP"><option value="">— pilih —</option>' + MASTER.prodi.filter(x => x.aktif).map(x => '<option value="' + esc(x.kode) + '" ' + (T.bProdi === x.kode ? 'selected' : '') + '>' + esc(x.kode + ' — ' + x.nama) + '</option>').join('') + '</select></div>' : '') + '</div>' : '') +
        (belum ? '<div class="card card-pad mb16" style="background:#FFFCF0;border-color:#E9C25A"><div class="flabel mb8" style="color:var(--warn-fg)">' + ic('triangle-alert', 'sm') + ' Nilai baru di Excel — cukup diperiksa sekali, impor berikutnya otomatis</div>' +
          ['kelas', 'prodi'].map(j => Object.keys(unik[j]).map(v => '<div class="row mb8" style="flex-wrap:nowrap"><span style="flex:1;min-width:0"><b>' + esc(v) + '</b> <span class="small muted">' + (j === 'kelas' ? 'Program' : 'Pilihan 1') + ' · ' + unik[j][v] + ' pendaftar</span></span>' + pilihPeta(j, v) + '</div>').join('')).join('') + '</div>' : '') +
        '<div class="stat-row"><div class="stat"><div class="ico">' + ic('list') + '</div><div><div class="lbl">Baris terbaca</div><div class="val">' + F.n(items.length) + '</div></div></div>' +
        '<div class="stat"><div class="ico" style="background:var(--ok-bg);color:var(--ok-fg)">' + ic('user-check') + '</div><div><div class="lbl">Pendaftar baru</div><div class="val">' + F.n(n('baru')) + '</div></div></div>' +
        '<div class="stat"><div class="ico" style="background:var(--info-bg);color:var(--info-fg)">' + ic('refresh-cw') + '</div><div><div class="lbl">Diperbarui</div><div class="val">' + F.n(n('upd')) + '</div></div></div>' +
        '<div class="stat"><div class="ico" style="background:var(--bad-bg);color:var(--bad-fg)">' + ic('circle-x') + '</div><div><div class="lbl">Perlu dilengkapi</div><div class="val">' + F.n(n('bad')) + '</div></div></div></div>' +
        '<div class="chips mb16"><span class="chip-row-label">Masuk ke:</span>' + Object.keys(dist).sort().map(k => '<span class="chip soft-on">' + esc(k) + ' <span class="n">' + dist[k] + '</span></span>').join('') + '</div>' +
        '<div class="flabel mb8">Pratinjau 30 baris pertama</div><div class="table-card mb16"><div class="table-wrap" style="max-height:320px"><table class="t"><thead><tr><th>Baris</th><th>Nama</th><th>No HP</th><th>Program Kelas</th><th>Prodi</th><th>Sumber Info</th><th>Tgl Daftar</th><th>Angkatan</th><th>Gelombang</th><th>Status</th></tr></thead><tbody>' +
        items.slice(0, 30).map(x => '<tr class="' + (x.st === 'bad' ? 'bad' : '') + '"><td class="muted">' + x._baris + '</td><td class="bold">' + esc(x.nama) + '</td><td class="tabnum">' + esc(x.no_hp) + '</td><td>' + esc(x.k ? (x.k.indexOf('★') === 0 ? x.k : kelasLabel(x.k)) : '?') + '</td><td>' + esc(x.p || '?') + '</td>' +
          '<td>' + esc(x.info) + '</td><td>' + (x.tanggal_daftar ? F.tgl(x.tanggal_daftar) : '<span class="muted">tgl impor</span>') + '</td><td>' + esc(x.ang) + '</td><td>' + esc(x.gel || '—') + '</td>' +
          '<td>' + (x.st === 'baru' ? '<span class="badge b-ok">Baru</span>' : x.st === 'upd' ? '<span class="badge b-info">Diperbarui</span>' : '<span class="badge b-bad">Program/prodi kosong</span>') + '</td></tr>').join('') + '</tbody></table></div></div>' +
        '<p class="help">★ = akan dibuat di Master Data. Angkatan/gelombang memakai periode di Master Data; baris tanpa Tanggal Daftar memakai tanggal impor.</p>';
      foot.innerHTML = '<button class="btn btn-ghost" data-x>Batal</button><button class="btn btn-primary" data-impor ' + (n('baru') + n('upd') ? '' : 'disabled') + '>' + ic('cloud-upload') + 'Impor ' + F.n(n('baru') + n('upd')) + ' pendaftar</button>';
      foot.querySelector('[data-x]').onclick = m.close;
      body.querySelector('[data-ganti]').onclick = langkah1;
      $$('[data-peta]', body).forEach(s => s.onchange = () => { T.peta[s.dataset.peta][s.dataset.raw] = s.value; langkah2(); });
      const iK = $('#iK'); if (iK) iK.onchange = () => { T.bKelas = iK.value; langkah2(); };
      const iP = $('#iP'); if (iP) iP.onchange = () => { T.bProdi = iP.value; langkah2(); };
      foot.querySelector('[data-impor]').onclick = () => simpan(items.filter(x => x.st !== 'bad'));
    }
    async function simpan(ok) {
      const kirim = ok.map(x => ({ nama: x.nama, no_hp: x.no_hp, kelas: x.kelas || T.bKelas, prodi: x.prodi || T.bProdi, info: x.info, tanggal_daftar: x.tanggal_daftar, _baris: x._baris }));
      body.innerHTML = '<div class="empty"><span class="spin"></span><b id="iProg">Mengirim data…</b><div class="progress" style="width:min(420px,80vw)"><i id="iBar" style="width:8%"></i></div><div class="help">Jangan tutup halaman ini.</div></div>'; foot.innerHTML = '';
      let r; const dasar = { peta: T.peta, namaBerkas: T.berkas };
      if (kirim.length <= 500) { $('#iBar').style.width = '45%'; r = await api('pendaftarImpor', Object.assign({ rows: kirim }, dasar), { timeout: 180000 }); }
      else {
        const sid = Date.now().toString(36), PER = 400, parts = Math.ceil(kirim.length / PER);
        for (let i = 0; i < parts; i++) { $('#iProg').textContent = 'Mengirim potongan ' + (i + 1) + ' dari ' + parts + '…'; $('#iBar').style.width = Math.round((i + 1) * 80 / parts) + '%';
          const s = await api('pendaftarStage', { sid, part: i, rows: kirim.slice(i * PER, (i + 1) * PER) }); if (!s.success) { r = s; break; } }
        if (!r) { $('#iProg').textContent = 'Menyimpan & menghitung ulang dasbor…'; r = await api('pendaftarImpor', Object.assign({ sid, parts }, dasar), { timeout: 300000 }); }
      }
      $('#iBar').style.width = '100%';
      if (!r.success) { body.innerHTML = '<div class="callout bad">' + ic('circle-x') + '<div><b>Impor gagal.</b> ' + esc(r.message) + '</div></div>'; foot.innerHTML = '<button class="btn btn-ghost" data-back>Kembali</button>'; foot.querySelector('[data-back]').onclick = langkah2; return; }
      const d = r.data;
      body.innerHTML = '<div class="callout ok mb16">' + ic('circle-check') + '<div><b>' + esc(r.message) + '</b><div class="help">Dasbor sudah memakai data terbaru.</div></div></div>' +
        '<div class="stat-row">' + [['Pendaftar baru', d.ditambah, 'user-check'], ['Diperbarui', d.diperbarui, 'refresh-cw'], ['Tidak berubah', d.tetap, 'check'], ['Dilewati', d.dilewati, 'ban']]
          .map(s => '<div class="stat"><div class="ico">' + ic(s[2]) + '</div><div><div class="lbl">' + s[0] + '</div><div class="val">' + F.n(s[1]) + '</div></div></div>').join('') + '</div>' +
        (d.masterBaru && d.masterBaru.length ? '<div class="callout info mb16">' + ic('layers', 'sm') + '<div>Ditambahkan ke Master Data: <b>' + esc(d.masterBaru.join(', ')) + '</b>. Anda bisa merapikan nama/grupnya di menu Master Data.</div></div>' : '') +
        (d.masalah && d.masalah.length ? '<div class="flabel mb8">Baris dilewati</div><ul class="small">' + d.masalah.slice(0, 50).map(x => '<li>Baris ' + x.baris + ': ' + esc(x.pesan) + '</li>').join('') + '</ul>' : '');
      foot.innerHTML = '<button class="btn btn-white" data-dash>' + ic('layout-dashboard') + 'Lihat Dasbor</button><button class="btn btn-primary" data-x>Selesai</button>';
      foot.querySelector('[data-x]').onclick = m.close; foot.querySelector('[data-dash]').onclick = () => { m.close(); go('dasbor'); };
    }
    langkah1();
  }
  window.MhsTempel = { parseTabel, tebakPeta, nilaiItems, parseKolom, pindaiExcel };
})();
