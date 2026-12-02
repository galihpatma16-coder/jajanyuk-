========================================================================
JAJAN YUK! — PANDUAN PENGGUNAAN & STRUKTUR RESMI PROYEK
Tema: Vibrant Street Food & Snack (Desain Responsif & Terstruktur)
========================================================================

Struktur proyek Jajan Yuk! telah distandarkan menjadi struktur modular
berikut:

jajan-yuk/
│
├── index.html          (Halaman Awal Pilihan Akses: Konsumen & Admin)
├── store.html          (Halaman Utama Toko Konsumen & Pemesanan Menu)
│
├── css/
│   ├── landing.css     (Stylesheet khusus Halaman Awal Pilihan Akses)
│   └── style.css       (Stylesheet desain toko lengkap & variabel tema)
│
├── js/
│   ├── landing.js      (Controller navigasi portal akses & deteksi sesi admin)
│   ├── main.js         (Controller UI toko, event listeners, filter, animasi)
│   ├── cart.js         (Manajemen keranjang, perhitungan, WhatsApp checkout)
│   └── supabase.js     (Koneksi database orders & autentikasi admin Supabase)
│
├── admin/
│   ├── login.html      (Halaman login pengelola / admin via Supabase Auth)
│   └── dashboard.html  (Panel dashboard pemantauan pesanan & stok menu)
│
└── assets/
    └── images/         (Aset gambar lokal, logo, ilustrasi makanan & ornamen)

------------------------------------------------------------------------
1. CARA MENJALANKAN WEBSITE
------------------------------------------------------------------------
A. Portal Akses Utama:
   - Buka file: "jajan-yuk/index.html" di browser favorit Anda
     atau akses web server: http://localhost:8080/
   - Pengunjung disajikan dua opsi akses:
     1. KONSUMEN -> Menuju toko belanja langsung tanpa login.
     2. ADMIN    -> Menuju portal login pengelola toko.

B. Halaman Konsumen Langsung:
   - Buka file: "jajan-yuk/store.html" (atau http://localhost:8080/store).
   - Pembeli dapat langsung memilih menu, menambah ke keranjang, dan melakukan
     checkout langsung ke WhatsApp resmi toko (083815615063) atau QRIS.
   - Tidak perlu login atau registrasi akun.

C. Halaman Admin (Manajemen Pesanan & Dashboard):
   - Buka file: "jajan-yuk/admin/login.html" (atau http://localhost:8080/admin).
   - Login menggunakan akun email dan password admin resmi Supabase Auth.
   - Anda akan diarahkan ke "jajan-yuk/admin/dashboard.html" untuk memantau
     pesanan live, verifikasi pembayaran, dan pengelolaan stok.

------------------------------------------------------------------------
2. INTEGRASI BACKEND SUPABASE (OPSIONAL)
------------------------------------------------------------------------
Sistem ini telah dilengkapi integrasi Supabase cerdas:
- Buka file: "jajan-yuk/js/supabase.js"
- Masukkan URL dan Anon Key proyek Supabase Anda pada objek SUPABASE_CONFIG:
  const SUPABASE_CONFIG = {
    url: "https://PROYEK_ANDA.supabase.co",
    anonKey: "ANON_KEY_ANDA"
  };
- Jika Supabase belum dikonfigurasi, sistem otomatis beralih ke
  "Mode Demo Lokal (LocalStorage)" sehingga semua fitur toko dan dashboard
  tetap berjalan lancar 100% tanpa error!

------------------------------------------------------------------------
3. DAFTAR MENU & HARGA RESMI
------------------------------------------------------------------------
1. Cilok        : Rp10.000
2. Risol Ayam   : Rp3.000
3. Risol Mayo   : Rp4.000
4. Es Teh       : Rp5.000

Nomor WhatsApp Resmi Toko: 083815615063 (6283815615063)
Kelompok: 05SISE005 KELOMPOK 1
Universitas Pamulang Kampus Kota Serang
========================================================================
