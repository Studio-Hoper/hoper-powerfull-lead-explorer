# Analisis kota

Fungsi file ini: memandu AI memilih kota yang kuat untuk industri terpilih, dan mencatat kota yang sudah dipindai supaya tidak mengulang pekerjaan.

Asal analisis: disusun dari nol pada 21 Des 2026 dari hasil riset industri di Tahap 1 (kerangka di analisis-industri.md) dan batas pemakaian Places API di parameter.md. Tidak memakai hasil scrap, tabel kota, atau kandidat kota dari sheet lama. Belum ada data hasil scrap untuk kota mana pun, jadi penilaian kota di bawah adalah penalaran bertanda [ASUMSI] yang diuji dengan uji cepat dan diperbaiki berkala.

## Cara AI memilih kandidat kota

1.  Mulai dari industri terpilih di Gerbang 1 dan jenis bisnisnya (B2B produksi dan distribusi, atau jasa lokal berbasis pencarian).
2.  Ambil 3 sampai 5 kota dari daftar kandidat di bawah yang karakternya cocok. Kota di luar daftar boleh diusulkan dengan alasan.
3.  Isi kriteria untuk tiap kota. Tiap angka menyebut sumber dan tanggal. Kalau data tidak ditemukan, tulis [CEK] dan jangan menebak.
4.  Lihat tabel "Catatan kota" sebagai konteks. Kota yang sudah dipindai tetap boleh diusulkan lagi, untuk industri yang sama atau berbeda. Yang dijaga hanya bisnis di output akhir (lihat anti-redundansi.md).
5.  Tawarkan uji cepat (di bawah) sebelum menjalankan pencarian penuh, terutama bila kota belum pernah dipindai.

## Logika analisis

Kota yang baik untuk Hoper bukan kota yang paling besar, melainkan kota di mana tiga hal bertemu: banyak bisnis dari industri sasaran, cukup banyak di antaranya yang belum rapi secara digital, dan pemiliknya bisa dihubungi lewat WhatsApp. Dua batasan praktis ikut menentukan:

  - Pencarian Maps berhenti di 60 hasil per kata kunci. Kota yang terlalu besar akan terpotong, sedangkan kota kecil kehabisan bisnis sebelum mencapai 60. Kota menengah paling efisien.
  - Batas gratis Places API hanya 1.000 request per bulan (parameter.md). Memilih kota yang salah berarti membuang request. Karena itu setiap kota baru diuji cepat dulu.

## Kriteria kota

| Kriteria | Pertanyaan | Sumber yang disarankan |
| --- | --- | --- |
| Kepadatan industri sasaran | Apakah banyak bisnis dari industri terpilih di kota ini? | Uji cepat Maps (bagian bawah), data kawasan industri atau sentra |
| Daya beli | Apakah bisnis di sana mampu membayar layanan Rp 2.000.000 sampai Rp 3.500.000? | BPS (PDRB per kapita), upah minimum kabupaten atau kota |
| Celah digital | Seberapa banyak bisnis yang tidak punya website sendiri atau media sosialnya kurang? | Hasil uji cepat: bagian yang lolos filter dan bagian tanpa website sendiri |
| Kemudahan dihubungi | Seberapa banyak yang memberi nomor seluler (WhatsApp)? | Hasil uji cepat: kolom WhatsApp |
| Persaingan lokal | Apakah sudah ada banyak penyedia jasa digital lokal yang menyasar industri yang sama? | Pencarian Maps "jasa website [kota]" dan "jasa digital marketing [kota]" |
| Ukuran kota untuk pencarian | Apakah kotanya cukup kecil sehingga 60 hasil per kata kunci mencakup sebagian besar bisnis? | Uji cepat: banyaknya kata kunci yang mengembalikan halaman penuh |

## Daftar kandidat kota

Hipotesis awal, belum diuji. Karakter dan kecocokan di tabel adalah [ASUMSI] dari pengetahuan umum tentang kota, bukan dari data.

| Kota | Karakter dugaan | Cocok untuk | Risiko |
| --- | --- | --- | --- |
| Malang | Kota menengah, banyak usaha kecil dan menengah, kota pendidikan | Konveksi dan sablon, distributor, jasa lokal dan event | Persaingan agensi lokal [ASUMSI] |
| Surakarta (Solo) | Kota menengah, pusat tekstil dan perabot di sekitarnya | Konveksi, percetakan, wedding dan event | Banyak usaha rumahan tanpa Maps |
| Yogyakarta | Banyak jasa kreatif dan wisata, banyak agensi | Wedding dan event, rental, jasa lokal | Persaingan agensi tinggi, celah digital kecil |
| Cikarang dan Bekasi | Kawasan industri besar, banyak pemasok dan bengkel pendukung | Fabrikasi, distributor, percetakan, instalasi teknik | Kota padat, hasil terpotong 60 |
| Tangerang | Industri dan pergudangan, dekat Jakarta | Distributor, fabrikasi, percetakan, rental alat | Padat, kemungkinan hasil terpotong |
| Semarang | Kota besar di jalur utara Jawa dengan pelabuhan dan industri | Distributor, fabrikasi, kontraktor, rental | Perlu dipecah per kecamatan bila terpotong |
| Surabaya | Kota terbesar kedua, pusat dagang dan industri | Semua industri prioritas 1 | Hampir pasti terpotong 60; persaingan tinggi |
| Medan | Pusat dagang dan jasa di Sumatra Utara | Distributor, kontraktor, wedding dan event | Perlu memperhatikan bahasa dan kebiasaan pesan lokal |
| Batam | Industri, galangan, dan jasa pendukung | Fabrikasi, instalasi teknik, rental alat, logistik | Banyak pekerja musiman, bisnis berganti cepat [ASUMSI] |
| Pontianak | Kota menengah di Kalimantan Barat, persaingan agensi lebih rendah [ASUMSI] | Kontraktor, distributor, wedding dan event | Ekosistem pemasok lebih kecil |
| Balikpapan | Kota jasa pendukung migas dan tambang | Kontraktor, instalasi teknik, rental alat berat | Daya beli bergantung siklus komoditas |
| Makassar | Pusat dagang di Indonesia Timur | Distributor, kontraktor, wedding dan event | Perlu waktu pesan yang disesuaikan zona waktu |

