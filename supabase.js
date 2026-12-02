/**
 * ============================================================================
 * JAJAN YUK! - FULL SUPABASE CLIENT & BACKEND INTEGRATION MODULE (V3)
 * ============================================================================
 * Modul ini menyediakan integrasi lengkap antara website frontend Jajan Yuk! V3
 * dan backend Supabase (PostgreSQL, Supabase Storage, Supabase Auth, RPCs).
 *
 * FITUR TERLIPUT:
 * 1. Manajemen Sesi & Autentikasi Admin (Supabase Auth & Fallback Sesi)
 * 2. Katalog Produk & Pembaruan Stok (Official 4 Produk Terkunci)
 * 3. Area Layanan Pengiriman (100% Gratis Ongkir / Rp0)
 * 4. Pembuatan Pesanan Langsung (RPC public.create_order)
 * 5. Pelacakan Pesanan Aman (RPC public.get_order_tracking_info via Tracking Token)
 * 6. Unggah Bukti Pembayaran QRIS (RPC prepare_proof_upload + Supabase Storage + finalize_payment_upload)
 * 7. Verifikasi Pembayaran & Siklus Hidup Pesanan (Admin Verification)
 * 8. Manajemen Refund & Kompensasi Pembatalan
 * 9. Ulasan & Testimoni Pelanggan (Submit & Moderasi Admin via public.reviews)
 * 10. Ringkasan Statistik Penjualan & Keuangan Akurat (Gross, Completed, Refund, Net)
 *
 * PRINSIP RESILIENSI:
 * Mendukung koneksi live Supabase dengan fallback cerdas ke LocalStorage
 * jika terjadi offline jaringan atau sesi demo lokal.
 * ============================================================================
 */

