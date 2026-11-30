/* =======================================================================
 * Coretax Bulk Downloader - content script
 * Download massal Faktur Pajak & Bukti Potong PPh di Coretax DJP.
 * Memakai sesi login yang sudah aktif. Tidak menyimpan token/kredensial.
 * ===================================================================== */

(function () {
  'use strict';

  /* ========================= KONFIGURASI ============================== *
   * Ubah nilai di bawah bila perlu.                                     */

  // Jeda antar-download (milidetik). 1500 = 1,5 detik.
  // Naikkan ke 2500-3000 bila internet lambat / download sering gagal.
  const DELAY_MS = 1500;

  // Selector tombol download (ikon PDF merah di tiap baris).
  // Script mencoba semua selector berurutan sampai menemukan hasil.
  // Bila tidak ada yang cocok: klik kanan ikon PDF > Inspect, catat
  // class/title/aria-label-nya, lalu tambahkan selector baru di PALING ATAS.
  const CANDIDATE_SELECTORS = [
    'a[title*="PDF" i]',
    'a[title*="Cetak" i]',
    'a[title*="Unduh" i]',
    'a[title*="Download" i]',
    'button[title*="PDF" i]',
    'button[title*="Cetak" i]',
    'button[title*="Unduh" i]',
    'button[title*="Download" i]',
    '[aria-label*="PDF" i]',
    '[aria-label*="Cetak" i]',
    '[aria-label*="Download" i]',
    'table tbody tr a[href*=".pdf" i]'
  ];

  /* =================================================================== */

  let running = false;
  let stopFlag = false;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function isVisible(el) {
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    const style = window.getComputedStyle(el);
    return (
      rect.width > 0 &&
      rect.height > 0 &&
      style.visibility !== 'hidden' &&
      style.display !== 'none'
    );
  }

  // Kumpulkan semua tombol download yang terlihat di halaman saat ini
  function collectButtons() {
    const found = new Set();
    for (const sel of CANDIDATE_SELECTORS) {
      let nodes = [];
      try {
        nodes = document.querySelectorAll(sel);
      } catch (e) {
        continue;
      }
      nodes.forEach((n) => {
        if (isVisible(n)) found.add(n);
      });
      if (found.size > 0) break; // pakai selector pertama yang menemukan hasil
    }
    return Array.from(found);
  }

  function setStatus(txt) {
    const s = document.getElementById('cbd-status');
    if (s) s.textContent = txt;
  }

  async function run() {
    if (running) return;
    const buttons = collectButtons();

    if (buttons.length === 0) {
      setStatus(
        'Tombol download tidak ditemukan. Sesuaikan CANDIDATE_SELECTORS lewat Inspect Element (lihat README).'
      );
      console.warn('[Coretax Bulk Downloader] Tidak ada tombol yang cocok dengan selector.');
      return;
    }

    running = true;
    stopFlag = false;
    setStatus(`Menemukan ${buttons.length} dokumen. Mulai download...`);

    for (let i = 0; i < buttons.length; i++) {
      if (stopFlag) {
        setStatus(`Dihentikan di dokumen ${i} dari ${buttons.length}.`);
        break;
      }
      const btn = buttons[i];
      try {
        btn.scrollIntoView({ block: 'center', behavior: 'auto' });
        btn.click();
        setStatus(`Mengunduh ${i + 1} / ${buttons.length} ...`);
      } catch (e) {
        console.error('[Coretax Bulk Downloader] Gagal klik baris', i + 1, e);
      }
      await sleep(DELAY_MS);
    }

    if (!stopFlag) {
      setStatus(`Selesai. ${buttons.length} dokumen diproses. Cek folder Download Anda.`);
    }
    running = false;
  }

  function buildPanel() {
    if (document.getElementById('cbd-panel')) return;

    const panel = document.createElement('div');
    panel.id = 'cbd-panel';
    panel.innerHTML = `
      <div class="cbd-title"><span class="cbd-dot">●</span> Coretax Bulk Downloader</div>
      <button id="cbd-run" class="cbd-btn cbd-btn-primary">⬇ Download Semua (halaman ini)</button>
      <button id="cbd-stop" class="cbd-btn cbd-btn-ghost">■ Stop</button>
      <div id="cbd-status" class="cbd-status">Siap. Pastikan sudah login &amp; tabel tampil.</div>
      <div class="cbd-note">Download per-halaman. Pindah halaman lalu klik lagi.</div>
    `;

    document.body.appendChild(panel);
    document.getElementById('cbd-run').addEventListener('click', run);
    document.getElementById('cbd-stop').addEventListener('click', () => {
      stopFlag = true;
    });
  }

  // Coretax adalah SPA; URL bisa berubah tanpa reload. Pastikan panel selalu ada.
  const ensure = () => buildPanel();
  ensure();
  setInterval(ensure, 2000);
})();
