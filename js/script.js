"use strict";

const PHP_API = {
  products: "https://wartenpancong.great-site.net/php/products.php",
  orders: "https://wartenpancong.great-site.net/php/orders.php",
  qris: "https://wartenpancong.great-site.net/php/payment_qris.php",
};

const CART_STORAGE_KEY = "pancongwarten-cart";

const rupiah = (amount) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  })
    .format(Number(amount) || 0)
    .replace(/\u00a0/g, " ");

// ==========================================
// STATE APLIKASI
// ==========================================

let products = [];
let cart = loadCart();
let orders = [];
let selectedProduct = null;
let selectedVariant = null;
let quantity = 0;
let activeCategory = "all";
let searchQuery = "";
let selectedPaymentMethod = "qris";
let checkoutLoading = false;
let activeQrisOrder = null;
let qrisTimerInterval = null;

function loadCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    const parsed = JSON.parse(raw || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCart() {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    return true;
  } catch (error) {
    console.error("Gagal menyimpan keranjang:", error);
    return false;
  }
}

// ==========================================
// ELEMENT HTML
// ==========================================

const coffeeList = document.getElementById("coffee-list");
const pancongList = document.getElementById("pancong-list");
const foodList = document.getElementById("food-list");
const pancongSection = document.getElementById("pancong-section");
const foodSection = document.getElementById("food-section");
const drinkSection = document.getElementById("drink-section");
const pancongCountLabel = document.getElementById("pancong-count");
const foodCountLabel = document.getElementById("food-count");
const drinkCountLabel = document.getElementById("drink-count");

// ==========================================
// GAMBAR & KATEGORI PRODUK
// ==========================================

// Placeholder gambar bila file foto belum tersedia di server
const NO_PHOTO_FALLBACK =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="120" viewBox="0 0 160 120"><rect width="160" height="120" fill="#ece8dd"/><path d="M46 84l24-26 17 18 12-13 15 21z" fill="#c4bdab"/><circle cx="58" cy="42" r="9" fill="#c4bdab"/></svg>',
  );

