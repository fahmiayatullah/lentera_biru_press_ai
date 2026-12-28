# Lentera Biru Press AI — Asisten Penulisan Jurnalistik

Aplikasi web sederhana dan fokus sesuai desain asli **Lentera Biru Press AI**, terhubung aman ke **Google Gemini API (`@google/genai`)** melalui server Express backend sehingga API Key tidak pernah tampil di browser.

Kode satu-file asli tetap tersimpan utuh di [`index.original.html`](./index.original.html).

## 4 Fitur Utama (Sesuai Desain Asli)

1. **Draf Berita (5W+1H)** — Formulir 4 bagian (Identitas & Lokasi, Narasumber & Kutipan, Fakta Utama/Kronologi/Data/Sumber Tambahan, Format/Gaya/Panjang termasuk Custom 100–2500 kata) → hasil berita terstruktur dengan penanda `[PERLU VERIFIKASI]`, hitung kata, Edit, Copy Naskah, Generate Ulang, Kirim ke Cek PUEBI, dan Buat Headline & Angle.
2. **Cek Editorial & PUEBI** — Audit ejaan baku, tanda baca, tata bahasa, dan kaidah jurnalistik tanpa mengubah fakta + Copy Hasil.
3. **Headline & Angle** — 5 rekomendasi headline klik-layak non-clickbait (dengan tombol **Pakai** ke Draf Berita) dan 3 sudut pandang (*angle*) liputan.
4. **Panduan Wawancara** — Daftar pertanyaan terstruktur (`Pembuka`, `Inti 5W+1H`, `Pendalaman/Kritis`, `Penutup`) + Copy Panduan.

## Struktur Proyek

```text
lenterabirupress/
├── index.original.html        # Backup kode HTML asli pengguna
├── index.html                 # Entry point Vite
├── .env.example               # Template environment variable
├── server/
│   ├── index.ts               # Server Express 5 & static hosting dist/
│   ├── config.ts              # Loader env (GEMINI_API_KEY, GEMINI_MODEL)
│   ├── middleware/            # Rate limit, security headers (CSP), error handler
│   ├── schemas/aiSchemas.ts   # Validasi input/output Zod
│   ├── routes/aiRoutes.ts     # /api/health, /api/ai/news, /puebi, /headline, /interview
│   ├── services/
│   │   ├── editorialPrompt.ts # System prompt jurnalistik asli + anti-fabrikasi ketat
│   │   └── geminiService.ts   # Wrapper resmi @google/genai (timeout & retry)
│   └── scripts/verifyGemini.ts
├── src/
│   ├── App.tsx                # Header + 4 tab utama sesuai desain awal
│   ├── styles/index.css       # Tailwind CSS v4 + tema Lentera Biru Press
│   ├── services/api.ts        # Klien API frontend (tanpa API key)
│   ├── components/            # ToastRegion, ConfirmModal, VerifyText
│   ├── pages/                 # NewsDraftTab, EditorialCheckTab, HeadlineAngleTab, InterviewGuideTab
│   ├── types/index.ts
│   └── utils/                 # text.ts, storage.ts
└── tests/                     # Pengujian Vitest
```

## Konfigurasi & Menjalankan

Salin `.env.example` menjadi `.env`, isi `GEMINI_API_KEY` dari Google AI Studio (https://aistudio.google.com/apikey):

```env
GEMINI_API_KEY=your_api_key_here
GEMINI_MODEL=gemini-4-hydrogen
GEMINI_FALLBACK_MODELS=gemini-3.5-flash-lite,gemini-3.1-flash-lite
PORT=3001
```

Perintah (gunakan `npm.cmd` di PowerShell Windows bila `npm.ps1` diblokir):

```powershell
npm.cmd install
npm.cmd run verify:gemini   # uji koneksi Google AI Studio
npm.cmd run typecheck       # cek TypeScript frontend & backend
npm.cmd test                # jalankan pengujian Vitest
npm.cmd run build           # build produksi dist/ & dist-server/
npm.cmd start               # jalankan di http://localhost:3001
```

## Deploy Online (GitHub + Vercel)

Proyek sudah menyertakan [`vercel.json`](./vercel.json) dan entrypoint serverless [`api/index.js`](./api/index.js) (frontend Vite disajikan lewat CDN Vercel, endpoint `/api/*` dijalankan sebagai Vercel Function Node.js).

1. Push repositori ini ke GitHub (pastikan `.env` **tidak ikut ter-upload** — otomatis diblokir oleh `.gitignore`).
2. Buka https://vercel.com/new → login dengan GitHub → pilih repositori `lentera-biru-press-ai`.
3. Pada bagian **Environment Variables**, tambahkan:
   - `GEMINI_API_KEY` = API key dari Google AI Studio (gunakan kunci baru bila kunci lama pernah dibagikan)
   - `GEMINI_MODEL` = `gemini-4-hydrogen` (otomatis fallback ke `gemini-3.5-flash-lite` / `gemini-3.1-flash-lite` bila server sedang padat)
4. Klik **Deploy** — Vercel otomatis menjalankan `npm run build` dan menerbitkan URL HTTPS `https://<nama-proyek>.vercel.app`.
