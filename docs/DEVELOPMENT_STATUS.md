# SON SİNYAL — Geliştirme Durumu (v0.14.0)

**v0.5.2 → v0.14.0** planındaki tüm geliştirme aşamaları tamamlandı, otomatik testler ve üretim derlemesi doğrulandı.

## Tamamlanan Sürümler

| Sürüm | Kapsam | Testler | Sıkıştırılmamış `dist/` |
| --- | --- | --- | --- |
| v0.5.2 | 4 bağlı biyom (Kızıl Düzlük, Kristal Havzası, Kara Vadi, Donmuş Kuzey), biyom yapıları, 2D dünya haritası (`M`), waypoint | 72/72 | 630,2 kB |
| v0.5.3 | Dinamik hava olayları (kum fırtınası, EM parazit, kül fırtınası, tipi), sığınak koruması, havuzlanmış parçacıklar | 75/75 | 635,9 kB |
| v0.6.0 | 7 seviyeli araç geliştirme sistemi (batarya, motor, zırh, kargo, radar, güneş, taret), 5 görsel modül, geliştirme ekranı (`U`) | 77/77 | 644,3 kB |
| v0.7.0 | 8 aşamalı ana hikâye, Sinyal Merkezi, Final Muhafızı boss, yan görevler, başarımlar, görev ekranı (`J`) ve final ekranı | 78/78 | 654,9 kB |
| v0.8.0 | Modüler ses altyapısı (`AudioManager`), ses ayarları, `docs/AUDIO_ASSETS.md` rehberi | 79/79 | 659,8 kB |
| v0.9.0 | Atlanabilir ilk oynanış ipucu, dokunmatik kayma/yakınlaştırma koruması, `dispose()` temizliği, entegrasyon testleri ve QA | 81/81 | 661,2 kB |
| v0.9.1 | `chunks.ts` InstancedMesh indeks düzeltmesi, ayrılmış HUD araç çubuğu, 8 aşamalı hedef takibi, yükseltilmiş kapasite yüzdeleri, çift podlu boss ve istasyon yükseltme sınırı | 86/86 | 663,5 kB |
| v0.9.2 | Öğretici/araç çubuğu çakışması, görünür ses kaydırıcıları, mobil dikey/yatay düzen, otomatik sürüm senkronizasyonu, harita lejantı ve yan görev sayaçları | 87/87 | 665,7 kB |
| v0.9.3 | Biyoma özgü arazi yükseklik formülleri, prop ve kaynak damarları, yumuşatılmış harita sınırları, 8 bağlı hikâye kaydı, Kristal enerji aktarımı ve SVG favicon | 88/88 | 667,7 kB |
| v0.9.4 | 6 biyom drone devriyesi, saldırı uyarıları (telegraph), kamera sarsıntısı + ayar anahtarı, hasar flaşı ve 6 rotorlu 2 fazlı kalkanlı Final Muhafızı | 89/89 | 672,6 kB |
| v0.9.5 | Önbellekli yapı ışık geri bildirimi (`userData.beaconMat`), hikâye kayıt arşivi, ekonomi dengesi ve final yolculuk özeti | 89/89 | 674,3 kB |
| v0.9.6 | Sıfır harici varlıklı katmanlı Web Audio prosedürel sentezleyici (motor, yüzey, fırtına, taret, drone, patlama, arayüz, final) | 89/89 | 678,9 kB |
| v0.9.7 | Eğim sürüş fiziği (yokuş direnci/desteği), belirgin süspansiyon eğimi ve yapı kamera stres testleri | 92/92 | 679,3 kB |
| v0.9.8 | Yayın adayı belge güncellemesi, canlı Chrome testi ve 20 kategorilik eleştiri karşılaştırması | 92/92 | 679,3 kB |
| v0.9.9 | Yumuşak organik harita biyom sınırları, daire içi kırpma, kalıcı waypoint kaydı, bakım/geliştirme/ayarlar arayüz cilası, şafak far ayarı ve mobil `360×640` / `740×360` telemetri iyileştirmeleri | 94/94 | 682,3 kB |
| v0.10.0 | Merkezî veri terminali, yeni 3D kaynak modelleri, yönlü tabelalar, açılabilir erzak kasaları, hasar dumanı/boss patlaması/toplama efektleri, animasyonlu çift şarj halkası + ETA, inline SVG ikonlu Bakım/Geliştir/Görevler ve topoğrafik harita | 97/97 | 710,8 kB |
| v0.11.0 | 3 kademeli kaya çarpışması + süspansiyon tepkisi, kokpit HUD & yüksek çözünürlüklü taktik radar, 4 biyom mega-yapıları (kemer, dev kristal, EM anomali, bazalt, buzul), aktif kule gökyüzü ışınları ve 3 fazlı Final Muhafızı boss | 100/100 | 721,2 kB |
| v0.12.0 | Erken radyo yayınları (`RadioQueue` + telsiz arşivi), `sahip/gerekli (-eksik)` maliyet şeffaflığı, ortak `Zırh` terminolojisi, görev/servis işaretleme, görece yön okları, röle dalgası + kademeli ışın, hız FOV ve isabet türü ses/efekt ayrımı | 103/103 | 733,5 kB |
| v0.13.0 | Arayüz ölçeği (`Normal`/`Büyük`), duraklatmaya duyarlı telsiz süresi (`Normal`/`Uzun`/`Manuel`), okunmamış `YENİ` telsiz arşivi, kaynak bulma rehberi, aktif manuel atış avantajı (`×1.25`), yönlü hasar flaşı, çarpışma sesi ve drag-safe harita | 107/107 | 739,4 kB |
| v0.14.0 | Mobil girdi dayanıklılığı (`orientationchange`, `pagehide`, `contextmenu`, `<dialog open>` sürükleme koruması), sürüm fallback temizliği, kayıt/ödül güvenliği + çoklu dokunma testleri ve yerel Wi-Fi (`0.0.0.0:5173`) telefon test desteği | 110/110 | 739,6 kB |