function setProductImageWithFallback(imgEl, src) {
  if (!imgEl) return;
  // Database image paths belong to InfinityFree, not GitHub Pages.
  if (src && !/^(?:https?:|data:|blob:)/i.test(String(src))) {
    const clean = String(src).replace(/^\.\//, "").replace(/^\/+/g, "");
    src = "https://wartenpancong.great-site.net/user/" + clean;
  }
  let triedDefault = false;
  imgEl.onerror = () => {
    const currentSrc = imgEl.getAttribute("src") || "";
    if (!triedDefault && !currentSrc.endsWith("assets/pancong-lumer.jpeg")) {
      triedDefault = true;
      imgEl.src = "https://wartenpancong.great-site.net/user/assets/pancong-lumer.jpeg";
      return;
    }
    imgEl.onerror = null;
    imgEl.src = NO_PHOTO_FALLBACK;
  };
  imgEl.src = src || "https://wartenpancong.great-site.net/user/assets/pancong-lumer.jpeg";
}

function getProductImage(product) {
  if (product.image && String(product.image).trim()) {
    return String(product.image).trim();
  }

  const name = String(product.name || "").toLowerCase();
  if (name.includes("kopi")) return "assets/kopi_hitam.webp";
  if (name.includes("nutrisari")) return "assets/Nutrisari.webp";
  if (name.includes("mineral") || name.includes("air minum")) {
    return "assets/LeMinerale.png";
  }
  if (name.includes("indomie") || name.includes("mie")) {
    return "assets/indomie.jpg";
  }
  return "assets/pancong-lumer.jpeg";
}

function isPlainWaterName(name) {
  const lower = String(name || "").toLowerCase();
  return (
    /\b(air\s*putih|air\s*mineral|air\s*minum|le\s*minerale?|aqua|vit|cleo)\b/i.test(
      lower,
    ) || lower.includes("mineral")
  );
}

function getProductBucket(product) {
  const category = String(product?.category || "").toLowerCase();
  const name = String(product?.name || "").toLowerCase();

  if (
    category.includes("drink") ||
    category.includes("minuman") ||
    category.includes("minum") ||
    category.includes("beverage")
  ) {
    return "minuman";
  }

  if (category.includes("pancong")) {
    return "pancong";
  }

  if (
    category.includes("makanan") ||
    category.includes("food") ||
    category.includes("camilan") ||
    category.includes("snack")
  ) {
    return name.includes("pancong") ? "pancong" : "makanan";
  }

  if (
    name.includes("kopi") ||
    name.includes("nutrisari") ||
    name.includes("mineral") ||
    name.includes("air minum") ||
    name.includes("air putih") ||
    name.includes("teh") ||
    name.includes("susu") ||
    name.includes("es ")
  ) {
    return "minuman";
  }

  return name.includes("pancong") ? "pancong" : "makanan";
}

function isDrink(product) {
  return getProductBucket(product) === "minuman";
}

function getAllowedVariants(product) {
  if (!product || !isDrink(product)) return [];
  const mode = String(product.temp_options || "").toLowerCase();
  if (mode === "hot_ice") return ["Hot", "Ice"];
  if (mode === "hot") return ["Hot"];
  if (mode === "ice") return ["Ice"];
  if (mode === "none") return [];
  return isPlainWaterName(product.name) ? [] : ["Hot", "Ice"];
}

function normalizeVariantForProduct(product, rawVariant) {
  const allowed = getAllowedVariants(product);
  if (allowed.length === 0) return null;
  const target = String(rawVariant || "").toLowerCase();
  const matched = allowed.find((v) => v.toLowerCase() === target);
  return matched || allowed[0];
}

// Stok null = tabel tidak punya kolom stok (tidak dilacak). Stok 0 = habis.
function isSoldOut(product) {
  return !!product && product.stock !== null && Number(product.stock) <= 0;
}

function cartQtyOf(id) {
  return cart
    .filter((p) => Number(p.id) === Number(id))
    .reduce((sum, p) => sum + (Number(p.quantity) || 0), 0);
}

// Sisa porsi yang masih boleh dipesan (stok dikurangi yang sudah ada di keranjang)
function remainingStock(product) {
  if (!product) return 0;
  if (product.stock === null) return Infinity;
  return Math.max(0, Number(product.stock) - cartQtyOf(product.id));
}

// ==========================================
// MUAT PRODUK DARI PHP/MYSQL
// ==========================================

async function loadProducts() {
  try {
    if (coffeeList) coffeeList.innerHTML = "<p>Memuat menu...</p>";
    if (pancongList) pancongList.innerHTML = "<p>Memuat menu...</p>";
    if (foodList) foodList.innerHTML = "<p>Memuat menu...</p>";

    const response = await fetch(PHP_API.products);
    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Gagal mengambil produk.");
    }

    products = (result.data || []).map((product) => ({
      ...product,
      id: Number(product.id),
      price: Number(product.price),
      stock:
        product.stock === null || product.stock === undefined
          ? null
          : Number(product.stock) || 0,
      image: getProductImage(product),
      unit: "1 porsi",
      description:
        product.description || `${product.name} tersedia di Pancong Warten.`,
    }));

    const syncedCart = [];
    cart.forEach((item) => {
      const product = products.find((p) => p.id === Number(item.id));
      if (!product || isSoldOut(product)) return;
      const variant = normalizeVariantForProduct(product, item.variant);
      const usedStock = syncedCart
        .filter((c) => c.id === product.id)
        .reduce((sum, c) => sum + c.quantity, 0);
      const maxAdd =
        product.stock === null
          ? Infinity
          : Math.max(0, product.stock - usedStock);
      const qty = Math.min(Math.max(1, Number(item.quantity) || 1), maxAdd);
      if (qty <= 0) return;
      const existing = syncedCart.find(
        (c) => c.id === product.id && (c.variant || null) === (variant || null),
      );
      if (existing) {
        existing.quantity += qty;
      } else {
        syncedCart.push({ ...product, variant, quantity: qty });
      }
    });
    cart = syncedCart;

    saveCart();

    if (products.length > 0) {
      selectedProduct =
        products.find((p) => p.id === Number(selectedProduct?.id)) ||
        products.find(
          (p) => getProductBucket(p) === "pancong" && !isSoldOut(p),
        ) ||
        products.find((p) => getProductBucket(p) === "pancong") ||
        products.find((p) => !isSoldOut(p)) ||
        products[0];
      selectedVariant = normalizeVariantForProduct(
        selectedProduct,
        selectedVariant,
      );
      quantity = 0;
    } else {
      selectedProduct = null;
      selectedVariant = null;
    }

    renderProducts();
    renderCart();

    if (selectedProduct) {
      updateProductDetail();
    } else {
      showEmptyProducts();
    }
  } catch (error) {
    console.error("Gagal memuat produk:", error);
    if (coffeeList) {
      coffeeList.innerHTML = "<p>Menu gagal dimuat. Periksa server PHP/MySQL.</p>";
    }
    if (pancongList) {
      pancongList.innerHTML = "<p>Menu gagal dimuat. Periksa server PHP/MySQL.</p>";
    }
    if (foodList) {
      foodList.innerHTML = "<p>Menu gagal dimuat. Periksa server PHP/MySQL.</p>";
    }
  }
}

