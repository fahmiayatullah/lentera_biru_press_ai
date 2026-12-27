# AUDIT SISTEM AWAL — LENTERA BIRU PRESS AI

Tanggal Audit: 28 Desember 2026  
Sumber Audit: [index.original.html](./index.original.html) (file tunggal HTML + Tailwind CDN + Vanilla JS)

---

## 1. Struktur Proyek Sebelum Perubahan

Proyek awal berbentuk **single-file static HTML** tanpa folder proyek, tanpa `package.json`, tanpa sistem build, tanpa TypeScript, dan tanpa server backend:

```text
lenterabirupress/
└── index.original.html   (1 file tunggal, 50.925 byte)
```

> Catatan: Direktori `c:\Users\Fahmi Ayatollah\Desktop\lenterabirupress` sebelumnya belum ada di disk. Kode asli yang diberikan pengguna disimpan utuh ke `index.original.html` sebagai acuan audit dan cadangan sebelum refactoring.

## 2. Teknologi & Dependensi Awal

- **Markup:** HTML5 (`lang="id"`)
- **Styling:** Tailwind CSS via CDN (`https://cdn.tailwindcss.com`), konfigurasi tema inline, dan `<style>` inline kecil.
- **Tipografi:** Google Fonts (`Inter` dan `Merriweather`).
- **Logika Frontend:** Vanilla JavaScript inline (`<script>` tunggal di bagian bawah `<body>`).
- **AI Integration:** Panggilan langsung `fetch()` dari browser ke endpoint REST Gemini:  
  `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=...`
- **Backend / Database / Build Tool / Tests:** Tidak tersedia.

## 3. Fitur yang Sudah Berjalan (Wajib Dipertahankan)

1. **Draf Berita (5W+1H & Piramida Terbalik)**
   - Identitas liputan & lokasi (`Judul Sementara`, `Topik`, `Lokasi`, `Tanggal`, `Waktu`).
   - Narasumber & kutipan (`Nama & Jabatan`, `Kutipan Langsung/Tidak Langsung`).
   - Fakta utama, kronologi, data/statistik, sumber tambahan.
   - Format redaksional (`Jenis Tulisan`, `Target Pembaca`, `Gaya Bahasa`, `Panjang Tulisan` termasuk `Custom` 100–2500 kata).
   - Output judul & isi berita dengan highlight `[PERLU VERIFIKASI]`, hitung kata, mode edit, salin naskah, generate ulang, reset form, serta tombol kirim ke **Cek PUEBI** dan **Headline & Angle**.
2. **Cek Editorial & PUEBI Otomatis**
   - Memeriksa ejaan baku, tanda baca, tata bahasa, dan kaidah jurnalistik tanpa mengubah fakta.
   - Menampilkan daftar catatan koreksi dan naskah hasil perbaikan + tombol salin.
3. **Smart Headline & Angle Generator**
   - Menghasilkan 5 rekomendasi judul non-clickbait dan 3 sudut pandang liputan berdasarkan konteks dan gaya headline.
   - Tombol `Pakai` untuk menerapkan judul ke draf berita.
4. **Form Wawancara & Narasumber Berbasis AI**
   - Menghasilkan panduan wawancara terstruktur (`Pembuka`, `Inti 5W+1H`, `Pendalaman/Kritis`, `Penutup`) + tombol salin.

## 4. Temuan Masalah Keamanan, Bug, & Kualitas Kode

### Kritis (Security & Architecture)
1. **Paparan API Key di Frontend (`API_CONFIG.key`):** Kunci Gemini direncanakan ditanam langsung di kode browser dan dikirim melalui query string URL (`?key=...`). Ini membuat API Key dapat dicuri siapa saja lewat DevTools atau network log.
2. **Kerentanan XSS pada Notifikasi (`toastContent.innerHTML = message`):** Fungsi `showToast("Gagal menyusun berita: " + err.message, "error")` merender pesan error mentah sebagai HTML tanpa sanitasi/escaping.
3. **Pengungkapan Error Teknis Mentah:** Status HTTP dan pesan exception internal ditampilkan langsung ke pengguna akhir.
4. **Tidak Ada Validasi Input Server & Rate Limiting:** Tidak ada pembatasan ukuran payload, pembatasan jumlah request per IP, maupun timeout request AI.

