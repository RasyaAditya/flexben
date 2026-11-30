# Flexben Standalone

Sistem Flexben (diambil dari modul Flexben HRMS) sebagai project terpisah untuk ditanam di aplikasi group.
Alur: user **Registration** dulu (pilih benefit) -> saldo & reimbursement baru tersedia. Tanpa approval.

**Stack:** Node 22.13+ (Express, `node:sqlite`) + Vue 3 (Vite). Tidak butuh database eksternal.

## Fitur
- Splash animasi "HRIS · Flexible Benefit" saat pertama dibuka (tanpa tombol skip; klik/Esc/Enter tetap bisa melewati)
- Home: sebelum Registration hanya tampil onboarding; setelah Registration tampil saldo, terpakai, rincian
- Lihat limit & sisa saldo Flexben per tahun
- Riwayat reimbursement (filter, detail, lampiran PDF, batalkan)
- Ajukan reimbursement (wajib sudah Registration, langsung tercatat, divalidasi terhadap saldo; API 409 `REGISTER_FIRST` bila belum)
- Registration: annual leave, special reward, medical, termlife (langsung menjadi limit)
- Halaman Ketentuan (dipakai juga oleh chatbot)

## Menjalankan
```bash
cd server && npm install && cd ../client && npm install && npm run build
cd ../server && npm start        # http://localhost:3000
```
Database kosong otomatis diisi data dummy (`SEED_ON_EMPTY=true`). Saat dibuka, aplikasi **langsung masuk sebagai Dhanu Koentoro Djati** (no. 478992, `DEFAULT_PERSON_NUMBER`), tanpa halaman login. Tombol **Switch user** di pojok kanan atas membuka daftar karyawan dummy lain (100001-100007).
Bila database lama sudah ada (dibuat sebelum versi ini), reset dulu: `npm run seed` di folder `server` (atau hapus folder `server/data`).

Seluruh tampilan dan pesan API berbahasa Inggris. Periode Flexben mengikuti tahun fiskal 1 April - 31 Maret.

Endpoint Registration: `GET /api/registrations`, `GET /api/registrations/context`, `POST /api/registrations`, `POST /api/registrations/:id/cancel`.

Mode dev: `npm run dev` di `server` dan `client` (Vite proxy `/api` ke :3000).

## Tes
```bash
cd server && npm test     # 48 tes
cd client && npm test     # vitest (22 tes)
```

## Integrasi chatbot
1. Info ketentuan (publik, tanpa data pribadi):
   `GET /api/chatbot/flexben-info`
2. Link personal untuk user yang sedang login di aplikasi group:
   ```bash
   curl -X POST $PUBLIC_URL/api/chatbot/link \
     -H "x-api-key: $CHATBOT_API_KEY" -H "Content-Type: application/json" \
     -d '{"personNumber":"100001"}'
   ```
   Respons berisi URL berisi `?token=` (berlaku 15 menit). Frontend menukarnya lewat `POST /api/auth/exchange`
   menjadi sesi 8 jam (disimpan di sessionStorage).
3. Ditampilkan di aplikasi group lewat link atau `<iframe>`. Bila iframe, atur header CSP/`frame-ancestors` di reverse proxy.

Pemanggilan `/api/chatbot/link` harus dari server aplikasi group (jangan taruh API key di browser).

## Produksi
- Set `SHARED_SECRET` dan `CHATBOT_API_KEY` acak, `DEMO_MODE=false` (ini juga mematikan auto-open Dhanu), `PUBLIC_URL` sesuai domain.
- Ganti data dummy dengan data nyata: kosongkan DB lalu isi tabel `profile`, `period`, `formula`, `leave_limit`, `leave_value`, `purpose`
  (struktur ada di `server/src/db.js`, ERD di `docs/erd-flexben.png`). Matikan `SEED_ON_EMPTY`.
- Data Dhanu mulai dari kosong (belum Registration) dan memakai nominal limit dari HRMS (annual leave 6 hari, medical 7.601.000, termlife 781.875); nomor karyawan 478992, departemen, tanggal masuk, gender, dan riwayat reimbursement-nya hanya contoh. Jangan taruh data karyawan nyata di hosting publik tanpa izin IT.
- Sisa nama, nominal, dan aturan di data dummy hanyalah contoh.
- Jalankan di belakang HTTPS; backup file SQLite dan folder upload.

## Catatan
`node:sqlite` masih berstatus experimental di Node 22 (muncul warning saat start, wajar).