function showEmptyProducts() {
  if (coffeeList) coffeeList.innerHTML = "<p>Belum ada produk minuman.</p>";
  if (pancongList) pancongList.innerHTML = "<p>Belum ada produk pancong.</p>";
  if (foodList) foodList.innerHTML = "<p>Belum ada produk makanan.</p>";
  const name = document.getElementById("detail-name");
  const description = document.getElementById("detail-description");
  const price = document.getElementById("detail-unit-price");
  if (name) name.textContent = "Belum ada produk";
  if (description) {
    description.textContent = "Produk belum tersedia saat ini.";
  }
  if (price) price.textContent = rupiah(0);
  updateSelectedTotal();
}

function createProductCard(product) {
  const card = document.createElement("article");
  card.className = "product-card";
  if (selectedProduct && product.id === selectedProduct.id) {
    card.classList.add("active");
  }
  const soldOut = isSoldOut(product);
  if (soldOut) {
    card.classList.add("sold-out");
    card.setAttribute("aria-disabled", "true");
  }

  const image = document.createElement("img");
  setProductImageWithFallback(image, product.image);
  image.alt = product.name;
  image.loading = "lazy";

  const info = document.createElement("div");
  info.className = "product-info";

  const name = document.createElement("span");
  name.className = "product-name";
  name.textContent = product.name;

  const price = document.createElement("span");
  price.className = "price";
  price.textContent = rupiah(product.price);

  info.append(name, price);

  const footer = document.createElement("div");
  footer.className = "product-card-footer";

  const allowedVariants = getAllowedVariants(product);
  const variantSummary =
    allowedVariants.length === 2
      ? "Hot / Ice"
      : allowedVariants.length === 1
        ? allowedVariants[0]
        : "";

  const unit = document.createElement("span");
  unit.className = "sizes";
  const baseUnit = soldOut
    ? "Stok habis"
    : product.stock > 0
      ? `Stok ${product.stock}`
      : product.unit;
  unit.textContent =
    !soldOut && variantSummary ? `${baseUnit} · ${variantSummary}` : baseUnit;

  const quickBtn = document.createElement("button");
  quickBtn.type = "button";
  quickBtn.className = "quick-add-btn";
  quickBtn.textContent = "+";
  quickBtn.title = soldOut
    ? `${product.name} sedang habis`
    : allowedVariants.length > 1
      ? `Pilih varian Hot/Ice untuk ${product.name}`
      : `Tambah ${product.name} ke keranjang`;
  quickBtn.setAttribute("aria-label", quickBtn.title);
  quickBtn.disabled = soldOut;
  quickBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (allowedVariants.length > 1) {
      selectProduct(product);
      const variantRow = document.getElementById("detail-variant-row");
      (variantRow || document.querySelector(".right-panel"))?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
      if (variantRow) {
        variantRow.classList.remove("highlight");
        void variantRow.offsetWidth;
        variantRow.classList.add("highlight");
        setTimeout(() => variantRow.classList.remove("highlight"), 1200);
      }
      return;
    }
    addToCart(product, 1, allowedVariants[0] || null);
  });

  footer.append(unit, quickBtn);
  card.append(image, info, footer);

  if (soldOut) {
    const badge = document.createElement("span");
    badge.className = "sold-out-badge";
    badge.textContent = "Habis";
    card.appendChild(badge);
  }

  card.addEventListener("click", () => {
    selectProduct(product);
    document.querySelector(".right-panel")?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  });

  return card;
}

function renderProducts() {
  if (!coffeeList || !pancongList || !foodList) return;

  coffeeList.innerHTML = "";
  pancongList.innerHTML = "";
  foodList.innerHTML = "";

  const kw = searchQuery.toLowerCase().trim();
  const matched = products.filter((product) =>
    String(product.name || "").toLowerCase().includes(kw),
  );

  const pancongs = matched.filter((p) => getProductBucket(p) === "pancong");
  const foods = matched.filter((p) => getProductBucket(p) === "makanan");
  const drinks = matched.filter((p) => getProductBucket(p) === "minuman");

  if (pancongSection) {
    pancongSection.hidden =
      activeCategory !== "all" && activeCategory !== "pancong";
  }
  if (foodSection) {
    foodSection.hidden =
      activeCategory !== "all" && activeCategory !== "makanan";
  }
  if (drinkSection) {
    drinkSection.hidden =
      activeCategory !== "all" && activeCategory !== "minuman";
  }

  if (pancongCountLabel) pancongCountLabel.textContent = `${pancongs.length} menu`;
  if (foodCountLabel) foodCountLabel.textContent = `${foods.length} menu`;
  if (drinkCountLabel) drinkCountLabel.textContent = `${drinks.length} menu`;

  if (pancongs.length === 0) {
    pancongList.innerHTML = "<p>Tidak ada menu pancong yang cocok.</p>";
  } else {
    pancongs.forEach((p) => pancongList.appendChild(createProductCard(p)));
  }

  if (foods.length === 0) {
    foodList.innerHTML = "<p>Tidak ada menu makanan yang cocok.</p>";
  } else {
    foods.forEach((p) => foodList.appendChild(createProductCard(p)));
  }

  if (drinks.length === 0) {
    coffeeList.innerHTML = "<p>Tidak ada menu minuman yang cocok.</p>";
  } else {
    drinks.forEach((p) => coffeeList.appendChild(createProductCard(p)));
  }
}

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    activeCategory = btn.dataset.category || "all";
    document.querySelectorAll(".tab-btn").forEach((b) => {
      b.classList.toggle("active", b === btn);
    });
    renderProducts();
  });
});