Daftar ini dipakai untuk menentukan urutan pengujian, bukan sebagai kesimpulan. Kota yang gagal uji cepat diturunkan.

## Rekomendasi tahap awal

Uji tiga kota yang berbeda karakter dulu: Malang (kota menengah di Jawa), Cikarang (kawasan industri B2B), dan Pontianak (kota menengah di luar Jawa). Tiga kota dengan empat kata kunci tiap kota memakai 12 request, kurang dari 2 persen dari batas gratis bulanan. Dari hasilnya, lanjutkan pencarian penuh hanya di kota yang lolos.

## Uji cepat kota

Tujuan: menilai kota dengan sedikit request sebelum pencarian penuh.

1.  Pilih 4 kata kunci mewakili industri terpilih (dari hasil riset industri di Tahap 1).
2.  Jalankan dengan satu halaman per kata kunci: `node leads.mjs --city [kota] --kategori "kata 1; kata 2; kata 3; kata 4" --halaman 1`. Biaya 4 request per kota.
3.  Baca hasilnya:

| Pengukuran | Cara membaca | Pertanda baik [ASUMSI] |
| --- | --- | --- |
| Halaman penuh | Banyaknya kata kunci yang mengembalikan 20 hasil | 3 dari 4 kata kunci penuh |
| Lolos filter | Bagian bisnis yang aktif, punya telepon, dan tanpa website sendiri | Sedikitnya 30 persen |
| Punya WhatsApp | Bagian dari yang lolos yang memiliki nomor seluler | Sedikitnya 50 persen |
| Nyasar | Bagian hasil yang bukan industri sasaran | Di bawah 30 persen |

4.  Ringkas dalam satu baris per kota untuk Gerbang 2. Kota yang memenuhi tiga dari empat pertanda lanjut ke pencarian penuh. Angka batas di atas tebakan awal dan akan diganti setelah ada beberapa kota yang dibandingkan.
5.  Pencarian penuh sesudah uji cepat meminta ulang halaman pertama (kunci cache berbeda), jadi tambahkan 1 request per kata kunci pada perkiraan biaya.

## Pertimbangan praktis

  - Outreach lewat WhatsApp tidak terikat lokasi, jadi kota di luar Jawa tetap bisa dikerjakan. Yang berubah adalah kebiasaan bahasa pesan dan jam yang pantas untuk menghubungi. [ASUMSI]
  - Kota besar yang terpotong 60 hasil perlu dipecah per kecamatan (belum didukung leads.mjs; lihat parameter.md).
  - Satu jalan dengan --max-requests 40 memuat sekitar 13 kata kunci penuh, atau 40 kata kunci uji cepat.
  - Batas gratis bulanan 1.000 request cukup untuk sekitar 25 jalan penuh; rencanakan kota per bulan dengan itu.

## Catatan sumber data

Angka jumlah usaha antar-sumber tidak bisa dibandingkan langsung karena definisinya berbeda. Dua contoh yang ditemukan pada 21 Des 2026 (dari ringkasan pencarian, belum diverifikasi ke BPS atau Kementerian UMKM) [CEK]:

  - Data Kementerian UMKM 2025 menempatkan Jawa Barat pertama, disusul Jawa Timur (sekitar 4,59 juta usaha) dan Jawa Tengah (sekitar 4,45 juta), menurut [Goodstats, 10 provinsi dengan UMKM terbanyak 2025](https://data.goodstats.id/statistic/10-provinsi-dengan-umkm-terbanyak-di-indonesia-2025-gPytU).
  - Data BPS untuk usaha industri mikro dan kecil 2024 menempatkan Jawa Timur pertama (sekitar 925,9 ribu), Jawa Tengah kedua (sekitar 887,5 ribu), dan Jawa Barat ketiga (sekitar 640,3 ribu), menurut [Goodstats, 5 provinsi dengan usaha industri mikro dan kecil terbanyak 2024](https://data.goodstats.id/statistic/5-provinsi-dengan-jumlah-usaha-industri-mikro-dan-kecil-terbanyak-2024-JW1dP).

Aturan: bandingkan kota hanya dengan angka dari sumber dan definisi yang sama. Untuk data tingkat kota, pakai BPS kabupaten atau kota dan sebutkan tahunnya.

## Catatan kota

Diisi setelah tiap uji cepat atau pencarian penuh. Data Maps lebih dari 6 bulan dipindai ulang [ASUMSI].

| Kota | Industri atau kata kunci | Jenis jalan | Tanggal | Hasil mentah | Lolos filter | Catatan |
| --- | --- | --- | --- | --- | --- | --- |
| Belum ada | | | | | | |

## Format hasil untuk Gerbang 2

Per kota: nama, alasan satu kalimat, tiga angka kunci (sumber dan tanggal, atau hasil uji cepat), tingkat keyakinan (tinggi, sedang, rendah), dan status (belum pernah dipindai, sudah dipindai untuk industri lain, sudah dipindai untuk industri ini).

## Riwayat perubahan

| Tanggal | Perubahan | Alasan |
| --- | --- | --- |
| 21 Des 2026 | Analisis kota disusun ulang dari nol | Memulai dari industri prioritas dan batas pemakaian API, tanpa data lama |
