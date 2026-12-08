/* =======================================================================
 * Coretax Bulk Downloader - content script (v2)
 * Download massal Faktur Pajak & Bukti Potong PPh di Coretax DJP.
 *
 * Deteksi tombol: tidak lagi mengandalkan teks "PDF"/"download".
 *   1) Kalau Anda sudah "Pilih ikon PDF" -> pakai posisi ikon itu di tiap baris.
 *   2) Kalau belum -> otomatis mencari ikon BERWARNA MERAH di tiap baris.
 *   3) Cadangan terakhir -> ikon aksi ke-2 di tiap baris.
 * ===================================================================== */

(function () {
  'use strict';

  /* ========================= KONFIGURASI ============================== */
  const DELAY_MS = 1500;          // jeda antar-download (ms)
  const LS_KEY = 'cbd_icon_index'; // penyimpanan posisi ikon hasil "Pilih"
  /* =================================================================== */

  let running = false;
  let stopFlag = false;
  let pickMode = false;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function isVisible(el) {
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    const st = window.getComputedStyle(el);
    return rect.width > 0 && rect.height > 0 &&
      st.visibility !== 'hidden' && st.display !== 'none';
  }

  // Apakah warna rgb/rgba ini "merah"?
  function isRedColor(c) {
    if (!c) return false;
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return false;
    const p = m[1].split(',').map((x) => parseFloat(x));
    const [r, g, b, a = 1] = p;
    if (a === 0) return false;
    return r >= 120 && (r - g) >= 40 && (r - b) >= 40;
  }

  // Apakah elemen (atau isinya) mengandung warna merah?
  function elHasRed(el) {
    const nodes = [el, ...el.querySelectorAll('*')];
    for (const n of nodes) {
      const s = window.getComputedStyle(n);
      if (isRedColor(s.color) || isRedColor(s.fill) ||
          isRedColor(s.stroke) || isRedColor(s.backgroundColor)) {
        return true;
      }
    }
    return false;
  }

  // Ambil ikon-ikon aksi (kecil) di sebuah baris, urut kiri->kanan
  function getActionEls(row) {
    let els = Array.from(row.querySelectorAll('button, a, [role="button"]'));
    els = els.filter(iconLike);
    if (els.length === 0) {
      els = Array.from(row.querySelectorAll('svg, i, img')).filter(iconLike);
    }
    // buang duplikat (elemen yang bersarang)
    els = els.filter((el, i) => !els.some((o, j) => j !== i && o !== el && o.contains(el)));
    return els;
  }

  function iconLike(el) {
    if (!isVisible(el)) return false;
    if (el.tagName === 'INPUT') return false;
    const r = el.getBoundingClientRect();
    return r.width >= 8 && r.width <= 64 && r.height >= 8 && r.height <= 64;
  }

  function clickableOf(el) {
    return el.closest('button, a, [role="button"]') || el;
  }

  // Tentukan elemen yang harus diklik untuk tiap baris
  function pickTargetForRow(row, learnedIndex) {
    const els = getActionEls(row);
    if (els.length === 0) return null;
    if (learnedIndex != null && els[learnedIndex]) return els[learnedIndex];
    const red = els.find(elHasRed);
    if (red) return red;
    return els[1] || els[0];
  }

  function getRows() {
    return Array.from(document.querySelectorAll('table tbody tr'))
      .filter((tr) => tr.querySelector('td'));
  }

  function setStatus(txt) {
    const s = document.getElementById('cbd-status');
    if (s) s.textContent = txt;
  }

  /* ----------------------------- RUN -------------------------------- */
  async function run() {
    if (running) return;
    const learned = localStorage.getItem(LS_KEY);
    const learnedIndex = learned != null ? parseInt(learned, 10) : null;

    const rows = getRows();
    const targets = [];
    rows.forEach((row) => {
      const t = pickTargetForRow(row, learnedIndex);
      if (t) targets.push(clickableOf(t));
    });

    if (targets.length === 0) {
      setStatus('Ikon download tidak ditemukan. Klik "Pilih ikon PDF" lalu klik satu ikon merah.');
      return;
    }

    running = true;
    stopFlag = false;
    setStatus(`Menemukan ${targets.length} dokumen. Mulai download...`);

    for (let i = 0; i < targets.length; i++) {
      if (stopFlag) { setStatus(`Dihentikan di ${i}/${targets.length}.`); break; }
      const el = targets[i];
      try {
        el.scrollIntoView({ block: 'center', behavior: 'auto' });
        // Jika anchor dengan href, buka di tab baru agar halaman daftar tidak hilang
        if (el.tagName === 'A' && el.getAttribute('href')) {
          el.setAttribute('target', '_blank');
          el.setAttribute('rel', 'noopener');
        }
        el.click();
        setStatus(`Mengunduh ${i + 1} / ${targets.length} ...`);
      } catch (e) {
        console.error('[CBD] gagal klik baris', i + 1, e);
      }
      await sleep(DELAY_MS);
    }

    if (!stopFlag) setStatus(`Selesai. ${targets.length} dokumen diproses. Cek folder Download.`);
    running = false;
  }

  /* --------------------------- PICK MODE ---------------------------- */
  function togglePick() {
    pickMode = !pickMode;
    const btn = document.getElementById('cbd-pick');
    if (pickMode) {
      btn.textContent = 'Klik satu ikon PDF merah...';
      btn.classList.add('cbd-active');
      setStatus('Mode pilih aktif: klik SATU ikon PDF merah di salah satu baris.');
      document.addEventListener('click', onPickClick, true);
    } else {
      btn.textContent = '\u{1F3AF} Pilih ikon PDF';
      btn.classList.remove('cbd-active');
      document.removeEventListener('click', onPickClick, true);
    }
  }

  function onPickClick(ev) {
    if (document.getElementById('cbd-panel').contains(ev.target)) return;
    ev.preventDefault();
    ev.stopPropagation();

    const row = ev.target.closest('tr');
    if (!row) { setStatus('Itu bukan baris tabel. Coba klik ikon PDF di dalam baris.'); return; }

    const els = getActionEls(row);
    let idx = -1;
    for (let i = 0; i < els.length; i++) {
      if (els[i] === ev.target || els[i].contains(ev.target) || clickableOf(ev.target) === els[i]) {
        idx = i; break;
      }
    }
    if (idx === -1) { setStatus('Ikon tidak terbaca. Coba klik tepat di ikon PDF-nya.'); return; }

    localStorage.setItem(LS_KEY, String(idx));
    setStatus(`Tersimpan: ikon ke-${idx + 1} di tiap baris. Sekarang klik "Download Semua".`);
    togglePick();
  }

  function resetPick() {
    localStorage.removeItem(LS_KEY);
    setStatus('Pilihan direset. Akan deteksi otomatis (warna merah) lagi.');
  }

  /* ----------------------------- PANEL ------------------------------ */
  function buildPanel() {
    if (document.getElementById('cbd-panel')) return;
    const panel = document.createElement('div');
    panel.id = 'cbd-panel';
    panel.innerHTML = `
      <div class="cbd-title"><span class="cbd-dot">●</span> Coretax Bulk Downloader</div>
      <button id="cbd-run" class="cbd-btn cbd-btn-primary">⬇ Download Semua (halaman ini)</button>
      <button id="cbd-pick" class="cbd-btn cbd-btn-outline">\u{1F3AF} Pilih ikon PDF</button>
      <div class="cbd-row">
        <button id="cbd-stop" class="cbd-btn cbd-btn-ghost">■ Stop</button>
        <button id="cbd-reset" class="cbd-btn cbd-btn-ghost">Reset pilihan</button>
      </div>
      <div id="cbd-status" class="cbd-status">Siap. Pastikan sudah login &amp; tabel tampil.</div>
      <div class="cbd-note">Jika tak terdeteksi: klik "Pilih ikon PDF", lalu klik satu ikon merah.</div>
    `;
    document.body.appendChild(panel);
    document.getElementById('cbd-run').addEventListener('click', run);
    document.getElementById('cbd-pick').addEventListener('click', togglePick);
    document.getElementById('cbd-reset').addEventListener('click', resetPick);
    document.getElementById('cbd-stop').addEventListener('click', () => { stopFlag = true; });
  }

  const ensure = () => buildPanel();
  ensure();
  setInterval(ensure, 2000);
})();
