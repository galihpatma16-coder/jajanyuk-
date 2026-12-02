/**
 * ============================================================================
 * JAJAN YUK! - MAIN CONTROLLER & UI INTERACTIONS (main.js)
 * ============================================================================
 * File ini mengatur:
 * 1. Pendaftaran seluruh Event Listener UI (Tombol, Modal, Filter, Pencarian)
 * 2. Filter kategori jajanan & pencarian menu real-time
 * 3. Menu drawer responsif untuk tampilan mobile (HP)
 * 4. Efek animasi scroll reveal saat pengguna menggulir halaman
 * 5. Inisialisasi awal aplikasi
 * ============================================================================
 */

document.addEventListener("DOMContentLoaded", () => {
  // Filter menu aktif saat ini ('semua', 'jajanan', 'minuman')
  let activeFilter = "semua";

  const searchInput      = document.getElementById("search-input");
  const noResults        = document.getElementById("no-results");
  const mobileMenuToggle = document.getElementById("mobile-menu-toggle");
  const mobileNav        = document.getElementById("mobile-nav");
  const cartItems        = document.getElementById("cart-items");
  const cartOverlay      = document.getElementById("cart-overlay");
  const openCartBtn      = document.getElementById("open-cart");
  const openCartMobileBtn= document.getElementById("open-cart-mobile");
  const closeCartBtn     = document.getElementById("close-cart");
  const closeBackdrop    = document.getElementById("close-cart-backdrop");
  const checkoutBtn      = document.getElementById("checkout-button");

  /* ==========================================================================
     1. FILTER KATEGORI & PENCARIAN MENU
     ========================================================================== */
  function applyFilters() {
    const search = searchInput ? searchInput.value.trim().toLowerCase() : "";
    let visibleCount = 0;

    document.querySelectorAll(".product-card").forEach((card) => {
      const categoryMatch = activeFilter === "semua" || card.dataset.category === activeFilter;
      const nameMatch = card.dataset.name.toLowerCase().includes(search);
      const show = categoryMatch && nameMatch;

      card.hidden = !show;
      if (show) visibleCount++;
    });

    if (noResults) {
      noResults.hidden = visibleCount !== 0;
    }
  }

  // Tombol Filter Kategori (Semua, Jajanan, Minuman)
  document.querySelectorAll(".filter-btn").forEach((button) => {
    button.addEventListener("click", () => {
      const currentActive = document.querySelector(".filter-btn.active");
      if (currentActive) currentActive.classList.remove("active");
      button.classList.add("active");
      activeFilter = button.dataset.filter;
      applyFilters();
    });
  });

  // Kotak Pencarian Menu Real-time
  if (searchInput) {
    searchInput.addEventListener("input", applyFilters);
  }


  /* ==========================================================================
     2. EVENT LISTENER KERANJANG & CHECKOUT
     ========================================================================== */
  // Tombol "+ Tambah" di setiap kartu produk
  document.querySelectorAll(".add-btn").forEach((button) => {
    button.addEventListener("click", () => {
      if (typeof window.addToCart === "function") {
        window.addToCart(button.dataset.id);
      }
    });
  });

  // Tombol Buka Keranjang (Desktop)
  if (openCartBtn) {
    openCartBtn.addEventListener("click", () => {
      if (typeof window.openCart === "function") window.openCart();
    });
  }

  // Tombol Buka Keranjang (Mobile Header Kanan)
  const openCartMobileHeaderBtn = document.getElementById("open-cart-mobile-header");
  if (openCartMobileHeaderBtn) {
    openCartMobileHeaderBtn.addEventListener("click", () => {
      if (mobileNav) mobileNav.classList.remove("open");
      if (typeof window.openCart === "function") window.openCart();
    });
  }

  // Tombol Buka Keranjang (Mobile Drawer)
  if (openCartMobileBtn) {
    openCartMobileBtn.addEventListener("click", () => {
      if (mobileNav) mobileNav.classList.remove("open");
      if (typeof window.openCart === "function") window.openCart();
    });
  }

  // Tombol Tutup Keranjang (Icon X & Area Backdrop Gelap)
  if (closeCartBtn) {
    closeCartBtn.addEventListener("click", () => {
      if (typeof window.closeCart === "function") window.closeCart();
    });
  }

  if (closeBackdrop) {
    closeBackdrop.addEventListener("click", () => {
      if (typeof window.closeCart === "function") window.closeCart();
    });
  }

  // Menutup keranjang dengan tombol Escape keyboard
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && cartOverlay && !cartOverlay.hidden) {
      if (typeof window.closeCart === "function") window.closeCart();
    }
  });

  // Kontrol Kuantitas di dalam Keranjang (+ dan -)
  if (cartItems) {
    cartItems.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-action]");
      if (!button) return;
      const { id, action } = button.dataset;
      if (typeof window.updateCartQty === "function") {
        window.updateCartQty(id, action);
      }
    });
  }

  // Tombol Checkout WhatsApp
  if (checkoutBtn) {
    checkoutBtn.addEventListener("click", () => {
      if (typeof window.checkoutWhatsApp === "function") {
        window.checkoutWhatsApp();
      }
    });
  }


  /* ==========================================================================
     3. MENU DRAWER MOBILE (RESPONSIF HP)
     ========================================================================== */
  if (mobileMenuToggle && mobileNav) {
    mobileMenuToggle.addEventListener("click", () => {
      mobileNav.classList.toggle("open");
    });

    mobileNav.querySelectorAll(".mobile-nav-link").forEach((link) => {
      link.addEventListener("click", () => {
        mobileNav.classList.remove("open");
      });
    });
  }


  /* ==========================================================================
     4. ANIMASI SCROLL REVEAL
     ========================================================================== */
  const revealElements = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });

    revealElements.forEach((el, index) => {
      if (el.classList.contains("product-card")) {
        el.style.transitionDelay = `${(index % 4) * 80}ms`;
      }
      revealObserver.observe(el);
    });
  } else {
    revealElements.forEach((el) => el.classList.add("visible"));
  }


  /* ==========================================================================
     5. INISIALISASI AWAL
     ========================================================================== */
  // Update tahun hak cipta di footer
  const yearEl = document.getElementById("year");
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }

  // Render awal keranjang belanja
  if (typeof window.renderCart === "function") {
    window.renderCart();
  }

  // Helper sanitasi teks untuk keamanan tampilan
  function escapeHtml(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  // Muat ulasan pelanggan yang telah disetujui admin
  async function loadApprovedReviews() {
    const area = document.getElementById("reviews-display-area");
    if (!area || !window.SupabaseService) return;
    try {
      const reviews = await window.SupabaseService.getApprovedReviews();
      if (reviews && reviews.length > 0) {
        area.className = "reviews-card-list";
        area.innerHTML = reviews.map(r => {
          const ratingNum = Math.max(1, Math.min(5, parseInt(r.rating, 10) || 5));
          const stars = '★'.repeat(ratingNum);
          const safeName = escapeHtml(r.customer_name || "Pelanggan Jajan Yuk");
          const safeProduct = escapeHtml(r.product_name || "Cilok");
          const safeComment = escapeHtml(r.comment || r.review_text || "");
          const initial = safeName.trim().charAt(0).toUpperCase() || "J";

          return `
            <div class="review-item-card">
              <div class="review-item-header">
                <div class="review-customer-info">
                  <div class="review-customer-avatar">${initial}</div>
                  <div>
                    <strong class="review-customer-name">${safeName}</strong>
                    <span class="review-product-badge">🍢 ${safeProduct}</span>
                  </div>
                </div>
                <div class="review-stars" aria-label="${ratingNum} dari 5 bintang">${stars}</div>
              </div>
              <p class="review-item-comment">"${safeComment}"</p>
            </div>
          `;
        }).join("");
      } else {
        area.className = "reviews-card-empty";
        area.innerHTML = `
          <div class="review-badge-icon">⭐</div>
          <strong>Ulasan Asli Segera Hadir di Sini</strong>
          <small>Kami hanya menampilkan testimoni nyata dari pelanggan setia Jajan Yuk!</small>
        `;
      }
    } catch (e) {
      console.warn("Notice: approved reviews:", e);
    }
  }

  window.loadApprovedReviews = loadApprovedReviews;
  loadApprovedReviews();

  // Update statistik social proof jika data aktual dari inventaris/pesanan tersedia
  function updateSocialProofStats() {
    try {
      // 1. Pilihan Menu: Sinkronkan dengan jumlah produk aktif resmi
      const menuEl = document.getElementById("stat-menu-count");
      if (menuEl && window.OFFICIAL_PRODUCTS && Array.isArray(window.OFFICIAL_PRODUCTS)) {
        menuEl.textContent = window.OFFICIAL_PRODUCTS.length;
      }

      // 2. Jajanan Terjual & Pelanggan: Cek dari order tersimpan
      if (typeof localStorage !== "undefined") {
        const rawOrders = localStorage.getItem("jajan_orders");
        if (rawOrders) {
          const orders = JSON.parse(rawOrders);
          if (Array.isArray(orders) && orders.length > 0) {
            let totalSold = 0;
            const uniqueCust = new Set();
            orders.forEach(o => {
              if (["diproses", "siap_diambil", "dalam_pengiriman", "selesai"].includes(o.status)) {
                if (o.customer_name) uniqueCust.add(o.customer_name.trim().toLowerCase());
                if (Array.isArray(o.items)) {
                  o.items.forEach(it => {
                    totalSold += (it.quantity || it.qty || 1);
                  });
                }
              }
            });
            if (totalSold > 1200) {
              const soldEl = document.getElementById("stat-sold-count");
              if (soldEl) soldEl.textContent = totalSold.toLocaleString("id-ID") + "+";
            }
            if (uniqueCust.size > 350) {
              const custEl = document.getElementById("stat-customer-count");
              if (custEl) custEl.textContent = uniqueCust.size.toLocaleString("id-ID") + "+";
            }
          }
        }
      }
    } catch (e) {
      console.warn("Notice: social proof stats init:", e);
    }
  }

  updateSocialProofStats();

  /* ==========================================================================
     6. KARUSEL TIM & MODAL LIGHTBOX FOTO JAJAN YUK!
     - 5 kartu tampak di desktop, 3 di tablet, 1-2 di mobile
     - Kartu tengah membesar 5-10% (.is-center)
     - Navigasi tombol kiri/kanan, indikator dots, dan gesture drag/swipe
     - Modal Lightbox foto anggota lengkap dengan nama, jabatan, prev/next, & Escape key
     ========================================================================== */
  function initTeamCarousel() {
    const track = document.getElementById("team-carousel-track");
    const viewport = document.getElementById("team-carousel-viewport");
    const prevBtn = document.getElementById("team-prev-btn");
    const nextBtn = document.getElementById("team-next-btn");
    const dotsContainer = document.getElementById("team-carousel-dots");

    // Modal elements
    const modal = document.getElementById("team-lightbox-modal");
    const modalOverlay = document.getElementById("team-lightbox-overlay");
    const modalClose = document.getElementById("team-lightbox-close");
    const modalPrev = document.getElementById("team-modal-prev");
    const modalNext = document.getElementById("team-modal-next");
    const modalImg = document.getElementById("team-modal-img");
    const modalName = document.getElementById("team-modal-name");
    const modalRole = document.getElementById("team-modal-role");
    const modalDivision = document.getElementById("team-modal-division");
    const modalCounter = document.getElementById("team-modal-counter");

    if (!track || !viewport) return;

    const cards = Array.from(track.querySelectorAll(".team-card"));
    const totalCards = cards.length;
    if (totalCards === 0) return;

    // Data anggota untuk modal
    const membersData = cards.map((c, i) => ({
      index: i,
      name: c.getAttribute("data-name") || "ANGGOTA TIM",
      role: c.getAttribute("data-role") || "Divisi Tim",
      division: c.getAttribute("data-badge") || "Jajan Yuk! Team",
      img: c.getAttribute("data-img") || "assets/images/logo.png"
    }));

    // Generate indicator dots jika belum ada
    if (dotsContainer && dotsContainer.children.length === 0) {
      dotsContainer.innerHTML = "";
      for (let i = 0; i < totalCards; i++) {
        const dot = document.createElement("button");
        dot.className = "team-dot" + (i === 0 ? " active" : "");
        dot.type = "button";
        dot.setAttribute("aria-label", "Lihat anggota tim " + (i + 1));
        dot.setAttribute("data-index", i);
        dot.addEventListener("click", () => {
          goToIndex(i);
        });
        dotsContainer.appendChild(dot);
      }
    }

    let currentIndex = 3; // Default fokus di tengah (kartu ke-4: Galih Patma) pada desktop
    let currentLightboxIndex = 0;

    function getVisibleCount() {
      const w = window.innerWidth;
      if (w >= 1024) return 5;
      if (w >= 641) return 3;
      return 1;
    }

    function updateCarousel() {
      const visibleCount = getVisibleCount();
      const maxSlide = Math.max(0, totalCards - visibleCount);

      // Hitung offset geser berdasarkan currentIndex agar kartu berada di posisi tengah kelompok tampak
      let slideOffset = 0;
      if (visibleCount === 5) {
        if (currentIndex <= 2) slideOffset = 0;
        else if (currentIndex >= totalCards - 3) slideOffset = maxSlide;
        else slideOffset = currentIndex - 2;
      } else if (visibleCount === 3) {
        if (currentIndex <= 1) slideOffset = 0;
        else if (currentIndex >= totalCards - 2) slideOffset = maxSlide;
        else slideOffset = currentIndex - 1;
      } else {
        slideOffset = Math.min(maxSlide, currentIndex);
      }

      // Hitung pergeseran pixel
      const firstCard = cards[0];
      const cardRect = firstCard ? firstCard.getBoundingClientRect() : { width: 220 };
      const cardWidth = cardRect.width || 220;
      
      const computedTrack = window.getComputedStyle ? window.getComputedStyle(track) : null;
      const gapVal = computedTrack ? (parseFloat(computedTrack.gap) || (window.innerWidth <= 640 ? 12 : 16)) : 16;

      const translateX = -(slideOffset * (cardWidth + gapVal));
      track.style.transform = "translateX(" + translateX + "px)";

      // Tentukan kartu mana yang menjadi fokus utama (.is-center: membesar 5-10%)
      cards.forEach((card, idx) => {
        if (idx === currentIndex) {
          card.classList.add("is-center");
        } else {
          card.classList.remove("is-center");
        }
      });

      // Update active dot
      if (dotsContainer) {
        const dots = dotsContainer.querySelectorAll(".team-dot");
        dots.forEach((dot, idx) => {
          if (idx === currentIndex) {
            dot.classList.add("active");
          } else {
            dot.classList.remove("active");
          }
        });
      }
    }

    function goToIndex(idx) {
      if (idx < 0) idx = totalCards - 1;
      if (idx >= totalCards) idx = 0;
      currentIndex = idx;
      updateCarousel();
    }

    // Tombol Navigasi Karusel
    if (prevBtn) {
      prevBtn.addEventListener("click", () => {
        goToIndex(currentIndex - 1);
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        goToIndex(currentIndex + 1);
      });
    }

    // Klik kartu untuk memfokuskan atau membuka modal
    cards.forEach((card, idx) => {
      const photoWrap = card.querySelector(".team-card-photo-wrap");
      if (photoWrap) {
        photoWrap.addEventListener("click", (e) => {
          e.stopPropagation();
          openLightbox(idx);
        });
        photoWrap.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openLightbox(idx);
          }
        });
      }

      card.addEventListener("click", () => {
        goToIndex(idx);
      });
    });

    // Gesture Swipe (Touch di Mobile) & Drag (Mouse di Desktop)
    let startX = 0;
    let currentX = 0;
    let isDragging = false;
    let isTouch = false;

    viewport.addEventListener("touchstart", (e) => {
      if (e.touches && e.touches.length === 1) {
        startX = e.touches[0].clientX;
        currentX = startX;
        isDragging = true;
        isTouch = true;
      }
    }, { passive: true });

    viewport.addEventListener("touchmove", (e) => {
      if (isDragging && e.touches && e.touches.length === 1) {
        currentX = e.touches[0].clientX;
      }
    }, { passive: true });

    viewport.addEventListener("touchend", () => {
      if (!isDragging) return;
      isDragging = false;
      const diff = currentX - startX;
      if (Math.abs(diff) > 35) {
        if (diff > 0) goToIndex(currentIndex - 1);
        else goToIndex(currentIndex + 1);
      }
    });

    viewport.addEventListener("mousedown", (e) => {
      startX = e.clientX;
      currentX = startX;
      isDragging = true;
      isTouch = false;
      viewport.style.cursor = "grabbing";
    });

    window.addEventListener("mouseup", (e) => {
      if (!isDragging || isTouch) return;
      isDragging = false;
      viewport.style.cursor = "default";
      const diff = e.clientX - startX;
      if (Math.abs(diff) > 40) {
        if (diff > 0) goToIndex(currentIndex - 1);
        else goToIndex(currentIndex + 1);
      }
    });

    viewport.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goToIndex(currentIndex - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goToIndex(currentIndex + 1);
      }
    });

    // =========================================================================
    // MODAL LIGHTBOX FOTO
    // =========================================================================
    function openLightbox(idx) {
      if (idx < 0) idx = totalCards - 1;
      if (idx >= totalCards) idx = 0;
      currentLightboxIndex = idx;
      const m = membersData[idx];
      if (!m) return;

      if (modalImg) {
        modalImg.src = m.img;
        modalImg.alt = "Foto " + m.name + " - " + m.role;
      }
      if (modalName) modalName.textContent = m.name;
      if (modalRole) modalRole.textContent = m.role;
      if (modalDivision) modalDivision.textContent = m.division;
      if (modalCounter) modalCounter.textContent = (idx + 1) + " dari " + totalCards + " Anggota Tim";

      if (modal) {
        modal.classList.add("is-open");
        modal.setAttribute("aria-hidden", "false");
        document.body.style.overflow = "hidden";
      }
    }

    function closeLightbox() {
      if (modal) {
        modal.classList.remove("is-open");
        modal.setAttribute("aria-hidden", "true");
        document.body.style.overflow = "";
      }
    }

    if (modalClose) modalClose.addEventListener("click", closeLightbox);
    if (modalOverlay) modalOverlay.addEventListener("click", closeLightbox);

    if (modalPrev) {
      modalPrev.addEventListener("click", (e) => {
        e.stopPropagation();
        openLightbox(currentLightboxIndex - 1);
      });
    }

    if (modalNext) {
      modalNext.addEventListener("click", (e) => {
        e.stopPropagation();
        openLightbox(currentLightboxIndex + 1);
      });
    }

    // Dukung tombol Escape dan panah untuk navigasi modal
    window.addEventListener("keydown", (e) => {
      if (modal && modal.classList.contains("is-open")) {
        if (e.key === "Escape") {
          closeLightbox();
        } else if (e.key === "ArrowLeft") {
          openLightbox(currentLightboxIndex - 1);
        } else if (e.key === "ArrowRight") {
          openLightbox(currentLightboxIndex + 1);
        }
      }
    });

    // Responsif resize
    let resizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        updateCarousel();
      }, 100);
    });

    // Inisialisasi posisi awal
    setTimeout(() => {
      updateCarousel();
    }, 50);
  }

  initTeamCarousel();
});
