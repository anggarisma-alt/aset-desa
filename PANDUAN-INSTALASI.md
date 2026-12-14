# PANDUAN INSTALASI: SIMASET Desa (GitHub Pages + Google Apps Script)

Alur singkat: **(A)** pasang backend di Google Apps Script, salin URL `/exec` -> **(B)** isi URL itu ke `js/config.js` -> **(C)** unggah folder frontend ke GitHub Pages.

---

## A. BACKEND (Google Apps Script)

1. Buka https://script.google.com lalu klik **Proyek Baru**.
2. Hapus isi `Code.gs`, tempel seluruh isi file **Kode.gs**. Rename file menjadi `Kode`. (Hanya satu file, tidak ada file HTML.)
3. Pilih fungsi **setupAppEnvironment** di dropdown, klik **Jalankan**, lalu izinkan akses (Review permissions -> pilih akun -> Advanced -> Go to ... -> Allow).
   - Ini membuat folder Drive **SIMASET Desa**, spreadsheet database, semua sheet, dan data contoh.
   - Cek **Execution Log**: harus muncul tanda centang dan akun awal.
   - Jalankan **sekali saja**.
4. **Deploy -> Deployment baru -> jenis: Aplikasi web**
   - *Execute as*: **Me**
   - *Who has access*: **Anyone**
   - Klik **Deploy**, lalu **salin URL** yang berakhiran `/exec`.
5. Tes cepat: buka URL `/exec` itu di browser. Harus tampil teks JSON `{"success":true,...}`.

> Setiap kali `Kode.gs` diubah: **Deploy -> Manage deployments -> ikon pensil -> Version: New version -> Deploy**. Jangan pilih "Deployment baru" lagi karena URL akan berganti dan frontend berhenti bekerja.

---

## B. ISI URL BACKEND

Buka `js/config.js` di Notepad, ganti `XXXX` dengan URL `/exec` Anda:

```js
const GAS_URL = 'https://script.google.com/macros/s/AKfycb...../exec';
```
Simpan. Ini wajib dilakukan **sebelum** push pertama ke GitHub.

---

## C. FRONTEND (GitHub Pages)

**Folder kerja Anda = folder hasil ekstrak ZIP ini** (yang langsung berisi `index.html`, `css`, `js`). Di folder inilah perintah `git init` dijalankan. Jangan masuk lebih dalam dan jangan naik satu level.

### C1. Pasang Git (sekali saja)
- Windows: https://git-scm.com/download/win (install dengan pengaturan default). Buka **PowerShell**.
- Cek: `git --version`

### C2. Identitas Git (sekali saja)
```
git config --global user.name "Nama Anda"
git config --global user.email "email-akun-github@contoh.com"
```

### C3. Buat repository di GitHub
github.com -> **+** -> **New repository** -> beri nama (mis. `simaset-desa`) -> **Public** -> **jangan** centang README/.gitignore/license -> Create.

### C4. Masuk ke folder kerja dan cek isinya
Buka folder hasil ekstrak di File Explorer, klik address bar, ketik `powershell`, Enter. Lalu:
```
dir
```
Harus terlihat **`index.html`**, folder **`css`**, dan folder **`js`** pada daftar teratas. Jika tidak terlihat, Anda berada di folder yang salah. Jangan lanjut.

### C5. Push pertama (satu per satu)
```
git init
git add .
git commit -m "Upload pertama"
git branch -M main
git remote add origin https://github.com/USERNAME/NAMA-REPO.git
git push -u origin main
```
(ganti `USERNAME` dan `NAMA-REPO`; **titik** setelah `git add` wajib ada.)

Saat diminta **Password**, tempel **Personal Access Token** (bukan password akun). Saat mengetik/menempel token layar terlihat kosong. Itu normal, lalu tekan Enter.

Membuat token: https://github.com/settings/tokens -> *Generate new token (classic)* -> centang **repo** -> Generate -> salin `ghp_...` (hanya tampil sekali).
Alternatif tanpa terminal: **GitHub Desktop** (https://desktop.github.com) -> Add Local Repository -> Publish.

### C6. Aktifkan Pages
Repo di github.com -> **Settings** -> **Pages** -> *Deploy from a branch* -> Branch **main** / **(root)** -> **Save** -> centang **Enforce HTTPS**.
Tunggu 1-2 menit. Alamat situs: `https://USERNAME.github.io/NAMA-REPO/`

### C7. Update di kemudian hari
```
git add .
git commit -m "Perubahan"
git push
```
Jika tampilan lama masih muncul, tekan **Ctrl+Shift+R**.

---

## D. LOGIN AWAL & KEAMANAN
| Username | Password | Peran |
|---|---|---|
| admin | admin123 | SuperAdmin |
| kaurtu | kaur123 | Admin |
| kades | kades123 | Pimpinan (hanya lihat) |

**Segera ganti password** di Pengaturan -> Ganti Password, lalu isi Identitas Desa. Alamat URL `/exec` tidak rahasia, tetapi semua data hanya bisa dibaca setelah login (token bertanda tangan, berlaku 7 hari).

---

## E. TROUBLESHOOTING
| Gejala | Penyebab / solusi |
|---|---|
| Layar "Backend belum disambungkan" | `GAS_URL` di `js/config.js` belum diisi / masih `XXXX` |
| "Server membalas HTTP ... bukan JSON" | Deployment bukan **Anyone**, atau URL bukan yang berakhiran `/exec` |
| Halaman 404 di GitHub Pages | `index.html` tidak di root repo. Cek di github.com; jika terlihat folder pembungkus, push ulang dari folder yang benar |
| Tampil tanpa gaya (polos) | Folder `css/` dan `js/` tidak ikut ter-push (file rata di root) |
| "Sesi berakhir" berulang | Normal setelah 7 hari atau setelah akun diubah, login ulang |
| Data tidak berubah setelah edit manual di Sheets | Data di-cache server maks 10 menit. Ubah lewat aplikasi, atau tekan tombol muat ulang |
| Pertama kali buka terasa lambat | Server GAS sedang "tidur" (cold start 1-4 detik). Setelahnya cepat, dan data tersimpan di perangkat |
| `Updates were rejected` saat push | `git pull --rebase origin main` lalu `git push` |
