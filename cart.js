/**
 * ============================================================================
 * JAJAN YUK! - CART, CHECKOUT & ORDER INTERACTIONS (cart.js)
 * ============================================================================
 * Modul ini mengatur:
 * 1. Katalog Resmi Produk Jajan Yuk! (Terkunci Sesuai Kebijakan Bisnis)
 * 2. Keranjang Belanja & Perhitungan Total (Pickup & Delivery Rp0 GRATIS ONGKIR)
 * 3. Pemilihan Area Layanan Pengiriman Dinamis
 * 4. Checkout Langsung Pembayaran QRIS + Countdown Timer 30 Menit
 * 5. Unggah Bukti Pembayaran QRIS (Maks 3 MB)
 * 6. Pelacakan Pesanan Real-time via Tracking Token 256-bit
 * 7. Form Pemberian Ulasan Pelanggan
 * 8. Checkout Alternatif via WhatsApp Resmi (083815615063)
 * ============================================================================
 */

(function (window) {
  "use strict";

  // Nomor WhatsApp Resmi Pemesanan (6283815615063)
  const WHATSAPP_NUMBER = "6283815615063";

  /**
   * Katalog Menu Resmi Jajan Yuk!
   */
  const PRODUCTS = {
    cilok: {
      id: "prod_cilok_01",
      slug: "cilok",
      name: "Cilok",
      price: 10000,
      emoji: "🍡",
      color: "#ffebd7",
      image: "assets/images/cilok-custom.png"
    },
    risol: {
      id: "prod_risol_ayam_02",
      slug: "risol",
      name: "Risol Ayam",
      price: 3000,
      emoji: "🥟",
      color: "#e8f5e9",
      image: "assets/images/risol-ayam-custom.png"
    },
    risolmayo: {
      id: "prod_risol_mayo_03",
      slug: "risolmayo",
      name: "Risol Mayo",
      price: 4000,
      emoji: "🍳",
      color: "#fce4ec",
      image: "assets/images/risol-mayo-custom.png"
    },
    esteh: {
      id: "prod_es_teh_04",
      slug: "esteh",
      name: "Es Teh",
      price: 5000,
      emoji: "🧋",
      color: "#e0f2f1",
      image: "assets/images/es-teh-custom.png"
    }
  };

  // State Keranjang Belanja: { [slug]: qty }
  const cart = {};

  // State Pengiriman
  let selectedDeliveryType = "pickup"; // 'pickup' | 'delivery'
  let currentCountdownTimer = null;
  let activeOrderForUpload = null; // { orderId, trackingToken }
  let selectedRating = 5;
  let toastTimer = null;

  /**
   * Format Rupiah Indonesia (Rp10.000)
   */
  function rupiah(value) {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0
    }).format(value);
  }

  /**
   * Notifikasi Toast Mengambang
   */
  function showToast(message) {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove("show");
    }, 2400);
  }

  function itemCount() {
    return Object.values(cart).reduce((sum, qty) => sum + qty, 0);
  }

  function totalPrice() {
    return Object.entries(cart).reduce((sum, [id, qty]) => {
      return sum + (PRODUCTS[id] ? PRODUCTS[id].price * qty : 0);
    }, 0);
  }

  /**
   * Render Keranjang Belanja
   */
  function renderCart() {
    const count = itemCount();
    const total = totalPrice();

    const cartCount = document.getElementById("cart-count");
    const cartCountMobile = document.getElementById("cart-count-mobile");
    const cartTotal = document.getElementById("cart-total");
    const cartItems = document.getElementById("cart-items");

    if (cartCount) cartCount.textContent = count;
    if (cartCountMobile) cartCountMobile.textContent = count;
    if (cartTotal) cartTotal.textContent = rupiah(total);

    if (!cartItems) return;

    const entries = Object.entries(cart).filter(([, qty]) => qty > 0);

    if (!entries.length) {
      cartItems.innerHTML = `
        <div class="empty-cart">
          <span class="empty-icon">🛍️</span>
          <h3>Keranjang masih kosong</h3>
          <p>Yuk, pilih jajanan favoritmu dulu!</p>
        </div>`;
      return;
    }

    cartItems.innerHTML = entries.map(([id, qty]) => {
      const product = PRODUCTS[id];
      if (!product) return "";
      return `
        <div class="cart-item">
          <div class="cart-item-icon" style="background:${product.color}">
            <span>${product.emoji}</span>
          </div>
          <div>
            <h4>${product.name}</h4>
            <p>${rupiah(product.price)} / ${id === 'esteh' ? 'cup' : id === 'cilok' ? 'porsi' : 'buah'}</p>
            <div class="quantity-control">
              <button type="button" data-action="decrease" data-id="${id}" aria-label="Kurangi jumlah ${product.name}">−</button>
              <span>${qty}</span>
              <button type="button" data-action="increase" data-id="${id}" aria-label="Tambah jumlah ${product.name}">+</button>
            </div>
          </div>
          <div class="cart-line-total">
            ${rupiah(product.price * qty)}
          </div>
        </div>`;
    }).join("");
  }

  function addToCart(id) {
    if (!PRODUCTS[id]) return;
    cart[id] = (cart[id] || 0) + 1;
    renderCart();
    showToast(`✓ ${PRODUCTS[id].name} ditambahkan ke keranjang!`);
  }

  function updateCartQty(id, action) {
    if (!cart[id]) return;
    if (action === "increase") {
      cart[id] = (cart[id] || 0) + 1;
    } else if (action === "decrease") {
      cart[id] = (cart[id] || 0) - 1;
      if (cart[id] <= 0) {
        delete cart[id];
      }
    }
    renderCart();
  }

  function openCart() {
    const cartOverlay = document.getElementById("cart-overlay");
    if (!cartOverlay) return;
    cartOverlay.hidden = false;
    document.body.style.overflow = "hidden";
    const closeBtn = document.getElementById("close-cart");
    if (closeBtn) closeBtn.focus();
  }

  function closeCart() {
    const cartOverlay = document.getElementById("cart-overlay");
    if (!cartOverlay) return;
    cartOverlay.hidden = true;
    document.body.style.overflow = "";
    const openBtn = document.getElementById("open-cart");
    if (openBtn) openBtn.focus();
  }

  // ==========================================================================
  // PENGATURAN AREA PENGIRIMAN & LAYANAN (100% GRATIS ONGKIR)
  // ==========================================================================
  async function loadShippingAreas() {
    const selectEl = document.getElementById("shipping-area");
    if (!selectEl) return;

    try {
      let areas = [];
      if (window.SupabaseService && typeof window.SupabaseService.getActiveShippingAreas === "function") {
        areas = await window.SupabaseService.getActiveShippingAreas();
      }
      if (!areas || !areas.length) {
        areas = (window.OFFICIAL_SHIPPING_AREAS || []).filter(a => a.is_active);
      }

      selectEl.innerHTML = `<option value="">-- Pilih Area Pengantaran --</option>` +
        areas.map(a => `
          <option value="${a.id}">📍 ${a.area_name} (${a.estimated_time || '20-30 mnt'}) — GRATIS ONGKIR</option>
        `).join("");
    } catch (e) {
      console.warn("Gagal memuat area pengiriman:", e);
    }
  }

  function setDeliveryType(type) {
    selectedDeliveryType = type;
    const btnPickup = document.getElementById("btn-pickup");
    const btnDelivery = document.getElementById("btn-delivery");
    const groupArea = document.getElementById("group-shipping-area");
    const groupAddress = document.getElementById("group-delivery-address");

    if (type === "pickup") {
      if (btnPickup) btnPickup.classList.add("active");
      if (btnDelivery) btnDelivery.classList.remove("active");
      if (groupArea) groupArea.hidden = true;
      if (groupAddress) groupAddress.hidden = true;
    } else {
      if (btnDelivery) btnDelivery.classList.add("active");
      if (btnPickup) btnPickup.classList.remove("active");
      if (groupArea) groupArea.hidden = false;
      if (groupAddress) groupAddress.hidden = false;
    }
  }

  // ==========================================================================
  // CHECKOUT LANGSUNG (QRIS & 30 MENIT COUNTDOWN)
  // ==========================================================================
  async function checkoutDirectQRIS() {
    const entries = Object.entries(cart).filter(([, qty]) => qty > 0);
    if (!entries.length) {
      showToast("Keranjang belanja kamu masih kosong.");
      return;
    }

    const nameInput = document.getElementById("customer-name");
    const phoneInput = document.getElementById("customer-phone");
    const noteInput = document.getElementById("customer-note");
    const areaSelect = document.getElementById("shipping-area");
    const addressInput = document.getElementById("delivery-address");

    const customerName = nameInput ? nameInput.value.trim() : "";
    const customerPhone = phoneInput ? phoneInput.value.trim() : "";
    const customerNote = noteInput ? noteInput.value.trim() : "";
    const shippingAreaId = areaSelect ? areaSelect.value : "";
    const deliveryAddress = addressInput ? addressInput.value.trim() : "";

    if (!customerName) {
      if (nameInput) nameInput.focus();
      showToast("Silakan isi nama pemesan terlebih dahulu.");
      return;
    }

    if (selectedDeliveryType === "delivery") {
      if (!shippingAreaId) {
        if (areaSelect) areaSelect.focus();
        showToast("Silakan pilih area layanan pengantaran Anda.");
        return;
      }
      if (!deliveryAddress) {
        if (addressInput) addressInput.focus();
        showToast("Silakan tulis alamat lengkap pengantaran Anda.");
        return;
      }
    }

    const orderItems = entries.map(([id, qty]) => {
      const product = PRODUCTS[id];
      return {
        productId: product.id,
        name: product.name,
        qty: qty,
        price: product.price
      };
    });

    const submitBtn = document.getElementById("checkout-qris-button");
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = "<span>Membuat Pesanan...</span>";
    }

    try {
      const orderPayload = {
        customerName,
        customerPhone: customerPhone || "-",
        deliveryType: selectedDeliveryType,
        shippingAreaId: selectedDeliveryType === "delivery" ? shippingAreaId : null,
        deliveryAddress: selectedDeliveryType === "delivery" ? deliveryAddress : null,
        customerNote,
        items: orderItems
      };

      const result = await window.SupabaseService.createOrder(orderPayload);
      if (result && result.success) {
        // Kosongkan keranjang setelah order dibuat
        for (const k in cart) delete cart[k];
        renderCart();
        closeCart();

        // Buka modal QRIS
        activeOrderForUpload = {
          orderId: result.orderId,
          trackingToken: result.trackingToken,
          totalAmount: result.totalAmount,
          expiresAt: result.paymentExpiresAt
        };

        openQrisModal(activeOrderForUpload);
        showToast("✓ Pesanan berhasil dibuat! Silakan lakukan pembayaran QRIS.");
      } else {
        showToast("Gagal membuat pesanan: " + ((result && result.error) || "Terjadi kendala."));
      }
    } catch (err) {
      console.error("Checkout QRIS error:", err);
      showToast("Terjadi kendala saat checkout: " + err.message);
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = "<span>⚡ Bayar Sekarang (QRIS)</span>";
      }
    }
  }

  // ==========================================================================
  // MODAL QRIS & HITUNG MUNDUR 30 MENIT
  // ==========================================================================
  function openQrisModal(orderInfo) {
    const modal = document.getElementById("qris-modal");
    if (!modal) return;

    document.getElementById("qris-order-id").textContent = orderInfo.orderId;
    document.getElementById("qris-total-amount").textContent = rupiah(orderInfo.totalAmount);

    // Reset upload UI
    const uploadSection = document.getElementById("qris-upload-section");
    const successSection = document.getElementById("qris-success-section");
    const submitProofBtn = document.getElementById("btn-submit-proof");
    const fileNameEl = document.getElementById("proof-file-name");
    const fileInput = document.getElementById("proof-file-input");

    if (uploadSection) uploadSection.hidden = false;
    if (successSection) successSection.hidden = true;
    if (submitProofBtn) {
      submitProofBtn.disabled = true;
      submitProofBtn.innerHTML = "<span>Kirim Bukti Pembayaran ➔</span>";
    }
    if (fileNameEl) fileNameEl.textContent = "Pilih Foto Bukti Pembayaran";
    if (fileInput) fileInput.value = "";

    // Mulai Timer 30 Menit
    startPaymentTimer(orderInfo.expiresAt || new Date(Date.now() + 30 * 60 * 1000).toISOString());

    modal.hidden = false;
    modal.classList.add("open");
    document.body.style.overflow = "hidden";
  }

  function closeQrisModal() {
    const modal = document.getElementById("qris-modal");
    if (!modal) return;
    modal.hidden = true;
    modal.classList.remove("open");
    document.body.style.overflow = "";
    if (currentCountdownTimer) {
      clearInterval(currentCountdownTimer);
      currentCountdownTimer = null;
    }
  }

  function startPaymentTimer(expiresAtIso) {
    if (currentCountdownTimer) clearInterval(currentCountdownTimer);

    const timerEl = document.getElementById("qris-countdown-timer");
    const boxEl = document.getElementById("qris-countdown-box");
    const expiresTime = new Date(expiresAtIso).getTime();

    function update() {
      const now = Date.now();
      const diff = expiresTime - now;

      if (diff <= 0) {
        if (timerEl) timerEl.textContent = "00:00 (KADALUARSA)";
        if (boxEl) boxEl.classList.add("expired");
        clearInterval(currentCountdownTimer);
        currentCountdownTimer = null;
        showToast("Waktu pembayaran 30 menit telah berakhir.");
        return;
      }

      if (boxEl) boxEl.classList.remove("expired");
      const totalSec = Math.floor(diff / 1000);
      const minutes = Math.floor(totalSec / 60);
      const seconds = totalSec % 60;
      if (timerEl) {
        timerEl.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
      }
    }

    update();
    currentCountdownTimer = setInterval(update, 1000);
  }

  // ==========================================================================
  // UNGGAH BUKTI PEMBAYARAN
  // ==========================================================================
  async function handleProofSubmit() {
    const fileInput = document.getElementById("proof-file-input");
    const submitBtn = document.getElementById("btn-submit-proof");

    if (!fileInput || !fileInput.files || !fileInput.files[0]) {
      showToast("Silakan pilih file bukti transfer terlebih dahulu.");
      return;
    }

    if (!activeOrderForUpload) {
      showToast("Sesi pesanan tidak ditemukan.");
      return;
    }

    const file = fileInput.files[0];
    if (file.size > 3 * 1024 * 1024) {
      showToast("Ukuran file terlalu besar! Maksimal 3 MB.");
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = "<span>Mengunggah Bukti...</span>";
    }

    try {
      const res = await window.SupabaseService.uploadPaymentProof(
        activeOrderForUpload.orderId,
        activeOrderForUpload.trackingToken,
        file
      );

      if (res && res.success) {
        const uploadSec = document.getElementById("qris-upload-section");
        const successSec = document.getElementById("qris-success-section");
        if (uploadSec) uploadSec.hidden = true;
        if (successSec) successSec.hidden = false;
        const savedTokenEl = document.getElementById("qris-saved-token");
        if (savedTokenEl && activeOrderForUpload) {
          savedTokenEl.textContent = activeOrderForUpload.trackingToken;
        }
        showToast("✓ Bukti pembayaran berhasil diunggah!");
      } else {
        showToast("Gagal unggah: " + ((res && res.error) || "Terjadi kesalahan."));
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = "<span>Kirim Bukti Pembayaran ➔</span>";
        }
      }
    } catch (err) {
      console.error("Upload error:", err);
      showToast("Error saat unggah: " + err.message);
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = "<span>Kirim Bukti Pembayaran ➔</span>";
      }
    }
  }

  // ==========================================================================
  // MODAL PELACAKAN STATUS PESANAN (Tracking Token 256-bit)
  // ==========================================================================
  function openTrackingModal(prefillOrderId = "", prefillToken = "") {
    const modal = document.getElementById("tracking-modal");
    if (!modal) return;

    const orderIdInput = document.getElementById("track-order-id");
    const tokenInput = document.getElementById("track-token");

    // Cek prefill atau session
    if (prefillOrderId && prefillToken) {
      if (orderIdInput) orderIdInput.value = prefillOrderId;
      if (tokenInput) tokenInput.value = prefillToken;
    } else {
      const session = window.SupabaseService.getActiveOrderSession();
      if (session) {
        if (orderIdInput && !orderIdInput.value) orderIdInput.value = session.orderId || "";
        if (tokenInput && !tokenInput.value) tokenInput.value = session.trackingToken || "";
      }
    }

    modal.hidden = false;
    modal.classList.add("open");
    document.body.style.overflow = "hidden";

    // Jika kode & token sudah ada, langsung jalankan pencarian
    if (orderIdInput && orderIdInput.value && tokenInput && tokenInput.value) {
      doTrackOrder();
    }
  }

  function closeTrackingModal() {
    const modal = document.getElementById("tracking-modal");
    if (!modal) return;
    modal.hidden = true;
    modal.classList.remove("open");
    document.body.style.overflow = "";
  }

  async function doTrackOrder() {
    const orderId = (document.getElementById("track-order-id").value || "").trim();
    const token = (document.getElementById("track-token").value || "").trim();
    const btnTrack = document.getElementById("btn-do-track");
    const resultBox = document.getElementById("tracking-result-box");

    if (!orderId || !token) {
      showToast("Silakan masukkan Kode Pesanan dan Tracking Token Anda.");
      return;
    }

    if (btnTrack) {
      btnTrack.disabled = true;
      btnTrack.innerHTML = "<span>Mencari Data...</span>";
    }

    try {
      const res = await window.SupabaseService.getOrderTracking(orderId, token);
      if (res && res.success && res.tracking) {
        renderTrackingResult(res.tracking);
        if (resultBox) resultBox.hidden = false;
      } else {
        showToast("Pesanan tidak ditemukan atau token tidak sesuai!");
        if (resultBox) resultBox.hidden = true;
      }
    } catch (e) {
      console.error("Tracking query error:", e);
      showToast("Kendala pelacakan: " + e.message);
    } finally {
      if (btnTrack) {
        btnTrack.disabled = false;
        btnTrack.innerHTML = "<span>🔍 Lacak Pesanan</span>";
      }
    }
  }

  function renderTrackingResult(t) {
    const pill = document.getElementById("track-status-pill");
    const typeEl = document.getElementById("track-delivery-type");
    const addrRow = document.getElementById("track-address-row");
    const addrEl = document.getElementById("track-address");
    const totalEl = document.getElementById("track-total-amount");
    const itemsListEl = document.getElementById("track-items-list");
    const reviewPrompt = document.getElementById("track-review-prompt");

    // Status Map & Color
    const statusMap = {
      menunggu_pembayaran: { text: "Menunggu Pembayaran", bg: "#fef3c7", color: "#92400e", step: 1 },
      menunggu_verifikasi: { text: "Menunggu Verifikasi Admin", bg: "#e0f2fe", color: "#0369a1", step: 2 },
      diproses: { text: "Sedang Dimasak / Disiapkan", bg: "#ffedd5", color: "#ea580c", step: 3 },
      siap_diambil: { text: "Siap Diambil di Gerai", bg: "#dcfce7", color: "#166534", step: 4 },
      dalam_pengiriman: { text: "Kurir Sedang Mengantar", bg: "#ccfbf1", color: "#0f766e", step: 4 },
      selesai: { text: "Pesanan Selesai", bg: "#dcfce7", color: "#15803d", step: 5 },
      dibatalkan: { text: "Pesanan Dibatalkan", bg: "#fee2e2", color: "#dc2626", step: 0 }
    };

    const sInfo = statusMap[t.status] || { text: t.status, bg: "#e2e8f0", color: "#0f172a", step: 1 };
    if (pill) {
      pill.textContent = sInfo.text;
      pill.style.backgroundColor = sInfo.bg;
      pill.style.color = sInfo.color;
    }

    if (typeEl) {
      typeEl.textContent = t.delivery_type === "delivery" ? "🛵 Diantar Kurir (Delivery)" : "🏪 Ambil Sendiri (Pickup)";
    }

    if (addrRow && addrEl) {
      if (t.delivery_type === "delivery" && t.delivery_address) {
        addrRow.hidden = false;
        addrEl.textContent = t.delivery_address;
      } else {
        addrRow.hidden = true;
      }
    }

    if (totalEl) totalEl.textContent = rupiah(t.total_amount);

    // Render Stepper 1-6
    for (let i = 1; i <= 6; i++) {
      const stepEl = document.getElementById(`step-${i}`);
      if (!stepEl) continue;
      stepEl.classList.remove("active", "completed");
      if (sInfo.step >= i) {
        if (sInfo.step > i) {
          stepEl.classList.add("completed");
        } else {
          stepEl.classList.add("active");
        }
      }
    }

    // Render Items
    if (itemsListEl && t.items) {
      itemsListEl.innerHTML = t.items.map(item => `
        <div style="display:flex;justify-content:space-between;background:#ffffff;padding:8px 12px;border-radius:8px;border:1px solid #e2e8f0;font-size:0.85rem;">
          <span><strong>${item.product_name}</strong> × ${item.quantity}</span>
          <span style="font-weight:700;color:var(--hero-orange);">${rupiah(item.subtotal)}</span>
        </div>
      `).join("");
    }

    // Tombol ulasan jika selesai
    if (reviewPrompt) {
      reviewPrompt.hidden = (t.status !== "selesai");
    }
  }

  // ==========================================================================
  // MODAL ULASAN PELANGGAN
  // ==========================================================================
  function openReviewModal() {
    const modal = document.getElementById("review-modal");
    if (!modal) return;
    modal.hidden = false;
    modal.classList.add("open");
    document.body.style.overflow = "hidden";
  }

  function closeReviewModal() {
    const modal = document.getElementById("review-modal");
    if (!modal) return;
    modal.hidden = true;
    modal.classList.remove("open");
    document.body.style.overflow = "";
  }

  async function handleReviewSubmit() {
    const orderId = (document.getElementById("track-order-id") ? document.getElementById("track-order-id").value : "").trim();
    const token = (document.getElementById("track-token") ? document.getElementById("track-token").value : "").trim();
    const nameInput = document.getElementById("review-customer-name");
    const productSelect = document.getElementById("review-product");
    const textInput = document.getElementById("review-text");
    const submitBtn = document.getElementById("btn-submit-review");

    const name = nameInput ? nameInput.value.trim() : "";
    const productName = productSelect ? productSelect.value : "";
    const text = textInput ? textInput.value.trim() : "";
    const ratingVal = selectedRating || 5;

    // Validasi form agar tidak dapat dikirim jika data wajib belum diisi
    if (!name) {
      showToast("Mohon masukkan nama pelanggan.");
      if (nameInput) nameInput.focus();
      return;
    }
    if (name.length < 2) {
      showToast("Nama pelanggan minimal 2 karakter.");
      if (nameInput) nameInput.focus();
      return;
    }
    if (!productName) {
      showToast("Silakan pilih produk yang dibeli.");
      if (productSelect) productSelect.focus();
      return;
    }
    const allowed = ["Cilok", "Risol ayam", "Risol mayo", "Es Teh"];
    if (!allowed.includes(productName)) {
      showToast("Produk harus salah satu dari: Cilok, Risol ayam, Risol mayo, Es Teh.");
      return;
    }
    if (!text) {
      showToast("Mohon isi komentar atau pengalaman Anda.");
      if (textInput) textInput.focus();
      return;
    }
    if (text.length < 3) {
      showToast("Komentar minimal 3 karakter.");
      if (textInput) textInput.focus();
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = "<span>Mengirim Ulasan...</span>";
    }

    try {
      const res = await window.SupabaseService.submitReview({
        orderId: orderId || null,
        trackingToken: token || null,
        customerName: name,
        productName: productName,
        rating: ratingVal,
        comment: text,
        reviewText: text
      });

      if (res && res.success) {
        showToast(res.message || "Ulasan berhasil dikirim dan sedang menunggu pemeriksaan admin.");
        // Reset formulir
        if (nameInput) nameInput.value = "";
        if (productSelect) productSelect.selectedIndex = 0;
        if (textInput) textInput.value = "";
        selectedRating = 5;
        document.querySelectorAll(".star-rating-btn").forEach(b => b.classList.add("active"));
        closeReviewModal();
      } else {
        showToast("Gagal mengirim ulasan: " + ((res && res.error) || "Kendala teknis."));
      }
    } catch (e) {
      showToast("Error submit ulasan: " + e.message);
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = "<span>Kirim Ulasan</span>";
      }
    }
  }

  // ==========================================================================
  // CHECKOUT WHATSAPP (ALTERNATIF)
  // ==========================================================================
  async function checkoutWhatsApp() {
    const entries = Object.entries(cart).filter(([, qty]) => qty > 0);
    if (!entries.length) {
      showToast("Keranjang kamu masih kosong.");
      return;
    }

    const nameInput = document.getElementById("customer-name");
    const phoneInput = document.getElementById("customer-phone");
    const noteInput = document.getElementById("customer-note");
    const areaSelect = document.getElementById("shipping-area");
    const addressInput = document.getElementById("delivery-address");

    const customerName = nameInput ? nameInput.value.trim() : "";
    const customerPhone = phoneInput ? phoneInput.value.trim() : "";
    const customerNote = noteInput ? noteInput.value.trim() : "";
    const deliveryAddress = addressInput ? addressInput.value.trim() : "";
    const areaName = (areaSelect && areaSelect.selectedOptions[0]) ? areaSelect.selectedOptions[0].text : "";

    if (!customerName) {
      if (nameInput) nameInput.focus();
      showToast("Silakan isi nama pemesan terlebih dahulu.");
      return;
    }

    const orderItems = entries.map(([id, qty]) => {
      const p = PRODUCTS[id];
      return {
        id: id,
        name: p.name,
        qty: qty,
        price: p.price,
        subtotal: p.price * qty
      };
    });

    const total = totalPrice();

    // Catat pesanan di Supabase / LocalStore sebagai cadangan
    if (window.SupabaseService && typeof window.SupabaseService.createOrder === "function") {
      window.SupabaseService.createOrder({
        customerName,
        customerPhone: customerPhone || "-",
        deliveryType: selectedDeliveryType,
        shippingAreaId: selectedDeliveryType === "delivery" ? (areaSelect ? areaSelect.value : null) : null,
        deliveryAddress: selectedDeliveryType === "delivery" ? deliveryAddress : null,
        customerNote,
        items: orderItems
      }).catch(err => console.warn("Supabase createOrder notice:", err));
    }

    const orderLines = orderItems.map((item, index) => {
      return `${index + 1}. ${item.name} x${item.qty} = ${rupiah(item.subtotal)}`;
    });

    const serviceLine = selectedDeliveryType === "delivery"
      ? `*Layanan:* Diantar Kurir (GRATIS ONGKIR - Rp0)\n*Area:* ${areaName}\n*Alamat:* ${deliveryAddress || "-"}`
      : `*Layanan:* Ambil Sendiri di Gerai (Pickup - Rp0)`;

    const messageLines = [
      "Halo Jajan Yuk! 👋 Saya ingin memesan jajanan:",
      "",
      ...orderLines,
      "",
      `*Total Pesanan:* ${rupiah(total)}`,
      `*Nama Pemesan:* ${customerName}`,
      customerPhone ? `*No. HP:* ${customerPhone}` : "",
      serviceLine,
      customerNote ? `*Catatan:* ${customerNote}` : "",
      "",
      "Mohon segera konfirmasi pesanan saya. Terima kasih!"
    ].filter(Boolean);

    const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(messageLines.join("\n"))}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  }

  // ==========================================================================
  // INISIALISASI EVENT LISTENERS
  // ==========================================================================
  document.addEventListener("DOMContentLoaded", () => {
    // Muat area pengiriman aktif
    loadShippingAreas();

    // Toggle Pickup vs Delivery
    const btnPickup = document.getElementById("btn-pickup");
    const btnDelivery = document.getElementById("btn-delivery");
    if (btnPickup) btnPickup.addEventListener("click", () => setDeliveryType("pickup"));
    if (btnDelivery) btnDelivery.addEventListener("click", () => setDeliveryType("delivery"));

    // Tombol Checkout QRIS
    const btnCheckoutQris = document.getElementById("checkout-qris-button");
    if (btnCheckoutQris) {
      btnCheckoutQris.addEventListener("click", checkoutDirectQRIS);
    }

    // Modal QRIS Close Buttons
    const closeQrisBtn = document.getElementById("close-qris-modal");
    if (closeQrisBtn) closeQrisBtn.addEventListener("click", closeQrisModal);

    const btnCloseQrisSuccess = document.getElementById("btn-close-qris-success");
    if (btnCloseQrisSuccess) {
      btnCloseQrisSuccess.addEventListener("click", closeQrisModal);
    }

    // Modal File Input Change
    const fileInput = document.getElementById("proof-file-input");
    const fileNameEl = document.getElementById("proof-file-name");
    const submitProofBtn = document.getElementById("btn-submit-proof");
    if (fileInput) {
      fileInput.addEventListener("change", (e) => {
        if (e.target.files && e.target.files[0]) {
          const file = e.target.files[0];
          if (fileNameEl) fileNameEl.textContent = `✓ ${file.name} (${(file.size / 1024).toFixed(1)} KB)`;
          if (submitProofBtn) submitProofBtn.disabled = false;
        }
      });
    }

    // Submit Proof Button
    if (submitProofBtn) {
      submitProofBtn.addEventListener("click", handleProofSubmit);
    }

    // Go to tracking from QRIS modal
    const btnGotoTracking = document.getElementById("btn-goto-tracking");
    if (btnGotoTracking) {
      btnGotoTracking.addEventListener("click", () => {
        closeQrisModal();
        if (activeOrderForUpload) {
          openTrackingModal(activeOrderForUpload.orderId, activeOrderForUpload.trackingToken);
        } else {
          openTrackingModal();
        }
      });
    }

    // Open Tracking Modal Nav Buttons
    const openTrackBtn = document.getElementById("open-tracking-btn");
    const openTrackMobileBtn = document.getElementById("open-tracking-mobile-btn");
    if (openTrackBtn) openTrackBtn.addEventListener("click", () => openTrackingModal());
    if (openTrackMobileBtn) openTrackMobileBtn.addEventListener("click", () => openTrackingModal());

    // Close Tracking Modal
    const closeTrackingBtn = document.getElementById("close-tracking-modal");
    if (closeTrackingBtn) closeTrackingBtn.addEventListener("click", closeTrackingModal);

    // Do Track Search
    const btnDoTrack = document.getElementById("btn-do-track");
    if (btnDoTrack) btnDoTrack.addEventListener("click", doTrackOrder);

    // Direct Review Modal Open Button
    const btnOpenReviewModalEl = document.getElementById("btn-open-review-modal");
    if (btnOpenReviewModalEl) {
      btnOpenReviewModalEl.addEventListener("click", () => {
        openReviewModal();
      });
    }

    // Review Modal Open from Tracking
    const btnOpenReviewForm = document.getElementById("btn-open-review-form");
    if (btnOpenReviewForm) {
      btnOpenReviewForm.addEventListener("click", () => {
        closeTrackingModal();
        openReviewModal();
      });
    }

    // Close Review Modal
    const closeReviewBtn = document.getElementById("close-review-modal");
    if (closeReviewBtn) closeReviewBtn.addEventListener("click", closeReviewModal);

    const reviewModalEl = document.getElementById("review-modal");
    if (reviewModalEl) {
      reviewModalEl.addEventListener("click", (e) => {
        if (e.target === reviewModalEl) closeReviewModal();
      });
    }

    // Star Rating Click
    const starButtons = document.querySelectorAll(".star-rating-btn");
    starButtons.forEach(btn => {
      btn.addEventListener("click", () => {
        selectedRating = parseInt(btn.dataset.rating, 10) || 5;
        starButtons.forEach(b => {
          const r = parseInt(b.dataset.rating, 10);
          if (r <= selectedRating) {
            b.classList.add("active");
          } else {
            b.classList.remove("active");
          }
        });
      });
    });

    // Submit Review Button
    const btnSubmitReview = document.getElementById("btn-submit-review");
    if (btnSubmitReview) btnSubmitReview.addEventListener("click", handleReviewSubmit);
  });

  // Pasang fungsi ke window global
  if (typeof window !== "undefined") {
    window.PRODUCTS = PRODUCTS;
    window.cart = cart;
    window.rupiah = rupiah;
    window.showToast = showToast;
    window.itemCount = itemCount;
    window.totalPrice = totalPrice;
    window.renderCart = renderCart;
    window.addToCart = addToCart;
    window.updateCartQty = updateCartQty;
    window.openCart = openCart;
    window.closeCart = closeCart;
    window.openQrisModal = openQrisModal;
    window.closeQrisModal = closeQrisModal;
    window.checkoutWhatsApp = checkoutWhatsApp;
    window.checkoutDirectQRIS = checkoutDirectQRIS;
    window.openTrackingModal = openTrackingModal;
    window.closeTrackingModal = closeTrackingModal;
    window.openReviewModal = openReviewModal;
    window.closeReviewModal = closeReviewModal;
  }

})(typeof window !== "undefined" ? window : globalThis);
