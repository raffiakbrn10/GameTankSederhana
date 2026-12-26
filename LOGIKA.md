# LOGIKA DAN ARSITEKTUR SISTEM
# TANK BATTLE ROYALE

## 1. GAMBARAN UMUM SISTEM

Tank Battle Royale merupakan simulasi pertempuran otomatis yang terdiri dari beberapa tank dengan karakteristik berbeda.

Setiap tank dikendalikan oleh AI yang bertugas menentukan pergerakan, mencari target, menghindari serangan, dan melakukan penembakan.

Seluruh proses berlangsung dalam satu arena berbasis grid hingga hanya tersisa satu tank yang masih hidup.

Sistem permainan dibangun menggunakan pendekatan Object-Oriented Programming dan modular JavaScript.

## 2. ALUR UTAMA PERMAINAN

Alur permainan:

1. Pengguna membuka halaman utama.
2. Sistem menampilkan lobby.
3. Pengguna memasukkan nama peserta.
4. Setiap peserta memilih kelas tank.
5. Sistem melakukan validasi peserta.
6. GameManager membuat objek tank berdasarkan data peserta.
7. Arena dan rintangan dibuat.
8. Tank ditempatkan pada posisi awal yang valid.
9. Pertandingan dimulai.
10. AI mengatur seluruh aktivitas tank.
11. Sistem memproses pergerakan, penembakan, collision, dan damage.
12. Tank yang HP-nya habis dieliminasi.
13. Sistem memeriksa jumlah tank yang masih hidup.
14. Jika waktu melewati batas, Sudden Death diaktifkan.
15. Pertandingan berakhir ketika hanya tersisa satu tank.
16. Sistem menampilkan podium pemenang.

## 3. ARSITEKTUR SISTEM

### 3.1 Main Application

File: main.js

Berfungsi sebagai entry point aplikasi.

Tanggung jawab:
- Menginisialisasi seluruh modul.
- Membuat GameManager.
- Menghubungkan Lobby dengan GameManager.
- Mengatur perpindahan tampilan.
- Memulai aplikasi.

### 3.2 Game Manager

File: GameManager.js

Berfungsi sebagai pusat koordinasi pertandingan.

Tanggung jawab:
- Mengatur status game.
- Menyimpan daftar tank.
- Menginisialisasi arena.
- Menjalankan game loop.
- Memanggil sistem AI dan combat.
- Memeriksa kondisi kemenangan.
- Menghentikan pertandingan.
- Mengatur transisi hasil pertandingan.

Status permainan:

- MENU
- LOBBY
- COUNTDOWN
- PLAYING
- SUDDEN_DEATH
- FINISHED

### 3.3 Entity System

Berfungsi sebagai representasi objek permainan.

Tank.js:
- Menyimpan identitas peserta.
- Menyimpan kelas tank.
- Menyimpan posisi dan arah.
- Menyimpan HP.
- Menyimpan kecepatan.
- Menyimpan status hidup.
- Menyimpan cooldown.
- Menyimpan statistik pertempuran.

Bullet.js:
- Menyimpan posisi peluru.
- Menyimpan arah gerak.
- Menyimpan kecepatan.
- Menyimpan damage.
- Menyimpan jumlah pantulan yang tersisa.
- Menyimpan identitas pemilik peluru.

Obstacle.js:
- Menyimpan posisi rintangan.
- Menyimpan ukuran.
- Menyimpan jenis permukaan.
- Menentukan apakah objek dapat dihancurkan atau tidak.

## 4. LOGIKA KELAS TANK

Seluruh karakteristik tank disimpan dalam config.js.

Setiap kelas memiliki parameter:

- maxHP
- speed
- damage
- bulletSpeed
- fireCooldown
- bulletCount
- spreadAngle
- maxBounces
- bodyRadius
- detectionRange

Contoh konfigurasi konseptual:

SCOUT:
- Speed: Sangat tinggi.
- HP: Rendah.
- Cooldown: 0.8 detik.
- Jumlah peluru: 1.
- Pantulan: 0.

HEAVY:
- Speed: Rendah.
- HP: Sangat tinggi.
- Damage: Tinggi.
- Ukuran: Besar.

SNIPER:
- Bullet Speed: Sangat tinggi.
- Cooldown: 1.5 detik.
- Pantulan: 2 kali.

SHOTGUNNER:
- Bullet Count: 3.
- Spread Angle: Menyebar.
- Efektivitas: Jarak dekat.

STRIKER:
- Speed: Menengah.
- HP: Menengah.
- Damage: Menengah.
- Pantulan: 1 kali.

