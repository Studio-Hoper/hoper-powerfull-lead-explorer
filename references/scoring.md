# Scoring

Total 100. Skor hanya diberikan bila ada evidence. Data yang tidak ada menjadi `unknown`, bukan nol secara diam-diam.

## Mode ERP legacy (config lama)

| Dimensi | Bobot | Sumber |
|---|---:|---|
| Industry fit | 20 | nama, tipe, alamat |
| Channel complexity | 20 | website, marketplace, social, cart |
| Catalog complexity | 15 | jumlah produk, grosir, variasi |
| Physical/workshop | 15 | bengkel, jam buka, alamat |
| Backoffice gap | 20 | tidak ada ERP, order manual, multi-channel |
| Contactability | 10 | HP/WA vs telepon rumah |

## Mode `digital_services` (default formula)

Dipakai saat `serviceTargets` berisi salah satu dari `company_profile`, `social_media_design`, `catalog_digital`, `marketing_boost`, atau `erp` dengan mode `digital_services`. Total 100:

| Dimensi | Bobot | Sumber / sinyal |
|---|---:|---|
| Industry fit | 30 | nama, kategori, tipe, alamat, nicheKeywords |
| Business presence | 15 | factory/wholesaler/company keyword (7), alamat (3), jam buka (2), review count (3/2/1) |
| Contactability | 15 | HP mobile (15), telepon rumah (7) |
| Need gap | 40 | rata-rata skor gap kebutuhan eligible × 40%; kebutuhan ber-matrix X dikeluarkan dari gap dan rekomendasi |

Priority digital: **A ≥ 90**, **B ≥ 80**, **C < 80**, **X** = tutup/disqualifier.

## Segmentasi dan matrix layanan

Segmen dihitung dari data `review_count`, `rating`, website sendiri/social profile:

| Segmen | Aturan | Matrix layanan |
|---|---|---|
| **Bisnis Konvensional** | tanpa website/social, ulasan < 20 | Marketing boost **V**; Social media & marketing design **V / X**; Company profile website **X**; Katalog / e-commerce website **X**; ERP **X** |
| **Bisnis On The Go/Mulai Berkembang** | ada website/social atau ulasan ≥ 20; belum Settle | Marketing boost **X**; Social media & marketing design **V**; Company profile website **V / X**; Katalog / e-commerce website **V / X**; ERP **X** |
| **Bisnis Settle/Proper** | ada website/social, ulasan ≥ 50, rating ≥ 4,0 | Marketing boost **X**; Social media & marketing design **X**; Company profile website **V**; Katalog / e-commerce website **V**; ERP **V / X** |
| **unknown** | data review/rating/website belum cukup (mis. OSM) | matrix tidak dipaksakan; rekomendasi berdasarkan gap, tandai unknown |

`recommended_services` hanya berisi kebutuhan yang dipilih user dan fit bukan `X`; `service_scores` tetap mencatat semua fit. Kebutuhan `X` dicatat sebagai evidence matrix dan tidak ditawarkan.

## Gap per kebutuhan (0–100)

- **company_profile**: no website listed 100; social/contact link only 85; website without about/profile page 70; website unread 60; has about/profile page 40.
- **social_media_design**: no social profile link found 100; only 1 profile 75; 2+ profiles 55.
- **catalog_digital**: no catalog/product page found 100 (or 85 website without catalog, 75 unread website); small catalog (<10 links) 70; 10–49 links 45; 50+ links 25.
- **marketing_boost**: no website/social 100; social-only link 85; website unread 60; website without about/catalog 75; website without social link 65; website + social already present 45.
- **erp**: unread website 70; no ERP signal 80; ERP signal 20.

**Aturan bukti:** “tidak ada website/social/katalog tercantum di sumber” adalah sinyal peluang, bukan fakta bahwa bisnis tidak punya aset digital. Selalu tulis `evidence` dan `unknowns` dengan bahasa opportunity/verifikasi manual. Review count bukan proxy omzet.

## Filter kualifikasi dan dedupe (mode formula)

- **Minimum review:** default `minReviews = 10`; lead dengan `review_count` diketahui `< 10` dibuang ke `rejected-min-reviews.jsonl`. Review `unknown` (umumnya dari OSM yang tidak menyediakan jumlah review) tetap masuk dengan catatan unknown. Nonaktifkan dengan `--min-reviews 0`.
- **Filter website:** default hanya bisnis tanpa website sendiri; social/contact/marketplace link bukan website sendiri. `--dengan-website` mengikutkan bisnis yang sudah punya website. Exclusion ke `rejected-own-website.jsonl`.
- **Filter area:** lead yang alamat/city-nya tidak cocok dengan nama daerah target dibuang ke `rejected-out-of-area.jsonl`.
- **Target minimal lead:** default `minLeads = 50` lead unique yang punya kontak; runner exit code `2` bila belum terpenuhi. Jangan mengarang lead.
- **Dedupe:** identitas lead = `place_id` (utama), lalu `normalized name + normalized phone`; rerun di output dir yang sama memakai merge persisten tanpa duplikasi baris. `--no-merge` mematikan merge.
