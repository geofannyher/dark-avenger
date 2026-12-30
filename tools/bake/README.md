# Pemroses model Assassins

1. Buat folder kerja berisi isi folder ini, tautan `three` ke `node_modules/three`, folder `out/`, dan GLB asli di `m/`: `w2` (bertopeng), `w0` (tanduk emas), `w1` (tanduk hijau), `k` (ksatria cewek), `s` (pedang).
2. Keluarkan gambar dari GLB ke `out/` (`w0_0.jpg`, `w1_0.jpg`, `s_0` sampai `s_15`, dan `k_0` sampai `k_5` yang dikecilkan ke 2048 sebagai `k2_*.png`).
3. Jalankan `python3 serve.py`, lalu buka di `http://127.0.0.1:5391/` satu per satu sampai judul halaman `ok`: `bake.html?m=w2`, `bake.html?m=w0&n=24000`, `girl.html`, `swords.html`, terakhir `tex.html`.
4. Sesuaikan path di `copy.sh`, lalu jalankan untuk menyalin ke `src/assets/`.
