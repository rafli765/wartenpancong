# Pancong Warten - Web User untuk GitHub Pages

## Isi folder
- `index.html`, `css/`, `js/`, `assets/`: upload ke repository GitHub Pages.
- `backend-update/php/config.php`: file config.php hasil penyesuaian CORS untuk backend InfinityFree.

## Deploy GitHub Pages
1. Buka repository GitHub `rafli765/wartenpancong`.
2. Pastikan repository berada di branch `main` (atau branch yang dipakai Pages).
3. Upload `index.html` dan folder `css`, `js`, `assets` dari folder ini ke root repository.
4. Jika GitHub meminta pilihan, pilih **Replace** untuk file frontend yang memang diganti.
5. Buka Settings -> Pages. Pilih Deploy from a branch, branch `main`, folder `/ (root)`, lalu Save.
6. Tunggu proses deploy selesai. Website user akan tersedia di:
   https://rafli765.github.io/wartenpancong/

## Update backend InfinityFree (wajib agar API lintas domain diizinkan)
1. Cadangkan file `htdocs/php/config.php` yang lama.
2. Upload file `backend-update/php/config.php` dari paket ini ke `htdocs/php/config.php` dan replace.
3. Jangan menghapus atau mengganti `.env` di hosting. File `.env` berisi koneksi database dan akun admin.
4. Login admin tetap dilakukan di domain InfinityFree.

## Catatan penting
- PHP/MySQL tetap berjalan di InfinityFree. GitHub Pages hanya menayangkan HTML, CSS, dan JavaScript.
- API produk, pesanan, dan QRIS diarahkan ke `https://wartenpancong.great-site.net`.
- Foto menu yang diunggah melalui admin tetap dibaca dari `https://wartenpancong.great-site.net/user/assets/...`.
- Cookie lintas domain memakai `SameSite=None; Secure` dan `credentials: include`. Sebagian browser dapat membatasi cookie pihak ketiga; jika riwayat "Pesanan Saya" tidak bertahan, perlu mekanisme identifikasi pesanan terpisah.
- Tes satu pesanan kecil setelah deploy dan pastikan pesanan muncul di Web Admin sebelum digunakan pelanggan.
