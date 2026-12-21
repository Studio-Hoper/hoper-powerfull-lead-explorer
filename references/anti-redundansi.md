# Anti-redundansi

Rujukan wajib untuk agen yang memakai skill ini. Tujuannya satu: data akhir tidak redundan. Bisnis yang sudah menjadi output di panggilan skill sebelumnya tidak boleh muncul lagi sebagai output di panggilan berikutnya. Baca file ini di awal Tahap 1, sebelum menjalankan skrip, dan sebelum menulis ke Sheet. Pasangannya adalah anti-halusinasi.md.

Asal: draf awal 21 Des 2026, disesuaikan pada hari yang sama dengan arahan Raafi bahwa yang dijaga adalah output akhir, bukan kesamaan industri, kota, atau kriteria. Diperbaiki berkala dari duplikasi nyata yang ditemukan (lihat Riwayat duplikasi).

## Yang dianggap redundan

Satu hal saja: bisnis yang sama muncul lebih dari sekali di output akhir, yaitu di baris tab hasil dan di daftar nama bisnis yang agen berikan ke user.

Kunci pembandingnya adalah tautan Google Maps (cid). Satu bisnis satu baris di seluruh spreadsheet, tidak peduli dari industri, kota, kata kunci, atau panggilan skill mana ia ditemukan.

## Yang bukan redundansi

Semua ini boleh diulang, diusulkan lagi, dan dijalankan lagi:

  - industri yang sama, atau kota yang sama, atau kombinasi keduanya;
  - kriteria bisnis, segmen, atau layanan yang sama;
  - kata kunci pencarian yang sama atau mirip;
  - gagasan industri atau kota di bagian benih hipotesis; agen boleh memakainya atau mencari yang lain, dan user yang memutuskan di gerbang.

Kalau industri atau kota yang sama dijalankan lagi, hasilnya tetap sah selama bisnis yang masuk ke output baru. Bisnis yang sudah ada dilewati saja.

## Sumber yang diperiksa

1.  Sheet Hoper - Leads (v2): semua tab hasil. Tab Ringkasan, Layanan, dan tab berakhiran "(contoh)" tidak dihitung sebagai data.
2.  Cache lokal data/[kota].json: tempat skrip menyimpan hasil mentah, dipakai juga untuk tidak membayar request dua kali.
3.  Daftar bisnis yang sudah agen berikan di sesi ini.

Skrip tidak membaca Sheet sendiri. Agen mengekspor cid dari Sheet ke file lokal, dan skrip yang menyaring dengan file itu (bagian di bawah). Skrip menolak jalan tanpa file itu.

## Cara membaca sheet v2

1.  Ambil daftar tab dengan metadata spreadsheet (judul dan sheetId tiap tab).
2.  Buang Ringkasan, Layanan, dan tab "(contoh)".
3.  Untuk tiap tab sisanya, baca rentang terbuka dari baris 2 ke bawah (hindari rentang tetap supaya baris baru tidak terlewat). Cari kolom lewat judul di baris 1, bukan lewat huruf. Kolom yang dipakai: Nama dan Google Maps; Kota dan Kategori hanya untuk konteks.
4.  Dari kolom Google Maps, ambil cid (angka setelah `cid=`). Itu kunci bisnis. Kalau tautan kosong atau tidak memuat cid, bandingkan nama dan alamat setelah huruf kecil dan spasi dirapikan, dan tandai bahwa pembandingannya kasar.
5.  Simpan semua cid ke file lokal data/sudah-ada.txt, satu cid per baris (tautan Maps utuh juga diterima). File ini dibuat ulang di setiap jalan, jangan memakai file lama.
6.  Jalankan skrip dengan `--sudah-ada data/sudah-ada.txt`. Contoh: `node leads.mjs --city Pontianak --kategori "..." --sudah-ada data/sudah-ada.txt`.

Skrip yang menyaring, bukan agen:

  - Tanpa `--sudah-ada` dan tanpa `--tanpa-cek`, skrip berhenti sebelum memakai request berbayar. Dry-run tidak memerlukan file itu.
  - Skrip mencetak jumlah cid yang dibaca dan umur file. Kalau jumlah cid jauh lebih kecil dari yang kelihatan di Sheet, atau file sudah lama, buat ulang file itu.
  - File kosong membuat skrip berhenti. Kalau Sheet memang belum berisi tab hasil, pakai `--tanpa-cek` dan catat alasannya di plan.
  - Bisnis dengan cid yang ada di file dibuang dari CSV dan dicatat di out/dilewati-[kota].csv. Bisnis tanpa cid tidak bisa dibandingkan, tetap masuk, dan dilaporkan sebagai peringatan untuk diperiksa kasar dengan nama dan alamat.
  - `--tanpa-cek` hanya untuk percobaan. Skrip menuliskan bahwa pemeriksaan dilewati, dan hasilnya tidak boleh ditulis ke Sheet sebelum diperiksa terhadap daftar cid.

