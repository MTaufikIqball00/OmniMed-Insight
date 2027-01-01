# Mengapa pasien ICU yang memburuk bisa mendapat skor rendah

**Kesimpulan:** skor rendah berasal dari model itu sendiri, bukan dari kesalahan cara aplikasi menyiapkan data. Model tidak diubah dalam pemeriksaan ini.

Kasus yang diperiksa adalah pasien contoh `stay-synth-001` pada jam ke-14: denyut jantung 120, tekanan darah atas 90, laju napas 26, suhu 35,6 °C, laktat 3,7. Skor model **0,0024** (batas waspada 0,02), jadi tingkatnya LOW.

## Yang diperiksa

| Dugaan | Hasil |
|---|---|
| Aplikasi menghitung fitur secara berbeda dari saat pelatihan | Ada perbedaan, tetapi bukan penyebabnya. Dengan fitur yang dihitung persis seperti saat pelatihan, skornya tetap 0,0024. |
| Perbedaan itu menurunkan mutu model secara umum | Kecil. Pada 468 baris data uji, AUROC 0,766 (cara pelatihan) dan 0,749 (cara aplikasi); sensitivitas sama, 65,1%. |
| Kalibrasi menekan skor | Bukan penyebab utama. Skor mentah sebelum kalibrasi juga rendah: 0,0035. |
| Hasil laboratorium tiap jam pada data contoh tidak wajar | Tidak berpengaruh. Dengan laboratorium tiap 6 jam, skornya tetap 0,0024. |

## Penyebab yang paling mungkin

1. **Contoh sepsis terlalu sedikit.** Data latih hanya memuat 41 pasien dengan label positif dari 691 pasien (sekitar 1% baris).
2. **Tanda vital buruk jarang berlabel positif di data ini.** Kombinasi denyut di atas 110, napas minimal 22, dan tekanan darah atas maksimal 100 hanya berlabel positif pada 1,6% baris data latih, dan 0 dari 54 baris data uji. Model belajar bahwa kombinasi itu hampir tidak menaikkan risiko.
3. **Yang diprediksi adalah awal sepsis beberapa jam ke depan,** bukan seberapa parah kondisi pasien saat ini.

Butir 1 dan 2 adalah hasil hitung. Hubungannya dengan skor rendah adalah kesimpulan yang masuk akal, belum dibuktikan dengan melatih ulang model.

## Skor awal pada data contoh

Sebelumnya, skor yang tampil saat aplikasi pertama dibuka (misalnya CRITICAL 0,185 untuk `stay-synth-001`) ditulis tangan. Sekarang semuanya keluaran model asli, dihitung oleh `icu_pipeline/build_seed_predictions.py` dan dijaga oleh tes otomatis.

| Pasien contoh | Skor | Tingkat |
|---|---|---|
| Aplikasi, `stay-synth-001` (memburuk, suhu turun) | 0,0024 | LOW |
| Aplikasi, `stay-synth-002` (stabil) | 0,0000 | LOW |
| Aplikasi, `stay-synth-003` (serangan jantung) | 0,0024 | LOW |
| Aplikasi, `stay-synth-004` (syok sepsis) | 0,0136 | MODERATE |
| Mode demo, `stay-synth-001` (memburuk, demam) | 0,0252 | HIGH |
| Mode demo, `stay-synth-002` (stabil) | 0,0000 | LOW |
| Mode demo, `stay-synth-004` (syok sepsis, demam) | 0,0252 | HIGH |

Karena tidak ada skor yang melewati batas waspada, aplikasi asli dimulai tanpa peringatan ICU. Mode demo memakai data pasien yang berbeda dan dimulai dengan dua peringatan.

## Artinya bagi pengguna

Skor rendah tidak berarti pasien aman. Karena itu aplikasi menampilkan pemeriksaan tanda vital secara terpisah dan memberi peringatan bila skor AI rendah sementara tanda vital tidak normal.

Perbaikan yang sesungguhnya memerlukan lebih banyak data pasien sepsis, lalu pelatihan dan pengujian ulang.