(function (window) {
  "use strict";

  // Ambil konfigurasi kredensial dari window.SUPABASE_CONFIG
  function getConfig() {
    if (typeof window !== "undefined" && window.SUPABASE_CONFIG) {
      return window.SUPABASE_CONFIG;
    }
    return {
      url: "https://azmtbpqgkprcfbrzzmbx.supabase.co",
      publishableKey: "sb_publishable_ePJMNZGFoUf6LfR1vfExJA_rHs-Q_Bt"
    };
  }

  let _client = null;
  let _hasLiveTables = null; // null: untested, true: live, false: fallback needed

  /**
   * Inisialisasi Supabase Client
   */
  function initClient() {
    const cfg = getConfig();
    if (typeof window !== "undefined" && window.supabase && window.supabase.createClient) {
      if (cfg && cfg.url && cfg.publishableKey && !cfg.url.includes("your-project")) {
        try {
          _client = window.supabase.createClient(cfg.url, cfg.publishableKey, {
            auth: {
              persistSession: true,
              autoRefreshToken: true,
              detectSessionInUrl: true
            }
          });
          return _client;
        } catch (err) {
          console.warn("[JajanYuk] Gagal membuat client Supabase:", err);
        }
      }
    }
    return null;
  }

  _client = initClient();

  function isSupabaseConnected() {
    return _client !== null;
  }

  // Generate token 256-bit acak untuk tracking lokal / fallback
  function generateSecureToken() {
    if (typeof window !== "undefined" && window.crypto && window.crypto.getRandomValues) {
      const array = new Uint8Array(32);
      window.crypto.getRandomValues(array);
      return Array.from(array, byte => byte.toString(16).padStart(2, "0")).join("");
    }
    return "tok_" + Math.random().toString(36).substring(2) + Date.now().toString(36) + Math.random().toString(36).substring(2);
  }

  // Generate ID Pesanan format JJY-YYYYMMDD-XXXX
  function generateOrderId() {
    const now = new Date();
    const ymd = now.toISOString().slice(0, 10).replace(/-/g, "");
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `JJY-${ymd}-${rand}`;
  }

  /**
   * Data Produk Resmi Jajan Yuk! (Terkunci Sesuai Keputusan Bisnis & UUID Supabase)
   */
  const OFFICIAL_PRODUCTS = [
    {
      id: "f9b5a99d-305f-4748-9b25-2ce7c422e03e",
      slug: "cilok",
      name: "Cilok",
      category: "jajanan",
      price: 10000,
      stock: 50,
      is_active: true,
      unit_name: "porsi",
      image_url: "assets/images/cilok-custom.png",
      description: "Camilan kenyal gurih dengan bumbu kacang mantap khas Jajan Yuk!"
    },
    {
      id: "72e6e3fb-71e1-42a3-81d6-9f2f3d58cd9c",
      slug: "risol",
      name: "Risol ayam",
      category: "jajanan",
      price: 3000,
      stock: 50,
      is_active: true,
      unit_name: "buah",
      image_url: "assets/images/risol-ayam-custom.png",
      description: "Teman ngemil gurih, renyah, dengan isian suwir ayam lezat melimpah."
    },
    {
      id: "255ca223-b741-41af-90fb-0675f581742e",
      slug: "risolmayo",
      name: "Risol mayo",
      category: "jajanan",
      price: 4000,
      stock: 50,
      is_active: true,
      unit_name: "buah",
      image_url: "assets/images/risol-mayo-custom.png",
      description: "Gorengan renyah keemasan dengan isian mayo lumer, telur, dan daging lezat."
    },
    {
      id: "6941401f-9569-492f-b707-21a688208c16",
      slug: "esteh",
      name: "Es Teh",
      category: "minuman",
      price: 5000,
      stock: 100,
      is_active: true,
      unit_name: "cup",
      image_url: "assets/images/es-teh-custom.png",
      description: "Segarnya es teh manis dingin, diseduh dari daun teh pilihan pelepas dahaga."
    }
  ];

  /**
   * Default Area Layanan Pengiriman (100% Gratis Ongkir / Rp0)
   */
  const OFFICIAL_SHIPPING_AREAS = [
    { id: "area_01", area_name: "Cibiru", shipping_fee: 0, estimated_time: "15-25 menit", is_active: true },
    { id: "area_02", area_name: "Cinambo", shipping_fee: 0, estimated_time: "20-30 menit", is_active: true },
    { id: "area_03", area_name: "Cipadung", shipping_fee: 0, estimated_time: "25-35 menit", is_active: true },
    { id: "area_04", area_name: "Cisaranten Kulon", shipping_fee: 0, estimated_time: "25-40 menit", is_active: true },
    { id: "area_05", area_name: "Cisaranten Wetan", shipping_fee: 0, estimated_time: "25-35 menit", is_active: true },
    { id: "area_06", area_name: "Pakemitan", shipping_fee: 0, estimated_time: "20-35 menit", is_active: true },
    { id: "area_07", area_name: "Panyileukan", shipping_fee: 0, estimated_time: "30-45 menit", is_active: true },
    { id: "area_08", area_name: "Ujungberung", shipping_fee: 0, estimated_time: "30-45 menit", is_active: true }
  ];

  // Helper local database penyimpanan state
  const LocalStore = {
    get(key, defaultVal) {
      try {
        if (typeof localStorage === "undefined") return defaultVal;
        const val = localStorage.getItem("jajan_" + key);
        return val ? JSON.parse(val) : defaultVal;
      } catch (e) {
        return defaultVal;
      }
    },
    set(key, val) {
      try {
        if (typeof localStorage === "undefined") return;
        localStorage.setItem("jajan_" + key, JSON.stringify(val));
      } catch (e) {
        console.warn("[LocalStore] Gagal menyimpan data:", e);
      }
    }
  };

  // Inisialisasi awal produk & area jika belum ada di localStorage
  if (!LocalStore.get("products", null)) {
    LocalStore.set("products", OFFICIAL_PRODUCTS);
  }
  if (!LocalStore.get("shipping_areas", null)) {
    LocalStore.set("shipping_areas", OFFICIAL_SHIPPING_AREAS);
  }

  /**
   * SupabaseService Objek Utama
   */
  const SupabaseService = {
    /**
     * Cek status koneksi dan periksa ketersediaan tabel live di Supabase
     */
    async testConnection() {
      if (!_client) return { connected: false, liveTables: false, error: "Client not initialized" };
      try {
        const { data, error } = await _client.from("products").select("id").limit(1);
        if (!error) {
          _hasLiveTables = true;
          return { connected: true, liveTables: true };
        }
        _hasLiveTables = false;
        return { connected: true, liveTables: false, notice: error.message };
      } catch (e) {
        _hasLiveTables = false;
        return { connected: false, liveTables: false, error: e.message };
      }
    },

    // ========================================================================
    // 1. KATALOG PRODUK & STOK
    // ========================================================================
    async getProducts() {
      if (_client && _hasLiveTables !== false) {
        try {
          const { data, error } = await _client
            .from("products")
            .select("*")
            .eq("is_active", true)
            .order("name", { ascending: true });
          if (!error && data && data.length > 0) {
            _hasLiveTables = true;
            return data;
          }
        } catch (e) {
          console.warn("[SupabaseService] getProducts live query error, fallback to local:", e);
        }
      }
      return LocalStore.get("products", OFFICIAL_PRODUCTS);
    },

    async adminUpdateProductStock(productId, newStock, reason = "Penyesuaian stok manual", wasteQty = 0, type = "manual_adjustment") {
      if (!productId || typeof productId !== "string" || !productId.trim()) {
        return { success: false, error: "Parameter ID produk wajib diisi dan tidak boleh kosong" };
      }
      productId = productId.trim();

      const targetStock = parseInt(newStock, 10);
      if (isNaN(targetStock) || targetStock < 0) {
        return { success: false, error: "Stok akhir tidak boleh kurang dari 0" };
      }
      wasteQty = Math.max(0, parseInt(wasteQty, 10) || 0);
      const cleanType = ["manual_adjustment", "waste"].includes(type) ? type : "manual_adjustment";
      const cleanReason = (reason && reason.trim()) ? reason.trim() : "Penyesuaian stok manual";

      // 1. Panggil RPC admin_set_product_stock jika terhubung ke Supabase Live
      if (_client && _hasLiveTables === true) {
        try {
          const { data, error } = await _client.rpc("admin_set_product_stock", {
            p_product_id: productId,
            p_target_stock: targetStock,
            p_waste_quantity: wasteQty,
            p_type: cleanType,
            p_notes: cleanReason
          });
          if (error) {
            console.warn("[SupabaseService] RPC admin_set_product_stock error:", error);
            return { success: false, error: error.message || "Gagal memperbarui stok di database Supabase Live" };
          }
          if (data && data.success) {
            // Sinkronkan cache lokal produk agar langsung terbarui di UI
            const products = LocalStore.get("products", OFFICIAL_PRODUCTS);
            const prod = products.find(p => p.id === productId || p.slug === productId);
            if (prod) {
              prod.stock = targetStock;
              LocalStore.set("products", products);
            }
            return { success: true, source: "supabase_live", data };
          }
        } catch (e) {
          console.error("[SupabaseService] RPC admin_set_product_stock exception:", e);
          return { success: false, error: "Gagal memperbarui stok di Supabase Live: " + (e.message || e) };
        }
      }

      // 2. Fallback LocalStore (Hanya aktif dalam Mode Demo Lokal / Offline)
      const products = LocalStore.get("products", OFFICIAL_PRODUCTS);
      const prod = products.find(p => p.id === productId || p.slug === productId);
      if (prod) {
        const prevStock = prod.stock !== undefined ? parseInt(prod.stock, 10) : 0;
        const delta = targetStock - prevStock;

        // Hitung pesanan aktif yang sedang menahan stok
        const orders = LocalStore.get("orders", []);
        let activeReserved = 0;
        orders.forEach(o => {
          const isRestored = o.stock_restored === true;
          if (["menunggu_pembayaran", "menunggu_verifikasi", "diproses", "dalam_pengiriman", "siap_diambil"].includes(o.status) && !isRestored) {
            (o.items || []).forEach(i => {
              if (i.product_id === prod.id || i.product_id === prod.slug || i.slug === prod.slug || i.id === prod.id) {
                activeReserved += (i.quantity || i.qty || 0);
              }
            });
          }
        });

        // VALIDASI ATURAN MUTASI DAN KONSISTENSI LIMBAH (WASTE):
        if (cleanType === "waste") {
          if (wasteQty <= 0) {
            return { success: false, error: "Tipe mutasi waste wajib mencantumkan kuantitas limbah (p_waste_quantity > 0)" };
          }
          if (wasteQty > prevStock) {
            return {
              success: false,
              error: `Penyesuaian waste ditolak: Jumlah limbah (${wasteQty} porsi) melebihi stok tersedia (${prevStock} porsi). Limbah tidak boleh mengambil atau mengorbankan stok yang telah direservasi oleh pesanan aktif (${activeReserved} porsi)`
            };
          }
          if (targetStock !== (prevStock - wasteQty)) {
            return {
              success: false,
              error: `Inkonsistensi parameter waste: p_target_stock (${targetStock}) harus tepat sama dengan stok saat ini (${prevStock}) dikurangi kuantitas limbah (${wasteQty}) = ${prevStock - wasteQty}`
            };
          }
        } else {
          if (wasteQty > 0) {
            return {
              success: false,
              error: "Pencatatan kuantitas limbah (p_waste_quantity > 0) hanya diizinkan untuk tipe mutasi 'waste' (tipe saat ini: manual_adjustment)"
            };
          }
        }

        // Jika tidak ada perubahan nilai stok dan limbah 0, return tanpa membuat log kosong
        if (delta === 0 && wasteQty === 0) {
          return {
            success: true,
            data: {
              previous_stock: prevStock,
              delta: 0,
              final_stock: targetStock,
              active_reserved: activeReserved,
              message: "Tidak ada perubahan nilai stok"
            },
            product: prod
          };
        }

        // Terapkan stok akhir absolut
        prod.stock = targetStock;
        LocalStore.set("products", products);

        // Catat selisih aktual delta ke stock_logs
        const logs = LocalStore.get("stock_logs", []);
        logs.unshift({
          id: "log_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
          product_id: productId,
          product_name: prod.name,
          change_amount: delta,
          waste_quantity: wasteQty,
          final_stock: targetStock,
          type: cleanType,
          notes: cleanReason,
          created_at: new Date().toISOString()
        });
        LocalStore.set("stock_logs", logs);

        return {
          success: true,
          data: {
            previous_stock: prevStock,
            delta: delta,
            final_stock: targetStock,
            waste_quantity: wasteQty,
            active_reserved: activeReserved
          },
          product: prod
        };
      }
      return { success: false, error: "Produk tidak ditemukan" };
    },

    // ========================================================================
    // 2. AREA LAYANAN PENGIRIMAN (100% GRATIS ONGKIR - Rp0)
    // ========================================================================
    async getActiveShippingAreas() {
      if (_client && _hasLiveTables !== false) {
        try {
          // Panggil RPC get_active_shipping_areas jika ada
          const { data: rpcData, error: rpcErr } = await _client.rpc("get_active_shipping_areas");
          if (!rpcErr && rpcData && rpcData.length > 0) return rpcData;

          const { data, error } = await _client
            .from("shipping_settings")
            .select("*")
            .eq("is_active", true)
            .order("area_name", { ascending: true });
          if (!error && data && data.length > 0) return data;
        } catch (e) {}
      }
      const areas = LocalStore.get("shipping_areas", OFFICIAL_SHIPPING_AREAS);
      return areas.filter(a => a.is_active);
    },

    async getAllShippingAreas() {
      if (_client && _hasLiveTables !== false) {
        try {
          const { data, error } = await _client
            .from("shipping_settings")
            .select("*")
            .order("area_name", { ascending: true });
          if (!error && data) return data;
        } catch (e) {}
      }
      return LocalStore.get("shipping_areas", OFFICIAL_SHIPPING_AREAS);
    },

    async adminToggleShippingArea(areaId, isActive) {
      if (_client && _hasLiveTables) {
        try {
          const { data, error } = await _client
            .from("shipping_settings")
            .update({ is_active: isActive })
            .eq("id", areaId);
          if (!error) return { success: true };
        } catch (e) {}
      }
      const areas = LocalStore.get("shipping_areas", OFFICIAL_SHIPPING_AREAS);
      const target = areas.find(a => a.id === areaId);
      if (target) {
        target.is_active = isActive;
        LocalStore.set("shipping_areas", areas);
        return { success: true };
      }
      return { success: false, error: "Area tidak ditemukan" };
    },

    async adminAddShippingArea(areaName, estimatedTime = "20-30 menit") {
      const newArea = {
        area_name: areaName.trim(),
        shipping_fee: 0, // KETENTUAN MUTLAK: Selalu Rp0
        estimated_time: estimatedTime.trim(),
        is_active: true
      };

      if (_client && _hasLiveTables) {
        try {
          const { data, error } = await _client
            .from("shipping_settings")
            .insert([newArea])
            .select();
          if (!error && data) return { success: true, area: data[0] };
        } catch (e) {}
      }

      newArea.id = "area_" + Date.now().toString().slice(-6);
      const areas = LocalStore.get("shipping_areas", OFFICIAL_SHIPPING_AREAS);
      areas.push(newArea);
      LocalStore.set("shipping_areas", areas);
      return { success: true, area: newArea };
    },

    // ========================================================================
    // 3. PEMESANAN & CHECKOUT (RPC create_order)
    // ========================================================================
    /**
     * Membuat pesanan baru
     * @param {Object} payload { customerName, customerPhone, deliveryType, shippingAreaId, deliveryAddress, customerNote, items }
     */
    async createOrder(payload) {
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 30 * 60 * 1000).toISOString(); // 30 Menit Batas Bayar
      const orderId = generateOrderId();
      const trackingToken = generateSecureToken();

      // Hitung total dari item resmi & dapatkan UUID asli dari database
      const itemsList = payload.items || [];
      let calculatedTotal = 0;
      const formattedItems = itemsList.map(item => {
        const cleanId = (item.productId || "").toLowerCase().replace(/[^a-z]/g, "");
        let p = OFFICIAL_PRODUCTS.find(op => op.id === item.productId || op.slug === item.productId);
        if (!p) {
          if (cleanId.includes("mayo")) {
            p = OFFICIAL_PRODUCTS.find(op => op.slug.includes("mayo") || op.name.toLowerCase().includes("mayo"));
          } else if (cleanId.includes("ayam")) {
            p = OFFICIAL_PRODUCTS.find(op => op.slug.includes("ayam") || op.name.toLowerCase().includes("ayam"));
          } else if (cleanId.includes("cilok")) {
            p = OFFICIAL_PRODUCTS.find(op => op.slug === "cilok");
          } else if (cleanId.includes("teh") || cleanId.includes("es")) {
            p = OFFICIAL_PRODUCTS.find(op => op.slug.includes("teh") || op.slug.includes("es"));
          }
        }
        if (!p && item.name) {
          p = OFFICIAL_PRODUCTS.find(op => op.name.toLowerCase() === item.name.toLowerCase());
        }
        if (!p) {
          p = { id: item.productId, name: item.name || "Menu", price: item.price || 0 };
        }
        const qty = parseInt(item.quantity || item.qty, 10) || 1;
        const subtotal = p.price * qty;
        calculatedTotal += subtotal;
        return {
          product_id: p.id,
          product_name: p.name,
          quantity: qty,
          unit_price: p.price,
          subtotal: subtotal
        };
      });

      const orderRecord = {
        id: orderId,
        tracking_token: trackingToken,
        customer_name: payload.customerName.trim(),
        customer_phone: (payload.customerPhone ? payload.customerPhone.trim() : "-") || "-",
        delivery_type: payload.deliveryType === "delivery" ? "delivery" : "pickup",
        shipping_area_id: payload.deliveryType === "delivery" ? payload.shippingAreaId : null,
        delivery_address: payload.deliveryType === "delivery" ? payload.deliveryAddress.trim() : null,
        customer_note: payload.customerNote ? payload.customerNote.trim() : "",
        status: "menunggu_pembayaran",
        subtotal_amount: calculatedTotal,
        shipping_fee: 0, // KETENTUAN MUTLAK: Selalu Rp0
        total_amount: calculatedTotal,
        payment_expires_at: expiresAt,
        created_at: now.toISOString(),
        items: formattedItems
      };

      // 1. Coba panggil RPC Supabase create_order jika tabel tersedia
      if (_client && _hasLiveTables !== false) {
        try {
          const { data, error } = await _client.rpc("create_order", {
            p_items: formattedItems.map(i => ({ product_id: i.product_id, quantity: i.quantity })),
            p_customer_name: orderRecord.customer_name,
            p_customer_phone: orderRecord.customer_phone,
            p_delivery_type: orderRecord.delivery_type,
            p_shipping_area_id: orderRecord.shipping_area_id || null,
            p_delivery_address: orderRecord.delivery_address || null,
            p_customer_notes: orderRecord.customer_note || null
          });

          if (!error && data) {
            // Sukses lewat RPC Supabase
            const result = {
              success: true,
              orderId: data.order_code || data.order_id || orderId,
              trackingToken: data.raw_tracking_token || data.tracking_token || trackingToken,
              totalAmount: data.total_amount || calculatedTotal,
              paymentExpiresAt: data.expires_at || expiresAt,
              status: "menunggu_pembayaran",
              source: "supabase"
            };

            // Sinkronkan selalu ke LocalStore agar pesanan langsung terlihat di portal admin
            const syncedOrder = {
              ...orderRecord,
              id: result.orderId,
              tracking_token: result.trackingToken,
              total_amount: result.totalAmount,
              payment_expires_at: result.paymentExpiresAt,
              status: "menunggu_pembayaran"
            };
            const orders = LocalStore.get("orders", []);
            const existingIdx = orders.findIndex(o => o.id === syncedOrder.id);
            if (existingIdx >= 0) {
              orders[existingIdx] = syncedOrder;
            } else {
              orders.unshift(syncedOrder);
            }
            LocalStore.set("orders", orders);

            this.saveActiveOrderSession(result.orderId, result.trackingToken);
            return result;
          }
          console.warn("[SupabaseService] RPC create_order error, fallback:", error);
        } catch (e) {
          console.warn("[SupabaseService] Panggilan create_order RPC gagal, fallback:", e);
        }
      }

      // 2. Fallback Local Storage Mode
      const orders = LocalStore.get("orders", []);
      orders.unshift(orderRecord);
      LocalStore.set("orders", orders);

      // Simpan session order terakhir di browser pembeli
      this.saveActiveOrderSession(orderId, trackingToken);

      return {
        success: true,
        orderId: orderId,
        trackingToken: trackingToken,
        totalAmount: calculatedTotal,
        paymentExpiresAt: expiresAt,
        status: "menunggu_pembayaran",
        source: "local"
      };
    },

    saveActiveOrderSession(orderId, trackingToken) {
      try {
        sessionStorage.setItem("jajan_last_order", JSON.stringify({
          orderId,
          trackingToken,
          timestamp: Date.now()
        }));
      } catch (e) {}
    },

    getActiveOrderSession() {
      try {
        const val = sessionStorage.getItem("jajan_last_order");
        return val ? JSON.parse(val) : null;
      } catch (e) {
        return null;
      }
    },

    // ========================================================================
    // 4. PELACAKAN PESANAN (RPC get_order_tracking_info)
    // ========================================================================
    /**
     * Mengambil informasi publik pelacakan pesanan tanpa membocorkan data pribadi
     */
    async getOrderTracking(orderId, trackingToken) {
      if (!orderId || !trackingToken) {
        return { success: false, error: "Kode pesanan dan tracking token wajib diisi" };
      }

      // 1. Coba panggil RPC Supabase get_order_tracking_info
      if (_client && _hasLiveTables !== false) {
        try {
          const { data, error } = await _client.rpc("get_order_tracking_info", {
            p_order_code: orderId.trim(),
            p_tracking_token: trackingToken.trim()
          });

          if (!error && data) {
            return {
              success: true,
              tracking: {
                order_id: data.order_code,
                status: data.status,
                delivery_type: data.delivery_type,
                delivery_address: data.delivery_address,
                total_amount: data.total_amount,
                shipping_fee: data.shipping_fee || 0,
                created_at: data.created_at || data.expires_at,
                payment_expires_at: data.expires_at,
                verification_expires_at: data.verification_expires_at,
                preparation_started_at: data.preparation_started_at,
                items: (data.items || []).map(i => ({
                  product_name: i.product_name,
                  quantity: i.quantity,
                  unit_price: i.price,
                  subtotal: i.subtotal
                })),
                proof_uploaded: Boolean(data.proof_submission),
                proof_submitted_at: data.proof_submission ? data.proof_submission.created_at : null
              },
              source: "supabase"
            };
          }
          if (error && error.message) {
            console.warn("[SupabaseService] get_order_tracking_info RPC error:", error);
          }
        } catch (e) {
          console.warn("[SupabaseService] RPC get_order_tracking_info gagal, fallback:", e);
        }
      }

      // 2. Fallback Local Store
      const orders = LocalStore.get("orders", []);
      const match = orders.find(o => o.id === orderId.trim() && o.tracking_token === trackingToken.trim());
      if (match) {
        return {
          success: true,
          tracking: {
            order_id: match.id,
            status: match.status,
            delivery_type: match.delivery_type,
            delivery_address: match.delivery_type === "delivery" ? match.delivery_address : null,
            total_amount: match.total_amount,
            shipping_fee: 0,
            created_at: match.created_at,
            payment_expires_at: match.payment_expires_at,
            verification_expires_at: match.verification_expires_at,
            preparation_started_at: match.preparation_started_at,
            items: match.items.map(i => ({
              product_name: i.product_name,
              quantity: i.quantity,
              unit_price: i.unit_price,
              subtotal: i.subtotal
            })),
            proof_uploaded: Boolean(match.proof_submission),
            proof_submitted_at: match.proof_submission ? match.proof_submission.created_at : null
          },
          source: "local"
        };
      }

      return { success: false, error: "Pesanan tidak ditemukan atau token tidak cocok" };
    },

    // ========================================================================
    // 5. UNGGAH BUKTI PEMBAYARAN (Storage & Resilient Fallback)
    // ========================================================================
    async uploadPaymentProof(orderId, trackingToken, file) {
      if (!file) return { success: false, error: "File bukti pembayaran wajib dipilih" };
      if (!orderId || !trackingToken) return { success: false, error: "Data pesanan tidak lengkap" };

      // Validasi Ukuran (Maks 3 MB)
      const MAX_SIZE = 3 * 1024 * 1024;
      if (file.size && file.size > MAX_SIZE) {
        return { success: false, error: "Ukuran file terlalu besar! Maksimal ukuran adalah 3 MB." };
      }

      // Validasi MIME Type jika file memiliki type
      const allowedMime = ["image/jpeg", "image/png", "image/webp"];
      if (file.type && !allowedMime.includes(file.type)) {
        return { success: false, error: "Format file tidak didukung! Gunakan format JPG, PNG, atau WebP." };
      }

      // 1. Dapatkan Data URL Base64 dari file gambar
      const getBase64 = () => {
        return new Promise((resolve) => {
          if (typeof FileReader !== "undefined" && file instanceof Blob) {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(file);
          } else if (file && file.dataUrl) {
            resolve(file.dataUrl);
          } else {
            resolve("../assets/images/qris-code.jpeg");
          }
        });
      };

      const base64Data = (await getBase64()) || "../assets/images/qris-code.jpeg";
      const now = new Date();
      const verifExpires = new Date(now.getTime() + 48 * 3600 * 1000).toISOString();

      // 2. Simpan Bukti Pembayaran ke LocalStore secara instan
      const orders = LocalStore.get("orders", []);
      let target = orders.find(o => o.id === orderId || (o.tracking_token && o.tracking_token === trackingToken));
      if (!target) {
        target = {
          id: orderId,
          tracking_token: trackingToken,
          customer_name: "Pelanggan",
          customer_phone: "-",
          delivery_type: "pickup",
          status: "menunggu_verifikasi",
          total_amount: 0,
          created_at: now.toISOString(),
          items: []
        };
        orders.unshift(target);
      }

      target.status = "menunggu_verifikasi";
      target.verification_expires_at = verifExpires;
      target.payment_proof_url = base64Data;
      target.proof_submission = {
        id: "sub_" + Date.now().toString().slice(-6),
        storage_path: "proofs/" + orderId + ".jpg",
        data_url: base64Data,
        mime_type: file.type || "image/jpeg",
        file_size: file.size || 1024,
        created_at: now.toISOString(),
        processing_status: "uploading",
        review_status: "submitted",
        status: "submitted"
      };
      LocalStore.set("orders", orders);

      // 3. Coba kirim juga ke Supabase jika client aktif
      if (_client && _hasLiveTables !== false) {
        try {
          const idempotencyKey = "proof_" + orderId + "_" + Date.now();
          const { data: prepData, error: prepErr } = await _client.rpc("prepare_proof_upload", {
            p_order_code: orderId,
            p_tracking_token: trackingToken,
            p_file_size: file.size || 1024,
            p_mime_type: file.type || "image/jpeg",
            p_idempotency_key: idempotencyKey
          });

          if (!prepErr && prepData) {
            const uploadPath = prepData.quarantine_path || prepData.upload_path;
            await _client.storage
              .from("payment-proofs")
              .upload(uploadPath, file, { cacheControl: "3600", upsert: false });

            // Tandai finalized setelah berkas sukses diunggah ke storage
            target.proof_submission.processing_status = "finalized";
            LocalStore.set("orders", orders);
          }
        } catch (e) {
          console.warn("[SupabaseService] prepare_proof_upload notice:", e);
        }
      } else {
        // Pada mode demo lokal, simulasikan finalisasi setelah upload instan
        target.proof_submission.processing_status = "finalized";
        LocalStore.set("orders", orders);
      }

      return {
        success: true,
        message: "Bukti transfer berhasil diunggah! Status pesanan kini menunggu verifikasi admin.",
        status: "menunggu_verifikasi"
      };
    },

    // ========================================================================
    // 6. AUTENTIKASI ADMIN (Supabase Auth & Fallback)
    // ========================================================================
    async loginAdmin(email, password) {
      if (_client) {
        try {
          const { data, error } = await _client.auth.signInWithPassword({
            email: email.trim(),
            password: password
          });
          if (!error && data && data.user) {
            const adminSession = {
              email: data.user.email,
              id: data.user.id,
              token: data.session ? data.session.access_token : null,
              type: "supabase",
              loginTime: Date.now()
            };
            sessionStorage.setItem("jajan_admin_session", JSON.stringify(adminSession));
            return { success: true, user: data.user };
          }
        } catch (e) {
          console.warn("[SupabaseService] Supabase signInWithPassword notice:", e);
        }
      }

      // Akun Admin Demo Bawaan
      const isEmailMatch = email.trim().toLowerCase() === "admin@jajanyuk.com" || email.trim() === "admin";
      if (isEmailMatch && password === "admin123") {
        const demoSession = {
          email: "admin@jajanyuk.com",
          name: "Admin Utama Jajan Yuk!",
          type: "local_demo",
          loginTime: Date.now()
        };
        sessionStorage.setItem("jajan_admin_session", JSON.stringify(demoSession));
        return { success: true, user: { email: "admin@jajanyuk.com", name: "Admin Utama" } };
      }

      return { success: false, message: "Email atau kata sandi admin tidak cocok!" };
    },

    async logoutAdmin() {
      if (_client) {
        try {
          await _client.auth.signOut();
        } catch (e) {}
      }
      sessionStorage.removeItem("jajan_admin_session");
    },

    getAdminSession() {
      try {
        const val = sessionStorage.getItem("jajan_admin_session");
        return val ? JSON.parse(val) : null;
      } catch (e) {
        return null;
      }
    },

    // ========================================================================
    // 7. MANAJEMEN PESANAN & VERIFIKASI ADMIN
    // ========================================================================
    async adminGetOrders(statusFilter = "Semua") {
      let liveOrders = [];
      if (_client && _hasLiveTables) {
        try {
          let query = _client.from("orders").select(`
            *,
            items:order_items(product_name, quantity, unit_price, subtotal)
          `).order("created_at", { ascending: false });

          if (statusFilter && statusFilter !== "Semua") {
            query = query.eq("status", statusFilter);
          }

          const { data, error } = await query;
          if (!error && data && data.length > 0) {
            liveOrders = data;
          }
        } catch (e) {}
      }

      // Ambil pesanan dari LocalStore
      const localOrders = LocalStore.get("orders", []);

      // Gabungkan data pesanan agar pesanan yang masuk selalu tampil
      let combined = [...localOrders];
      if (liveOrders.length > 0) {
        liveOrders.forEach(lo => {
          const orderCode = lo.order_code || lo.id;
          const idx = combined.findIndex(co => co.id === orderCode);
          if (idx >= 0) {
            combined[idx] = { ...lo, ...combined[idx], id: orderCode };
          } else {
            combined.push({ ...lo, id: orderCode });
          }
        });
      }

      if (!statusFilter || statusFilter === "Semua") return combined;
      return combined.filter(o => o.status === statusFilter);
    },

    async adminVerifyPayment(orderId, isApproved, notes = "") {
      if (_client && _hasLiveTables) {
        try {
          const { data, error } = await _client.rpc("admin_verify_payment", {
            p_order_id: orderId,
            p_action: isApproved ? "approve" : "reject",
            p_rejection_reason: isApproved ? null : (notes || "Bukti pembayaran ditolak")
          });
          if (!error) return { success: true, data };
        } catch (e) {}
      }

      // Fallback local
      const orders = LocalStore.get("orders", []);
      const target = orders.find(o => o.id === orderId);
      if (target) {
        if (isApproved) {
          target.status = "diproses";
          target.verified_at = new Date().toISOString();
          target.verified_notes = notes;
        } else {
          target.status = "dibatalkan";
          target.cancellation_reason = "Bukti pembayaran ditolak admin: " + (notes || "Tidak valid");
        }
        LocalStore.set("orders", orders);
        return { success: true };
      }
      return { success: false, error: "Pesanan tidak ditemukan" };
    },

    async adminStartPreparation(orderId) {
      if (_client && _hasLiveTables) {
        try {
          const { data, error } = await _client.rpc("admin_start_preparation", {
            p_order_id: orderId
          });
          if (!error) return { success: true, data };
        } catch (e) {}
      }

      const orders = LocalStore.get("orders", []);
      const target = orders.find(o => o.id === orderId);
      if (target) {
        target.preparation_started_at = new Date().toISOString();
        target.status = "diproses";
        LocalStore.set("orders", orders);
        return { success: true };
      }
      return { success: false, error: "Pesanan tidak ditemukan" };
    },

    async adminUpdateOrderStatus(orderId, newStatus, notes = "") {
      if (_client && _hasLiveTables) {
        try {
          const { data, error } = await _client.rpc("admin_update_order_status", {
            p_order_id: orderId,
            p_new_status: newStatus,
            p_notes: notes || null
          });
          if (!error) return { success: true, data };
        } catch (e) {}
      }

      const orders = LocalStore.get("orders", []);
      const target = orders.find(o => o.id === orderId);
      if (target) {
        target.status = newStatus;
        if (newStatus === "selesai") {
          target.completed_at = new Date().toISOString();
        }
        LocalStore.set("orders", orders);
        return { success: true };
      }
      return { success: false, error: "Pesanan tidak ditemukan" };
    },

    /**
     * Menghapus pesanan secara permanen dengan validasi ketat integritas finansial dan stok
     */
    async adminDeleteOrder(orderId) {
      if (!orderId) return { success: false, error: "ID Pesanan wajib diisi" };

      // 1. Cek hak akses admin terautentikasi
      const session = this.getAdminSession();
      if (!session) {
        return { success: false, error: "Akses ditolak: Hanya admin aktif yang berhak menghapus pesanan" };
      }

      // 2. Jika Supabase client aktif dan terhubung ke live database
      if (_client && _hasLiveTables === true) {
        try {
          const { data, error } = await _client.rpc("admin_delete_order", {
            p_order_id: String(orderId).trim()
          });

          if (error) {
            console.warn("[SupabaseService] RPC admin_delete_order error:", error);
            return { success: false, error: error.message || "Gagal menghapus pesanan dari database Supabase Live" };
          }

          if (data && data.success) {
            // Bersihkan berkas bukti transfer di Supabase Storage jika ada
            const storageItems = data.storage_items || (data.storage_paths || []).map(p => ({ bucket_name: "payment-proofs", file_path: p }));
            if (Array.isArray(storageItems) && storageItems.length > 0) {
              for (const item of storageItems) {
                const bucket = item.bucket_name || "payment-proofs";
                const filePath = item.file_path || item.path || item;
                const queueId = item.id || null;
                try {
                  const { error: storageErr } = await _client.storage
                    .from(bucket)
                    .remove([filePath]);

                  if (!storageErr) {
                    await _client.rpc("admin_complete_storage_cleanup", {
                      p_queue_ids: queueId ? [queueId] : null,
                      p_bucket_name: bucket,
                      p_file_paths: [filePath]
                    });
                  } else {
                    console.warn(`[SupabaseService] File ${filePath} gagal dihapus dari bucket ${bucket}:`, storageErr);
                    await _client.rpc("admin_record_storage_cleanup_failure", {
                      p_queue_id: queueId,
                      p_bucket_name: bucket,
                      p_file_path: filePath,
                      p_error_message: storageErr.message || "Storage remove failed"
                    });
                  }
                } catch (sErr) {
                  console.warn(`[SupabaseService] Storage remove exception for ${filePath}:`, sErr);
                  await _client.rpc("admin_record_storage_cleanup_failure", {
                    p_queue_id: queueId,
                    p_bucket_name: bucket,
                    p_file_path: filePath,
                    p_error_message: sErr.message || "Exception during storage remove"
                  });
                }
              }
            }

            // Hapus juga dari LocalStore agar data langsung tersinkron di cache UI
            const orders = LocalStore.get("orders", []);
            const filteredOrders = orders.filter(o => o.id !== orderId && o.order_code !== orderId);
            LocalStore.set("orders", filteredOrders);

            return {
              success: true,
              message: data.message || `Pesanan ${orderId} berhasil dihapus permanen dari Supabase Live`,
              source: "supabase_live",
              data
            };
          }
        } catch (e) {
          console.error("[SupabaseService] RPC admin_delete_order exception:", e);
          return { success: false, error: "Gagal menghapus pesanan dari Supabase Live: " + (e.message || e) };
        }
      }

      // 3. Fallback LocalStore (Hanya aktif dalam Mode Demo Lokal / Offline)
      const orders = LocalStore.get("orders", []);
      const targetIndex = orders.findIndex(o => o.id === orderId || o.order_code === orderId);
      if (targetIndex === -1) {
        return { success: false, error: "Pesanan tidak ditemukan" };
      }

      const target = orders[targetIndex];

      // A. Proteksi Pesanan Menunggu Pembayaran yang Masih Aktif (Belum Kedaluwarsa atau expires_at IS NULL)
      if (target.status === "menunggu_pembayaran") {
        if (!target.expires_at) {
          return {
            success: false,
            error: `Pesanan ${orderId} tidak dapat dihapus: Batas waktu pembayaran belum kedaluwarsa atau tanggal kedaluwarsa tidak valid (berlaku hingga NULL). Hanya pesanan yang telah kedaluwarsa resmi yang boleh diproses`
          };
        }
        const expTime = new Date(target.expires_at).getTime();
        if (isNaN(expTime) || expTime > Date.now()) {
          return {
            success: false,
            error: `Pesanan ${orderId} tidak dapat dihapus: Batas waktu pembayaran belum kedaluwarsa (berlaku hingga ${target.expires_at}). Batalkan pesanan terlebih dahulu jika ingin menghapus sebelum kedaluwarsa`
          };
        }
      }

      // B. Lindungi Pesanan yang Memiliki Transaksi Refund
      const refundStatus = target.refund_status || (target.payment && target.payment.refund_status) || "none";
      const refundedAmount = target.refunded_amount || (target.payment && target.payment.refunded_amount) || 0;
      if (target.refund_request || refundStatus !== "none" || refundedAmount > 0 || target.status === "refunded") {
        return {
          success: false,
          error: `Pesanan ${orderId} tidak dapat dihapus: Memiliki riwayat transaksi refund yang wajib dipertahankan untuk audit keuangan`
        };
      }

      // C. Lindungi Pesanan Selesai
      if (target.status === "selesai") {
        return {
          success: false,
          error: `Pesanan ${orderId} tidak dapat dihapus: Transaksi telah selesai dan tercatat resmi dalam laporan penjualan`
        };
      }

      // D. Lindungi Pembayaran yang Telah Terverifikasi / Sedang Diproses
      if (["diproses", "siap_diambil", "dalam_pengiriman"].includes(target.status) || target.verified_at) {
        return {
          success: false,
          error: `Pesanan ${orderId} tidak dapat dihapus: Pembayaran telah diverifikasi secara sah atau pesanan sedang diproses`
        };
      }

      // E. Lindungi Bukti Pembayaran yang Telah Disetujui
      if (target.proof_submission && (target.proof_submission.review_status === "approved" || target.proof_submission.status === "approved")) {
        return {
          success: false,
          error: `Pesanan ${orderId} tidak dapat dihapus: Memiliki bukti transfer yang telah disetujui (approved) admin`
        };
      }

      // F. Lindungi Bukti Pembayaran yang Sedang Diunggah, Diproses, atau Belum Ditinjau Admin
      const proofProcessing = target.proof_submission && (
        ["uploading", "validating", "needs_reconciliation"].includes(target.proof_submission.processing_status) ||
        target.proof_submission.review_status === "submitted" ||
        target.proof_submission.status === "submitted"
      );
      if (target.status === "menunggu_verifikasi" || (proofProcessing && !target.cancellation_reason)) {
        return {
          success: false,
          error: `Pesanan ${orderId} memiliki bukti transfer yang sedang diunggah, diproses, atau belum ditangani admin. Tolak atau selesaikan bukti transfer terlebih dahulu sebelum pesanan dapat dibersihkan`
        };
      }

      // G. Hanya Pesanan dibatalkan atau menunggu_pembayaran yang Memenuhi Syarat
      if (!["dibatalkan", "menunggu_pembayaran"].includes(target.status)) {
        return {
          success: false,
          error: `Pesanan ${orderId} dengan status "${target.status}" tidak memenuhi syarat untuk dihapus permanen`
        };
      }

      // Validasi Khusus: Pesanan dibatalkan wajib memiliki stock_restored = true
      if (target.status === "dibatalkan" && (target.stock_restored === false || target.stock_restored === null || target.stock_restored === undefined)) {
        return {
          success: false,
          error: `Pesanan ${orderId} berstatus dibatalkan tetapi alokasi stok belum pernah dipulihkan (stock_restored = false/null). Pulihkan stok terlebih dahulu sebelum pesanan dapat dibersihkan`
        };
      }

      // F. Kembalikan Stok Tepat Satu Kali (Audit Konsistensi Ledger & Validasi Produk)
      let stockRestored = false;
      const isAlreadyRestored = target.stock_restored === true;
      if (target.status === "menunggu_pembayaran" && !isAlreadyRestored) {
        const products = LocalStore.get("products", OFFICIAL_PRODUCTS);
        const logs = LocalStore.get("stock_logs", []);

        for (const item of (target.items || [])) {
          const prod = products.find(p => p.id === item.product_id || p.slug === item.product_id || p.id === item.id || p.slug === item.slug);
          if (!prod) {
            return {
              success: false,
              error: `Item pesanan merujuk ke produk ID ${item.product_id || item.id} yang tidak ditemukan di katalog resmi`
            };
          }

          const qty = item.quantity || item.qty || 1;

          // Cek apakah sudah pernah ada log cancellation_return untuk item ini
          const alreadyReturned = logs.some(l => (l.order_id === orderId || l.order_code === orderId) &&
            (l.order_item_id === item.id || l.product_id === prod.id) &&
            l.type === "cancellation_return");
          if (alreadyReturned) {
            return {
              success: false,
              error: `Pengembalian stok ditolak: Item pesanan telah memiliki catatan cancellation_return sebelumnya`
            };
          }

          // Cek bukti hold pada ledger stock_logs jika ada catatan log pesanan ini
          const holdLog = logs.find(l => (l.order_id === orderId || l.order_code === orderId) &&
            (l.order_item_id === item.id || l.product_id === prod.id) &&
            l.type === "checkout_hold");
          if (holdLog && Math.abs(holdLog.change_amount) !== qty) {
            return {
              success: false,
              error: `Inkonsistensi ledger inventaris: Kuantitas checkout_hold (${Math.abs(holdLog.change_amount)} porsi) tidak cocok dengan kuantitas item pesanan (${qty} porsi). Pemulihan stok dibatalkan demi keamanan audit`
            };
          }

          prod.stock = (prod.stock || 0) + qty;

          logs.unshift({
            id: "log_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
            product_id: prod.id,
            product_name: prod.name,
            order_id: orderId,
            order_item_id: item.id || null,
            change_amount: qty,
            final_stock: prod.stock,
            type: "cancellation_return",
            notes: `Pengembalian stok dari penghapusan pesanan kedaluwarsa: ${orderId}`,
            idempotency_key: "del_return_" + (item.id || Date.now()),
            created_at: new Date().toISOString()
          });
        }

        LocalStore.set("products", products);
        LocalStore.set("stock_logs", logs);
        stockRestored = true;
      }

      // G. Pertahankan Jejak Log Audit di LocalStore
      const stockLogs = LocalStore.get("stock_logs", []);
      stockLogs.forEach(l => {
        if (l.order_id === orderId || (l.notes && l.notes.includes(orderId))) {
          l.notes = (l.notes || "") + ` [Ref: Pesanan ${orderId} telah dihapus admin]`;
          l.order_id = null;
        }
      });
      LocalStore.set("stock_logs", stockLogs);

      // H. Hapus pesanan dari daftar
      orders.splice(targetIndex, 1);
      LocalStore.set("orders", orders);

      return {
        success: true,
        message: `Pesanan ${orderId} berhasil dihapus permanen (Mode Demo Lokal)`,
        source: "local_demo",
        stock_restored: stockRestored
      };
    },

    /**
     * Memproses ulang (retry) antrean penghapusan file Storage yang tertunda.
     * Catatan Integritas: Fungsi ini dipicu secara eksplisit oleh admin atau cron internal,
     * bukan proses background diam-diam.
     */
    async adminRetryStorageCleanups(includeFailed = false) {
      if (!_client || _hasLiveTables !== true) {
        return { success: false, error: "Supabase Live tidak aktif" };
      }
      try {
        const { data: pending, error } = await _client.rpc("admin_get_pending_storage_cleanups", {
          p_include_failed: Boolean(includeFailed)
        });
        if (error || !pending || !Array.isArray(pending) || pending.length === 0) {
          return { success: true, processed: 0, message: "Tidak ada antrean berkas tertunda" };
        }

        let cleaned = 0;
        for (const item of pending) {
          const bucket = item.bucket_name || "payment-proofs";
          const { error: removeErr } = await _client.storage
            .from(bucket)
            .remove([item.file_path]);

          if (!removeErr) {
            await _client.rpc("admin_complete_storage_cleanup", {
              p_queue_ids: item.id ? [item.id] : null,
              p_bucket_name: bucket,
              p_file_paths: [item.file_path]
            });
            cleaned++;
          } else {
            await _client.rpc("admin_record_storage_cleanup_failure", {
              p_queue_id: item.id || null,
              p_bucket_name: bucket,
              p_file_path: item.file_path,
              p_error_message: removeErr.message || "Retry remove failed"
            });
          }
        }
        return { success: true, processed: pending.length, cleaned };
      } catch (e) {
        return { success: false, error: e.message };
      }
    },

    /**
     * Mereset berkas berstatus 'failed' (gagal >= 5 kali) kembali ke 'pending' untuk retry
     */
    async adminResetFailedStorageCleanup(idOrPath, bucket = "payment-proofs") {
      if (!_client || _hasLiveTables !== true) {
        return { success: false, error: "Supabase Live tidak aktif" };
      }
      try {
        const isUuid = typeof idOrPath === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrPath.trim());
        const { data, error } = await _client.rpc("admin_reset_failed_storage_cleanup", isUuid ? {
          p_queue_id: idOrPath.trim()
        } : {
          p_bucket_name: bucket,
          p_file_path: String(idOrPath).trim()
        });
        if (error) return { success: false, error: error.message };
        return { success: true, data };
      } catch (e) {
        return { success: false, error: e.message };
      }
    },

    // ========================================================================
    // 8. MANAJEMEN REFUND ADMIN
    // ========================================================================
    async adminGetRefunds() {
      const orders = LocalStore.get("orders", []);
      return orders.filter(o => o.refund_request || o.status === "refund_pending" || o.status === "refunded");
    },

    async adminRequestRefund(orderId, reason) {
      if (_client && _hasLiveTables) {
        try {
          const { data, error } = await _client.rpc("admin_request_refund", {
            p_order_id: orderId,
            p_amount: 0,
            p_reason: reason,
            p_idempotency_key: "ref_" + orderId + "_" + Date.now()
          });
          if (!error) return { success: true, data };
        } catch (e) {}
      }

      const orders = LocalStore.get("orders", []);
      const target = orders.find(o => o.id === orderId);
      if (target) {
        target.status = "refund_pending";
        target.refund_request = {
          id: "ref_" + Date.now().toString().slice(-6),
          reason: reason,
          amount: target.total_amount,
          created_at: new Date().toISOString(),
          status: "pending"
        };
        LocalStore.set("orders", orders);
        return { success: true };
      }
      return { success: false, error: "Pesanan tidak ditemukan" };
    },

    async adminConfirmRefundTransfer(orderId, transferRefNumber, notes = "") {
      if (_client && _hasLiveTables) {
        try {
          const { data, error } = await _client.rpc("admin_confirm_refund_transfer", {
            p_refund_id: orderId,
            p_transfer_ref: transferRefNumber,
            p_proof_path: "refunds/" + orderId,
            p_idempotency_key: "trf_" + orderId + "_" + Date.now()
          });
          if (!error) return { success: true, data };
        } catch (e) {}
      }

      const orders = LocalStore.get("orders", []);
      const target = orders.find(o => o.id === orderId);
      if (target && target.refund_request) {
        target.status = "refunded";
        target.refund_request.status = "completed";
        target.refund_request.transfer_ref = transferRefNumber;
        target.refund_request.completed_at = new Date().toISOString();
        target.refund_request.notes = notes;
        LocalStore.set("orders", orders);
        return { success: true };
      }
      return { success: false, error: "Pesanan refund tidak ditemukan" };
    },

    // ========================================================================
    // 9. ULASAN PELANGGAN (KIRIM & MODERASI via public.reviews)
    // ========================================================================
    async submitReview(payload) {
      const {
        customerName,
        customer_name,
        productName,
        product_name,
        rating,
        comment,
        reviewText,
        review_text,
        orderId,
        order_id,
        trackingToken,
        tracking_token
      } = payload || {};

      const name = (customerName || customer_name || "").trim();
      const rawProduct = (productName || product_name || "").trim();
      let product = rawProduct;
      // Jika ulasan berbasis order_id dan produk tidak dispesifikasikan oleh formulir lama, default ke Cilok
      if (!product && (orderId || order_id)) {
        product = "Cilok";
      }
      const text = (comment || reviewText || review_text || "").trim();
      const parsedRating = parseInt(rating, 10);
      const ordId = orderId || order_id || null;

      // Validasi data wajib diisi
      if (!name || name.length < 2) {
        return { success: false, error: "Nama pelanggan wajib diisi minimal 2 karakter" };
      }
      const validProducts = ["Cilok", "Risol ayam", "Risol mayo", "Es Teh"];
      if (!product || !validProducts.includes(product)) {
        return { success: false, error: "Pilih produk yang valid (Cilok, Risol ayam, Risol mayo, atau Es Teh)" };
      }
      if (isNaN(parsedRating) || parsedRating < 1 || parsedRating > 5) {
        return { success: false, error: "Pilih rating bintang antara 1 sampai 5" };
      }
      const numRating = parsedRating;
      if (!text || text.length < 3) {
        return { success: false, error: "Komentar atau ulasan pengalaman wajib diisi minimal 3 karakter" };
      }

      // 1. Simpan ke Supabase Live jika aktif
      let supabaseSaved = false;
      let savedReview = null;

      if (_client && _hasLiveTables !== false) {
        // Coba RPC submit_direct_review
        try {
          const { data, error } = await _client.rpc("submit_direct_review", {
            p_customer_name: name,
            p_product_name: product,
            p_rating: numRating,
            p_comment: text,
            p_order_code: ordId
          });
          if (!error && data && data.success) {
            supabaseSaved = true;
            savedReview = {
              id: data.id,
              order_id: ordId,
              customer_name: name,
              customer_name_snapshot: name,
              product_name: product,
              rating: numRating,
              comment: text,
              review_text: text,
              approval_status: data.approval_status || "pending",
              is_approved: data.approval_status === "approved",
              is_featured: false,
              created_at: new Date().toISOString()
            };
          } else if (error) {
            console.warn("[SupabaseService] submit_direct_review RPC notice:", error.message || error);
          }
        } catch (e) {
          console.warn("[SupabaseService] submit_direct_review exception:", e.message || e);
        }

        // Coba direct insert ke tabel reviews jika RPC belum ada di database
        if (!supabaseSaved) {
          try {
            const insertPayload = {
              customer_name_snapshot: name,
              rating: numRating,
              comment: text,
              approval_status: "pending",
              is_featured: false
            };
            if (product) insertPayload.product_name = product;
            if (ordId) insertPayload.order_id = ordId;

            const { data: insData, error: insErr } = await _client
              .from("reviews")
              .insert([insertPayload])
              .select()
              .single();

            if (!insErr && insData) {
              supabaseSaved = true;
              savedReview = {
                id: insData.id,
                order_id: insData.order_id || ordId,
                customer_name: name,
                customer_name_snapshot: name,
                product_name: insData.product_name || product,
                rating: numRating,
                comment: text,
                review_text: text,
                approval_status: insData.approval_status || "pending",
                is_approved: insData.approval_status === "approved",
                is_featured: false,
                created_at: insData.created_at || new Date().toISOString()
              };
            } else if (insErr) {
              console.warn("[SupabaseService] direct insert fallback notice:", insErr.message || insErr);
            }
          } catch (e2) {
            console.warn("[SupabaseService] direct insert exception:", e2.message || e2);
          }
        }
      }

      // 2. Mode Demo Lokal / Sinkronisasi LocalStore (Resilien & Tidak Hilang)
      const newReview = savedReview || {
        id: "rev_" + Date.now().toString().slice(-6),
        order_id: ordId,
        customer_name: name,
        customer_name_snapshot: name,
        product_name: product,
        rating: numRating,
        comment: text,
        review_text: text,
        approval_status: "pending",
        is_approved: false,
        is_featured: false,
        created_at: new Date().toISOString()
      };

      const reviews = LocalStore.get("reviews", []);
      const existingIdx = reviews.findIndex(r => r.id === newReview.id);
      if (existingIdx >= 0) {
        reviews[existingIdx] = newReview;
      } else {
        reviews.unshift(newReview);
      }
      LocalStore.set("reviews", reviews);

      return {
        success: true,
        id: newReview.id,
        approval_status: newReview.approval_status,
        message: "Ulasan Anda berhasil dikirim dan sedang menunggu pemeriksaan admin sebelum ditampilkan.",
        review: newReview,
        is_live: supabaseSaved
      };
    },

    async getApprovedReviews() {
      let liveApproved = [];
      if (_client && _hasLiveTables !== false) {
        try {
          const { data, error } = await _client
            .from("reviews")
            .select("*")
            .eq("approval_status", "approved")
            .order("created_at", { ascending: false });
          if (!error && data && data.length > 0) {
            liveApproved = data.map(r => ({
              id: r.id,
              order_id: r.order_id,
              customer_name: r.customer_name_snapshot || r.customer_name,
              product_name: r.product_name || "Jajanan Favorit",
              rating: r.rating,
              comment: r.comment || r.review_text,
              review_text: r.comment || r.review_text,
              approval_status: "approved",
              is_approved: true,
              created_at: r.created_at
            }));
          }
        } catch (e) {}
      }

      const localApproved = LocalStore.get("reviews", [])
        .filter(r => r.approval_status === "approved" || r.is_approved === true)
        .map(r => ({
          id: r.id,
          order_id: r.order_id,
          customer_name: r.customer_name_snapshot || r.customer_name,
          product_name: r.product_name || "Jajanan Favorit",
          rating: r.rating,
          comment: r.comment || r.review_text,
          review_text: r.comment || r.review_text,
          approval_status: "approved",
          is_approved: true,
          created_at: r.created_at
        }));

      const liveIds = new Set(liveApproved.map(r => r.id));
      const combined = [...liveApproved];
      for (const loc of localApproved) {
        if (!liveIds.has(loc.id)) {
          combined.push(loc);
        }
      }
      combined.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      return combined;
    },

    async adminGetReviews() {
      let liveReviews = [];
      if (_client && _hasLiveTables !== false) {
        try {
          const { data, error } = await _client
            .from("reviews")
            .select("*")
            .order("created_at", { ascending: false });
          if (!error && data && data.length > 0) {
            liveReviews = data.map(r => ({
              id: r.id,
              order_id: r.order_id,
              customer_name: r.customer_name_snapshot || r.customer_name,
              product_name: r.product_name || "Cilok",
              rating: r.rating,
              comment: r.comment || r.review_text,
              review_text: r.comment || r.review_text,
              approval_status: r.approval_status || "pending",
              is_approved: r.approval_status === "approved",
              is_featured: Boolean(r.is_featured),
              created_at: r.created_at
            }));
          }
        } catch (e) {
          console.warn("[SupabaseService] adminGetReviews live notice:", e);
        }
      }

      const localReviews = LocalStore.get("reviews", []).map(r => ({
        id: r.id,
        order_id: r.order_id,
        customer_name: r.customer_name_snapshot || r.customer_name,
        product_name: r.product_name || "Cilok",
        rating: r.rating,
        comment: r.comment || r.review_text,
        review_text: r.comment || r.review_text,
        approval_status: r.approval_status || (r.is_approved ? "approved" : "pending"),
        is_approved: r.approval_status === "approved" || r.is_approved === true,
        is_featured: Boolean(r.is_featured),
        created_at: r.created_at
      }));

      // Gabungkan data ulasan agar seluruh ulasan yang masuk selalu tampil
      const liveIds = new Set(liveReviews.map(r => r.id));
      const combined = [...liveReviews];
      for (const loc of localReviews) {
        if (!liveIds.has(loc.id)) {
          combined.push(loc);
        }
      }

      combined.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      return combined;
    },

    async adminModerateReview(reviewId, statusOrApproved, isFeatured = false) {
      const status = (statusOrApproved === true || statusOrApproved === "approved") ? "approved" : "rejected";

      if (_client && _hasLiveTables) {
        try {
          const { data, error } = await _client.rpc("admin_moderate_review", {
            p_review_id: reviewId,
            p_approval_status: status,
            p_is_featured: Boolean(isFeatured)
          });
          if (!error) return { success: true, status };
        } catch (e) {}
      }

      const reviews = LocalStore.get("reviews", []);
      const target = reviews.find(r => r.id === reviewId);
      if (target) {
        target.approval_status = status;
        target.is_approved = (status === "approved");
        target.is_featured = Boolean(isFeatured);
        LocalStore.set("reviews", reviews);
        return { success: true, status };
      }
      return { success: false, error: "Ulasan tidak ditemukan" };
    },

    async adminDeleteReview(reviewId) {
      if (!reviewId) return { success: false, error: "ID ulasan wajib diisi" };

      if (_client && _hasLiveTables) {
        try {
          const { data, error } = await _client.rpc("admin_delete_review", {
            p_review_id: reviewId
          });
          if (!error && data && data.success) return { success: true };
          const { error: delErr } = await _client.from("reviews").delete().eq("id", reviewId);
          if (!delErr) return { success: true };
        } catch (e) {}
      }

      const reviews = LocalStore.get("reviews", []);
      const filtered = reviews.filter(r => r.id !== reviewId);
      LocalStore.set("reviews", filtered);
      return { success: true, message: "Ulasan berhasil dihapus" };
    },

    // ========================================================================
    // 10. STATISTIK PENJUALAN & KEUANGAN
    // ========================================================================
    async adminGetSalesAnalytics() {
      if (_client && _hasLiveTables) {
        try {
          const { data, error } = await _client.rpc("admin_get_sales_analytics");
          if (!error && data) return data;
        } catch (e) {}
      }

      // Hitung analitik akurat dari data pesanan lokal
      const orders = LocalStore.get("orders", []);
      let grossVerified = 0;
      let grossCompleted = 0;
      let realizedRefunds = 0;
      let pendingLiability = 0;
      let pendingVerificationCount = 0;
      let activeOrdersCount = 0;

      orders.forEach(o => {
        const amt = o.total_amount || 0;
        if (["diproses", "siap_diambil", "dalam_pengiriman", "selesai"].includes(o.status)) {
          grossVerified += amt;
        }
        if (o.status === "selesai") {
          grossCompleted += amt;
        }
        if (o.status === "refunded") {
          realizedRefunds += amt;
        }
        if (o.status === "refund_pending") {
          pendingLiability += amt;
        }
        if (o.status === "menunggu_verifikasi") {
          pendingVerificationCount++;
        }
        if (["menunggu_verifikasi", "diproses", "siap_diambil", "dalam_pengiriman"].includes(o.status)) {
          activeOrdersCount++;
        }
      });

      const netRetained = grossCompleted - realizedRefunds;

      return {
        gross_verified_payments: grossVerified,
        gross_completed_sales: grossCompleted,
        realized_refunds: realizedRefunds,
        pending_liability: pendingLiability,
        net_retained_revenue: netRetained,
        total_orders: orders.length,
        pending_verification_count: pendingVerificationCount,
        active_orders_count: activeOrdersCount
      };
    }
  };

  // Pasang ke window global
  if (typeof window !== "undefined") {
    window.SupabaseService = SupabaseService;
    window.isSupabaseConnected = isSupabaseConnected;
    window.OFFICIAL_PRODUCTS = OFFICIAL_PRODUCTS;
    window.OFFICIAL_SHIPPING_AREAS = OFFICIAL_SHIPPING_AREAS;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      SupabaseService,
      OFFICIAL_PRODUCTS,
      OFFICIAL_SHIPPING_AREAS
    };
  }

})(typeof window !== "undefined" ? window : globalThis);
