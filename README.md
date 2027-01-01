# NOIZ Android APK Releases

- **v1.4.0 arm64-v8a (TERBARU — 13.12 MB)**: https://github.com/eyzs-desk/noiz/raw/releases/NOIZ-v1.4.0-arm64.apk
  - Fix bug **gagal membuka mikrofon** saat merekam ulang (`micManager.ts` singleton + release HAL delay)
  - Hapus tab **Chats** & **Today** dummy → navigasi fokus 3 tab: **Folder | Rekam | Notulen**
  - **Folder mulai kosong** (tanpa folder bawaan ramai) + migrasi otomatis Gemini/Groq API Key dari v2
  - Default **Live STT + Gemini**: transkrip muncul langsung saat bicara & dirangkum Gemini saat Stop
  - Alur pasca-simpan bersih: banner **✓ Notulen berhasil disimpan!** dengan tombol **Buat Notulen Baru** & **Lihat Folder** + tombol **+ Baru**
  - Tetap **13.12 MB** (`arm64-v8a`, `versionCode 5`, R8 minify, `shrinkResources`, kompresi `.so`)
  - SHA-256: `12e2c54abfebc00ef358a131f2cddb2fbbcc5a3aa5f44510341df88e85bc93c8`
- **v1.3.0 arm64-v8a (13.12 MB)**: https://github.com/eyzs-desk/noiz/raw/releases/NOIZ-v1.3.0-arm64.apk
- **v1.2.0 arm64-v8a**: https://github.com/eyzs-desk/noiz/raw/releases/NOIZ-v1.2.0-arm64.apk
- **v1.1.0 universal**: https://github.com/eyzs-desk/noiz/raw/releases/NOIZ-v1.1.0.apk
- **v1.0.0 universal**: https://github.com/eyzs-desk/noiz/raw/releases/NOIZ-release.apk
