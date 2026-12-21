Harga di file ini sama dengan tab Layanan di spreadsheet Hoper - Leads (v2). Harga final ditetapkan setelah brief.

# Analisis layanan Hoper

Fungsi file ini: memberi AI gambaran apa yang benar-benar bisa Hoper jual, kepada siapa, dan sinyal apa di Google Maps yang menunjukkan sebuah bisnis membutuhkannya. Industri dan kota baru dipilih setelah ini jelas.

## Hoper dalam satu paragraf

Menurut hoper.id, Hoper adalah studio B2B yang fokus pada digitalisasi bisnis. Janji utamanya kecepatan (pengerjaan 24 jam, draf pertama dalam hitungan jam). Industri yang disebut: grosir dan distribusi, bahan bangunan, manufaktur dan tekstil, fashion dan retail, F&B. Situs menyebut studio berbasis Jakarta Selatan dan 10+ klien; samakan dengan klaim yang dipakai di pesan outreach.

## Positioning: empat layanan dan tiga segmen target

Sumber: halaman Notion Positioning (diubah terakhir 15 Des 2026) dan tab Layanan di spreadsheet v2. Bagian ini menggantikan pembagian lama "dua jalur penawaran" (Jalur A Ekosistem, Jalur B Company profile). Jalur A dan B tidak dipakai lagi di skill ini; kolom Jalur di output diganti kolom Segmen.

### Empat layanan

| Layanan | Isi | Penanggung jawab | Harga awal | Satuan |
| --- | --- | --- | --- | --- |
| Marketing boost | Maps, optimasi Google My Business, optimasi SEO, perbaikan konten organik, iklan (opsional) | Rafly | Rp 2.000.000 | per bulan |
| Social media design | Desain konten media sosial | Raafi | Rp 2.000.000 | per setup, ditambah Rp 200.000 per bulan |
| Company profile / catalog website | Website profil perusahaan, katalog, atau toko online | Raafi dan Adrian | Rp 2.500.000 | per setup |
| ERP | POS, purchase management, store management, stock management, CRM, payroll | Adrian | Rp 2.000.000 | per setup |

### Alur penawaran

1. Marketing boost
2. Social media design
3. Company profile / catalog website, atau ERP

Artinya urutan menaikkan klien: perbaiki keterlihatan di Maps dulu, lalu media sosial, baru website atau sistem.

### Tiga segmen target

Segmen ditentukan dari kondisi tiga hal: Maps, media sosial, website.

| Segmen | Maps | Media sosial | Website | Layanan yang cocok ditawarkan |
| --- | --- | --- | --- | --- |
| Bisnis konvensional | Kurang | Tidak ada | Tidak ada | Marketing boost, Social media design |
| Bisnis on the go / mulai berkembang | Oke atau bisa diperbaiki | Kurang | Kurang atau tidak ada | Social media design, Company profile / catalog website |
| Bisnis settle / proper | Oke | Oke | Kurang atau oke | Company profile / catalog website, ERP |

### Matriks layanan per segmen

V = cocok. X = tidak cocok. V / X = cocok pada sebagian kasus (belum ada aturan tertulis kapan; [ASUMSI] tergantung kondisi tiap bisnis, tandai untuk ditinjau manual).

| Segmen | Marketing boost | Social media design | Company profile / catalog website | ERP |
| --- | --- | --- | --- | --- |
| Bisnis konvensional | V | V / X | X | X |
| Bisnis on the go / mulai berkembang | X | V | V / X | X |
| Bisnis settle / proper | X | X | V | V / X |

Cara pakai di skill: setiap lead dinilai masuk segmen mana, lalu layanan yang ditawarkan diambil dari baris segmennya. Bisnis konvensional bukan sasaran penawaran website.

Yang bisa dan tidak bisa dibaca dari Places API untuk menentukan segmen:

  - Maps: jumlah ulasan, rating, kelengkapan profil (telepon, alamat, jam buka) bisa dibaca langsung.
  - Website: kolom website kosong, berisi tautan media sosial atau marketplace, atau berisi situs sendiri.
  - Media sosial: tidak ada field khusus. Hanya terlihat kalau tautan Instagram atau Facebook ditaruh di kolom website. Selebihnya dicek manual. [ASUMSI] belum diuji.