document.getElementById("menu-search-input")?.addEventListener("input", (e) => {
  searchQuery = e.target.value || "";
  renderProducts();
});

// ==========================================
// DETAIL PRODUK & KERANJANG
// ==========================================

function updateVariantButtons() {
  const variantRow = document.getElementById("detail-variant-row");
  const allowed = getAllowedVariants(selectedProduct);
  if (!variantRow) return;

  if (allowed.length === 0) {
    variantRow.hidden = true;
    selectedVariant = null;
    return;
  }

  variantRow.hidden = false;
  if (!allowed.includes(selectedVariant)) {
    selectedVariant = allowed[0];
  }

  document
    .querySelectorAll("#detail-variant-options .variant-btn")
    .forEach((btn) => {
      const v = btn.dataset.variant;
      const isAllowed = allowed.includes(v);
      btn.hidden = !isAllowed;
      btn.classList.toggle("active", isAllowed && v === selectedVariant);
    });
}

document
  .querySelectorAll("#detail-variant-options .variant-btn")
  .forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedVariant = btn.dataset.variant || null;
      updateVariantButtons();
    });
  });

function selectProduct(product) {
  selectedProduct = product;
  selectedVariant = normalizeVariantForProduct(product, null);
  quantity = 0;
  updateProductDetail();
  renderProducts();
}

function updateProductDetail() {
  if (!selectedProduct) return;
  const product = selectedProduct;

  const image = document.getElementById("detail-image");
  const name = document.getElementById("detail-name");
  const unit = document.getElementById("detail-unit");
  const category = document.getElementById("detail-category");
  const description = document.getElementById("detail-description");
  const unitPrice = document.getElementById("detail-unit-price");

  if (image) {
    setProductImageWithFallback(image, product.image);
    image.alt = product.name;
    image.classList.toggle("sold-out", isSoldOut(product));
  }
  if (name) name.textContent = product.name;
  if (category) {
    const bucket = getProductBucket(product);
    category.textContent =
      bucket === "pancong"
        ? "Pancong"
        : bucket === "minuman"
          ? "Minuman"
          : "Makanan";
  }
  if (unit) {
    unit.textContent = isSoldOut(product)
      ? "Stok habis"
      : product.stock > 0
        ? `1 porsi · Stok ${product.stock}`
        : "1 porsi";
  }
  if (description) description.textContent = product.description;
  if (unitPrice) unitPrice.textContent = rupiah(product.price);

  updateVariantButtons();
  updateSelectedTotal();
}

function updateSelectedTotal() {
  const addTotal = document.getElementById("add-total");
  const quantityElement = document.getElementById("quantity");
  const orderButton = document.getElementById("order-btn");

  const soldOut = isSoldOut(selectedProduct);
  const room = remainingStock(selectedProduct);
  quantity = soldOut ? 0 : Math.max(0, Math.min(quantity, room));
  if (orderButton) {
    const label = orderButton.querySelector("span:not(#add-total)");
    if (label) {
      label.textContent = soldOut
        ? "Stok Habis"
        : selectedProduct && room <= 0
          ? "Stok Sudah di Keranjang"
          : "Tambahkan ke Keranjang";
    }
  }
  if (addTotal) {
    addTotal.textContent = rupiah((selectedProduct?.price || 0) * quantity);
  }
  if (quantityElement) quantityElement.textContent = quantity;
  if (orderButton) orderButton.disabled = !selectedProduct || quantity === 0;
}

document.getElementById("plus-btn")?.addEventListener("click", () => {
  if (!selectedProduct || isSoldOut(selectedProduct)) return;
  if (quantity >= remainingStock(selectedProduct)) return;
  quantity += 1;
  updateSelectedTotal();
});

document.getElementById("minus-btn")?.addEventListener("click", () => {
  if (quantity > 0) {
    quantity -= 1;
    updateSelectedTotal();
  }
});

function addToCart(product, qty, variant = null) {
  if (!product || qty <= 0 || isSoldOut(product)) return false;
  const addQty = Math.min(qty, remainingStock(product));
  if (addQty <= 0) return false;
  const resolvedVariant = normalizeVariantForProduct(
    product,
    variant ?? selectedVariant,
  );
  const existing = cart.find(
    (item) =>
      Number(item.id) === Number(product.id) &&
      (item.variant || null) === (resolvedVariant || null),
  );
  if (existing) {
    existing.quantity += addQty;
  } else {
    cart.push({ ...product, variant: resolvedVariant, quantity: addQty });
  }
  saveCart();
  renderCart();
  updateSelectedTotal();
  return true;
}

