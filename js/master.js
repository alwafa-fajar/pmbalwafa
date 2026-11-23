/* master.js — v1.2 Master Data: prodi, program kelas, angkatan & gelombang, status ujian, status pembayaran, asrama, respon */
'use strict';
(function () {
  const st = { tab: 'prodi' };
  const TAB = [['prodi', 'Program Studi', 'graduation-cap'], ['kelas', 'Program Kelas', 'layers'], ['angkatan', 'Angkatan & Gelombang', 'calendar-range'],
    ['ujian', 'Status Ujian', 'list-checks'], ['bayar', 'Status Pembayaran', 'wallet'], ['asrama', 'Asrama', 'house'], ['respon', 'Respon', 'message-circle']];
  const ARTI = { ujian: [['belum', 'Belum tes'], ['lulus', 'Lulus'], ['tidak_lulus', 'Tidak lulus']], bayar: [['belum', 'Belum bayar'], ['cicil', 'Cicil / sebagian'], ['lunas', 'Lunas']], asrama: [['tidak', 'Tidak tinggal di asrama'], ['ya', 'Tinggal di asrama']] };
  const BANTU = {
    prodi: 'Kode tersimpan di data pendaftar (mis. HES). Isi alias dengan tulisan prodi di Excel bila berbeda, mis. "S1 Hukum Ekonomi Syariah" (awalan S1 sudah otomatis dikenali).',
    kelas: 'Program kelas (dulu "jalur"). Alias = tulisan di kolom Program pada Excel, mis. "Kelas Reguler". Isi Grup yang sama untuk menggabungkan beberapa kelas dalam satu kotak di Dasbor, dan Prodi tunggal bila kelas itu hanya punya satu prodi.',
    angkatan: 'Periode pendaftaran tiap angkatan, bawaan November–Oktober (angkatan 2027 = 1 Nov 2026 s.d. 31 Okt 2027). Pendaftar otomatis masuk angkatan & gelombang sesuai Tanggal Daftar.',
    ujian: 'Makna status menentukan respon otomatis (Belum Tes) dan kartu Undur Diri / Tidak Lolos.',
    bayar: 'Dipakai untuk Registrasi, Uang Pangkal, dan UKT. Daftar Ulang di Dasbor terhitung bila Uang Pangkal bermakna Lunas.',
    asrama: 'Pilihan asrama di form ubah data dan kelompok penerima "Asrama" di Blast WA.',
    respon: 'Respon tindak lanjut. Empat respon bawaan diisi otomatis oleh sistem; respon tambahan bisa dipilih manual per pendaftar.'
  };
  const pakai = (jenis, it) => App.P.filter(p => jenis === 'prodi' ? p.prodi === it.kode : jenis === 'kelas' ? p.jalur === it.kode : jenis === 'ujian' ? nk(p.ujian || 'Belum Tes') === nk(it.nama)
    : jenis === 'bayar' ? [p.registrasi, p.pangkal, p.ukt].some(v => nk(v) === nk(it.nama)) : jenis === 'asrama' ? nk(p.asrama) === nk(it.nama) : jenis === 'respon' ? p.respon === it.kode : false).length;

  registerPage('master', {
    title: 'Master Data', roles: ['ADMIN'], deps: ['meta', 'pendaftar'],
    template: () => '<div data-r="head"></div><div class="utabs mb22" data-r="tabs"></div><div data-r="isi"></div>',
    mount(el) {
      delegate(el, 'click', '[data-tab]', b => { st.tab = b.dataset.tab; Pages.master.render(el); });
      delegate(el, 'click', '[data-act]', b => aksi(el, b));
    },
    render(el) {
      el.querySelector('[data-r="head"]').innerHTML = pageHead({ pill: 'Master Data', eyebrow: ['Data dinamis untuk filter, form, impor Excel'], title: 'Master Data',
        lead: 'Kelola daftar program studi, program kelas, angkatan & gelombang, status, asrama, dan respon. Semua filter dan pilihan di aplikasi mengambil isinya dari sini.' });
      el.querySelector('[data-r="tabs"]').innerHTML = TAB.map(t => '<button class="utab ' + (st.tab === t[0] ? 'on' : '') + '" data-tab="' + t[0] + '">' + ic(t[2], 'sm') + t[1] +
        ' <span class="badge b-peach plain">' + (t[0] === 'angkatan' ? MASTER.angkatan.length + '/' + MASTER.gelombang.length : (MASTER[t[0]] || []).length) + '</span></button>').join('');
      const box = el.querySelector('[data-r="isi"]');
      box.innerHTML = '<div class="callout info mb16">' + ic('info', 'sm') + '<div>' + esc(BANTU[st.tab]) + '</div></div>' + (st.tab === 'angkatan' ? angkatanHtml() : daftarHtml(st.tab));
    }
  });
  function daftarHtml(jenis) {
    const L = MASTER[jenis] || [], kolomArti = ARTI[jenis], kode = jenis === 'prodi' || jenis === 'kelas';
    return '<div class="row-between mb16"><b>' + L.length + ' data</b><button class="btn btn-primary" data-act="baru" data-jenis="' + jenis + '">' + ic('plus') + 'Tambah</button></div>' +
      '<div class="table-card"><div class="table-wrap"><table class="t"><thead><tr><th>#</th>' + (kode ? '<th>Kode</th>' : '') + '<th>Nama</th>' + (kode ? '<th>Alias (tulisan di Excel)</th>' : '') +
      (jenis === 'kelas' ? '<th>Grup dasbor</th><th>Prodi tunggal</th>' : '') + (kolomArti ? '<th>Makna</th>' : '') + (kode ? '<th class="r">Kuota</th>' : '') + '<th class="r">Dipakai</th><th>Status</th><th></th></tr></thead><tbody>' +
      L.map((it, i) => '<tr><td class="muted">' + (i + 1) + '</td>' + (kode ? '<td class="bold">' + esc(it.kode) + '</td>' : '') + '<td>' + esc(it.nama) + (it.sistem ? ' <span class="badge b-mute plain">bawaan</span>' : '') + '</td>' +
        (kode ? '<td class="small" style="max-width:280px">' + esc(it.alias || '—') + '</td>' : '') + (jenis === 'kelas' ? '<td>' + esc(it.grup || '—') + '</td><td>' + esc(it.arti || '—') + '</td>' : '') +
        (kolomArti ? '<td><span class="tag-mini">' + esc((kolomArti.find(a => a[0] === it.arti) || [0, it.arti])[1]) + '</span></td>' : '') + (kode ? '<td class="r">' + (it.kuota || '—') + '</td>' : '') +
        '<td class="r">' + F.n(pakai(jenis, it)) + '</td><td>' + (it.aktif ? '<span class="badge b-ok plain">Aktif</span>' : '<span class="badge b-mute plain">Nonaktif</span>') + '</td>' +
        '<td class="r" style="white-space:nowrap"><button class="btn btn-ghost btn-icon sm" data-act="ubah" data-jenis="' + jenis + '" data-id="' + esc(it.id) + '" aria-label="Ubah">' + ic('pencil', 'sm') + '</button>' +
        (it.sistem ? '' : '<button class="btn btn-ghost btn-icon sm" data-act="hapus" data-jenis="' + jenis + '" data-id="' + esc(it.id) + '" aria-label="Hapus" style="color:var(--bad-fg)">' + ic('trash-2', 'sm') + '</button>') + '</td></tr>').join('') +
      '</tbody></table></div></div>';
  }
  function angkatanHtml() {
    const A = MASTER.angkatan.slice().sort((a, b) => String(b.kode).localeCompare(String(a.kode)));
    const jumA = k => App.P.filter(p => p.angkatan === k).length, jumG = (k, n) => App.P.filter(p => p.angkatan === k && p.gelombang === n).length;
    return '<div class="row mb16" style="justify-content:flex-end"><button class="btn btn-white" data-act="baru" data-jenis="gelombang">' + ic('plus') + 'Tambah gelombang</button><button class="btn btn-primary" data-act="baru" data-jenis="angkatan">' + ic('plus') + 'Tambah angkatan</button></div>' +
      (A.length ? A.map(a => { const G = MASTER.gelombang.filter(g => g.grup === a.kode).sort((x, y) => String(x.mulai).localeCompare(String(y.mulai)));
        return '<div class="card card-pad mb16"><div class="row-between"><div><h3 class="h3">Angkatan ' + esc(a.kode) + (a.kode === angkatanKini() ? ' <span class="badge b-ok plain">berjalan</span>' : '') + '</h3>' +
          '<p class="sub">Periode pendaftaran ' + F.tglP(a.mulai) + ' s.d. ' + F.tglP(a.selesai) + ' · ' + F.n(jumA(a.kode)) + ' pendaftar</p></div>' +
          '<div class="row"><button class="btn btn-ghost btn-sm" data-act="ubah" data-jenis="angkatan" data-id="' + esc(a.id) + '">' + ic('pencil', 'sm') + 'Ubah</button><button class="btn btn-ghost btn-sm" data-act="hapus" data-jenis="angkatan" data-id="' + esc(a.id) + '" style="color:var(--bad-fg)">' + ic('trash-2', 'sm') + '</button></div></div>' +
          '<div class="table-card mt12"><div class="table-wrap"><table class="t"><thead><tr><th>Gelombang</th><th>Mulai</th><th>Selesai</th><th class="r">Pendaftar</th><th></th></tr></thead><tbody>' +
          (G.length ? G.map(g => '<tr><td class="bold">' + esc(g.nama) + '</td><td>' + F.tglP(g.mulai) + '</td><td>' + F.tglP(g.selesai) + '</td><td class="r">' + F.n(jumG(a.kode, g.nama)) + '</td>' +
            '<td class="r" style="white-space:nowrap"><button class="btn btn-ghost btn-icon sm" data-act="ubah" data-jenis="gelombang" data-id="' + esc(g.id) + '" aria-label="Ubah">' + ic('pencil', 'sm') + '</button><button class="btn btn-ghost btn-icon sm" data-act="hapus" data-jenis="gelombang" data-id="' + esc(g.id) + '" aria-label="Hapus" style="color:var(--bad-fg)">' + ic('trash-2', 'sm') + '</button></td></tr>').join('')
            : '<tr><td colspan="5" class="muted">Belum ada gelombang — tambahkan agar pendaftar terbagi per gelombang.</td></tr>') + '</tbody></table></div></div></div>'; }).join('')
        : '<div class="card">' + emptyBox('calendar-range', 'Belum ada angkatan', 'Tambahkan angkatan, mis. 2027 dengan periode 1 Nov 2026 – 31 Okt 2027.') + '</div>');
  }
  function form(jenis, it) {
    it = it || { aktif: true }; const baru = !it.id, nmJ = { prodi: 'program studi', kelas: 'program kelas', angkatan: 'angkatan', gelombang: 'gelombang', ujian: 'status ujian', bayar: 'status pembayaran', asrama: 'pilihan asrama', respon: 'respon' }[jenis];
    const f = (id, label, val, type, help, dis) => '<div class="field"><label for="' + id + '">' + label + '</label><input class="input" id="' + id + '" type="' + (type || 'text') + '" value="' + esc(val == null ? '' : val) + '" ' + (dis ? 'disabled' : '') + '>' + (help ? '<div class="help">' + help + '</div>' : '') + '</div>';
    let body = '';
    if (jenis === 'prodi' || jenis === 'kelas') body = '<div class="form-grid">' + f('mKode', 'Kode *', it.kode, 'text', baru ? 'Tidak bisa diubah setelah disimpan.' : 'Kode terkunci karena dipakai data.', !baru) + f('mNama', 'Nama *', it.nama) + '</div>' +
      f('mAlias', 'Alias <span class="opt">pisahkan koma</span>', it.alias, 'text', jenis === 'kelas' ? 'Tulisan di kolom "Program" Excel, mis. Kelas Reguler, Kelas Hybrid' : 'Tulisan di kolom "Pilihan 1" Excel bila berbeda') +
      (jenis === 'kelas' ? '<div class="form-grid">' + f('mGrup', 'Grup kotak dasbor', it.grup, 'text', 'mis. Internasional') + '<div class="field"><label for="mArti">Prodi tunggal</label><select class="select" id="mArti"><option value="">— boleh semua prodi —</option>' +
        MASTER.prodi.map(p => '<option value="' + esc(p.kode) + '" ' + (it.arti === p.kode ? 'selected' : '') + '>' + esc(p.kode + ' — ' + p.nama) + '</option>').join('') + '</select></div></div>' : '') + f('mKuota', 'Kuota', it.kuota || '', 'number');
    else if (jenis === 'angkatan') body = f('mKode', 'Tahun angkatan *', it.kode || String(+angkatanKini() + (MASTER.angkatan.some(a => a.kode === angkatanKini()) ? 1 : 0)), 'number', '', !baru) +
      '<div class="form-grid">' + f('mMulai', 'Mulai periode *', it.mulai, 'date') + f('mSelesai', 'Selesai periode *', it.selesai, 'date') + '</div>';
    else if (jenis === 'gelombang') body = '<div class="form-grid">' + f('mNama', 'Nama *', it.nama || 'Gelombang ' + (MASTER.gelombang.length % 3 + 1)) + '<div class="field"><label for="mGrup">Angkatan *</label><select class="select" id="mGrup">' +
      MASTER.angkatan.map(a => '<option ' + ((it.grup || angkatanKini()) === a.kode ? 'selected' : '') + '>' + esc(a.kode) + '</option>').join('') + '</select></div></div>' +
      '<div class="form-grid">' + f('mMulai', 'Mulai *', it.mulai, 'date') + f('mSelesai', 'Selesai *', it.selesai, 'date') + '</div>';
    else body = f('mNama', 'Nama *', it.nama) + (ARTI[jenis] ? '<div class="field"><label for="mArti">Makna</label><select class="select" id="mArti" ' + (it.sistem ? 'disabled' : '') + '>' +
      ARTI[jenis].map(a => '<option value="' + a[0] + '" ' + (it.arti === a[0] ? 'selected' : '') + '>' + a[1] + '</option>').join('') + '</select>' + (it.sistem ? '<div class="help">Makna status bawaan terkunci.</div>' : '') + '</div>' : '');
    if (!it.sistem && jenis !== 'angkatan' && jenis !== 'gelombang') body += '<label class="check mt8"><span class="switch"><input type="checkbox" id="mAktif" ' + (it.aktif !== false ? 'checked' : '') + '></span> Aktif (tampil di pilihan & filter)</label>';
    const m = modal({ title: (baru ? 'Tambah ' : 'Ubah ') + nmJ, size: 'narrow', body, foot: '<button class="btn btn-ghost" data-x>Batal</button><button class="btn btn-primary" id="mOk">' + ic('check') + 'Simpan</button>' });
    if (jenis === 'angkatan') {
      const isi = () => { const y = +$('#mKode').value; if (y > 2000 && !$('#mMulai').value) { $('#mMulai').value = (y - 1) + '-11-01'; $('#mSelesai').value = y + '-10-31'; } };
      $('#mKode').addEventListener('input', () => { if (baru) { $('#mMulai').value = ''; $('#mSelesai').value = ''; } isi(); }); isi();
    }
    $('#mOk').onclick = async e => {
      const v = id => { const x = $('#' + id); return x ? x.value.trim() : undefined; };
      const item = { id: it.id || '', jenis, kode: v('mKode'), nama: v('mNama') || (jenis === 'angkatan' ? 'Angkatan ' + v('mKode') : ''), alias: v('mAlias'), grup: v('mGrup'), arti: v('mArti') !== undefined ? v('mArti') : it.arti,
        mulai: v('mMulai'), selesai: v('mSelesai'), kuota: v('mKuota'), urutan: it.urutan, aktif: $('#mAktif') ? $('#mAktif').checked : true };
      busy(e.currentTarget, true, 'Menyimpan…'); const r = await api('masterSimpan', { item }); busy($('#mOk'), false);
      toast(r.message, r.success ? 'ok' : 'err'); if (r.success) m.close();
    };
  }
  async function aksi(el, b) {
    const jenis = b.dataset.jenis, it = (MASTER[jenis] || []).find(x => x.id === b.dataset.id);
    if (b.dataset.act === 'baru') { if (jenis === 'gelombang' && !MASTER.angkatan.length) return toast('Tambahkan angkatan terlebih dahulu.', 'warn'); form(jenis); }
    if (b.dataset.act === 'ubah') form(jenis, it);
    if (b.dataset.act === 'hapus') {
      if (!(await confirmBox({ title: 'Hapus "' + it.nama + '"?', pesan: 'Bila masih dipakai data pendaftar, data ini hanya dinonaktifkan (disembunyikan dari pilihan) agar data lama tetap aman.', ok: 'Hapus', danger: true }))) return;
      const r = await api('masterHapus', { id: it.id }); toast(r.message, r.success ? 'ok' : 'err');
    }
  }
})();
