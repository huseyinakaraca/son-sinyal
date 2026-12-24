# SON SİNYAL — Geliştirme Durumu (v0.9.0)

Tüm aşamalar (**v0.5.2 → v0.9.0**) tamamlandı, birim/entegrasyon testleri ve üretim derlemesi doğrulandı.

## Tamamlanan Sürümler

| Sürüm | Kapsam | Testler | Sıkıştırılmamış `dist/` |
| --- | --- | --- | --- |
| v0.5.2 | 4 bağlı biyom (Kızıl Düzlük, Kristal Havzası, Kara Vadi, Donmuş Kuzey), biyom yapıları, 2D dünya haritası (`M`), waypoint | 72/72 | 630,2 kB |
| v0.5.3 | Dinamik hava olayları (kum fırtınası, EM parazit, kül fırtınası, tipi), sığınak koruması, havuzlanmış parçacıklar | 75/75 | 635,9 kB |
| v0.6.0 | 7 seviyeli araç geliştirme sistemi (batarya, motor, zırh, kargo, radar, güneş, taret), 5 görsel modül, geliştirme ekranı (`U`) | 77/77 | 644,3 kB |
| v0.7.0 | 8 aşamalı ana hikâye, Sinyal Merkezi, Final Muhafızı boss, yan görevler, başarımlar, görev ekranı (`J`) ve final ekranı | 78/78 | 654,9 kB |
| v0.8.0 | Modüler ses altyapısı (`AudioManager`), ses ayarları, `public/audio/` rehberi (telifsiz ses dosyası olmadan güvenli sessiz mod) | 79/79 | 659,8 kB |
| v0.9.0 | Atlanabilir ilk oynanış ipucu, dokunmatik kayma/yakınlaştırma koruması, `dispose()` temizliği, entegrasyon testleri ve QA | 81/81 | 661,2 kB |

## Eksik İsteğe Bağlı Varlıklar
- `public/audio/*.ogg` dosyaları telifli/rastgele kaynaklardan indirilmediği için eklentisiz bırakılmıştır (`docs/AUDIO_ASSETS.md`). Oyun sessiz ve hatasız çalışır.

## Doğrulanamayan Kontroller (Açık Not)
- Chrome uzaktan hata ayıklama bağlantısı bu ortamda mevcut olmadığı için görsel yerleşim, biyom renk geçişleri, fırtına parçacıkları, modüler donanım hizası, gerçek zamanlı FPS (masaüstü 60 FPS / mobil 30–60 FPS hedefi) ve fiziksel mobil cihaz çoklu dokunma testleri tarayıcıda **doğrulanmadı**.
- `npm test` (21 dosya, 81 test) ve `npm run build` (`tsc --noEmit && vite build`) tam olarak geçti.

## Yayın Durumu
- Tüm commitler `huseyinakaraca <184144819+huseyinakaraca@users.noreply.github.com>` kimliğiyle yalnızca yerelde oluşturuldu.
- `main` dalı ve `v1.0.0` etiketi kullanıcı onayı olmadan GitHub'a push edilmedi.