document.getElementById("order-btn")?.addEventListener("click", () => {
  if (!selectedProduct || quantity <= 0) return;
  if (!addToCart(selectedProduct, quantity, selectedVariant)) return;
  quantity = 0;

  const button = document.getElementById("order-btn");
  if (!button) return;
  const original = button.innerHTML;
  button.innerHTML = "<span>Ditambahkan ke Keranjang</span>";
  button.disabled = true;
  setTimeout(() => {
    button.innerHTML = original;
    updateSelectedTotal();
  }, 850);
});

function getCartCount() {
  return cart.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
}

function getCartTotal() {
  return cart.reduce(
    (sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0),
    0,
  );
}

function changeCartQuantity(id, variant, amount) {
  const targetVariant = variant || null;
  const item = cart.find(
    (p) => Number(p.id) === Number(id) && (p.variant || null) === targetVariant,
  );
  if (!item) return;
  const product = products.find((p) => Number(p.id) === Number(id));
  const totalInCart = cartQtyOf(id);
  const maxStock = product?.stock ?? item.stock;
  if (
    amount > 0 &&
    maxStock !== null &&
    maxStock !== undefined &&
    totalInCart + amount > Number(maxStock)
  ) {
    return;
  }
  item.quantity += amount;
  if (item.quantity <= 0) {
    cart = cart.filter(
      (p) =>
        !(
          Number(p.id) === Number(id) &&
          (p.variant || null) === targetVariant
        ),
    );
  }
  saveCart();
  renderCart();
}

function removeCartItem(id, variant = null) {
  const targetVariant = variant || null;
  cart = cart.filter(
    (p) =>
      !(Number(p.id) === Number(id) && (p.variant || null) === targetVariant),
  );
  saveCart();
  renderCart();
}

function renderCart() {
  const cartItems = document.getElementById("cart-items");
  if (!cartItems) return;

  cartItems.innerHTML = "";
  const count = getCartCount();
  const total = getCartTotal();

  const cartCount = document.getElementById("cart-count");
  const navCount = document.getElementById("nav-cart-count");
  const summaryCount = document.getElementById("summary-count");
  const cartTotal = document.getElementById("cart-total");
  const checkoutButton = document.getElementById("checkout-btn");

  if (cartCount) cartCount.textContent = count;
  if (navCount) navCount.textContent = count;
  if (summaryCount) summaryCount.textContent = count;
  if (cartTotal) cartTotal.textContent = rupiah(total);
  if (checkoutButton) {
    checkoutButton.disabled = cart.length === 0 || checkoutLoading;
  }
  updateSelectedTotal();

  if (cart.length === 0) {
    cartItems.innerHTML = `
      <div class="empty-state compact">
        <span class="clean-icon" aria-hidden="true">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="9" cy="20" r="1.2" />
            <circle cx="18" cy="20" r="1.2" />
            <path d="M2.5 3h2l2.4 12.2a2 2 0 0 0 2 1.6h9.2a2 2 0 0 0 1.9-1.4L22 8H6" />
          </svg>
        </span>
        <p>Keranjangmu masih kosong.</p>
        <small>Pilih menu di sebelah kiri untuk mulai memesan.</small>
      </div>
    `;
    return;
  }

  cart.forEach((item) => {
    const row = document.createElement("div");
    row.className = "cart-item";

    const image = document.createElement("img");
    setProductImageWithFallback(image, item.image || "assets/pancong-lumer.jpeg");
    image.alt = item.name;

    const main = document.createElement("div");
    main.className = "cart-item-main";

    const name = document.createElement("span");
    name.className = "cart-item-name";
    name.textContent = item.name;
    if (item.variant) {
      const variantPill = document.createElement("span");
      variantPill.className = "cart-item-variant";
      variantPill.textContent = item.variant;
      name.appendChild(variantPill);
    }

    const price = document.createElement("span");
    price.className = "cart-item-price";
    price.textContent = rupiah(Number(item.price) * Number(item.quantity));

    const actions = document.createElement("div");
    actions.className = "cart-item-actions";

    const minus = document.createElement("button");
    minus.type = "button";
    minus.className = "mini-qty";
    minus.textContent = "−";
    minus.addEventListener("click", () =>
      changeCartQuantity(item.id, item.variant || null, -1),
    );

    const qty = document.createElement("span");
    qty.textContent = item.quantity;
    qty.style.fontSize = "12.5px";
    qty.style.fontWeight = "700";

    const plus = document.createElement("button");
    plus.type = "button";
    plus.className = "mini-qty";
    plus.textContent = "+";
    plus.addEventListener("click", () =>
      changeCartQuantity(item.id, item.variant || null, 1),
    );

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove-btn";
    remove.textContent = "Hapus";
    remove.addEventListener("click", () =>
      removeCartItem(item.id, item.variant || null),
    );

    actions.append(minus, qty, plus, remove);
    main.append(name, price, actions);
    row.append(image, main);
    cartItems.appendChild(row);
  });
}

