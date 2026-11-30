# Coretax Bulk Downloader

Chrome Extension untuk mengunduh/cetak **banyak Faktur Pajak & Bukti Potong PPh sekaligus**
di portal Coretax DJP, memakai sesi login yang sudah aktif di browser Anda.

> Tetap perlu login manual sekali. Ekstensi hanya mengotomatiskan klik tombol
> download per baris, jadi Anda tidak perlu klik satu-satu.

## Isi folder

```
coretax-bulk-downloader/
├── manifest.json     # konfigurasi ekstensi (Manifest V3)
├── content.js        # logika: tombol panel + download berurutan
├── panel.css         # tampilan panel
├── icons/            # ikon ekstensi
└── README.md         # panduan ini
```

## Cara pasang (Load unpacked)

1. Buka Chrome → ketik `chrome://extensions` di address bar → Enter.
2. Nyalakan **Developer mode** (toggle kanan atas).
3. Klik **Load unpacked**.
4. Pilih folder **`coretax-bulk-downloader`** ini.
5. Ekstensi muncul di daftar. Selesai.

## Persiapan satu kali (penting)

Agar benar-benar otomatis, matikan prompt lokasi download:
Chrome → **Settings → Downloads** → matikan
**"Ask where to save each file before downloading"**.

## Cara pakai

1. Login ke Coretax, buka halaman **Pajak Masukan / Pajak Keluaran**
   (atau **eBupot** untuk Bukti Potong). Pastikan tabel sudah tampil.
2. Panel merah **"Coretax Bulk Downloader"** muncul di pojok kanan-bawah.
3. Klik **⬇ Download Semua (halaman ini)**.
4. Bila Chrome bertanya *"Allow multiple downloads?"* → klik **Allow** (sekali saja).
5. Pindah ke halaman berikutnya → klik lagi untuk halaman tersebut.

## Kalau tombol tidak ditemukan

Struktur HTML Coretax bisa berubah. Jika status panel berkata
*"tombol tidak ditemukan"*:

1. Klik kanan tepat di **ikon PDF merah** di salah satu baris → **Inspect**.
2. Catat `class`, `title`, atau `aria-label` elemen yang ter-highlight.
3. Buka `content.js`, tambahkan selector itu di **paling atas** array
   `CANDIDATE_SELECTORS`. Contoh:
   ```js
   const CANDIDATE_SELECTORS = [
     'button.btn-download-pdf',   // <- tambahan Anda
     'a[title*="PDF" i]',
     ...
   ];
   ```
4. Kembali ke `chrome://extensions` → klik tombol **Reload** (↻) pada ekstensi ini.

## Pengaturan lain

- Ubah **jeda antar-download** di `content.js` → variabel `DELAY_MS`
  (default 1500 ms). Naikkan bila internet lambat.

## Catatan

- Gunakan di komputer kerja Anda sendiri, untuk dokumen perusahaan Anda sendiri.
- Ekstensi tidak menyimpan atau mengirim kredensial/token ke mana pun.
- Download diproses per halaman tabel yang sedang tampil.
