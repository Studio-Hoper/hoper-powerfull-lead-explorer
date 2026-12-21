---
name: hoper-powerfull-lead-explorer
description: "Hoper Powerfull Lead Explorer: discover and qualify Indonesian SMBs using {industri} + {daerah} + {kebutuhan}; OSM default, Places API optional, Google Maps browser research; scores 5 Hoper services (Company profile website, Social media & marketing design, Katalog / e-commerce website, Marketing boost, ERP B2B) against the 3-segment V/V-X/X matrix."
---

# Hoper Powerfull Lead Explorer

Gunakan skill ini saat user ingin mencari calon klien lintas vertikal—bukan hanya toko motor. Fokus: menemukan bisnis berdasarkan formula query, mengklasifikasikan digital presence, menghitung peluang layanan, lalu menghasilkan lead internal yang siap ditinjau manusia.

Skill ini **bukan** demo builder dan **bukan** auto-outreach. Outputnya lead internal untuk ditinjau manusia.

Acuan produk internal (opsional): `/Users/rianmz/Documents/hoper/PRD-lead-discovery-skill.md`. Skill ini self-contained; teman tidak perlu file PRD tersebut.

## Install di omp

Repo publik: `https://github.com/Studio-Hoper/hoper-powerfull-lead-explorer`

```bash
git clone https://github.com/Studio-Hoper/hoper-powerfull-lead-explorer.git \
  ~/.omp/agent/skills/hoper-powerfull-lead-explorer
cd ~/.omp/agent/skills/hoper-powerfull-lead-explorer
node --test tests/*.test.mjs
```

Alternatif lokasi skill user: `~/.agents/skills/hoper-powerfull-lead-explorer`. Mulai sesi omp baru setelah clone agar skill terdeteksi otomatis.

## Panggilan dari chat omp

Cukup tulis nama skill dan tiga parameter formula:

```text
hoper-powerfull-lead-explorer industry:"industri tekstil" region:"Kota & Kabupaten Tasikmalaya" needs:"company profile website/katalog e-commerce/marketing boost/social media & marketing design"
```

Arti parameter:
- `industry:` → `--industry`
- `region:` → `--region`
- `needs:` → `--needs`, dipisah `/`, koma, atau titik koma; lima layanan:
  `company profile website`, `social media & marketing design`, `katalog / e-commerce website`, `marketing boost` (Maps/GMB/SEO/konten organik/opsional Ads), `erp (B2B)`.

CLI langsung juga menerima bentuk ringkas yang sama:

```bash
node scripts/run.mjs \
  industry:"industri tekstil" \
  region:"Kota & Kabupaten Tasikmalaya" \
  needs:"company profile website/katalog e-commerce/marketing boost/social media & marketing design"
```

Default: `--min-reviews 10`, `--min-leads 50`, filter area, **filter website: default hanya bisnis tanpa website sendiri** (link sosial/kontak tetap masuk; pakai `--dengan-website` untuk ikutkan bisnis yang sudah punya website), dedupe persisten. Untuk memakai Google Maps browser, tambahkan `--input output/.../google-maps-leads.jsonl` setelah import (lihat bagian Sumber data).

## Alur bergerbang (gabungan `scrap-google-maps`)

Sebelum discovery, ikuti 4 gerbang di `references/gates.md`:

1. **Gerbang 1 — Industri & kebutuhan:** usulkan industri + `needs`, minta user memilih/menyetujui.
2. **Gerbang 2 — Daerah:** usulkan kota/kabupaten yang cocok, minta user memilih.
3. **Gerbang 3 — Kriteria:** konfirmasi `min-reviews` (default 10), filter website (default tanpa website sendiri; `--dengan-website` untuk menyertakan), target `min-leads` (default 50), sumber (default **OSM gratis**; Places API berbayar; browser user-directed).
4. **Gerbang 4 — Plan & approval:** jalankan dry-run dulu (tanpa jaringan/API berbayar):
   ```bash
   node scripts/run.mjs \
     industry:"industri tekstil" region:"Kota Tasikmalaya" \
     needs:"company profile/desain/katalog/erp" --dry-run
   ```
   Tampilkan `plan.md`/`plan.json`, minta persetujuan eksplisit user, baru jalankan tanpa `--dry-run`.