Aturan segmen yang dipakai leads.mjs (kolom Segmen di output), semuanya dihitung dari data Places API dan [ASUMSI] sampai diuji. "Situs sendiri" berarti kolom website berisi situs selain media sosial dan marketplace.

| Segmen | Aturan di leads.mjs |
| --- | --- |
| Konvensional | Tidak ada tautan media sosial, tidak ada situs sendiri, dan ulasan kurang dari 20 |
| On the go | Ada tautan media sosial atau situs sendiri, atau ulasan 20 atau lebih, tetapi belum memenuhi syarat Settle |
| Settle | Ada tautan media sosial atau situs sendiri, ulasan 50 atau lebih, dan rating 4,0 atau lebih |

Segmen dari leads.mjs bersifat sementara karena media sosial yang tidak tercantum di Maps tidak terbaca. Setelah pengayaan web search (analisis-kriteria-bisnis.md), aturan yang sama dihitung ulang dengan tautan media sosial yang ditemukan dan berkeyakinan "pasti" dianggap ada.

Bisnis yang sudah punya situs sendiri hanya masuk hasil jika leads.mjs dijalankan dengan --dengan-website. Opsi ini dipakai untuk penawaran ERP dan segmen Settle; bawaannya mati supaya hasil pencarian tetap sama seperti sebelumnya. Keputusan dipilih di Gerbang 3.

## Paket website

Paket untuk layanan Company profile / catalog website.

| Kode | Paket | Harga awal | Halaman | Kapasitas | Cocok untuk |
| --- | --- | --- | --- | --- | --- |
| P1 | Profil Ringkas | Rp 2.500.000 | 1 halaman | Tanpa katalog | Jasa dan usaha yang perlu profil online |
| P2 | Katalog Ringkas | Rp 2.500.000 | 1 halaman | Hingga 10 produk | Toko, grosir, pemasok dengan pilihan terbatas |
| P3 | Katalog Lengkap | Rp 3.000.000 | Beranda, katalog, detail | Hingga 30 produk | Distributor dan toko dengan banyak SKU |
| P4 | Profil Bisnis + Katalog/Portofolio | Rp 3.500.000 | Hingga 4 halaman | Hingga 30 produk dan 20 proyek | Produsen, kontraktor, fabrikasi, eksportir |

Janji yang selalu ikut di penawaran: domain tahun pertama (sampai Rp250.000), perawatan gratis 6 bulan, contoh tampilan gratis dengan nama bisnis klien setelah klien membalas, contoh situs di sites.hoper.id. Bonus klien pertama berlaku per penawaran, jangan dijadikan janji umum.

## Sinyal lead per layanan (inti file ini)

Tabel ini yang dipakai AI untuk menilai apakah sebuah bisnis di Maps cocok dengan layanan.

| Layanan | Sinyal yang mendukung di Google Maps | Sinyal yang melemahkan |
| --- | --- | --- |
| P1 Profil Ringkas | Jasa tanpa produk fisik (logistik, jasa teknik), ada nomor telepon, tidak ada website | Sudah punya website sendiri |
| P2 atau P3 Katalog | Kategori toko, grosir, distributor, pemasok. Banyak ulasan. Link marketplace atau Instagram di kolom website | Produk sedikit sekali dan tidak pernah ditanyakan |
| P4 Profil + portofolio | Kategori produsen, kontraktor, fabrikasi. Ada foto proyek atau produksi di Maps | Tidak ada bukti hasil kerja sama sekali |
| Marketing boost (Maps) | Profil Maps minim foto, jam buka kosong, kategori kurang, belum diklaim | Profil sudah lengkap |
| ERP (harga dan stok) | Banyak SKU, distributor atau grosir, toko besar | Usaha kecil dengan stok sedikit |

Catatan: sinyal "ada foto proyek" dan "sudah jualan online" saat ini dicek manual. Places API tidak memberikannya langsung. [ASUMSI] bisa diperkirakan dari jumlah foto atau tautan di kolom website; belum diuji.

## Di luar fase awal

Branding dan desain cetak tidak ditawarkan dan lead-nya tidak dicari di fase awal. Skill hanya mencari lead untuk empat layanan di atas.
