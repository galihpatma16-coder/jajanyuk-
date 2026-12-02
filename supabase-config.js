/**
 * ============================================================================
 * JAJAN YUK! - KONFIGURASI RESMI SUPABASE (supabase-config.js)
 * ============================================================================
 * File ini memisahkan konfigurasi URL dan Public API Key agar mudah dikelola.
 * AMAN untuk Frontend (Client-side) karena hanya menggunakan Publishable Key.
 *
 * PERINGATAN KEAMANAN:
 * JANGAN PERNAH menaruh 'service_role key' di file ini atau di sisi frontend!
 * Seluruh hak istimewa (privilege) dibatasi dengan Row Level Security (RLS) di database.
 * ============================================================================
 */

const SUPABASE_CONFIG = {
  url: "https://azmtbpqgkprcfbrzzmbx.supabase.co",
  publishableKey: "sb_publishable_ePJMNZGFoUf6LfR1vfExJA_rHs-Q_Bt"
};

// Pasang ke window object agar dapat diakses oleh supabase.js dan modul lainnya
if (typeof window !== "undefined") {
  window.SUPABASE_CONFIG = SUPABASE_CONFIG;
}

// Dukungan untuk modul Node.js / backend testing jika diperlukan
if (typeof module !== "undefined" && module.exports) {
  module.exports = SUPABASE_CONFIG;
}