Jangan memanggil Places API berbayar atau menjalankan discovery sebelum Gerbang 4 disetujui. Referensi analisis industri/kota/kriteria/layanan, anti-halusinasi, anti-redundansi, dan template plan diadopsi dari paket `scrap-google-maps` dan tersedia di `references/`.

## Formula query

```text
{industri} + {daerah} + {kebutuhan}
```

- **{industri}** → `keywords` untuk discovery + `nicheKeywords` untuk industry fit + tag/nama OSM. Preset `tekstil` tersedia; industri lain memakai fallback kata kunci.
- **{daerah}** → nama area + bounding box (OSM/Places) atau label area untuk input Google Maps.
- **{kebutuhan}** → `serviceTargets` yang mengubah rubrik scoring dan rekomendasi layanan:
  - `company_profile` — Company profile website (Gian)
  - `social_media_design` — Social media & marketing design (Gian)
  - `catalog_digital` — Katalog / e-commerce website (Gian & Adrian)
  - `marketing_boost` — Marketing boost (Rafly): Maps, optimasi Google My Business, optimasi SEO, konten organik improvement, (opsional) Ads
  - `erp` — ERP (B2B) (Adrian)
- Setiap lead diberi **segmen** dan **matrix layanan × segmen** di `references/analisis-layanan.md`:
  - Bisnis Konvensional: Marketing boost V; Social media & marketing design V/X; lainnya X
  - Bisnis On The Go/Mulai Berkembang: Social media & marketing design V; Company profile website V/X; Katalog / e-commerce website V/X; Marketing boost X; ERP X
  - Bisnis Settle/Proper: Company profile website V; Katalog / e-commerce website V; ERP V/X; Marketing boost X; Social media & marketing design X
  - Kebutuhan ber-matrix X tidak masuk `recommended_services`/`primary_service` dan dicatat di evidence.

Contoh kebutuhan yang diterima: `"company profile website, social media & marketing design, katalog / e-commerce website, marketing boost"` — alias lama seperti `company profile`, `desain media sosial`, `katalog digital (web/pdf)`, `erp` tetap dikenali.

## Command utama

Mode formula (tanpa menulis config manual):

```bash
node scripts/run.mjs \
  --industry "industri tekstil" \
  --region "Kota & Kabupaten Tasikmalaya" \
  --needs "company profile website/katalog e-commerce/marketing boost/social media & marketing design" \
  --out output/tasikmalaya-tekstil
```

Default mode formula:
- `--min-reviews 10` — lead dengan jumlah review **diketahui** `<10` dibuang. OSM tidak menyediakan `review_count`; lead OSM dengan review `unknown` tetap masuk dengan catatan `unknown` (bukan dianggap <10). Untuk filter review ketat gunakan data Places/browser Google Maps atau `--min-reviews 0` untuk menonaktifkan.
- `--min-leads 50` — target minimal 50 lead unique dengan kontak; runner memberi peringatan, exit code `2`, dan `summary.md` menandai target belum terpenuhi bila kurang. Jangan mengarang lead untuk menutup kekurangan; perluas query/area atau ambil detail lebih banyak.
- **Filter website:** default hanya bisnis **tanpa website sendiri**; URL media sosial/WhatsApp/linktr dihitung bukan website sendiri. Pakai `--dengan-website` untuk mengikutkan bisnis yang sudah punya website (mis. kebutuhan ERP/Settle). Exclusion dicatat di `rejected-own-website.jsonl`.
- Filter area target otomatis membuang lead yang alamat/city-nya di luar daerah.
- **Unique + dedupe persisten**: lead didedupe berdasarkan `place_id` Google, lalu kombinasi nama+telepon ternormalisasi; di output dir yang sama, rerun meng-update lead lama dan menambah yang baru tanpa duplikasi baris. Pakai `--no-merge` jika ingin output sekali jalan saja.

