# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Pengguna umum (kreator konten, pekerja kantoran, pelajar, pemilik UMKM) yang butuh mengolah file — gambar hari ini, dokumen dan format lain menyusul — langsung dari browser, sering dari HP, tanpa mau mengunggah file pribadi ke server asing dan tanpa memasang aplikasi.

## Product Purpose

free-toolkits adalah platform 150 tool utilitas yang 100% berjalan client-side lewat WebAssembly. Setiap file diproses di perangkat pengguna sendiri. Sukses berarti: pengguna menemukan tool yang tepat dalam hitungan detik, menyelesaikan tugasnya tanpa upload, tanpa akun, tanpa biaya, dan percaya untuk kembali lagi.

## Positioning

Tool online lain memproses file di server mereka; free-toolkits memproses semuanya di perangkat pengguna dengan WebAssembly (Go/TinyGo), jadi klaim "file tidak pernah meninggalkan perangkatmu" dapat diverifikasi dari arsitekturnya (CSP ketat, nol koneksi keluar), bukan sekadar janji pemasaran.

## Operating Context

- Pengguna datang dari pencarian Google ke halaman tool tertentu, atau dari beranda/katalog.
- Bahasa antarmuka: Bahasa Indonesia.
- Situs statis di Cloudflare Workers Static Assets, free tier; deploy dibatasi per milestone.

## Capabilities and Constraints

- 150 tool dalam 11 kategori; Kategori 1 (Image & Graphics, 20 tool) selesai, kategori 2–11 menyusul bertahap per konsep dari pemilik produk.
- 100% client-side: nol backend, nol upload, nol akun. Semua eksekusi Wasm di Web Worker.
- Beranda dan katalog tidak boleh memuat referensi .wasm (lazy loading ketat).
- Setiap .wasm jauh di bawah batas Cloudflare 25 MiB (TinyGo < 500 KB, Go standar < 5 MB).
- CSP ketat tetap berlaku: connect-src 'self' blob: data:.

## Brand Commitments

- Nama produk: free-toolkits.
- Lencana privasi pada setiap halaman tool adalah elemen kepercayaan yang wajib dipertahankan.
- Arah visual dikunci pemilik produk 2026-12-05: terang bersih ala Apple — lapang, tenang, tipografi besar.

## Evidence on Hand

- 29 tool live di https://fee-toolkits.aristengahan.workers.dev/ dengan 25/25 tes Node untuk modul Wasm gambar.
- Tidak ada testimoni, logo mitra, atau klaim benchmark; jangan mengarangnya.

## Product Principles

- Privasi adalah produknya: pemrosesan lokal harus terasa dan terbukti, bukan hanya tertulis.
- Kecepatan menemukan tool mengalahkan kelengkapan katalog di layar pertama.
- Gratis dan tanpa akun, selamanya; tidak ada paywall untuk fungsi dasar.
- Satu sistem visual yang konsisten di semua tool lebih penting daripada keunikan per tool.
