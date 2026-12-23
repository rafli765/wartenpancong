WARTEN PANCONG - GITHUB PAGES (PELANGGAN)

Isi folder ini adalah frontend statis untuk GitHub Pages.
Backend PHP dan database tetap berada di InfinityFree:
https://wartenpancong.great-site.net

PENTING:
1. Upload ISI folder ini ke root repository GitHub (bukan folder luarnya).
2. GitHub Pages -> Settings -> Pages -> Deploy from a branch -> main -> /(root).
3. Backend InfinityFree harus mengizinkan CORS dari:
   https://rafli765.github.io
4. Endpoint API yang dipakai:
   https://wartenpancong.great-site.net/php/products.php
   https://wartenpancong.great-site.net/php/orders.php
   https://wartenpancong.great-site.net/php/payment_qris.php

Catatan:
- File ini tidak menggantikan website admin InfinityFree.
- Jangan menghapus atau mengganti index.php di InfinityFree.
- CORS harus dikonfigurasi di PHP backend agar browser dari GitHub Pages
  dapat membaca API. Tanpa CORS, menu dan checkout akan gagal walaupun
  tampilan HTML/CSS sudah termuat.