// ==========================================
// MODAL CHECKOUT & PEMBAYARAN (QRIS / TUNAI)
// ==========================================

const checkoutModal = document.getElementById("checkout-modal");
const checkoutForm = document.getElementById("checkout-form");
const checkoutNotice = document.getElementById("checkout-notice");
const qrisView = document.getElementById("qris-view");
const cashView = document.getElementById("cash-view");
const checkoutSubmitBtn = document.getElementById("checkout-submit-btn");

function setModalNotice(message = "", type = "error") {
  if (!checkoutNotice) return;
  if (!message) {
    checkoutNotice.hidden = true;
    checkoutNotice.textContent = "";
    return;
  }
  checkoutNotice.textContent = message;
  checkoutNotice.className = type === "success" ? "modal-notice success" : "modal-notice";
  checkoutNotice.hidden = false;
}

function selectPaymentMethod(method) {
  selectedPaymentMethod = method === "tunai" ? "tunai" : "qris";
  document.getElementById("opt-qris")?.classList.toggle("selected", selectedPaymentMethod === "qris");
  document.getElementById("opt-tunai")?.classList.toggle("selected", selectedPaymentMethod === "tunai");

  if (checkoutSubmitBtn) {
    checkoutSubmitBtn.textContent =
      selectedPaymentMethod === "qris"
        ? "Buat Pesanan & Tampilkan QRIS"
        : "Buat Pesanan Tunai";
  }
}

document.getElementById("opt-qris")?.addEventListener("click", () => selectPaymentMethod("qris"));
document.getElementById("opt-tunai")?.addEventListener("click", () => selectPaymentMethod("tunai"));

function openCheckoutModal() {
  if (cart.length === 0) return;

  setModalNotice("");
  checkoutForm.hidden = false;
  qrisView.hidden = true;
  cashView.hidden = true;
  document.getElementById("checkout-modal-title").textContent = "Konfirmasi & Pembayaran";

  document.getElementById("modal-item-summary").textContent = `${getCartCount()} item di keranjang`;
  document.getElementById("modal-total-amount").textContent = rupiah(getCartTotal());

  // Nama dan nomor HP diisi pelanggan sendiri (tanpa akun); isi sebelumnya dipertahankan.
  const notesInput = document.getElementById("checkout-notes");
  if (notesInput) notesInput.value = "";

  selectPaymentMethod("qris");
  checkoutModal.hidden = false;
}

function closeCheckoutModal() {
  checkoutModal.hidden = true;
  if (qrisTimerInterval) {
    clearInterval(qrisTimerInterval);
    qrisTimerInterval = null;
  }
}

document.getElementById("checkout-btn")?.addEventListener("click", openCheckoutModal);
document.getElementById("checkout-modal-close")?.addEventListener("click", closeCheckoutModal);
document.getElementById("checkout-cancel-btn")?.addEventListener("click", closeCheckoutModal);
checkoutModal?.addEventListener("click", (event) => {
  if (event.target === checkoutModal) closeCheckoutModal();
});

function startQrisTimer(seconds = 900) {
  if (qrisTimerInterval) clearInterval(qrisTimerInterval);
  let remaining = seconds;
  const timerEl = document.getElementById("qris-timer");

  const renderTick = () => {
    if (!timerEl) return;
    const min = String(Math.floor(remaining / 60)).padStart(2, "0");
    const sec = String(remaining % 60).padStart(2, "0");
    timerEl.textContent = remaining > 0 ? `Berlaku ${min}:${sec}` : "Waktu QRIS habis";
  };

  renderTick();
  qrisTimerInterval = setInterval(() => {
    remaining -= 1;
    renderTick();
    if (remaining <= 0) {
      clearInterval(qrisTimerInterval);
      qrisTimerInterval = null;
    }
  }, 1000);
}

function showQrisScreen(orderData) {
  activeQrisOrder = orderData;
  setModalNotice("");
  checkoutForm.hidden = true;
  cashView.hidden = true;
  qrisView.hidden = false;

  document.getElementById("checkout-modal-title").textContent = "Pembayaran QRIS";
  document.getElementById("qris-order-number").textContent =
    orderData.order_number || `#${orderData.id}`;
  document.getElementById("qris-amount").textContent = rupiah(orderData.total);
  document.getElementById("qris-reference").textContent =
    `Ref: ${orderData.qris?.reference || orderData.payment_reference || "-"}`;

  const payload =
    orderData.qris?.payload ||
    orderData.qris_payload ||
    `PANCONG-WARTEN|${orderData.order_number}|${Math.round(orderData.total)}`;

  const canvas = document.getElementById("qris-canvas");
  if (canvas && window.PancongQR) {
    window.PancongQR.renderToCanvas(canvas, payload, { size: 204 });
  }

  const confirmBtn = document.getElementById("qris-confirm-btn");
  if (confirmBtn) {
    confirmBtn.disabled = false;
    confirmBtn.textContent = "Saya Sudah Bayar";
  }

  startQrisTimer(900);
}

