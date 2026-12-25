# Cyber.TODO


Brauzerdə tam lokal işləyən, kiber-estetikaya malik **To-Do**, **alt-tapşırıq (subtask)** və **şifrələnmiş qeyd** tətbiqi (PWA). Server və ya xarici verilənlər bazası tələb etmir; bütün məlumatlar cihazda `localStorage` üzərində saxlanılır[cite: 1, 2, 3, 4].

## Əsas Xüsusiyyətlər

- **Tapşırıq İdarəetməsi:** Əlavə etmə, redaktə (`Esc` ilə ləğv), tamamlama, bitənləri silmə və alt-tapşırıq (checklist) yaratma.
- **Prioritet və Kateqoriyalar:** `LOW`, `MED`, `HIGH` prioritetləri; `Təhsil`, `İş`, `Şəxsi həyat`, `Digər` kateqoriyaları və kliklənə bilən `#teq` filtrləri[cite: 1, 3].
- **Tarix, Saat və Sürətli Vaxtlar:** Son tarix/saat təyini, gecikmiş tapşırıqların avtomatik aşkarlanması (`GECİKMİŞ`), `+1 saat`, `Bu gün 18:00`, `Sabah 09:00`, `Sabah 18:00` düymələri[cite: 1, 3].
- **Görünüşlər, Axtarış və Sıralama:** `Hamısı`, `Aktiv növbə`, `Bu gün`, `Gecikmişlər`, `Tamamlanan`; başlıq/teq/qeyd üzrə axtarış və yaradılma, prioritet, son tarixə görə sıralama[cite: 1, 3].
- **KPI və İcra Paneli:** Ümumi say, gecikmiş sayı, icra faizi və vizual tərəqqi zolağı[cite: 1, 3].
- **Şifrələnmiş Qeydlər (Web Crypto):** Parol daxil edildikdə qeydlər brauzerdə **PBKDF2 (SHA-256, 150,000 iterasiya) + AES-GCM (256-bit)** ilə şifrələnir; səhifə yeniləndikdə/bağlandıqda kilidlənir[cite: 1, 3].
- **JSON Ehtiyat Nüsxə (İxrac / İdxal):** Tapşırıq və qeydləri `cyber-todo-backup.json` kimi ixrac etmə və validasiya/sanitizasiya ilə geri idxal etmə (maksimum 2 MB)[cite: 1, 3].
- **UI və Animasiyalar:** `Neon Dark` və `Light Ops` rejimləri, yığıla bilən yan panel, toggle edilə bilən HTML5 Canvas qar animasiyası[cite: 1, 3, 5].
- **Oflayn Dəstək (PWA):** `manifest.json` və `service-worker.js` (`cyber-todo-cache-v2.6`) vasitəsilə statik resursların keşlənməsi[cite: 1, 2, 4].

## Klaviatura Qısayolları

- `Ctrl/Cmd + B` — Yan menyunu aç/bağla[cite: 1, 3]
- `Ctrl/Cmd + K` — Axtarış sahəsinə fokuslan[cite: 1, 3]
- `Esc` — Aktiv tapşırıq redaktəsini sıfırla

## Layihə Strukturu

```text
├── index.html          # Əsas UI strukturu (Tapşırıqlar və Qeydlər bölmələri)
├── style.css           # Kiber-grid dizayn, mövzular və responsiv layout
├── script.js           # CRUD, filtrlər, sanitizasiya, Web Crypto, qar animasiyası
├── service-worker.js   # Oflayn keşləmə strategiyası
└── manifest.json       # PWA metadata konfiqurasiyası
