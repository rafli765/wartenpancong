PANDUAN GITHUB PAGES - WARTEN PANCONG

1. Buka repository https://github.com/rafli765/wartenpancong
2. Upload ISI folder ini (index.html, css, js, assets), bukan folder luarnya dan bukan file ZIP.
3. Pastikan index.html ada di root repository, sejajar dengan folder css, js, assets.
4. Settings > Pages > Deploy from a branch > main > /(root) > Save.
5. Hard refresh website dengan Ctrl+F5.

PENTING: Frontend mengakses API di https://wartenpancong.great-site.net.
Agar API dapat dipanggil dari GitHub Pages, aktifkan CORS di InfinityFree.
File config-cors-tambahan.php adalah contoh hasil penggabungan. BACKUP php/config.php terlebih dahulu.
Jangan mengganti config.php live secara membabi buta: bandingkan lalu tambahkan blok CORS di bagian paling atas setelah declare(strict_types=1);.

Jika API masih gagal, periksa DevTools > Console/Network dan pastikan URL API benar serta HTTPS aktif.
