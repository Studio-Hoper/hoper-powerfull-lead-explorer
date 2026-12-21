# Analisis layanan Hoper

Sumber acuan: katalog layanan Hoper terbaru dan matrix layanan × segmen yang disetujui (21 Des 2026). Harga dan pembagian penanggung jawab mengikuti acuan internal; harga final ditetapkan setelah brief.

## Lima layanan

| Key | Layanan | Penanggung jawab | Isi / cakupan | Harga acuan |
|---|---|---|---|---|
| `company_profile` | **Company profile website** | Gian | Website profil perusahaan: identitas, tentang, layanan, kontak, portofolio ringkas | Mengikuti paket website; harga final setelah brief |
| `social_media_design` | **Social media & marketing design** | Gian | Desain konten media sosial dan materi marketing | Rp 2.000.000 per setup + Rp 200.000/bulan |
| `catalog_digital` | **Katalog / e-commerce website** | Gian & Adrian | Katalog digital / toko online, halaman produk, alur belanja | Mengikuti paket website; harga final setelah brief |
| `marketing_boost` | **Marketing boost** | Rafly | 1) Maps; 2) Optimasi Google My Business; 3) Optimasi SEO; 4) Konten organik improvement; 5) (opsional) Ads | Rp 2.000.000/bulan |
| `erp` | **ERP (B2B)** | Adrian | POS, purchase management, store management, stock management, CRM, payroll | Rp 2.000.000/setup |

### Urutan penawaran

1. Marketing boost
2. Social media & marketing design
3. Company profile website atau Katalog / e-commerce website
4. ERP (B2B)

## Tiga segmen target

Segmen dinilai dari tiga hal: kualitas/keberadaan Maps, media sosial, dan website.

| Segmen | Definisi operasional | Layanan yang cocok |
|---|---|---|
| **Bisnis Konvensional** | Tidak ada website sendiri, tidak ada link media sosial, dan ulasan Maps < 20 | Marketing boost; Social media & marketing design (V/X); layanan lain X |
| **Bisnis On The Go/Mulai Berkembang** | Ada website sendiri atau link media sosial, atau ulasan Maps ≥ 20, tetapi belum memenuhi syarat Settle | Social media & marketing design; Company profile website dan Katalog / e-commerce website (V/X); Marketing boost X; ERP X |
| **Bisnis Settle/Proper** | Ada website sendiri atau media sosial, ulasan ≥ 50, dan rating ≥ 4,0 | Company profile website dan Katalog / e-commerce website; ERP (V/X); Marketing boost dan Social media & marketing design X |

Threshold mengikuti acuan awal **[ASUMSI]** (belum diuji statistik): `ULASAN_MAPS_OKE=20`, `ULASAN_SETTLE=50`, `RATING_SETTLE=4.0`. Jika data review/rating tidak diketahui (mis. OSM), segmen ditulis `unknown` dan matrix tidak dipaksakan.

## Matrix layanan yang boleh ditawarkan

`V` = cocok. `V / X` = cocok pada sebagian kasus, perlu tinjau manual. `X` = tidak cocok.

| Segmen | Marketing boost | Social media & marketing design | Company profile website | Katalog / e-commerce website | ERP |
|---|---|---|---|---|---|
| Bisnis Konvensional | V | V / X | X | X | X |
| Bisnis On The Go/Mulai Berkembang | X | V | V / X | V / X | X |
| Bisnis Settle/Proper | X | X | V | V | V / X |

Aturan pemakaian di skill:
- `segment` dihitung dari review count, rating, website sendiri, dan social profiles.
- `services_fit` menyimpan nilai matrix per layanan untuk segmen itu.
- `offered_services` berisi layanan dengan nilai `V` atau `V / X`.
- `recommended_services` hanya memuat kebutuhan yang dipilih user dan tidak bernilai `X`; kebutuhan `X` tetap tercatat di evidence.
- Business yang sudah punya website sendiri hanya masuk jika `--dengan-website` (default-nya disaring keluar untuk penawaran yang menyasar gap website).

## Sinyal lead per layanan

| Layanan | Sinyal di data publik | Sinyal pelemah |
|---|---|---|
| Company profile website | Bisnis mapan/PT/CV/fabrik, butuh kepercayaan B2B, website kosong atau minim halaman profil | Sudah punya website lengkap dan terawat |
| Social media & marketing design | Produk/proyek visual (fashion, furniture, kontraktor, makanan), konten belum rapi, akun sosial belum dikelola rutin | Konten sudah rapi, tim internal aktif |
| Katalog / e-commerce website | Banyak SKU/varian, grosir/distributor, link marketplace/Instagram, order lewat WA | SKU sedikit, tidak ada niat belanja online |
| Marketing boost | Profil Maps minim, kategori/jam buka belum lengkap, belum punya situs, bisnis mengandalkan pencarian lokal | Profil Maps sudah lengkap dan sudah punya agensi |
| ERP (B2B) | Banyak SKU, stok bergerak harian, beberapa karyawan/kasir, order multipelanggan | Usaha sangat kecil dengan stok sedikit |

Catatan batas data: sinyal foto/proyek dan aktivitas media sosial belum selalu tersedia dari API publik; gunakan `unknown` atau tinjau manual, jangan mengarang.