## Doğrulama Notları ve Bilinen Sınırlar
- **v0.12.0–v0.14.0 canlı Chrome denetimi:** Chrome uzaktan hata ayıklama portu kapalı olduğu için (`DevToolsActivePort` bulunamadı) `v0.12.0–v0.14.0` otomatik tarayıcı denetimi **yapılamadı** (`v0.11.0` ve öncesi canlı doğrulandı; kullanıcının paylaştığı `v0.13.0` gece ana menü ekran görüntüsü görsel olarak sağlam görünüyor).
- **Otomatik ses doğrulaması:** Prosedürel Web Audio motoru kod ve birim testleriyle doğrulandı (`tests/audio.test.ts`). Gerçek hoparlör çıkışı ve ses kalitesi otomatik ortamda fiziksel olarak dinlenerek doğrulanmamıştır.
- **Sayısal FPS ve bellek:** Chrome DevTools `evaluate_script` aracı kullanıcı politikası gereği kapalı olduğundan anlık JS FPS döngüsü ve `performance.memory` değerleri sayısal olarak ölçülemez; yalnızca görsel akıcılık ve trace bulguları raporlanır.
- **Fiziksel mobil cihaz:** Mobil düzenler Chrome emülasyonunda (`390×844`, `360×640`, `740×360`) doğrulanmıştır; fiziksel telefon testi yapılmamıştır.
- **Harici ses dosyaları:** `v0.9.6` itibarıyla oyun prosedürel Web Audio ile sıfır harici dosya kullanır; boş OGG istekleri kaldırılmıştır.

## Yayın Durumu
- `v0.13.0` (`727b84a`) GitHub `origin/main` dalına push edilmiş durumdadır.
- `v0.14.0` commitleri yalnızca yerelde oluşturulmuştur; push yapılmadı ve `v1.0.0` etiketi / GitHub Release **oluşturulmadı**.