Catatan:
Angka statistik yang belum ditentukan harus ditetapkan melalui balancing dan disimpan dalam konfigurasi terpusat.

## 5. AI CONTROLLER

File: AIController.js

AI Controller merupakan sistem pengambil keputusan untuk setiap tank.

Setiap tank menjalankan proses pengambilan keputusan secara berulang.

### 5.1 Target Detection

Proses:
1. Ambil seluruh tank yang masih hidup.
2. Kecualikan tank itu sendiri.
3. Hitung jarak terhadap setiap tank lawan.
4. Evaluasi jarak dan kondisi target.
5. Tentukan target terbaik.

Gunakan jarak Euclidean:

distance = sqrt((x2 - x1)^2 + (y2 - y1)^2)

Target tidak harus selalu lawan terdekat. AI dapat mempertimbangkan garis pandang, ancaman, dan kondisi HP.

### 5.2 Aiming System

Sistem membidik menggunakan sudut 360 derajat.

Rumus sudut:

angle = atan2(targetY - tankY, targetX - tankX)

Hasil perhitungan digunakan untuk menentukan arah laras tank.

Laras bergerak menuju sudut target menggunakan rotasi bertahap agar animasi terlihat natural.

### 5.3 Evasion System

AI harus mampu mendeteksi peluru yang berpotensi mengenai tank.

Proses:
1. Periksa peluru aktif milik lawan.
2. Hitung jarak peluru terhadap tank.
3. Prediksi posisi peluru berdasarkan kecepatannya.
4. Periksa apakah lintasan peluru berpotensi berpotongan dengan tank.
5. Jika berbahaya, tentukan arah menghindar.
6. Prioritaskan penghindaran jika ancaman tinggi.

Jangan hanya menggunakan jarak peluru. Perhitungkan arah dan kecepatan peluru agar AI tidak menghindar secara tidak perlu.

### 5.4 Movement Decision

AI menentukan pergerakan berdasarkan beberapa kondisi:

- Mendekati target jika diperlukan.
- Menjaga jarak untuk kelas jarak jauh.
- Menghindari blok rintangan.
- Menghindari tank lain.
- Menghindari peluru.
- Menyesuaikan pergerakan dengan zona aman.

Gunakan steering behavior untuk menggabungkan beberapa arah gerakan.

## 6. MOVEMENT SYSTEM

File: MovementSystem.js

Mengatur perpindahan posisi tank.

Setiap tank memiliki velocity dan direction.

Perhitungan posisi menggunakan delta time:

position += velocity * deltaTime

Sistem harus:
- Membatasi posisi tank dalam arena.
- Mencegah tank menembus rintangan.
- Menghindari tabrakan antartank.
- Mengatur kecepatan sesuai kelas.
- Menangani perubahan arah.

Gunakan resolusi collision agar tank tidak terjebak di dalam objek setelah terjadi tabrakan.

## 7. COMBAT SYSTEM

File: CombatSystem.js

Mengatur mekanisme penembakan dan damage.

### 7.1 Fire Cooldown

Setiap tank memiliki timer cooldown tersendiri.

Tank hanya dapat menembak ketika cooldown mencapai nol.

Setelah menembak:

cooldownTimer = fireCooldown

Cooldown berkurang berdasarkan delta time.

### 7.2 Sistem Penembakan

Ketika tank memutuskan menembak:

1. Periksa target.
2. Periksa cooldown.
3. Hitung arah laras.
4. Buat objek peluru.
5. Masukkan peluru ke dalam daftar peluru aktif.
6. Atur ulang cooldown.

### 7.3 Shotgun Spread

Shotgunner menembakkan tiga peluru sekaligus.

Ketiga peluru memiliki:
- Titik awal yang sama atau berdekatan.
- Arah berbeda berdasarkan sudut spread.
- Damage sesuai konfigurasi.
- Kecepatan sesuai statistik kelas.

### 7.4 Damage System

Ketika peluru mengenai tank:

target.hp -= bullet.damage

Jika HP mencapai nol atau kurang:
- Tetapkan HP menjadi nol.
- Ubah status tank menjadi eliminated.
- Hentikan aktivitas AI tank tersebut.
- Catat eliminasi.
- Perbarui Kill Feed.

Pastikan satu peluru tidak memberikan damage berkali-kali setelah mengenai target.

## 8. PROJECTILE SYSTEM DAN RICOCHET

File: ProjectileSystem.js

Peluru bergerak berdasarkan arah dan kecepatannya.

