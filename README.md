# NOIZ — Offline-First Trilingual Meeting Notes

Monorepo **NOIZ** (`noiz.vercel.app`) — aplikasi notulensi rapat **serbaguna** (kerja, kuliah, komunitas, UMKM, maupun instansi/desa) offline-first yang memahami campuran **3 bahasa**: **Bahasa Indonesia**, **Jawa Ngoko**, dan **Jawa Kromo Alus**.

## Mode Template Notulen
- **Umum / Kerja** (default) — ringkasan rapat modern bersih tanpa kop surat
- **Komunitas / Organisasi** — cocok untuk kepanitiaan, UKM, startup, meetup, atau acara
- **Instansi / Kop Surat** — kop surat & blok tanda tangan opsional yang nama instansi, subjudul, dan alamatnya bisa diedit bebas

## Struktur Monorepo

```text
/
├── packages/shared/   # @noiz/shared: Kamus wajib 3 bahasa, classifier, tokens, types, seed data
├── web/               # Next.js 14 App Router (Vercel: Postgres + Blob + Groq Whisper)
├── mobile/            # Expo React Native + NativeWind + Whisper.cpp offline fallback
├── vercel.json        # Konfigurasi deploy Vercel (region sin1 - Singapore)
└── .env.example       # Template env GROQ_API_KEY, DATABASE_URL, BLOB_READ_WRITE_TOKEN
```

## Kamus Wajib & Logika Klasifikasi

Kamus: `kulo`, `panjenengan`, `njenengan`, `sampean`, `nyuwun`, `matur`, `nuwun`, `arek`, `kon`, `koen`, `rek`, `cak`, `wes`, `durung`, `piye`, `lapo`.

- Mengandung kata Kromo (`kulo`, `panjenengan`, `matur`, `njenengan`, `nyuwun`, `nuwun`, dll.) → **`[KROMO]`** (Pink `#FF6B9D`)
- Mengandung kata Ngoko (`arek`, `kon`, `wes`, `rek`, `koen`, `cak`, `durung`, `piye`, `lapo`, `sampean`, dll.) → **`[NGOKO]`** (Yellow `#FFE66D`)
- Selain itu → **`[INDO]`** (Orange `#FF8C42`)

## Web (Next.js 14 + Vercel)

### Routes
- `/` — **Saved • 9 folders** (Kerja & Tim, Kuliah & Riset, Komunitas, UMKM & Bisnis, Instansi & Desa, Kromo Alus, Ngoko Santai, Arsip Utama, Rekaman Audio)
- `/today` — **Today • NOIZ** (Black canvas + inline die-cut stickers + preview chat)
- `/chats` — **Chats • 5 chats** (Bubble warna-warni per bahasa)
- `/record` — **Recording** (Input judul/lokasi + pilih format + waveform hijau `#2D6A4F` + live transkrip)
- `/result` — **Result** (2 Tab: Transkrip Asli + Notulen Rapi + switcher **Umum / Komunitas / Instansi Kop Surat** + editor Kop Surat + Share WA)
- `/splash` — **Splash** (Grid cream + NOIZ chunky + kodok `"Noiz sek, ngrungokne..."`)

### API Endpoints
- `POST /api/transcribe` — Upload audio ke Vercel Blob → Groq Whisper (`whisper-large-v3-turbo`, bias `id-ID` & `jv-ID`) → return transkrip bertag `[KROMO]` / `[NGOKO]` / `[INDO]`.
- `POST /api/notulen` — Rangkum transkrip 3 bahasa via Groq Llama 3.3 70B sesuai `template` (`umum` / `komunitas` / `instansi`) & `kopSurat` → simpan ke Vercel Postgres (`rapat`, `transcripts`).
- `GET /api/meetings` — Daftar folder dan notulen rapat tersimpan (`force-dynamic`).

### Deploy ke Vercel
```bash
cp .env.example .env.local
# Isi GROQ_API_KEY, DATABASE_URL, BLOB_READ_WRITE_TOKEN
# Jalankan SQL di web/db/schema.sql pada Vercel Postgres
npm install
npm run build:web
vercel --prod
```

## Mobile (Expo + NativeWind + Whisper.cpp)

```bash
cd mobile
npm install
npx expo prebuild --platform android
eas build --platform android --profile preview
```

- Izin **`RECORD_AUDIO`** sudah dikonfigurasi di `mobile/app.json`.
- Saat online, audio otomatis di-POST ke `NEXT_PUBLIC_API_URL/api/transcribe`.
- Saat offline, otomatis fallback ke **`whisper.rn` (Whisper.cpp)** lokal dengan model `ggml-base.bin` di `documentDirectory/models/` dan classifier `@noiz/shared`.
- Ekspor PDF adaptif (**Umum / Komunitas / Kop Surat custom**) menggunakan `expo-print` + `expo-sharing`, serta **Share WhatsApp**.
