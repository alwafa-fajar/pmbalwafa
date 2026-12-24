/* dasbor.js — Dasbor Pendaftar (PRD F2, 7.3) */
'use strict';
(function () {
  const st = { ang: null, mode: 'harian', tl: null, tlDari: '', tlSampai: '', tlSemua: false };
  /* v1.2: filter Angkatan (dari master + data). Program kelas & prodi dinamis dari master data. */
  const R0 = () => App.data.ringkasan || null;
  const KEL = () => (R0() && R0().kelas) || JALUR, PRO = () => (R0() && R0().prodi) || PRODI;
  const KOSONG = { m: {}, info: {}, total: 0 };
  const RA = () => { const R = R0(); if (!R) return null; if (st.ang === 'semua' || !R.ang) return R; return R.ang[st.ang] || KOSONG; };
  const opsiAngkatan = () => Array.from(new Set(Object.keys((R0() || {}).ang || {}).filter(a => a && a !== '-').concat(MASTER.angkatan.map(a => a.kode)))).sort().reverse();
  const WARNA = { calon: ['--rose-bg', '--rose-fg', '#E7998F'], du: ['--butter-bg', '--butter-fg', '#E9C25A'], ukt: ['--sage-bg', '--sage-fg', '#7FB894'],
    real: ['--cream-bg', '--cream-fg', '#F28C4B'], tdu: ['--blue-bg', '--blue-fg', '#7FA9CF'] };
  const sty = k => 'style="--tint:var(' + WARNA[k][0] + ');--fg:var(' + WARNA[k][1] + ');--accent:' + WARNA[k][2] + '"';

  registerPage('dasbor', {
    title: 'Dasbor', deps: ['ringkasan', 'snapshot', 'meta', 'rapat'],
    template: () => '<div data-r="head"></div><div class="row mb22" data-r="tabs"></div><div class="dash-grid" data-r="grid"></div><div class="card mt22" data-r="chart"></div><div data-r="foot"></div>',
    mount(el) {
      delegate(el, 'change', '[data-ang]', s => { st.ang = s.value; Pages.dasbor.render(el); });
      delegate(el, 'click', '[data-mode]', b => { st.mode = b.dataset.mode; gambarGrafik(el); });
      const gantiTL = () => { st.tlSemua = false; Store.set(ukey('dasbor_tl'), { tl: st.tl, dari: st.tlDari, sampai: st.tlSampai }); const k = el.querySelector('[data-r="tl"]'); if (k) k.outerHTML = kartuTL(); };
      delegate(el, 'change', '[data-tl]', s => {
        st.tl = s.value;
        if (st.tl === 'rentang' && !st.tlDari) { const n = new Date(); st.tlDari = F.iso(new Date(n.getFullYear(), n.getMonth() - 1, 1)); st.tlSampai = F.iso(n); }
        gantiTL();
      });
      delegate(el, 'change', '[data-tlr]', i => { if (i.dataset.tlr === 'dari') st.tlDari = i.value; else st.tlSampai = i.value; gantiTL(); });
      delegate(el, 'click', '[data-tl-semua]', () => { st.tlSemua = !st.tlSemua; const k = el.querySelector('[data-r="tl"]'); if (k) k.outerHTML = kartuTL(); });
      delegate(el, 'change', '[data-poin]', c => { const x = c.dataset.poin.split('|'); window.RapatPoin.toggle(x[0], x[1], c.checked); });
      delegate(el, 'click', '[data-act]', b => {
        const a = b.dataset.act;
        if (a === 'excel') eksporDasbor();
        if (a === 'jpg') unduhJpg(el, b);
        if (a === 'bagikan') bagikan();
        if (a === 'tempel') { App.prefill.tempel = true; go('mahasiswa'); }
      });
    },
    render(el) {
      const R0v = R0(), s = S(), OA = opsiAngkatan();
      if (!st.ang || (st.ang !== 'semua' && OA.indexOf(st.ang) < 0)) st.ang = OA.indexOf(angkatanKini()) > -1 ? angkatanKini() : 'semua';
      const R = RA();
      el.querySelector('[data-r="head"]').innerHTML = pageHead({
        pill: s.GELOMBANG_AKTIF || 'Gelombang 1', eyebrow: ['Biro Admisi & Akademik'],
        title: 'Calon Mahasiswa ' + (st.ang === 'semua' ? (s.TAHUN_AKADEMIK || '') : 'Angkatan ' + st.ang),
        meta: ic('clock', 'sm') + ' Terakhir diperbarui: <b>' + (R0v && R0v.diperbarui ? F.tglJam(R0v.diperbarui) : 'belum ada data') + '</b>',
        actions: '<button class="btn btn-white" data-act="bagikan">' + ic('share-2') + 'Bagikan</button>' +
          '<button class="btn btn-white" data-act="jpg">' + ic('image') + 'Unduh JPG</button>' +
          '<button class="btn btn-white" data-act="excel">' + ic('file-spreadsheet') + 'Download Excel (.xlsx)</button>' +
          (isAdmin() ? '<button class="btn btn-primary" data-act="tempel">' + ic('file-up') + 'Import Excel <span class="admin-tag">ADMIN</span></button>' : '')
      });
      el.querySelector('[data-r="tabs"]').innerHTML = '<div class="field" style="margin:0;min-width:220px"><label for="fAng">Angkatan</label><select class="select" id="fAng" data-ang>' +
        '<option value="semua" ' + (st.ang === 'semua' ? 'selected' : '') + '>Semua angkatan</option>' + OA.map(a => '<option value="' + esc(a) + '" ' + (st.ang === a ? 'selected' : '') + '>Angkatan ' + esc(a) + (a === angkatanKini() ? ' (berjalan)' : '') + '</option>').join('') + '</select></div>' +
        '<span class="badge b-peach" style="margin-left:auto">' + (App.lastSync ? 'Sinkron ' + F.rel(new Date(App.lastSync)) : 'Data perangkat') + '</span>';
      const g = el.querySelector('[data-r="grid"]');
      if (!R || !R.total) {
        g.innerHTML = '<div class="card card-pad" style="grid-column:1/-1">' + emptyBox('file-up', R0v && R0v.total ? 'Belum ada pendaftar angkatan ' + st.ang : 'Belum ada data pendaftar', R0v && R0v.total ? 'Pilih angkatan lain atau import data terbaru.' : 'Import file Excel pendaftar di menu Data Mahasiswa untuk mengisi dasbor.',
          isAdmin() ? '<button class="btn btn-primary" data-act="tempel">' + ic('file-up') + 'Import Excel</button>' : '') + '</div>' + kartuTL();
      } else g.innerHTML = kartuCalon(R) + kartuDU(R) + kartuTahfizh(R) + kartuReal(R) + kartuUKT(R) + kartuTL();     // v1.3: Tahfizh di posisi 3, UKT di posisi 5
      el.querySelector('[data-r="foot"]').innerHTML = '<div class="foot-note"><span>' + ic('cloud-upload', 'sm') + ' Angka dihitung di server dari sheet PENDAFTAR dan disimpan sementara agar cepat.</span><span>Otoritas: PMB ' + esc(s.NAMA_INSTITUSI || 'STIS Al Wafa') + '</span></div>';
      gambarGrafik(el);
    }
  });

  const J = () => KEL();
  const g = (R, k, j, p) => (((R.m || {})[k] || {})[j] || {})[p] || 0;
  const jumJ = (R, k, j) => PRO().reduce((a, p) => a + g(R, k, j, p), 0);
  const tot = (R, k) => J().reduce((a, j) => a + jumJ(R, k, j), 0);
  function kotakJalur(R, k) {
    // v1.2: kelas dengan Grup sama (mis. Internasional) digabung satu kotak tanpa rincian prodi; kelas lain tampil per prodi
    const info = j => MASTER.kelas.find(x => x.kode === j) || { kode: j, nama: j, grup: '' }, grup = {}, urut = [];
    J().forEach(j => { const it = info(j), key = it.grup ? 'g:' + it.grup : 'k:' + j; if (!grup[key]) { grup[key] = []; urut.push(key); } grup[key].push(it); });
    const kotak = urut.map(key => { const L = grup[key];
      if (key.indexOf('g:') === 0) { const nm = key.slice(2);
        return '<div class="jbox"><div class="jh"><span>' + esc(nm) + '</span><b>' + F.n(L.reduce((a, it) => a + jumJ(R, k, it.kode), 0)) + '</b></div>' +
          '<div class="irows">' + L.map(it => '<div class="pcell">' + esc(it.nama.replace(new RegExp('^' + nm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*', 'i'), '') || it.nama) + ' <b>' + F.n(jumJ(R, k, it.kode)) + '</b></div>').join('') + '</div></div>'; }
      const it = L[0];
      return '<div class="jbox"><div class="jh"><span>' + esc(it.nama) + '</span><b>' + F.n(jumJ(R, k, it.kode)) + '</b></div>' +
        '<div class="pgrid">' + PRO().map(p => '<div class="pcell">' + esc(p) + ' <b>' + F.n(g(R, k, it.kode, p)) + '</b></div>').join('') + '</div></div>'; });
    return '<div class="jalur-grid n' + kotak.length + '">' + kotak.join('') + '</div>';
  }
  /* ------------------ Tindak lanjut rapat (pengingat Tim) ------------------ */
  /* v1.2: filter waktu bebas — rapat tidak selalu pekanan/bulanan */
  const TL_OPSI = [['pekan', 'Pekan ini'], ['bulan', 'Bulan ini'], ['2b', '2 bulan terakhir'], ['3b', '3 bulan terakhir'], ['6b', '6 bulan terakhir'],
    ['tahun', 'Tahun ini'], ['angkatan', 'Periode angkatan'], ['semua', 'Semua waktu'], ['rentang', 'Pilih tanggal…']];
  function periodeTL() {
    if (!st.tl) { const s = Store.get(ukey('dasbor_tl'), {}); st.tl = TL_OPSI.some(o => o[0] === s.tl) ? s.tl : 'pekan'; st.tlDari = s.dari || ''; st.tlSampai = s.sampai || ''; }
    const n = new Date(), y = n.getFullYear(), m = n.getMonth(), hari = (t, d) => new Date(t.getFullYear(), t.getMonth(), t.getDate() + d);
    if (st.tl === 'pekan') { const a = new Date(y, m, n.getDate() - ((n.getDay() + 6) % 7)); return [a, hari(a, 7)]; }
    if (st.tl === 'bulan') return [new Date(y, m, 1), new Date(y, m + 1, 1)];
    if (/^\db$/.test(st.tl)) return [new Date(y, m - (+st.tl[0] - 1), 1), new Date(y, m + 1, 1)];     // mis. 2 bulan terakhir = awal bulan lalu s.d. akhir bulan ini
    if (st.tl === 'tahun') return [new Date(y, 0, 1), new Date(y + 1, 0, 1)];
    if (st.tl === 'angkatan') {
      const kode = st.ang && st.ang !== 'semua' ? st.ang : angkatanKini(), A = MASTER.angkatan.find(x => x.kode === kode);
      return A && tglObj(A.mulai) && tglObj(A.selesai) ? [tglObj(A.mulai), hari(tglObj(A.selesai), 1)] : [new Date(+kode - 1, 10, 1), new Date(+kode, 10, 1)];
    }
    if (st.tl === 'rentang') { const a = tglObj(st.tlDari) || new Date(2000, 0, 1), b = tglObj(st.tlSampai); return [a, b ? hari(b, 1) : new Date(2100, 0, 1)]; }
    return [new Date(2000, 0, 1), new Date(2100, 0, 1)];
  }
  function kartuTL() {
    const [a, b] = periodeTL(), item = [];
    (App.data.rapat || []).forEach(c => { const d = tglObj(c.tanggal); if (d && d >= a && d < b) (c.poin || []).forEach(p => item.push({ c, p })); });
    item.sort((x, y) => (x.p.selesai - y.p.selesai) || String(y.c.tanggal).localeCompare(String(x.c.tanggal)));
    const sel = item.filter(x => x.p.selesai).length, rapat = new Set(item.map(x => x.c.id)).size, tampil = st.tlSemua ? item : item.slice(0, 8);
    const nama = u => { const x = ((App.data.meta || {}).users || []).find(v => v.username === u); return x ? x.nama : u; };
    const label = st.tl === 'semua' ? 'Semua catatan rapat' : F.tglP(a) + ' – ' + F.tglP(new Date(b.getFullYear(), b.getMonth(), b.getDate() - 1));
    return '<div class="phase tl-card" data-r="tl" style="--tint:var(--primary-tint);--fg:var(--primary-dark);--accent:#B8531F">' +
      '<div class="phase-top"><div class="phase-label"><span class="fase">Pengingat</span>Tindak lanjut rapat</div>' +
      '<select class="select tl-sel" data-tl aria-label="Periode tindak lanjut">' + TL_OPSI.map(o => '<option value="' + o[0] + '" ' + (st.tl === o[0] ? 'selected' : '') + '>' + o[1] + (o[0] === 'angkatan' ? ' ' + esc(st.ang && st.ang !== 'semua' ? st.ang : angkatanKini()) : '') + '</option>').join('') + '</select></div>' +
      (st.tl === 'rentang' ? '<div class="tl-rentang mt12"><input class="input" type="date" data-tlr="dari" value="' + esc(st.tlDari) + '" aria-label="Dari tanggal"><span class="muted small">s.d.</span><input class="input" type="date" data-tlr="sampai" value="' + esc(st.tlSampai) + '" aria-label="Sampai tanggal"></div>' : '') +
      '<div class="small muted mt8">' + ic('calendar', 'sm') + ' ' + esc(label) + (rapat ? ' · ' + rapat + ' rapat' : '') + '</div>' +
      (item.length ? '<div class="row-between mt8"><span class="small muted"><b class="terracotta">' + sel + '</b> dari ' + item.length + ' poin terealisasi</span><span class="small bold">' + F.pct(sel, item.length, 0) + '</span></div>' +
        '<div class="progress ok"><i style="width:' + (sel * 100 / item.length) + '%"></i></div><div class="todo-list">' +
        tampil.map(x => '<label class="todo' + (x.p.selesai ? ' done' : '') + '"><span class="check"><input type="checkbox" data-poin="' + x.c.id + '|' + esc(x.p.id) + '" ' + (x.p.selesai ? 'checked' : '') + '></span>' +
          '<span><span class="tt">' + esc(x.p.teks) + '</span><small>' + esc(x.c.judul) + ' · ' + F.tgl(x.c.tanggal) + (x.p.selesai ? ' · ✓ ' + esc(nama(x.p.selesai_oleh)) : ((x.p.pj || x.c.penanggung_jawab) ? ' · PJ ' + esc(x.p.pj || x.c.penanggung_jawab) : '')) + '</small></span></label>').join('') + '</div>' +
        (item.length > 8 ? '<button class="btn btn-ghost btn-sm mt8" data-tl-semua>' + (st.tlSemua ? 'Ringkas' : 'Tampilkan semua ' + item.length + ' poin') + '</button>' : '')
        : '<div class="empty" style="padding:22px 8px">' + ic('list-checks', 'lg') + '<div>Belum ada keputusan rapat pada periode ini.</div></div>') +
      '<a class="btn btn-soft btn-sm mt12" href="#/rapat" data-jpg-sembunyi>' + ic('notebook-pen', 'sm') + 'Buka Catatan Rapat</a></div>';
  }
  /* v1.2: unduh Dasbor sebagai JPG persis seperti tampilan layar (tombol aksi disembunyikan) */
  async function unduhJpg(el, tombol) {
    busy(tombol, true, 'Menyiapkan gambar…');
    try {
      if (!window.html2canvas) await loadScript(window.H2C_URL || 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      const w = el.offsetWidth, h = el.scrollHeight, rasio = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
      const skala = Math.max(1, Math.min(rasio, Math.sqrt(14e6 / (w * h))));             // batas aman ukuran kanvas di HP
      const asli = Array.from(el.querySelectorAll('svg')), cekAsli = Array.from(el.querySelectorAll('input[type=checkbox],input[type=radio]')), selAsli = Array.from(el.querySelectorAll('select'));
      const kanvas = await html2canvas(el, {
        scale: skala, useCORS: true, logging: false, backgroundColor: getComputedStyle(document.body).backgroundColor || '#FFF8F2',
        scrollX: -window.scrollX, scrollY: -window.scrollY, windowWidth: document.documentElement.clientWidth,
        onclone: (doc, kl) => {
          const gaya = doc.createElement('style'); gaya.textContent = '*,*::before,*::after{animation:none!important;transition:none!important}'; doc.head.appendChild(gaya);   // animasi masuk tidak ikut terekam
          kl.style.opacity = '1'; kl.style.transform = 'none';
          kl.querySelectorAll('.head-actions, .chart-tip, [data-jpg-sembunyi], [data-tl-semua]').forEach(n => { n.style.display = 'none'; });
          // SVG digambar terpisah oleh html2canvas: salin warna (currentColor), ukuran, dan huruf dari tampilan asli
          kl.querySelectorAll('svg').forEach((s, i) => {
            const o = asli[i]; if (!o) return; const r = o.getBoundingClientRect(), cs = getComputedStyle(o);
            s.setAttribute('width', r.width); s.setAttribute('height', r.height); s.style.color = cs.color;
            const oa = o.querySelectorAll('text'); s.querySelectorAll('text').forEach((t, j) => { const c = oa[j] && getComputedStyle(oa[j]); if (c) { t.setAttribute('font-family', c.fontFamily); t.setAttribute('font-size', c.fontSize); } });
          });
          // kotak centang kustom tidak bisa dibaca html2canvas → ganti dengan tiruan bergaya sama
          kl.querySelectorAll('input[type=checkbox],input[type=radio]').forEach((inp, i) => {
            const o = cekAsli[i]; if (!o) return; const cs = getComputedStyle(o), k = doc.createElement('span');
            k.style.cssText = 'display:inline-grid;place-items:center;box-sizing:border-box;flex:none;width:' + cs.width + ';height:' + cs.height + ';border:' + cs.borderTopWidth + ' solid ' + cs.borderTopColor +
              ';border-radius:' + cs.borderTopLeftRadius + ';background:' + cs.backgroundColor + ';vertical-align:middle';
            if (o.checked && o.type === 'checkbox') k.innerHTML = '<svg width="12" height="12" viewBox="0 0 12 12"><path d="M2.5 6.2l2.3 2.3 4.7-5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
            if (o.checked && o.type === 'radio') k.innerHTML = '<span style="width:8px;height:8px;border-radius:50%;background:' + getComputedStyle(o, '::after').backgroundColor + '"></span>';
            inp.replaceWith(k);
          });
          // pilihan (select) digambar ulang agar teks & panahnya sama persis dengan layar
          kl.querySelectorAll('select').forEach((s, i) => {
            const o = selAsli[i]; if (!o) return; const cs = getComputedStyle(o), k = doc.createElement('div');
            k.style.cssText = 'position:relative;box-sizing:border-box;display:flex;align-items:center;overflow:hidden;white-space:nowrap;width:' + o.offsetWidth + 'px;height:' + o.offsetHeight + 'px;' +
              'gap:8px;padding:' + cs.paddingTop + ' 12px ' + cs.paddingBottom + ' ' + cs.paddingLeft + ';border:' + cs.borderTopWidth + ' solid ' + cs.borderTopColor + ';border-radius:' + cs.borderTopLeftRadius + ';' +
              'background:' + cs.backgroundColor + ';color:' + cs.color + ';font:' + cs.fontWeight + ' ' + cs.fontSize + '/' + cs.lineHeight + ' ' + cs.fontFamily;
            k.innerHTML = '<span>' + esc(o.options[o.selectedIndex] ? o.options[o.selectedIndex].text : '') + '</span><svg width="16" height="16" viewBox="0 0 24 24" style="flex:none;margin-left:auto"><path d="m6 9 6 6 6-6" fill="none" stroke="#7A6A5D" stroke-width="2"/></svg>';
            s.replaceWith(k);
          });
        }
      });
      const blob = await new Promise(res => kanvas.toBlob(res, 'image/jpeg', 0.92));
      if (!blob) throw new Error('browser tidak bisa membuat gambar sebesar ini');
      const nama = 'Dasbor-PMB-' + (st.ang === 'semua' ? 'Semua-Angkatan' : 'Angkatan-' + st.ang) + '-' + tglFile() + '.jpg';
      const url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = nama; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast('Gambar dasbor diunduh: ' + nama);
      api('logDownload', { jenis: 'Dasbor (JPG)', baris: 1 }).catch(() => { });
    } catch (e) { toast('Gagal membuat gambar: ' + e.message, 'err'); }
    busy(tombol, false);
  }
  function kepala(fase, label, ikon) {
    return '<div class="phase-top"><div class="phase-label"><span class="fase">' + fase + '</span>' + label + '</div><div class="phase-ico">' + ic(ikon, 'lg') + '</div></div>';
  }
  function kartuCalon(R) {
    const u = tot(R, 'undur');
    return '<div class="phase" ' + sty('calon') + '>' + kepala('Fase 01', '1. Calon Mahasiswa', 'user-check') +
      '<div class="hero-num"><b>' + F.n(tot(R, 'calon')) + '</b><span>Pendaftar terverifikasi</span></div>' + kotakJalur(R, 'calon') +
      '<div class="undur-box"><div class="uh"><span>' + ic('circle-x', 'sm') + ' Mengundurkan diri / tidak lolos</span><span class="tot">Total: ' + F.n(u) + ' orang</span></div>' + kotakJalur(R, 'undur') + '</div></div>';
  }
  function kartuDU(R) {
    const c = tot(R, 'calon'), d = tot(R, 'du');
    return '<div class="phase" ' + sty('du') + '>' + kepala('Fase 02', '2. Daftar Ulang', 'clipboard-check') +
      '<div class="hero-num"><b>' + F.n(d) + '</b><span>Mahasiswa terdaftar ulang</span></div>' + kotakJalur(R, 'du') +
      '<div class="conv"><div class="ch"><span>Tingkat konversi daftar ulang (dari ' + F.n(c) + ' pendaftar)</span><b>' + F.pct(d, c) + '</b></div><div class="progress"><i style="width:' + (c ? d * 100 / c : 0) + '%"></i></div>' +
      '<div class="ch small"><span>Belum tes: <b class="terracotta">' + F.n(tot(R, 'belumTes')) + '</b></span><span>Lulus belum daftar ulang: <b class="terracotta">' + F.n(tot(R, 'belumDU')) + '</b></span></div></div></div>';
  }
  function kartuUKT(R) {
    const d = tot(R, 'du'), k = tot(R, 'ukt');
    return '<div class="phase" ' + sty('ukt') + '>' + kepala('Fase 03', '5. Membayar UKT', 'wallet') +
      '<div class="hero-num"><b>' + F.n(k) + '</b><span>Mahasiswa membayar UKT · ' + F.n(tot(R, 'lunas')) + ' lunas</span></div>' + kotakJalur(R, 'ukt') +
      '<div class="conv"><div class="ch"><span>Persentase bayar UKT dari daftar ulang</span><b>' + F.pct(k, d) + '</b></div><div class="progress ok"><i style="width:' + (d ? Math.min(100, k * 100 / d) : 0) + '%"></i></div>' +
      '<div class="ch small"><span>Uang pangkal: <b>' + F.n(tot(R, 'pangkal')) + '</b></span><span>Cicil: <b>' + F.n(tot(R, 'cicil')) + '</b></span></div></div></div>';
  }
  function kartuReal(R) {
    const info = {}; let n = 0;
    (App.data.meta ? App.data.meta.infoKat : []).forEach(kat => { info[kat] = J().reduce((a, j) => a + ((R.info[j] || {})[kat] || 0), 0); n += info[kat]; });
    const urut = Object.keys(info).sort((a, b) => info[b] - info[a]);
    return '<div class="phase" ' + sty('real') + '>' + kepala('Fase 04', '4. Total Real Calon Mahasiswa', 'chart-pie') +
      '<div class="hero-num"><b>' + F.n(tot(R, 'real')) + '</b><span>= ' + F.n(tot(R, 'calon')) + ' pendaftar − ' + F.n(tot(R, 'undur')) + ' undur diri/tidak lolos</span></div>' +
      '<div class="row-between mb16"><div class="phase-label">Sumber informasi pendaftar</div><span class="small muted"><b class="terracotta">' + F.n(n) + '</b> responden valid</span></div>' +
      (n ? urut.map(k => '<div class="info-row"><span><i class="dot"></i>' + esc(k) + '</span><b class="num">' + F.n(info[k]) + ' <span class="muted small">(' + F.pct(info[k], n) + ')</span></b><div class="progress thin"><i style="width:' + (info[k] * 100 / n) + '%"></i></div></div>').join('')
        : '<p class="muted small">Kolom info belum terisi pada data yang ditempel.</p>') + '</div>';
  }
  /* v1.3: Peminat Tahfizh + S1 = pendaftar yang Program Tahfiz-nya diaktifkan (sama dengan filter Tahfiz di Data Mahasiswa) — tidak bergantung pada pembayaran */
  function kartuTahfizh(R) {
    const t = tot(R, 'tahfizh');
    return '<div class="phase" ' + sty('tdu') + '>' + kepala('Unggulan', '3. Peminat Tahfizh + S1', 'book-open') +
      '<div class="hero-num"><b>' + F.n(t) + '</b><span>Pendaftar dengan Program Tahfiz aktif</span></div>' +
      '<div class="thf-grid">' + PRO().map(p => { const v = J().reduce((a, j) => a + g(R, 'tahfizh', j, p), 0);
        return '<div class="thf"><div class="t">' + p + '<span>' + F.pct(v, t) + '</span></div><div class="s">' + esc(prodiLabel(p)) + '</div><div class="v"><b>' + F.n(v) + '</b><span>Mahasiswa</span></div></div>'; }).join('') + '</div>' +
      '<div class="callout info mt16">' + ic('circle-check', 'sm') + 'Tahfizh adalah program tambahan yang dapat dipilih pendaftar kelas Sore.</div></div>';
  }

  /* ----------------------------- Grafik ----------------------------- */
  function seri() {
    const snap = (App.data.snapshot || []).slice().sort((a, b) => String(a.w).localeCompare(String(b.w)));
    const nilaiPada = batas => { let v = null; for (const s of snap) { if (String(s.w) <= batas) v = s; else break; } return v; };
    const titik = [], hari = new Date(); hari.setHours(23, 59, 59, 999);
    if (st.mode === 'harian') {
      for (let i = 6; i >= 0; i--) { const d = new Date(hari); d.setDate(d.getDate() - i); const v = nilaiPada(d.toISOString());
        titik.push({ l: i === 0 ? 'Hari ini' : HARI[d.getDay()], ket: F.tgl(d), v }); }
    } else {
      for (let i = 7; i >= 0; i--) { const d = new Date(hari); d.setDate(d.getDate() - i * 7); const v = nilaiPada(d.toISOString());
        titik.push({ l: i === 0 ? 'Pekan ini' : d.getDate() + ' ' + BLN[d.getMonth()], ket: 's.d. ' + F.tgl(d), v }); }
    }
    const ambil = v => !v ? null : st.ang === 'semua' ? v : ((v.a || {})[st.ang] || { n: 0, du: 0, ukt: 0 });     // v1.2: tren per angkatan
    return titik.map(t => { const v = ambil(t.v); return { l: t.l, ket: t.ket, n: v ? v.n : 0, du: v ? v.du : 0, ukt: v ? v.ukt : 0 }; });
  }
  function gambarGrafik(el) {
    const box = el.querySelector('[data-r="chart"]'), data = seri(), W = 1000, H = 300, pl = 44, pr = 24, pt = 24, pb = 40;
    const maks = Math.max(10, ...data.map(d => d.n)) * 1.12, x = i => pl + i * (W - pl - pr) / (data.length - 1), y = v => pt + (H - pt - pb) * (1 - v / maks);
    const SERI = [['n', 'Pendaftar', '#F28C4B', ''], ['du', 'Daftar Ulang', '#C9672A', '6 5'], ['ukt', 'Membayar UKT', '#5C3317', '']];
    const garis = k => data.map((d, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(d[k]).toFixed(1)).join(' ');
    const grid = [0, .25, .5, .75, 1].map(f => { const v = Math.round(maks * f / 1.12); return '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#F1DFD0" stroke-dasharray="4 6"/><text x="' + (pl - 10) + '" y="' + (y(v) + 4) + '" text-anchor="end" font-size="12" fill="#A08F82">' + v + '</text>'; }).join('');
    const naik = data.length ? data[data.length - 1].n - data[0].n : 0;
    box.innerHTML = '<div class="card-head"><div><h3>' + ic('trending-up') + ' Analitik Tren: Kenaikan Pendaftar</h3><p class="sub">Laju pendaftaran, daftar ulang, dan pembayaran UKT dari setiap penempelan data' + (naik ? ' · <b class="terracotta">+' + F.n(naik) + '</b> pendaftar pada periode ini' : '') + '</p></div>' +
      '<div class="seg"><button class="' + (st.mode === 'harian' ? 'on' : '') + '" data-mode="harian">Harian</button><button class="' + (st.mode === 'mingguan' ? 'on' : '') + '" data-mode="mingguan">Mingguan</button></div></div>' +
      '<div class="card-pad"><div class="chart-wrap"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Grafik kenaikan pendaftar ' + st.mode + '"><defs><linearGradient id="gA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F28C4B" stop-opacity=".28"/><stop offset="1" stop-color="#F28C4B" stop-opacity="0"/></linearGradient></defs>' + grid +
      '<path d="' + garis('n') + ' L' + x(data.length - 1) + ' ' + y(0) + ' L' + x(0) + ' ' + y(0) + 'Z" fill="url(#gA)"/>' +
      SERI.map(s => '<path d="' + garis(s[0]) + '" fill="none" stroke="' + s[2] + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" ' + (s[3] ? 'stroke-dasharray="' + s[3] + '"' : '') + '/>' +
        '<circle cx="' + x(data.length - 1) + '" cy="' + y(data[data.length - 1][s[0]]) + '" r="6" fill="' + s[2] + '" stroke="#fff" stroke-width="2"/>').join('') +
      data.map((d, i) => '<text x="' + x(i) + '" y="' + (H - 12) + '" text-anchor="middle" font-size="12" fill="' + (i === data.length - 1 ? '#B8531F' : '#7A6A5D') + '" font-weight="' + (i === data.length - 1 ? 700 : 500) + '">' + esc(d.l) + '</text>' +
        '<rect x="' + (x(i) - (W - pl - pr) / (data.length - 1) / 2) + '" y="0" width="' + ((W - pl - pr) / (data.length - 1)) + '" height="' + (H - pb) + '" fill="transparent" data-i="' + i + '"/>').join('') +
      '</svg><div class="chart-tip" hidden></div></div><div class="legend">' + SERI.map(s => '<span><i style="background:' + s[2] + '"></i>' + s[1] + ' (' + F.n(data[data.length - 1][s[0]]) + ')</span>').join('') + '</div>' +
      (!(App.data.snapshot || []).length ? '<p class="help mt12" style="text-align:center">Grafik terbentuk dari setiap penempelan data. Tempel data beberapa hari berturut-turut untuk melihat tren.</p>' : '') + '</div>';
    const svg = box.querySelector('svg'), tip = box.querySelector('.chart-tip');
    svg.addEventListener('mousemove', e => { const r = e.target.closest('rect[data-i]'); if (!r) { tip.hidden = true; return; } const d = data[r.dataset.i], b = svg.getBoundingClientRect();
      tip.hidden = false; tip.innerHTML = '<b>' + esc(d.ket) + '</b><br>Pendaftar ' + F.n(d.n) + ' · Daftar ulang ' + F.n(d.du) + ' · UKT ' + F.n(d.ukt);
      tip.style.left = (x(+r.dataset.i) / W * b.width) + 'px'; tip.style.top = (y(d.n) / H * b.height) + 'px'; });
    svg.addEventListener('mouseleave', () => { tip.hidden = true; });
  }

  /* ------------------------- Ekspor & bagikan ------------------------ */
  function eksporDasbor() {
    const R = RA(); if (!R || !R.total) return toast('Belum ada data.', 'warn');
    const s = S(), ang = st.ang === 'semua' ? 'Semua angkatan' : 'Angkatan ' + st.ang, MET = [['calon', 'Calon Mahasiswa'], ['undur', 'Undur Diri / Tidak Lolos'], ['reg', 'Registrasi'], ['du', 'Daftar Ulang (Uang Pangkal Lunas)'], ['ukt', 'Membayar UKT'], ['lunas', 'Lunas UKT'], ['real', 'Total Real Calon Mahasiswa'], ['tahfizh', 'Peminat Tahfizh + S1'], ['tdu', 'Daftar Ulang Tahfizh + S1'], ['belumTes', 'Belum Tes'], ['belumDU', 'Belum Daftar Ulang']];
    const aoa = [['LAPORAN JUMLAH PENDAFTAR — PMB ' + (s.NAMA_INSTITUSI || '') + ' — ' + ang], ['Posisi data: ' + F.tglJam(R0().diperbarui)], [], ['Kategori', 'Program Kelas'].concat(PRO(), ['Total'])];
    MET.forEach(m => {
      J().forEach(j => aoa.push([m[1], kelasLabel(j)].concat(PRO().map(p => g(R, m[0], j, p)), [jumJ(R, m[0], j)])));
      aoa.push([m[1], 'TOTAL'].concat(PRO().map(p => J().reduce((a, j) => a + g(R, m[0], j, p), 0)), [tot(R, m[0])]), []);
    });
    const info = [['Sumber Informasi'].concat(J().map(kelasLabel), ['Total'])];
    (App.data.meta.infoKat || []).forEach(k => { const r = J().map(j => ((R.info || {})[j] || {})[k] || 0); info.push([k].concat(r, [r.reduce((a, b) => a + b, 0)])); });
    const sheets = [{ nama: 'Dasbor', aoa, head: 3 }, { nama: 'Info', aoa: info }];
    const KOL = ['No', 'Nama', 'No HP', 'Angkatan', 'Gelombang', 'Ujian', 'Registrasi', 'Uang Pangkal', 'UKT', 'Catatan', 'Depo', 'Asrama', 'Info', 'Tahfiz', 'Respon'], P = App.P.filter(x => st.ang === 'semua' || x.angkatan === st.ang);
    J().forEach(j => PRO().forEach(p => {
      const rows = P.filter(x => x.jalur === j && x.prodi === p); if (!rows.length) return;
      sheets.push({ nama: kelasLabel(j).replace(/^Kelas /, '').slice(0, 22) + '-' + p, aoa: [KOL].concat(rows.map((x, i) => [i + 1, x.nama, x.no_hp, x.angkatan, x.gelombang, x.ujian || 'Belum Tes', x.registrasi, x.pangkal, x.ukt, x.catatan, x.depo, x.asrama, x.info, x.tahfizh, responNama(x.respon)])) });
    }));
    unduhXlsx('Laporan-Jumlah-Pendaftar-' + (st.ang === 'semua' ? 'Semua' : st.ang) + '-' + tglFile() + '.xlsx', sheets, 'Laporan Jumlah Pendaftar (' + ang + ')');
  }
  function teksRingkas() {
    const R = RA(), s = S(), sum = k => tot(R, k);
    return '*Laporan PMB ' + (s.NAMA_INSTITUSI || '') + ' — ' + (st.ang === 'semua' ? s.TAHUN_AKADEMIK || '' : 'Angkatan ' + st.ang) + '*\n' + F.tglJam(new Date()) + '\n\n' +
      '• Calon Mahasiswa: *' + F.n(sum('calon')) + '*\n  ' + J().map(j => kelasLabel(j) + ' ' + jumJ(R, 'calon', j)).join(' · ') + '\n' +
      '• Daftar Ulang: *' + F.n(sum('du')) + '*\n• Membayar UKT: *' + F.n(sum('ukt')) + '*\n• Undur Diri / Tidak Lolos: *' + F.n(sum('undur')) + '*\n' +
      '• Total Real: *' + F.n(sum('real')) + '*\n• Peminat Tahfizh + S1: *' + F.n(sum('tahfizh')) + '*';
  }
  function bagikan() {
    if (!RA() || !RA().total) return toast('Belum ada data untuk dibagikan.', 'warn');
    const teks = teksRingkas(), adaPimpinan = (S().WA_NOMOR_PIMPINAN || '').trim() && App.data.meta.waSiap;
    const m = modal({ title: 'Bagikan ringkasan laporan', sub: 'Kirim angka dasbor ke pimpinan atau grup panitia.',
      body: '<div class="bubble" style="margin:0">' + esc(teks).replace(/\*([^*\n]+)\*/g, '<b>$1</b>') + '</div>',
      foot: '<button class="btn btn-ghost" data-b="salin">' + ic('copy') + 'Salin teks</button>' +
        (navigator.share ? '<button class="btn btn-white" data-b="share">' + ic('share-2') + 'Bagikan…</button>' : '') +
        (isAdmin() && adaPimpinan ? '<button class="btn btn-soft" data-b="fonnte">' + ic('send') + 'Kirim ke pimpinan (Fonnte)</button>' : '') +
        '<a class="btn btn-primary" href="https://wa.me/?text=' + encodeURIComponent(teks) + '" target="_blank" rel="noopener">' + ic('message-circle') + 'Buka WhatsApp</a>' });
    m.el.addEventListener('click', async e => {
      const b = e.target.closest('[data-b]'); if (!b) return;
      if (b.dataset.b === 'salin') salin(teks);
      if (b.dataset.b === 'share') navigator.share({ text: teks }).catch(() => { });
      if (b.dataset.b === 'fonnte') { busy(b, true, 'Mengirim…'); const r = await api('ringkasanKirim', {}); busy(b, false); toast(r.message, r.success ? 'ok' : 'err'); if (r.success) m.close(); }
    });
  }
})();