Untuk memakai hasil riset browser Google Maps sebagai input:

```bash
node scripts/import-gmaps.mjs \
  --in output/tasikmalaya-tekstil/maps-place-details.json \
  --out output/tasikmalaya-tekstil/google-maps-leads.jsonl \
  --region "Kota & Kabupaten Tasikmalaya"

node scripts/run.mjs \
  --industry "industri tekstil" \
  --region "Kota & Kabupaten Tasikmalaya" \
  --needs "company profile website/katalog e-commerce/marketing boost/social media & marketing design" \
  --input output/tasikmalaya-tekstil/google-maps-leads.jsonl \
  --out output/tasikmalaya-tekstil
```

Mode config lama tetap didukung:

```bash
node scripts/run.mjs --config config/malang.json --out output
node scripts/run.mjs --config config/malang.json --fixtures --out output-dry
```

Tahapan terpisah tetap tersedia (`discover.mjs`, `enrich.mjs`, `score.mjs`, `export.mjs`). Jika memakai `--industry/--region/--needs`, gunakan `run.mjs` agar config formula dibuat otomatis.

## Sumber data

- **OpenStreetMap/Overpass** — default otomatis, gratis, legal. Koordinat OSM bisa perkiraan/centroid/ketinggalan; `maps_url` dibuat sebagai **pencarian Google Maps berdasarkan nama + alamat + kota**, bukan lat/lon mentah. `osm_url` tetap menunjuk objek OSM asli; koordinat mentah ada di `location` untuk audit.
- **Google Places API (New)** — opsional (`--source places`, butuh `GOOGLE_MAPS_API_KEY`; berbayar setelah kuota gratis; selalu dry-run dan minta approval Gerbang 4).
- **Browser Google Maps** — untuk riset user-directed: cari `{industri} {daerah}` di browser, simpan snapshot HTML publik halaman hasil dan detail tempat ke `html/search` dan `html/places`, ekstrak field penting ke `maps-place-details.json`, lalu import dengan `import-gmaps.mjs`. Jangan membuat scraper HTML massal, jangan bypass login/CAPTCHA, dan patuhi ToS.

Jangan memakai AMAP untuk pasar Indonesia. Jangan commit API key ke repo/output/chat.

## Kontrak output

- Lead di area dan niche yang diminta, dengan `place_id`, telepon ternormalisasi, `wa_link` kandidat (bukan verifikasi WhatsApp).
- `maps_url` selalu URL bersih `https://www.google.com/maps/search/?api=1&query=<nama + alamat + kota>`; URL asli sumber disimpan di `maps_url_original` (JSONL) untuk audit, `maps_url_kind: "search-by-name-address"`.
- Setiap skor punya evidence; data tidak diketahui ditulis `unknown`, bukan dikarang.
- Mode `digital_services` memberi `service_scores`, `recommended_services`, `primary_service` per lead, serta `segment`, `services_fit` (matrix V/V X/X), dan `offered_services`.
- Format: `leads.csv`, `leads.jsonl`, `dossier.md`, `summary.md`, `profile.json` (mode formula), plus `raw.jsonl`, `enriched.jsonl`, `scored.jsonl`.
- Mode formula juga menulis `rejected-min-reviews.jsonl`, `rejected-out-of-area.jsonl`, dan `rejected-own-website.jsonl` agar exclusion bisa diaudit.
- `--dry-run` menulis `plan.md`/`plan.json` tanpa memanggil jaringan/API berbayar.
- Target minimal 50 lead unique per run tercantum di `summary.md` (`Target minimal lead ... target terpenuhi`).

## Prasyarat