Posisi peluru diperbarui menggunakan:

bullet.position += bullet.velocity * deltaTime

### 8.1 Sistem Pantulan

Peluru dapat memantul ketika menabrak permukaan yang mendukung ricochet.

Gunakan rumus refleksi vektor:

V_reflected = V - 2(V · N)N

Keterangan:
- V: Vektor kecepatan sebelum pantulan.
- N: Normal permukaan tumbukan.
- V_reflected: Vektor kecepatan setelah pantulan.

### 8.2 Batas Pantulan

- Scout: 0 pantulan.
- Heavy: 0 pantulan.
- Sniper: Maksimal 2 pantulan.
- Shotgunner: 0 pantulan.
- Striker: Maksimal 1 pantulan.

Setiap pantulan mengurangi jumlah pantulan tersisa.

Ketika jumlah pantulan habis, peluru akan menghilang setelah tumbukan berikutnya.

### 8.3 Penghapusan Peluru

Peluru harus dihapus apabila:
- Menabrak tank.
- Keluar dari batas arena.
- Jumlah pantulan habis setelah tumbukan.
- Mencapai batas umur proyektil.

Gunakan pengelolaan array yang efisien agar tidak terjadi penumpukan objek.

## 9. COLLISION SYSTEM

File: CollisionSystem.js

Mengatur deteksi tabrakan antara seluruh objek.

Jenis collision:

### 9.1 Tank vs Obstacle

Tank berbentuk lingkaran dan obstacle berbentuk persegi panjang.

Gunakan Circle vs Rectangle Collision.

### 9.2 Tank vs Tank

Gunakan Circle vs Circle Collision.

Jika terjadi tabrakan:
- Hitung jarak antar pusat tank.
- Hitung kedalaman penetrasi.
- Pisahkan posisi tank.
- Cegah keduanya saling menembus.

### 9.3 Bullet vs Tank

Gunakan Circle vs Circle Collision.

Jika peluru mengenai tank lawan:
- Periksa identitas pemilik peluru.
- Abaikan pemilik peluru sendiri.
- Kurangi HP target.
- Hapus peluru atau proses sesuai aturan proyektil.

### 9.4 Bullet vs Obstacle

Gunakan Circle vs Rectangle Collision.

Jika peluru mengenai dinding atau blok:
- Tentukan titik tumbukan.
- Tentukan normal permukaan.
- Periksa jumlah pantulan tersisa.
- Pantulkan peluru atau hapus proyektil.

Collision harus menggunakan hasil pergerakan dan posisi yang konsisten untuk mencegah peluru menembus objek pada kecepatan tinggi.

## 10. ARENA MANAGER

File: ArenaManager.js

Mengatur seluruh elemen arena.

Tanggung jawab:
- Membuat grid.
- Mengatur ukuran arena.
- Membuat dinding pembatas.
- Membuat susunan obstacle.
- Menentukan posisi spawn tank.
- Memastikan spawn tidak bertabrakan.
- Mengelola zona aman.

Arena harus memiliki ruang yang cukup untuk pergerakan tank dan lintasan peluru.

## 11. SUDDEN DEATH SYSTEM

File: SuddenDeathSystem.js

Sudden Death aktif ketika timer mencapai batas yang ditentukan.

Mekanisme:

1. Timer pertandingan mencapai 60 detik.
2. Sistem mengaktifkan Sudden Death.
3. Area aman mulai menyusut.
4. Tank di luar area aman menerima damage berkala.
5. AI mengubah prioritas pergerakan menuju area aman.
6. Zona terus mengecil sesuai konfigurasi.
7. Sistem terus memeriksa kondisi kemenangan.

Pastikan damage zona tidak diberikan setiap frame tanpa pengaturan interval.

## 12. HEALTH DAN ELIMINATION

Setiap tank memiliki:
- maxHP
- currentHP
- alive
- eliminationTime

Jika currentHP <= 0:
- currentHP diatur menjadi nol.
- alive diubah menjadi false.
- AI dinonaktifkan.
- Tank tidak dapat menembak.
- Tank tidak lagi menjadi target.
- Eliminasi dicatat.

Tank yang sudah tereliminasi dapat tetap dirender sementara sebagai efek visual, tetapi tidak boleh berinteraksi dengan sistem pertempuran.

## 13. WIN CONDITION

GameManager secara berkala menghitung jumlah tank aktif.

Logika:

aliveTanks = seluruh tank dengan status alive

