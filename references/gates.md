# Alur Bergerbang (Gabungan)

Diadaptasi dari skill `scrap-google-maps`; sumber default skill ini tetap **OSM/Overpass**, dengan opsi Google Places API dan riset browser Google Maps.

Alur wajib sebelum menjalankan discovery:

| Tahap | Yang ditanyakan / dikerjakan | Referensi | Gerbang |
|---|---|---|---|
| 1. Industri & kebutuhan | Cocokkan lima layanan/kebutuhan (`company profile website`, `social media & marketing design`, `katalog / e-commerce website`, `marketing boost`, `erp (B2B)`) dengan industri. Usulkan 2–4 kandidat + alasan. | `analisis-layanan.md`, `analisis-industri.md` | User pilih / setujui |
| 2. Daerah | Usulkan kota/kabupaten yang kuat di industri itu. | `analisis-kota.md` | User pilih / setujui |
| 3. Kriteria | Tetapkan `needs` (5 layanan), `min reviews` (default 10), filter website (default **tanpa website sendiri**; `--dengan-website` untuk ikutkan), target `min-leads` (default 50), sumber data (OSM default; Places berbayar; browser user-directed), apakah laporan perlu ke Google Sheet. Rekomendasi dan layanan yang ditawarkan wajib mengikuti matrix layanan × segmen di `analisis-layanan.md`. | `analisis-kriteria-bisnis.md`, `parameter` di referensi ini | User setujui |
| 4. Plan & approval | Jalankan `node scripts/run.mjs ... --dry-run` untuk menulis `plan.md`/`plan.json`; tampilkan plan; minta persetujuan eksplisit. | `google-map-scrap-plan.md`, `anti-halusinasi.md`, `anti-redundansi.md` | User setujui sebelum run tanpa `--dry-run` |

## Aturan gerbang

1. Jangan menjalankan discovery/Places berbayar sebelum Gerbang 4 disetujui. `--dry-run` tidak memanggil jaringan/API berbayar.
2. Kalau user menjawab “terserah”, ambil rekomendasi pertama, tulis pilihan itu di plan, dan tetap tampilkan ringkasan Gerbang 4.
3. Untuk Places API, tampilkan estimasi `max_requests` dan peringatkan biaya/kuota gratis; untuk OSM, tampilkan jumlah query Overpass gratis.
4. Jangan membuat klaim industri/kota tanpa sumber; tandai `[CEK]`/`[ASUMSI]` seperti referensi.
5. Output tetap lead internal untuk direview manusia; jangan auto-outreach.
6. `anti-halusinasi.md` dan `anti-redundansi.md` mengikat: data tidak diketahui ditulis `unknown`; dedupe lintas run memakai `place_id`/nama+telepon; duplikat di output tidak boleh muncul lagi.
7. Google Sheet (jika dipakai) hanya ditulis setelah data bersih dan disetujui; format tab mengikuti kebiasaan Hoper. Script skill ini tidak menulis Sheet secara langsung.