## Aturan

Sebelum menulis ke Sheet:

  - Baris yang cid-nya sudah ada di tab mana pun dibuang oleh skrip lewat --sudah-ada. Agen tetap memeriksa duplikat di dalam batch yang sama dan bisnis tanpa cid.
  - Bisnis yang sama dari kata kunci berbeda di jalan yang sama sudah disatukan skrip berdasarkan id tempat. Jangan menambah baris kedua.
  - Cabang berbeda dari satu merek punya cid berbeda, jadi bukan duplikat. Tandai di Catatan bahwa bisnis itu bagian dari jaringan, sebab keputusan biasanya di pusat.
  - Bisnis yang pindah alamat tetapi cid-nya sama adalah bisnis yang sama dan tidak ditambahkan lagi.
  - Jangan menimpa atau menghapus tab lama untuk menghindari duplikat. Cukup lewati barisnya.

Saat menyajikan hasil:

  - Daftar nama bisnis yang agen berikan ke user hanya memuat bisnis baru. Bisnis yang dilewati cukup disebut jumlahnya dan tab asalnya, tidak diulang namanya sebagai hasil.
  - Laporan menyebut jumlah baris dibuang karena sudah ada, dan dari tab mana.

Kalau semua bisnis yang lolos sudah ada:

  - Katakan terus terang bahwa tidak ada bisnis baru, jangan membuat tab kosong, dan jangan menambah isi supaya terlihat banyak.
  - Sarankan jalan lain sebagai pilihan, bukan keputusan: kata kunci yang berbeda, pemecahan per kecamatan bila hasilnya terpotong 60, atau kota atau industri lain. User yang memutuskan.

Hal yang membantu tetapi tidak wajib:

  - Menampilkan ringkasan "sudah ada" di plan (misalnya jumlah bisnis dan kota per industri yang sudah di Sheet) sebagai konteks untuk user di gerbang. Ringkasan itu tidak membatasi usulan.
  - Cache menghindari pembayaran request dua kali untuk kata kunci yang sama. Itu efisiensi biaya, bukan larangan: kata kunci yang sama boleh dijalankan lagi, dan kalau hasilnya sudah ada di cache, skrip tidak memanggil API lagi.

## Pemeriksaan sebelum menulis ke Sheet

1.  File sudah-ada.txt dibuat dari semua tab hasil pada jalan ini (bukan dari ingatan atau file lama), dan skrip dijalankan dengan --sudah-ada tanpa --tanpa-cek.
2.  Jumlah baris yang dibuang karena duplikat sama dengan angka yang dicetak skrip, dan baris yang ditulis ke Sheet sama dengan baris di CSV. Laporan menyebut kedua angka itu.
3.  Tidak ada cid yang muncul dua kali di batch.
4.  Tab baru bernama unik. Kalau industri dan kota yang sama dijalankan lagi, tambahkan angka di belakang nama (parameter.md).

## Kasus tepi

  - Tab hasil yang kolom Google Maps-nya bergeser: gunakan judul kolom di baris 1. Kalau judulnya tidak ditemukan, hentikan dan tanyakan.
  - Sheet berisi sangat banyak tab: baca kolom yang dibutuhkan saja, bukan seluruh tab.
  - Uji cepat (--halaman 1) dan pencarian penuh punya kunci cache berbeda. Pencarian penuh sesudah uji cepat meminta ulang halaman pertama. Itu disengaja dan dihitung di perkiraan biaya.
  - Bisnis hasil uji cepat yang belum ditulis ke Sheet tidak dianggap sudah ada di Sheet.

## Riwayat duplikasi

Catat setiap duplikasi nyata yang lolos ke output akhir, supaya aturan diperkuat.

| Tanggal | Bisnis yang lolos | Penyebab | Aturan yang ditambah |
| --- | --- | --- | --- |
| (belum ada) | | | |