Jika:
- aliveTanks.length > 1: Pertandingan berlanjut.
- aliveTanks.length === 1: Tank tersebut menjadi pemenang.
- aliveTanks.length === 0: Hasil pertandingan dinyatakan seri atau no winner.

Jangan mengasumsikan selalu ada satu pemenang karena kemungkinan dua tank tereliminasi dalam satu siklus simulasi.

Ketika pertandingan selesai:
- Hentikan game loop atau ubah status simulasi.
- Simpan identitas pemenang.
- Tampilkan ResultScreen.
- Tampilkan podium juara.

## 14. USER INTERFACE SYSTEM

### 14.1 Lobby.js

Mengelola:
- Input nama peserta.
- Pemilihan kelas tank.
- Validasi peserta.
- Daftar peserta.
- Tombol mulai pertandingan.

### 14.2 HUD.js

Menampilkan:
- Timer.
- Jumlah tank tersisa.
- Informasi status pertandingan.
- Indikator Sudden Death.

### 14.3 KillFeed.js

Menampilkan informasi eliminasi secara real-time.

Contoh:

"Raffi (Scout) eliminated Budi (Heavy)"

Informasi harus berasal dari event eliminasi yang benar-benar terjadi.

### 14.4 ResultScreen.js

Menampilkan:
- Nama pemenang.
- Kelas tank pemenang.
- Statistik pertandingan.
- Total eliminasi.
- Tombol rematch.
- Tombol kembali ke lobby.

## 15. GAME LOOP

Game loop dijalankan menggunakan requestAnimationFrame.

Setiap frame memiliki dua proses utama:

### UPDATE

1. Hitung delta time.
2. Perbarui timer.
3. Jalankan AI.
4. Perbarui pergerakan tank.
5. Perbarui pergerakan peluru.
6. Proses collision.
7. Proses damage.
8. Perbarui efek partikel.
9. Periksa eliminasi.
10. Periksa Sudden Death.
11. Periksa kondisi kemenangan.

### RENDER

1. Bersihkan Canvas.
2. Render arena.
3. Render obstacle.
4. Render tank.
5. Render laras.
6. Render peluru.
7. Render Health Bar.
8. Render Nametag.
9. Render efek partikel.

Pisahkan proses update dan render agar perubahan visual tidak memengaruhi perhitungan simulasi.

Gunakan delta time dengan batas maksimum untuk menghindari lonjakan pergerakan ketika browser mengalami jeda.

## 16. OPTIMASI PERFORMA

Ketentuan:

- Gunakan requestAnimationFrame.
- Gunakan delta time.
- Hindari manipulasi DOM setiap frame jika tidak diperlukan.
- Batasi jumlah peluru aktif.
- Hapus objek yang sudah tidak digunakan.
- Gunakan object pooling apabila jumlah proyektil dan partikel cukup tinggi.
- Hindari perhitungan AI yang tidak diperlukan.
- Pertimbangkan spatial partitioning apabila jumlah objek semakin banyak.
- Gunakan interval pembaruan AI yang sesuai.
- Pastikan Canvas tidak melakukan rendering berulang yang tidak diperlukan.

Target awal adalah simulasi stabil dengan maksimal 10 tank aktif.

## 17. ATURAN INTEGRASI ANTARMODUL

- GameManager menjadi pusat koordinasi sistem.
- Tank tidak boleh mengelola seluruh mekanisme AI sendiri.
- AIController bertugas mengambil keputusan, bukan melakukan rendering.
- MovementSystem mengelola pergerakan.
- CombatSystem mengelola penembakan dan damage.
- ProjectileSystem mengelola lintasan peluru.
- CollisionSystem mengelola deteksi dan resolusi tabrakan.
- ArenaManager mengelola arena dan obstacle.
- UI hanya menampilkan informasi dan mengirimkan interaksi pengguna.
- Config menjadi sumber utama statistik dan parameter game.
- Utils berisi fungsi umum yang dapat digunakan berbagai modul.

Hindari circular dependency dan ketergantungan antarmodul yang tidak diperlukan.

## 18. KETENTUAN AKHIR

Seluruh sistem harus mengikuti prinsip modular, mudah diuji, dan mudah dikembangkan.

Setiap perubahan pada mekanisme game harus mempertimbangkan dampaknya terhadap modul lain.

Prioritaskan:
1. Ketepatan logika permainan.
2. Konsistensi fisika.
3. Kualitas AI.
4. Stabilitas simulasi.
5. Performa rendering.
6. Pengalaman pengguna.

Dokumen ini menjadi acuan teknis utama dalam implementasi mekanisme internal Tank Battle Royale.