- Node.js 22+.
- OSM default tidak butuh API key.
- `GOOGLE_MAPS_API_KEY` hanya jika memilih `--source places`.
- Mode formula + OSM membutuhkan bounding box; gunakan `--bbox "south,west,north,east"` jika geocode Nominatim gagal.

## Pipeline

1. **Profile** — `{industri}` + `{daerah}` + `{kebutuhan}` menjadi config (keywords, region, serviceTargets, scoring).
2. **Discover** — OSM/Overpass, Places API, atau `--input` JSONL hasil browser/import.
3. **Enrich** — fetch halaman publik website (homepage, produk, tentang, kontak, grosir). Deteksi platform, cart, marketplace, social profiles, halaman about/contact/catalog, dan ERP/platform signal. URL sosial-saja (Instagram/wa.me/linktr.ee) tidak dianggap company website.
4. **Score** — mode ERP lama (100 poin) atau mode `digital_services` bila kebutuhan digital/marketing boost dipilih:
   - Industry fit 30
   - Business presence 15 (factory/wholesaler/retail signal, alamat, jam buka, review count)
   - Contactability 15 (mobile 15, telepon rumah 7)
   - Need gap 40 (rata-rata skor gap kebutuhan eligible × 40%; kebutuhan matrix X dikeluarkan)
   - Segment: **Bisnis Konvensional / Bisnis On The Go/Mulai Berkembang / Bisnis Settle/Proper / unknown** berdasarkan website/social, jumlah ulasan, dan rating.
   - Matrix: Marketing boost, Social media & marketing design, Company profile website, Katalog / e-commerce website, ERP (B2B) — nilai `V`, `V / X`, `X`.
   - Priority: A >= 90, B >= 80, C < 80, X = tutup/disqualifier.
   - Gap digital dinilai sebagai **sinyal peluang** (“tidak tercantum di sumber; verifikasi manual”), bukan klaim fakta.
5. **Filter & Dedupe** — buang lead di luar area, buang review `< min-reviews` (default 10), dedupe by `place_id`/nama+telepon, gabungkan dengan lead lama di output dir yang sama, lalu cek target `min-leads` (default 50).
6. **Export** — CSV + JSONL + Markdown dossier/summary siap review manusia.

Untuk Google Maps browser: satu “search run” harus mengumpulkan **minimal 50 lead unique qualified** (review >= 10, punya kontak, dalam area), dengan variasi keyword bila hasil awal kurang. Simpan snapshot HTML publik dan detail; importer + dedupe memastikan rerun tidak menggandakan lead.

## Aturan wajib

1. Gunakan Places API resmi untuk discovery otomatis; browser Google Maps hanya riset user-directed dengan snapshot HTML publik, bukan bulk scraper.
2. Jangan simpan seluruh konten Places sebagai database permanen; simpan `place_id` dan field yang dibutuhkan.
3. Jangan auto-kirim WhatsApp/email.
4. Hormati robots/ToS website; hanya halaman publik.
5. Jangan masukkan API key ke repo, output, atau chat.
6. Jangan klaim WhatsApp terverifikasi hanya dari nomor telepon.
7. Jangan klaim ERP gap atau tidak adanya website sebagai fakta tanpa verifikasi; tandai sinyal/opportunity.
8. Jangan memakai rating atau jumlah review sebagai proxy omzet.
9. Lead dengan status tutup atau di luar area harus ditolak.
10. Verifikasi minimal 10 lead teratas secara manual sebelum outreach.

## Verifikasi

```bash
node --test tests/*.test.mjs
node scripts/run.mjs --config config/malang.json --fixtures --out /tmp/hoper-lead-explorer-dry
```

Periksa `summary.md`, `leads.csv`, dan `dossier.md`. Fixture tidak membuktikan kualitas data Google; itu hanya membuktikan pipeline.

## Niche awal (legacy)

`config/malang.json`: onderdil/aksesoris/bengkel motor Malang Raya, fokus ERP readiness. Untuk niche baru, gunakan mode formula atau buat config baru; baca `references/icp.md` dan `references/scoring.md`.
