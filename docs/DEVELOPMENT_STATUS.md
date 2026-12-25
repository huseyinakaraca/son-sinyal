# SON SİNYAL — Geliştirme Durumu (v0.18.0)

**v0.5.2 → v0.18.0** planındaki tüm geliştirme aşamaları tamamlandı (yayın adayı / Release Candidate).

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
| v0.14.0 | Mobil girdi dayanıklılığı (`orientationchange`, `pagehide`, `contextmenu`, `<dialog open>` sürükleme koruması), sürüm fallback temizliği, kayıt/ödül güvenliği testleri, canlı Chrome QA + UI/bakım düzeltmeleri ve yerel Wi-Fi (`0.0.0.0:5173`) telefon test desteği | 111/111 | 740,2 kB |
| v0.15.0 | Dört biyom ortam parçacıkları ve toz/kar izleri, hareketli EM anomali pilonu ve lav parlaması, rover fren/geri vites lambaları, kritik zırh dumanı, boss ölçek/faz/final FX, `DynamicsCompressor` ve soğuma kontrollü katmanlı Web Audio, sadeleştirilmiş maliyet rozetleri ve mobilde yalnızca yatay (landscape-only) ekran kilidi/döndürme ekranı | 115/115 | 748,9 kB |
| v0.16.0 | GitHub Pages alt dizin yapılandırması (`VITE_BASE_PATH`), `.github/workflows/deploy.yml`, meta etiketleri, gerçek ekran görüntülü portföy `README.md` ve `vite preview` (`/son-sinyal/`) doğrulaması | 115/115 | 749,0 kB |
| v0.17.0 | Kompakt kargo yönetimi (`src/cargoUi.ts`, `discardResource`, çift işlem koruması), tablet (`1280×800`) vs yatay telefon CSS ayrımı, `23/24` kargo ve 8 aşamalı tam akış regresyon testleri | 119/119 | 756,5 kB |
| v0.17.1 | Fiziksel mobil kalite düzeltmesi: MSAA açık, 3 kademeli kalite profili (`Düşük`/`Orta`/`Yüksek`), DPR/gölge/sis/anizotropi iyileştirmesi, tam tekerlek detayı, dokunmatiğe duyarlı telsiz/ayar metinleri, üstte kompakt telsiz, kesilmeyen `#power-mode`, sıkı sağ panel ve cam dokunmatik kontroller | 122/122 | 759,0 kB |
| v0.17.2 | Mobil kontrol ergonomisi: içeri/yukarı taşınmış yuvarlatılmış yarı saydam dokunmatik kontroller, kalıcı `touchSize`/`touchHeight` ayarları ve `getAppliedProfile()` profil doğrulaması | 125/125 | 761,5 kB |
| v0.18.0 | Yayın adayı optimizasyonu + çevre/çarpışma cilası: boş `CombatFx` havuz gizleme/upload kapısı, `scene.dispose()` GPU temizliği, `Radar` önbelleği, `src/world/landmarks.ts` + biyom oluşumu katı collider'ları (kemer açıklığı açık, sütunlar kapalı), 12 biyoma özgü kaya şekli, zengin zemin/doku/ufuk, anti-tunneling alt adım sürüş ve genişletilmiş eski kayıt kurtarma | 133/133 | 772,6 kB |

