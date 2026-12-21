# Scoring

Total 100. Skor hanya diberikan bila ada evidence. Data yang tidak ada menjadi `unknown`, bukan nol secara diam-diam.

| Dimensi | Bobot | Sumber |
|---|---:|---|
| Industry fit | 20 | nama, tipe, alamat |
| Channel complexity | 20 | website, marketplace, social, cart |
| Catalog complexity | 15 | jumlah produk, grosir, variasi |
| Physical/workshop | 15 | bengkel, jam buka, alamat |
| Backoffice gap | 20 | tidak ada ERP, order manual, multi-channel |
| Contactability | 10 | HP/WA vs telepon rumah |

## Priority

```text
A: >= 75
B: >= 55
C: < 55
X: disqualifier / tutup
```

## Aturan penting

- Rating Google bukan pengganti omzet.
- Jumlah produk adalah estimasi dari link, bukan angka pasti.
- `erp_detected` adalah sinyal, bukan bukti instalasi.
- `wa_link` adalah kandidat, bukan verifikasi.
- Lead tanpa website masih bisa A bila sinyal lain kuat; tulis `website: unknown`.

## Evidence

Setiap alasan skor harus menyebut:

- field yang dibaca;
- halaman/URL sumber;
- apakah `confirmed`, `inferred`, atau `unknown`.

## Mode `digital_services` (kebutuhan digital)

Dipakai saat `serviceTargets` berisi `company_profile`, `social_media_design`, dan/atau `catalog_digital` (atau `scoring.mode = "digital_services"`). Total tetap 100:

| Dimensi | Bobot | Sumber / sinyal |
|---|---:|---|
| Industry fit | 30 | nama, kategori, tipe, alamat, nicheKeywords |
| Business presence | 15 | factory/wholesaler/company keyword (7), alamat (3), jam buka (2), review count (3/2/1) |
| Contactability | 15 | HP mobile (15), telepon rumah (7) |
| Need gap | 40 | rata-rata skor gap tiap kebutuhan × 40% |

Skor gap per kebutuhan (0–100):

- **company_profile**: no website listed 100; social/contact link only 85; website without about/profile page 70; website unread 60; has about/profile page 40.
- **social_media_design**: no social profile link found 100; only 1 profile 75; 2+ profiles 55.
- **catalog_digital**: no catalog/product page found 100 (or 85 website without catalog, 75 unread website); small catalog (<10 links) 70; 10–49 links 45; 50+ links 25.
- **erp**: unread website 70; no ERP signal 80; ERP signal 20.

Priority digital: A >= 90, B >= 80, C < 80, X = tutup.

**Aturan bukti:** “tidak ada website/social/katalog tercantum di sumber” adalah sinyal peluang, bukan fakta bahwa bisnis tidak punya aset digital. Selalu tulis `evidence` dan `unknowns` dengan bahasa opportunity/verifikasi manual. Review count bukan proxy omzet. `recommended_services` diurutkan berdasarkan skor gap lalu urutan kebutuhan pengguna; `primary_service` adalah rekomendasi pertama.

## Filter kualifikasi dan dedupe (mode formula)

- **Minimum review:** default `minReviews = 10`; lead dengan `review_count` diketahui `< 10` dibuang ke `rejected-min-reviews.jsonl`. Review `unknown` (umumnya dari OSM yang tidak menyediakan jumlah review) tetap masuk dengan catatan unknown. Nonaktifkan dengan `--min-reviews 0`.
- **Filter area:** lead yang alamat/city-nya tidak cocok dengan nama daerah target dibuang ke `rejected-out-of-area.jsonl`.
- **Target minimal lead:** default `minLeads = 50` lead unique yang punya kontak; `summary.md` mencantumkan status target, dan runner exit code `2` bila belum terpenuhi.
- **Dedupe:** identitas lead = `place_id` (utama), lalu `normalized name + normalized phone`; rerun di output dir yang sama menggabungkan lead lama + baru dengan update record terkini, tidak membuat baris duplikat. `--no-merge` mematikan merge persisten.

Review count hanya filter kualitas/keberadaan usaha, bukan proxy omzet.