### Tinggi (Reliability & Bug Fungsional)
5. **Loop Retry Tidak Efisien & Tanpa Timeout:** `callGeminiApi` mengulang hingga 6 kali dengan backoff total ~31 detik bahkan untuk error permanen (400/401/403/404), dan tidak memiliki `AbortController` timeout.
6. **Parsing JSON Tidak Aman:** `JSON.parse(res.candidates[0].content.parts[0].text)` langsung dipanggil tanpa memeriksa keberadaan `candidates`, `finishReason`, blokir keamanan, atau validasi skema JSON.
7. **Tidak Ada Persistensi Data:** Refresh browser menghapus seluruh draf berita, hasil PUEBI, rekomendasi headline, dan panduan wawancara.
8. **Bug Tombol "Pakai" Headline:** Di halaman 3, tombol `Pakai` langsung memodifikasi `#newsHeadline` secara diam-diam walau halaman Draf Berita belum memiliki hasil atau sedang disembunyikan, dan tidak memicu sinkronisasi ke dokumen/editor.
9. **Tidak Ada Konfirmasi Reset / Overwrite:** `handleReset()` langsung menghapus seluruh input dan hasil tanpa dialog konfirmasi. `sendToEditorial()` menimpa isi textarea sebelumnya tanpa peringatan.
10. **Penggunaan `document.execCommand('copy')` (Deprecated):** Tidak menggunakan `navigator.clipboard.writeText()` modern dengan fallback aman.

### Sedang (UI/UX, Aksesibilitas & Maintainability)
11. **Tailwind CSS CDN di Produksi:** Tidak cocok untuk produksi (overhead runtime, FOUC, tidak dapat di-tree-shake/bundle).
12. **Tight Coupling & Global Inline Handler:** Seluruh aksi menggunakan atribut `onclick="switchPage(...)"` di HTML global sehingga sulit diuji, dirawat, dan dikembangkan.
13. **Class CSS Hilang:** Class `no-scrollbar` dipakai pada `<nav>` tetapi tidak pernah didefinisikan.
14. **Markdown Mentah di HTML:** Teks `sudut pandang (*angle*) liputan` di Halaman 3 menampilkan tanda bintang literal `*angle*`.
15. **Aksesibilitas Belum Lengkap:** Kurangnya `role="tablist"`, `role="tab"`, `aria-selected`, `role="tabpanel"`, `aria-live="polite"` pada toast, navigasi keyboard tab, dan focus management modal konfirmasi.
16. **Hardcoded Model di URL:** Nama model `gemini-3-flash-preview` tertulis di dua tempat berbeda (`model` dan `endpoint`), menyulitkan pergantian model tanpa mengubah kode aplikasi.
17. **Mode Edit `contentEditable`:** Memanipulasi HTML `[PERLU VERIFIKASI]` secara manual lewat regex atas `innerText` rawan inkonsistensi kursor dan baris baru.

## 5. Kesenjangan terhadap Kebutuhan Sistem Editorial Office

Fitur berikut belum ada pada kode awal dan akan dibangun pada tahap berikutnya dengan mempertahankan identitas visual **Lentera Biru Press**:
- Arsitektur modular React + TypeScript + Vite + backend Express (`server/`).
- Endpoint backend `POST /api/ai/chat` dan layanan `@google/genai` resmi dengan `GEMINI_API_KEY` & `GEMINI_MODEL`.
- 7 Agen AI spesialis (Editor-in-Chief, Researcher, Writer, Copy Editor, Proofreader, Art Director, Secretary) dengan instruksi sistem, batasan, dan format output masing-masing.
- Dashboard utama, manajemen proyek terisolasi (dengan *Project Memory* per proyek), arsip proyek, Kanban pekerjaan 5 status (`Pending`, `In Progress`, `Review`, `Revision`, `Completed`), penugasan agen, status kerja agen, **Kantor Virtual 2D**, ruang diskusi & rapat redaksi, manajemen dokumen, editor naskah, activity log, dan riwayat interaksi AI.