function showCashScreen(orderData) {
  setModalNotice("");
  checkoutForm.hidden = true;
  qrisView.hidden = true;
  cashView.hidden = false;

  document.getElementById("checkout-modal-title").textContent = "Pesanan Berhasil";
  document.getElementById("cash-order-number").textContent =
    orderData.order_number || `#${orderData.id}`;
  document.getElementById("cash-amount").textContent = rupiah(orderData.total);
}

checkoutForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (cart.length === 0 || checkoutLoading) return;

  setModalNotice("");

  const customerName = document.getElementById("checkout-name").value.trim();
  const customerPhone = document.getElementById("checkout-phone").value.trim();
  const notes = document.getElementById("checkout-notes").value.trim();

  if (!customerName) {
    return setModalNotice("Nama pemesan wajib diisi.");
  }
  if (customerPhone.length < 8 || customerPhone.length > 25) {
    return setModalNotice("Masukkan nomor HP aktif yang valid (8-25 digit).");
  }

  checkoutLoading = true;
  const idleLabel = checkoutSubmitBtn.textContent;
  checkoutSubmitBtn.disabled = true;
  checkoutSubmitBtn.textContent = "Memproses pesanan...";

  try {
    const response = await fetch(PHP_API.orders, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        customer_name: customerName,
        customer_phone: customerPhone,
        items: cart.map((item) => ({
          product_id: Number(item.id),
          quantity: Number(item.quantity),
          variant: item.variant || null,
        })),
        payment_method: selectedPaymentMethod,
        notes,
      }),
    });

    const result = await response.json().catch(() => null);
    if (!response.ok || !result || !result.success) {
      const orderError = new Error(result?.message || "Gagal membuat pesanan.");
      orderError.status = response.status;
      throw orderError;
    }

    const savedOrder = result.data;
    cart = [];
    saveCart();
    renderCart();
    await loadMyOrders();

    if (selectedPaymentMethod === "qris") {
      checkoutModal.hidden = false;
      showQrisScreen(savedOrder);
    } else {
      checkoutModal.hidden = false;
      showCashScreen(savedOrder);
    }
  } catch (error) {
    setModalNotice(error.message || "Terjadi kesalahan saat mengirim pesanan.");
    if (error.status === 409) loadProducts(); // stok berubah -> segarkan menu
  } finally {
    checkoutLoading = false;
    checkoutSubmitBtn.disabled = false;
    checkoutSubmitBtn.textContent = idleLabel;
    renderCart();
  }
});

document.getElementById("qris-confirm-btn")?.addEventListener("click", async () => {
  if (!activeQrisOrder) return;
  const btn = document.getElementById("qris-confirm-btn");
  btn.disabled = true;
  btn.textContent = "Mengirim konfirmasi...";

  try {
    const response = await fetch(PHP_API.qris, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        order_id: activeQrisOrder.id,
        action: "confirm_paid",
      }),
    });

    const result = await response.json().catch(() => null);
    if (!response.ok || !result || !result.success) {
      throw new Error(result?.message || "Konfirmasi gagal.");
    }

    setModalNotice(
      result.message || "Konfirmasi dikirim. Admin akan segera memverifikasi pembayaranmu.",
      "success",
    );
    await loadMyOrders();
    btn.textContent = "Terkonfirmasi";
  } catch (error) {
    setModalNotice(error.message);
    btn.disabled = false;
    btn.textContent = "Saya Sudah Bayar";
  }
});

function goToOrderHistory() {
  closeCheckoutModal();
  document.getElementById("pesanan")?.scrollIntoView({ behavior: "smooth" });
}

document.getElementById("qris-later-btn")?.addEventListener("click", goToOrderHistory);
document.getElementById("cash-done-btn")?.addEventListener("click", goToOrderHistory);

// ==========================================
// RIWAYAT PESANAN LIVE DARI MYSQL
// ==========================================

function getOrderStatusInfo(status) {
  const map = {
    baru: { label: "Menunggu konfirmasi", cls: "" },
    menunggu: { label: "Menunggu konfirmasi", cls: "" },
    diproses: { label: "Sedang diproses", cls: "processing" },
    siap_diambil: { label: "Siap diambil", cls: "ready" },
    selesai: { label: "Selesai", cls: "done" },
    dibatalkan: { label: "Dibatalkan", cls: "cancelled" },
  };
  return map[String(status || "").toLowerCase()] || { label: status || "Menunggu", cls: "" };
}

