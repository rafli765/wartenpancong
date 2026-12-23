<!doctype html>
<html lang="id">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#f7f3eb" />
    <meta
      name="description"
      content="Pancong Warten menyediakan pancong lumer dan camilan favorit untuk menemani harimu."
    />
    <title>Pancong Warten | Menu & Pemesanan</title>

    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
      rel="stylesheet"
    />

    <link
      rel="stylesheet"
      href="css/style.css?v=<?= filemtime(__DIR__ . '/css/style.css') ?>"
    />
    <script
      src="js/qris-qr.js?v=<?= filemtime(__DIR__ . '/js/qris-qr.js') ?>"
      defer
    ></script>
    <script
      src="js/script.js?v=<?= filemtime(__DIR__ . '/js/script.js') ?>"
      defer
    ></script>
  </head>

  <body>
    <header class="topbar">
      <a class="brand" href="index.php" aria-label="Warten Pancong - Beranda">
        <img
          src="assets/logo-pancong.jpg"
          alt="Logo Pancong Warten"
          class="brand-logo"
        />
        <span class="brand-text">
          <span class="brand-name">
            Warten <span class="brand-accent">Pancong</span>
          </span>
          <span class="brand-sub">Ambil di Toko · QRIS & Tunai</span>
        </span>
      </a>

      <nav class="navigation" aria-label="Navigasi utama">
        <a href="#keranjang">
          Keranjang
          <span id="nav-cart-count" class="nav-count">0</span>
        </a>
        <a href="#pesanan">Pesanan Saya</a>
      </nav>
    </header>

    <main class="container">
      <section class="left-panel" id="menu">
        <div class="hero">
          <span class="eyebrow">WARTEN PANCONG · HANGAT SETIAP HARI</span>
          <h1>
            Pancong hangat,<br />
            <span>dibuat pas setiap pesanan.</span>
          </h1>
          <p>
            Pilih pancong lumer, camilan, atau minuman segar favoritmu. Pesan
            langsung dari sini dan bayar mudah dengan QRIS atau tunai di kasir.
          </p>

          <div class="hero-actions">
            <a href="#menu-toolbar" class="hero-button">
              <span>Lihat Daftar Menu</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 5v14" />
                <path d="m19 12-7 7-7-7" />
              </svg>
            </a>
            <span class="hero-meta">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <polyline points="12 7 12 12 15 14" />
              </svg>
              Siap diambil di toko
            </span>
          </div>
        </div>

        <div class="menu-controls" id="menu-toolbar">
          <div class="category-tabs" role="tablist" aria-label="Filter kategori menu">
            <button type="button" class="tab-btn active" data-category="all">
              Semua Menu
            </button>
            <button type="button" class="tab-btn" data-category="pancong">
              Pancong
            </button>
            <button type="button" class="tab-btn" data-category="makanan">
              Makanan
            </button>
            <button type="button" class="tab-btn" data-category="minuman">
              Minuman
            </button>
          </div>

          <div class="menu-search">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              type="search"
              id="menu-search-input"
              placeholder="Cari pancong, kopi, indomie..."
              aria-label="Cari menu"
            />
          </div>
        </div>

        <section class="menu-section" id="pancong-section">
          <div class="section-heading">
            <div>
              <span class="eyebrow">FAVORIT PELANGGAN</span>
              <h2>Pancong</h2>
            </div>
            <span class="section-note" id="pancong-count">Memuat...</span>
          </div>

          <div class="snack-grid" id="pancong-list"></div>
        </section>

        <section class="menu-section" id="food-section">
          <div class="section-heading">
            <div>
              <span class="eyebrow">ANEKA MAKANAN</span>
              <h2>Makanan</h2>
            </div>
            <span class="section-note" id="food-count">Memuat...</span>
          </div>

          <div class="snack-grid" id="food-list"></div>
        </section>

        <section class="menu-section" id="drink-section">
          <div class="section-heading">
            <div>
              <span class="eyebrow">PILIHAN MINUMAN</span>
              <h2>Minuman</h2>
            </div>
            <span class="section-note" id="drink-count">Memuat...</span>
          </div>

          <div class="product-grid" id="coffee-list"></div>
        </section>

        <section class="orders-section" id="pesanan">
          <div class="section-heading">
            <div>
              <span class="eyebrow">RIWAYAT TRANSAKSI</span>
              <h2>Pesanan Saya</h2>
            </div>

            <button type="button" class="refresh-orders-btn" id="refresh-orders-btn">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                <polyline points="21 3 21 9 15 9" />
              </svg>
              Muat Ulang Status
            </button>
          </div>

          <div id="order-history">
            <div class="empty-state">
              <span class="clean-icon" aria-hidden="true">
                <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" />
                  <path d="M9 8h6M9 12h6M9 16h4" />
                </svg>
              </span>
              <h3>Belum ada pesanan</h3>
              <p>Pesanan yang kamu kirim akan muncul di sini beserta statusnya.</p>
            </div>
          </div>
        </section>
      </section>

      <aside class="right-panel">
        <div class="detail-heading">
          <span class="eyebrow">DETAIL MENU</span>
          <span class="open-label">
            <span></span>
            Siap dipesan
          </span>
        </div>

        <img
          id="detail-image"
          class="detail-image"
          src="assets/pancong-lumer.jpeg"
          alt="Pancong lumer dengan topping"
          onerror="this.onerror=null;this.src='assets/logo-pancong.jpg';"
        />

        <div class="detail-content">
          <span class="product-tag" id="detail-category">MENU UTAMA</span>

          <h2 class="detail-name" id="detail-name">Pancong Lumer</h2>

          <p class="detail-quantity" id="detail-unit">1 porsi</p>

          <h3 class="description-title">Tentang menu</h3>

          <p class="description" id="detail-description">
            Pancong lumer dengan topping pilihan yang dibuat hangat saat dipesan.
          </p>

          <div class="detail-price-row">
            <span>Harga satuan</span>
            <strong id="detail-unit-price">Rp0</strong>
          </div>

          <div class="variant-row" id="detail-variant-row" hidden>
            <span>Varian minuman</span>
            <div class="variant-options" id="detail-variant-options">
              <button type="button" class="variant-btn" data-variant="Hot">
                Hot
              </button>
              <button type="button" class="variant-btn" data-variant="Ice">
                Ice
              </button>
            </div>
          </div>

          <div class="quantity-row">
            <span>Jumlah pesanan</span>

            <div class="order-controls">
              <button
                type="button"
                class="quantity-btn"
                id="minus-btn"
                aria-label="Kurangi jumlah"
              >
                −
              </button>

              <span class="quantity" id="quantity">0</span>

              <button
                type="button"
                class="quantity-btn"
                id="plus-btn"
                aria-label="Tambah jumlah"
              >
                +
              </button>
            </div>
          </div>

          <button type="button" class="order-button" id="order-btn">
            <span>Tambahkan ke Keranjang</span>
            <span id="add-total">Rp0</span>
          </button>
        </div>

        <section class="cart-section" id="keranjang">
          <div class="cart-title-row">
            <div>
              <span class="eyebrow">PESANAN KAMU</span>
              <h2>
                Keranjang
                <span id="cart-count" class="cart-count">0</span>
              </h2>
            </div>

            <span class="cart-symbol" aria-hidden="true">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                <path d="M5 8h14l-1 13H6L5 8Z" />
                <path d="M9 8V6a3 3 0 0 1 6 0v2" />
              </svg>
            </span>
          </div>

          <div id="cart-items">
            <div class="empty-state compact">
              <span class="clean-icon" aria-hidden="true">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="9" cy="20" r="1.2" />
                  <circle cx="18" cy="20" r="1.2" />
                  <path d="M2.5 3h2l2.4 12.2a2 2 0 0 0 2 1.6h9.2a2 2 0 0 0 1.9-1.4L22 8H6" />
                </svg>
              </span>
              <p>Keranjangmu masih kosong.</p>
              <small>Pilih menu di sebelah kiri untuk mulai memesan.</small>
            </div>
          </div>

          <div class="cart-summary">
            <div>
              <span>Total item</span>
              <strong id="summary-count">0</strong>
            </div>

            <div class="grand-total">
              <span>Total pembayaran</span>
              <strong id="cart-total">Rp0</strong>
            </div>
          </div>

          <button
            type="button"
            class="checkout-button"
            id="checkout-btn"
            disabled
          >
            Lanjut ke Pembayaran
          </button>

          <p class="checkout-note">
            Pilih pembayaran QRIS atau Tunai pada langkah berikutnya.
          </p>
        </section>

        <div class="side-footer">
          Warten Pancong · Dibuat hangat setiap pesanan.
        </div>
      </aside>
    </main>

    <footer class="footer">
      <p>© <?= date('Y') ?> Warten Pancong  · Terima kasih sudah mampir.</p>
    </footer>

    <!-- Modal Checkout & Pembayaran QRIS / Tunai -->
    <div class="modal-backdrop" id="checkout-modal" hidden>
      <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="checkout-modal-title">
        <div class="modal-header">
          <h3 id="checkout-modal-title">Konfirmasi &amp; Pembayaran</h3>
          <button type="button" class="modal-close" id="checkout-modal-close" aria-label="Tutup modal">
            ×
          </button>
        </div>

        <div class="modal-notice" id="checkout-notice" hidden></div>

        <!-- View 1: Form Checkout -->
        <form id="checkout-form">
          <div class="checkout-summary-box">
            <span id="modal-item-summary">0 item pesanan</span>
            <strong id="modal-total-amount">Rp0</strong>
          </div>

          <div class="form-field">
            <label for="checkout-name">Nama pemesan</label>
            <input
              id="checkout-name"
              name="customer_name"
              maxlength="100"
              required
            />
          </div>

          <div class="form-field">
            <label for="checkout-phone">Nomor HP aktif</label>
            <input
              id="checkout-phone"
              name="customer_phone"
              placeholder="08xxxxxxxxxx"
              maxlength="25"
              required
            />
          </div>

          <div class="form-field">
            <label for="checkout-notes">Catatan pesanan (opsional)</label>
            <textarea
              id="checkout-notes"
              name="notes"
              rows="2"
              maxlength="500"
              placeholder="Contoh: setengah matang, keju dipisah"
            ></textarea>
          </div>

          <div class="form-field">
            <label>Pilih metode pembayaran</label>
            <div class="payment-options">
              <button
                type="button"
                class="payment-option selected"
                data-payment="qris"
                id="opt-qris"
              >
                <strong>QRIS</strong>
                <small>Scan kode QRIS sementara toko langsung dari layar.</small>
              </button>

              <button
                type="button"
                class="payment-option"
                data-payment="tunai"
                id="opt-tunai"
              >
                <strong>Tunai (Kasir)</strong>
                <small>Bayar langsung di kasir saat pesanan diambil.</small>
              </button>
            </div>
          </div>

          <div class="modal-actions">
            <button type="button" class="btn-secondary" id="checkout-cancel-btn">
              Batal
            </button>
            <button type="submit" class="btn-primary" id="checkout-submit-btn">
              Buat Pesanan &amp; Tampilkan QRIS
            </button>
          </div>
        </form>

        <!-- View 2: Layar Pembayaran QRIS -->
        <div id="qris-view" hidden>
          <div class="qris-sheet">
            <div class="qris-top">
              <span class="qris-logo-tag">QRIS</span>
              <span class="qris-sample-tag">Contoh QRIS Sementara</span>
            </div>

            <div class="qris-merchant">Warten Pancong </div>
            <div class="qris-nmid">NMID: ID1026000000000 · <span id="qris-order-number">#PW</span></div>

            <div class="qris-canvas-wrap">
              <canvas id="qris-canvas" width="204" height="204"></canvas>
            </div>

            <div class="qris-amount" id="qris-amount">Rp0</div>
            <div class="qris-meta" id="qris-reference">Ref: -</div>
            <div class="qris-timer" id="qris-timer">Berlaku 15:00</div>

            <div class="qris-instructions">
              <strong>Cara bayar:</strong> Buka aplikasi e-wallet atau m-banking
              (GoPay, OVO, DANA, ShopeePay, BCA/BRI/Mandiri), pindai kode QR di
              atas, pastikan nominal sesuai, lalu tekan tombol
              <b>Saya Sudah Bayar</b>.
            </div>
          </div>

          <div class="modal-actions">
            <button type="button" class="btn-secondary" id="qris-later-btn">
              Lihat Pesanan
            </button>
            <button type="button" class="btn-primary" id="qris-confirm-btn">
              Saya Sudah Bayar
            </button>
          </div>
        </div>

        <!-- View 3: Konfirmasi Tunai -->
        <div id="cash-view" hidden>
          <div class="cash-confirm-box">
            <span class="clean-icon" aria-hidden="true" style="color: #007234">
              <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="9" />
                <path d="m9 12 2 2 4-4" />
              </svg>
            </span>
            <h4>Pesanan Tunai Diterima</h4>
            <div class="cash-confirm-code" id="cash-order-number">#PW</div>
            <p>
              Total tagihan sebesar <strong id="cash-amount">Rp0</strong> dapat
              dibayar langsung di kasir Pancong Warten saat pesanan diambil.
            </p>
          </div>

          <div class="modal-actions">
            <button type="button" class="btn-primary" id="cash-done-btn">
              Lihat Status Pesanan
            </button>
          </div>
        </div>
      </div>
    </div>
  </body>
</html>