## Doğrulama Notları ve Bilinen Sınırlar
- **v0.18.0 doğrulama notu:** `npm test` (`33/33` dosya, `133/133` test), `/son-sinyal/` üretim derlemesi (`772,6 kB` sıkıştırılmamış, `~214,0 kB` gzip), varsayılan derleme (`./`), gizli veri/e-posta taraması (`0` eşleşme) ve `dist/` takip kontrolü geçti. Chrome uzaktan hata ayıklama portu kapalı (`DevToolsActivePort` bulunamadı) olduğu için canlı dört biyom önceki/sonraki ekran görüntüsü karşılaştırması bu oturumda **çalıştırılamadı**. Sayısal FPS/bellek değerleri ölçülmediği için raporlanmamıştır; fiziksel telefon dokunmatiği ve gerçek hoparlör ses testi henüz doğrulanmadı.
- **v0.17.2 doğrulama notu:** `npm test` (`125/125`), `/son-sinyal/` üretim derlemesi (`761,5 kB`) ve varsayılan derleme geçti; Chrome uzaktan hata ayıklama portu kapalı (`DevToolsActivePort` bulunamadı) olduğu için canlı aynı-açı `Düşük`/`Yüksek` ekran görüntüsü ve `844×390` / `740×360` dokunmatik yerleşim testi bu oturumda **çalıştırılamadı**. Kullanıcının paylaştığı fiziksel telefon ekran görüntülerinde `Yüksek` (keskin kenar, gerçek zamanlı gölge) ile `Düşük` (gölgesiz, tırtıklı kenar) farkı zaten görülmektedir.
- **v0.17.1 doğrulama notu:** `npm test` (`122/122`), `/son-sinyal/` üretim derlemesi (`759,0 kB`) ve varsayılan derleme geçti; fiziksel telefonda yeni grafik profili/FPS/sıcaklık ve canlı Chrome görsel QA bu oturumda henüz çalıştırılmadı.
- **v0.17.0 doğrulama notu:** `npm test` (`119/119`), `/son-sinyal/` alt dizin üretim derlemesi (`756,5 kB`) ve varsayılan derleme geçti; Chrome uzaktan hata ayıklama portu kapalı (`DevToolsActivePort` bulunamadı) ve `v0.16.0` henüz `origin/main` dalına push edilmediği için canlı GitHub Pages ile yerel `v0.17.0` Chrome görsel QA oturumu bu turda **çalıştırılamadı**.
- **v0.16.0 `/son-sinyal/` üretim önizleme denetimi (tamamlandı):** İzole `qa-v0160-preview` bağlamında `http://127.0.0.1:4173/son-sinyal/` adresinde `1920×1080` Ana Menü (`v0.16.0`), `Ayarlar`, `Yeni Oyun`, kayıt/yeniden yükleme (`DEVAM ET`), `390×844` dikey döndürme ekranı ve `844×390` yatay HUD **0 konsol mesajı (0 hata/uyarı), 12/12 HTTP 200/304, 0 adet 404** ile doğrulandı.
- **v0.15.0 canlı Chrome denetimi (tamamlandı):** İzole `qa-v0150` bağlamında (`127.0.0.1:5173` üzerinde, kullanıcı kaydına dokunulmadan) `1920×1080` Ana Menü (`v0.15.0`), `Ayarlar`, Yeni Oyun HUD, `1366×768` `Bakım`/`Geliştir`/`Görevler`/`Harita` ve `Büyük` ölçek ile `390×844` / `360×640` / `740×360` mobil emülasyon ekranları **0 konsol hatası, 0 uyarı, 0 WebGL/shader uyarısı, 0 adet 404** ile geçti. Canlı görüntü incelemesinde arka fren şeridinin 3'lü stop lambalarını örttüğü fark edilip üst kenara (`y = 1.505`) taşındı.
- **v0.14.0 canlı Chrome denetimi ve düzeltmeleri (tamamlandı):** İzole tarayıcı bağlamlarında (`qa-v0140`, `qa-v0140-reverify`, `qa-v0140-radio`; kullanıcının `127.0.0.1:5173` ve `localhost:5173` kayıtlarına dokunulmadı) `1920×1080`, `1366×768`, `390×844`, `375×667`, `360×640`, `667×375` ve `740×360` çözünürlükleri **0 konsol hatası, 0 uyarı, 0 404** ile doğrulandı; yuvarlanmış `%100` bakım düzeltmesi ve HUD/mobil çakışmaları giderildi.
  - `Bakım (B)`: Yuvarlanmış `%100` zırh/enerjide (`max - değer ≤ 0.5`) `ONAR`/`ŞARJ` ile gereksiz kaynak harcanması engellendi (`src/game/supplies.ts`, `src/maintenance.ts`, `tests/v014.test.ts`); açılışta `Nerede bulunur?` ipucunun silinmesi düzeltildi.
  - Masaüstü HUD & `Ayarlar`: `#radio-banner` `WASD Sürüş` ipucunun üstüne alındı, pusula `K 000°` için koyu arka plan eklendi, `Ayarlar` `1080p` kaydırma çubuğu kaldırıldı.
  - Mobil emülasyon & metinler: Dokunmatik cihazlar için `#tutorial-tip` ve `first-enemy` radyo metni güncellendi; `390×844` / `360×640` ekranlarda `#tutorial-tip` ve `#radio-banner` `00 KM/SA` göstergesinden ayrıldı; üst araç çubuğu altına (~8 px) ve yatay radar–görev kartı arasına (8 px) boşluk eklendi.
- **Doğrulanamayan / kısmen doğrulanan noktalar:**
  - `360×640` / `375×667` gece görünümünde `Sabaha kadar bekle · 06:00` satırının araç anteniyle etkileşimi (izole yeni oyun gündüz başladı; kullanıcının gece kaydına dokunulmadı).
  - `Bakım (B)` `2/2 metal` ile `%100`'e yuvarlanan zırh durumu birim testiyle doğrulandı (`tests/v014.test.ts`), yeniden doğrulama oturumunda `0/2 metal` olduğu için canlıda tekrar tetiklenmedi.
  - `Telsiz mesaj süresi: Manuel kapat` (`×` / `R`) bekleme akışı uçtan uca canlı denenmedi.
  - `360×640` ekranında canlı `#radio-banner` açıkken kısa süreli olarak aracın arka tekerleklerinin önünden geçer (HUD-to-HUD çakışma yoktur).
  - Gerçek hoparlör çıkışı / ses kalitesi, sayısal FPS/bellek (`evaluate_script` kapalı) ve fiziksel telefon dokunmatiği/performansı doğrulanmamıştır (mobil kontroller Chrome emülasyonudur).
  - Tam yeni oyundan finale manuel sürüş/boss oturumu, dört biyom ve boss faz geçişlerinin canlı görsel turu ile uzun `W`/`S` basılı tutma toz/fren lambası testi bu QA oturumunda yürütülmemiştir (MCP `press_key` anlık bas-bırak gönderir; `y = 1.505` fren şeridi düzeltmesi ekran görüntüsü sonrası derleme ve testlerle doğrulanmıştır).
- **Harici ses dosyaları:** `v0.9.6` itibarıyla oyun prosedürel Web Audio ile sıfır harici dosya kullanır; boş OGG istekleri kaldırılmıştır.

## Yayın Durumu
- `v0.17.1` (`7ecbf0e`) GitHub `origin/main` dalına push edilmiş ve GitHub Pages ([`run 51856866460`](https://github.com/huseyinakaraca/son-sinyal/actions/runs/51856866460)) üzerinden `https://huseyinakaraca.github.io/son-sinyal/` adresinde yayındadır.
- `v0.17.2` (`7de09dc`) ve `v0.18.0` commit'leri yalnızca yerelde oluşturulmuştur; kullanıcı onayı olmadan push yapılmadı ve `v1.0.0` etiketi / GitHub Release **oluşturulmadı**.