function getPaymentStatusInfo(status) {
  const map = {
    belum_dibayar: { label: "Belum dibayar", cls: "" },
    menunggu_verifikasi: { label: "Menunggu verifikasi", cls: "verify" },
    dibayar: { label: "Lunas", cls: "paid" },
    lunas: { label: "Lunas", cls: "paid" },
    dikembalikan: { label: "Dikembalikan", cls: "" },
  };
  return map[String(status || "").toLowerCase()] || { label: status || "-", cls: "" };
}

async function loadMyOrders() {
  try {
    const response = await fetch(`${PHP_API.orders}?scope=mine`, {
      headers: { Accept: "application/json" },
    });
    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.message || "Gagal memuat pesanan.");
    }
    orders = Array.isArray(result.data) ? result.data : [];
    renderOrders();
  } catch (error) {
    console.error("Gagal memuat riwayat pesanan:", error);
  }
}

document.getElementById("refresh-orders-btn")?.addEventListener("click", loadMyOrders);

function renderOrders() {
  const history = document.getElementById("order-history");
  if (!history) return;

  history.innerHTML = "";

  if (orders.length === 0) {
    history.innerHTML = `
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
    `;
    return;
  }

  orders.forEach((order) => {
    const card = document.createElement("article");
    card.className = "order-card";

    const header = document.createElement("div");
    header.className = "order-card-header";

    const heading = document.createElement("div");
    const number = document.createElement("p");
    number.className = "order-number";
    number.textContent = `Pesanan #${order.order_number || order.id}`;

    const date = document.createElement("p");
    date.className = "order-date";
    const parsedDate = new Date(String(order.created_at || "").replace(" ", "T"));
    date.textContent = Number.isNaN(parsedDate.getTime())
      ? "Waktu tidak tersedia"
      : parsedDate.toLocaleString("id-ID", {
          dateStyle: "medium",
          timeStyle: "short",
        });

    heading.append(number, date);

    const badges = document.createElement("div");
    badges.className = "order-badges";

    const payInfo = getPaymentStatusInfo(order.payment_status);
    const payBadge = document.createElement("span");
    payBadge.className = `pay-badge ${payInfo.cls}`.trim();
    payBadge.textContent = payInfo.label;

    const statusInfo = getOrderStatusInfo(order.order_status);
    const statusBadge = document.createElement("span");
    statusBadge.className = `status-badge ${statusInfo.cls}`.trim();
    statusBadge.textContent = statusInfo.label;

    badges.append(payBadge, statusBadge);
    header.append(heading, badges);
    card.appendChild(header);

    (order.items || []).forEach((item) => {
      const line = document.createElement("div");
      line.className = "order-line";

      const label = document.createElement("span");
      label.textContent = `${item.name} × ${item.quantity}`;

      const amount = document.createElement("strong");
      amount.textContent = rupiah(
        Number(item.subtotal) || Number(item.price || 0) * Number(item.quantity || 0),
      );

      line.append(label, amount);
      card.appendChild(line);
    });

    const total = document.createElement("div");
    total.className = "order-total";
    const totalLabel = document.createElement("span");
    totalLabel.textContent = "Total pembayaran";
    const totalAmount = document.createElement("strong");
    totalAmount.textContent = rupiah(order.total);
    total.append(totalLabel, totalAmount);
    card.appendChild(total);

    const footer = document.createElement("div");
    footer.className = "order-card-footer";

    const methodText = document.createElement("span");
    methodText.className = "order-meta-text";
    const pm = String(order.payment_method || "tunai").toUpperCase();
    methodText.textContent = `Metode: ${pm}${order.notes ? ` · Catatan: ${order.notes}` : ""}`;
    footer.appendChild(methodText);

    const isUnpaidQris =
      String(order.payment_method || "").toLowerCase() === "qris" &&
      !["dibayar", "lunas", "dikembalikan"].includes(
        String(order.payment_status || "").toLowerCase(),
      ) &&
      String(order.order_status || "").toLowerCase() !== "dibatalkan";

    if (isUnpaidQris) {
      const qrisBtn = document.createElement("button");
      qrisBtn.type = "button";
      qrisBtn.className = "order-qris-btn";
      qrisBtn.textContent = "Lihat Kode QRIS";
      qrisBtn.addEventListener("click", () => {
        checkoutModal.hidden = false;
        showQrisScreen(order);
      });
      footer.appendChild(qrisBtn);
    }

    card.appendChild(footer);
    history.appendChild(card);
  });
}

// ==========================================
// INISIALISASI HALAMAN
// ==========================================

renderCart();
loadProducts();
loadMyOrders();
