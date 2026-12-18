# ICP — Underdil & Bengkel Motor, Malang Raya

## Posisi

Kita menjual **ERP readiness**, bukan company profile.

Target adalah bisnis yang sudah punya kompleksitas operasional:

- stok banyak dan mirip;
- pembelian dari beberapa distributor;
- penjualan lewat toko, WhatsApp, Instagram, dan marketplace;
- ada jasa bengkel atau pemasangan;
- butuh laporan penjualan dan stok.

## Area

- Kota Malang
- Kabupaten Malang
- Kota Batu

Jangan pakai Surabaya, Sidoarjo, atau Gresik untuk pilot ini; area itu sudah dicakup pihak lain.

## Hard filter

Lead harus:

- status bisnis aktif;
- punya nomor telepon/HP;
- berada di area target;
- punya toko fisik atau bengkel;
- bukan jaringan nasional/franchise;
- bukan dealer resmi dengan DMS pusat.

## Sinyal kuat

- website dengan katalog;
- Shopee/Tokopedia/TikTok Shop;
- Instagram aktif;
- lebih dari satu cabang;
- ada layanan bengkel;
- grosir/reseller;
- pengiriman;
- katalog produk banyak;
- review menyebut stok, service, atau grosir.

## Disqualifier

- toko tutup permanen;
- hanya jasa bengkel tanpa penjualan part;
- kiosk kecil tanpa digital presence;
- jaringan nasional/franchise;
- sudah memakai ERP terintegrasi yang jelas.

## Query

Query adalah kombinasi `keywords` x `regions` di `config/malang.json`.

Jangan menambah industri lain di config pilot. Buat config baru untuk niche baru.

## Catatan

Google Places tidak memberi omzet, jumlah karyawan, atau status PKP. Jangan mengarang field tersebut. Tulis `unknown`.

## Formula umum (menggantikan pilot niche lama untuk query baru)

```text
{industri} + {daerah} + {kebutuhan}
```

- `--industry` → keywords, nicheKeywords, tag OSM (preset `tekstil`: tekstil, garmen, konveksi, grosir kain, toko tekstil, produsen pakaian, seragam; generic fallback untuk industri lain).
- `--region` → area target; `--bbox "south,west,north,east"` untuk OSM jika geocode tidak tersedia.
- `--needs` → `company_profile`, `social_media_design`, `catalog_digital`, `erp`; memilih rubrik `digital_services` dan rekomendasi layanan.

Untuk kebutuhan digital, bisnis tanpa website/social/catalog yang tercantum di sumber adalah kandidat peluang, tetapi tetap tulis `unknown` + verifikasi manual. Untuk pilot Malang lama (`config/malang.json`) rubrik ERP tetap berlaku.

Untuk mode formula, default filter: minimal 10 review, lead harus punya kontak, harus di area target, dan target minimal 50 lead unique. Rerun pada output dir yang sama memakai dedupe persisten (`place_id` / nama+telepon) sehingga tidak ada duplikat.
