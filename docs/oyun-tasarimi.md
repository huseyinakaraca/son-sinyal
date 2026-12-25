# SON SİNYAL (Last Signal)

SON SİNYAL, çökmüş bir iletişim ağını yeniden ayağa kaldırmaya çalışan modüler bir keşif aracını konu alan üçüncü şahıs hayatta kalma oyunudur. Oyun masaüstü ve mobil tarayıcıda çalışır. Oyuncu, güvenli bir dönüş için yeterli enerjiyi ayırırken menzili dışında kalan bir sonraki sinyal kaynağına ulaşmaya çalışır.

## Oyun döngüsü

1. Radar menziline giren araziyi ve sinyalleri incele, rotanı seç.
2. Hurda, iletken parçalar ve enerji hücreleri topla. Araç kapasitesi hangi kaynakları götürebileceğini belirler.
3. Radar ve iletişim kulelerini onar, birbirine bağlı bölgelerin konumunu öğren.
4. Aracın bataryasını, zırhını veya donanımını geliştir ve daha uzak bölgeleri keşfet.

Enerji sürüş ve donanım kullanımını, dayanıklılık çarpışma ve drone hasarını, envanter taşıma kapasitesini sınırlar. Dronlar belirli alanlarda devriye gezer. Savunma modülleri bir çatışmadan çıkmayı kolaylaştırır ve enerji tüketir. Gündüz ve gece görüşü değiştirir. Kum fırtınaları görüşü ve radarın menzilini azaltır.

## Birbirine bağlı biyomlar

| Bölge | Arazi ve koşullar | Keşif odağı |
| --- | --- | --- |
| Kızıl Düzlük | Açık kum tepeleri, kaya kemerleri ve iletişim kuleleri | İlk kule, güvenli üs ve sürüş öğrenimi |
| Kristal Havzası | Mor-turkuaz kristal koruları ve EM anomali pilonları | Enerji aktarımı ve kristal kaynakları |
| Kara Vadi | Altıgen bazalt sütunları, kül zemini ve lav çatlakları | Çekirdek sahası ve yüksek değerde hurda |
| Donmuş Kuzey | Buzul duvarları, kaygan kar/buz ve soğuk tüketimi | Kuzey veri istasyonu ve elektronik parçalar |

Bölgeler aynı dünya koordinat sistemini paylaşır. Oyuncu bölgeler arasında sürerek geçer. Renk, arazi biçimi ve hava koşulları, bölge geçişlerini okunabilir kılar.

## Teknik tasarım

- **Arazi.** Seed ve dünya koordinatlarından yükseklik hesaplanır. Sürüş ve görsel yüzey aynı üçgen enterpolasyonunu kullanır. Araç çevresinde sabit boyutlu parça havuzu bulunur. Kaya örnekleri GPU instancing ile çizilir.
- **Simülasyon.** Araç durumunu ve girdi örneklerini saf TypeScript yönetir. Simülasyon sabit adımlarla ilerler. Three.js araç, arazi ve takip kamerasını çizer.
- **Girdiler.** Klavyedeki WASD veya yön tuşları ile mobil gaz, geri ve yön düğmeleri aynı komutları üretir. Sahneyi sürüklemek kamerayı aracın çevresinde döndürür.
- **Kayıt.** Sürümlü LocalStorage verisi seed, konum, yön, enerji, dayanıklılık, toplanan kaynak kimlikleri, ilk keşif adımı ve onarılan kule kimliklerini tutar. Envanter yüklenirken her onarımın bedeli bir kez düşülür.
- **Dağıtım.** Vite çıktısı statik sunucuda çalışır. Özgün düşük poligonlu modeller ve yüzey renkleri kodla üretilir. Sıkıştırılmamış çıktı için üst sınır 2 MB'dir. Sıkıştırılmış aktarım boyutu ayrıca ölçülür.
- **Doğrulama.** Vitest ile seed kararlılığı, parça sınırları, sürüş, girdi ve kayıt davranışı kontrol edilir. Derleme ve tarayıcı sürüşü her oynanabilir aşamada doğrulanır.

## Sürüm kapsamı

| Sürüm | Oynanabilir hedef |
| --- | --- |
| v0.1 | Kızıl Düzlük arazisi, keşif aracı, TPS takip kamerası, klavye ve mobil dokunmatik kontroller, yerel konum kaydı |
| v0.1.1 | Kaya çarpışmaları, kamera engel çözümü, kademeli sürüş, araziye uyumlu tekerlekler ve toz izi |
| v0.1.2 | Altı tekerlekli zırhlı araç, görünür bağımsız süspansiyon, modül yuvaları, çanak antenli röle ve katmanlı çöl manzarası |
| v0.2 | Enerji ve güneş şarjı, çarpışma hasarı, üç kaynak türü, kapasiteli envanter ve otomatik kayıt |
| v0.3 | Kaynak radarı, üç iletişim kulesi, metal ve elektronik parçayla onarım, İlk sinyal görevi ve ilerleme kaydı |
| v0.4 | Drone devriyeleri, savunma modülleri ve oynanış dengesi |
| v0.5 | Dört keşfedilebilir yapı, yol çevresi detayları, veri terminali hikâye kayıtları, keşif görev zinciri ve kayıt uyumluluğu |
| v0.5.1 | Merkezi enerji dengesi, aktif kule ve servis istasyonu şarjı, ekonomik sürüş, sabaha kadar bekleme |
| v0.5.2 | Dört bağlı biyom (Kızıl Düzlük, Kristal Havzası, Kara Vadi, Donmuş Kuzey), biyom yapıları ve 2D dünya haritası |
| v0.5.3 | Biyoma özgü dinamik hava olayları, sığınak koruması ve havuzlanmış parçacıklar |
| v0.6.0 | 7 seviyeli araç geliştirme sistemi, 5 modüler donanım ve geliştirme arayüzü |
| v0.7.0 | 8 aşamalı ana hikâye, Sinyal Merkezi, Final Muhafızı boss, yan görevler ve başarımlar |
| v0.8.0 | Modüler ses altyapısı (`AudioManager`), ses ayarları ve ses varlığı rehberi |
| v0.9.0 | Atlanabilir öğretici, kaynak temizliği, entegrasyon testleri, denge ve yayın hazırlığı |
| v0.9.1 | `chunks.ts` örnek indeks düzeltmesi, ayrılmış araç çubuğu, 8 aşamalı radar/HUD yönlendirmesi, kapasite yüzdeleri, çift namlulu boss ve istasyon geliştirme sınırı |
| v0.9.2 | Arayüz/mobil düzen düzeltmeleri, ses kaydırıcı görünürlüğü, sürüm senkronizasyonu, harita simge açıklamaları ve yan görev ilerleme sayaçları |
| v0.9.3 | Biyoma özgü arazi formülleri, prop ve kaynak damarları, yumuşatılmış harita sınırları ve Kristal Havzası enerji aktarımı |
| v0.9.4 | 3 biyom devriyesi, saldırı uyarıları, kamera sarsıntısı ve özgün 6 rotorlu 2 fazlı kalkanlı Final Muhafızı boss |
| v0.9.5 | Önbellekli yapı ışık geri bildirimi, hikâye kayıt arşivi, ekonomi dengesi ve final yolculuk özeti |
| v0.9.6 | Sıfır harici varlıklı katmanlı Web Audio prosedürel ses sentezleyici ve biyom/hava ambiyansı |
| v0.9.7 | Eğim sürüş fiziği, tekerlek/süspansiyon iyileştirmesi ve yapı kamera stres testleri |
| v0.9.8 | Yayın adayı doğrulaması, belge güncellemesi, canlı Chrome testi ve 20 kategorilik eleştiri karşılaştırması |
| v0.9.9 | Yumuşak organik harita biyom sınırları, kalıcı waypoint kaydı, bakım/geliştirme/ayarlar arayüz cilası, şafak far ayarı ve mobil `360×640` / `740×360` telemetri iyileştirmeleri |
| v0.10.0 | Merkezî veri terminali, yeniden tasarlanmış kaynaklar (dişli metal, 5'li kristal, devre kartı), yönlü tabelalar, erzak kasaları, duman/parçalanma/boss patlama efektleri, çift halkalı şarj + ETA, inline SVG ikonlu bilim kurgu UI ve topoğrafik harita |
| v0.11.0 | Gerçek oyuncu geri bildirimi: 3 kademeli kaya çarpışması + süspansiyon sekmesi, yeniden tasarlanan kokpit HUD ve taramalı taktik radar, 4 biyom mega-yapıları + EM anomalileri + kule gökyüzü ışınları ve 3 fazlı Final Muhafızı boss |
| v0.12.0 | Erken radyo yayınları ve öncelik kuyruğu, eksik kaynak (`sahip/gerekli -eksik`) ve sayısal yükseltme karşılaştırmaları, görev/servis işaretleme, ters yön okları, röle aktivasyon dalgası ve isabet türü ses/efekt ayrımı |
| v0.13.0 | Arayüz ölçeği (`Normal`/`Büyük`), duraklatmaya duyarlı telsiz süresi (`Normal`/`Uzun`/`Manuel`), `YENİ` telsiz arşivi, kaynak bulma rehberi, aktif manuel atış avantajı (`×1.25`), yönlü hasar flaşı, çarpışma sesi ve drag-safe harita dokunuşu |
| v0.14.0 | Mobil girdi dayanıklılığı (`orientationchange`/`pagehide`/`contextmenu` ve dialog sürükleme koruması), sürüm fallback temizliği, kapsamlı kayıt/çoklu dokunma testleri ve yerel Wi-Fi telefon test desteği |
| v0.15.0 | Dört biyom sakin ortam parçacıkları & toz/kar izi, hareketli EM pilonu/lav parlaması, rover fren/geri lambası, hasar dumanı, boss/final FX, sıkıştırıcılı/cooldown'lu katmanlı Web Audio ve UI geçiş cilası |
| v0.16.0 | GitHub Pages alt dizin uyumluluğu (`VITE_BASE_PATH`), otomatik Actions dağıtım iş akışı (`.github/workflows/deploy.yml`), meta veriler, gerçek ekran görüntülü portföy `README.md` ve preview doğrulaması |
| v0.17.0 | Kompakt kargo yönetimi: HUD kaynak ikonlarından açılan modal, miktar seçimi (`−`/`+`/`Tümü`), onaylı kalıcı kaynak atma, kayıt uyumluluğu ve regresyon testleri |
| v0.17.1 | Gerçek mobil grafik ve arayüz düzeltmesi: donanım MSAA, 3 kademeli kalite profili (Düşük/Orta/Yüksek), yüksek piksel oranı & gölge/anizotropik filtreleme, cihaza duyarlı telsiz/ayar metinleri, üst bölgede kompakt telsiz, kesilmeyen enerji göstergesi ve cam dokunmatik düğmeler |
| v0.17.2 | Mobil kontrol ergonomisi: içeri/yukarı taşınmış yuvarlatılmış yarı saydam dokunmatik düğmeler, kalıcı kontrol boyutu (`Normal`/`Büyük`) ve yüksekliği (`Düşük`/`Orta`/`Yüksek`) ayarları, `getAppliedProfile()` doğrulama kancası |
| v0.18.0 | Yayın adayı optimizasyonları + çevre kalitesi & çarpışma cilası: boş `CombatFx` havuz gizleme/upload kapısı, görünmeyen yapı ışık atlama, `resources.setNight`/`syncStructureStates` önbelleği, `scene.dispose()` temizliği, `Radar` önbelleği, tek kaynak `src/world/landmarks.ts` (kemer sütunları geçilemez / açıklık geçilebilir, dev kristal, EM pilonu, bazalt, buzul + biyom oluşumu collider'ları), 12 biyoma özgü kaya geometrisi, katmanlı arazi/ufuk çizgisi, yüksek hız alt adım (anti-tunneling) çarpışma ve genişletilmiş eski kayıt kurtarma |
| v0.18.1 | Proje mimarisi ve depo temizliği: `src/{audio,ui,styles}`, `tests/{unit,integration,regression}`, ölü kod ve kullanılmayan eski görsel temizliği, `docs/ARCHITECTURE.md` ve güncellenen `AGENTS.md`/`README.md` |
| v0.18.2 | Terminal etkileşim cilası: okuma ilerlemesi (`0/8` → `7/8` → gizli düğme ve `Tüm kayıtlar arşivlendi · 8/8`), `readLogs` kalıcı kayıt + eski kayıt göçü, mükerrersiz `Arşiv · Hikâye Kayıtları (X/8)` listesi ve dokunmatik cihazlarda klavye kısayolu (`E`/`M`/`J`/`Space`) temizliği |
| v0.19.0 | Bağımsız son inceleme ve yayın hazırlığı: dış biyom kaynak kayıt/harcama P0 düzeltmesi, `earned` kaynaklarla onarılan rölelerin korunması, savunma/keşif kilitlenmesi düzeltmesi, zırh hız taşması düzeltmesi, dolu kargo ödül koruması, şarj menzilinde zorla kurtarma koruması, menü/modal ses ayrımı (`setAmbiencePaused`), `Ayarlar` ipucu CSS, dikey `#rotate-overlay` `inert` düzeltmesi, `CombatFx` enkaz rengi, `ResourceModels` kapasite (27), bazalt lav materyal izolasyonu, `Radar` ölçek eşitleme, tam GPU/BFCache temizliği ve yatay mobil düzen cilası |
| v1.0.0 | Resmî 1.0.0 sürümü: portföy README ve güncel ekran görüntüleri, sürüm senkronizasyonu ve GitHub Pages / Release yayını |

v0.1'de prototip oyuncuya hareketi, araziyi ve kamerayı denetleme olanağı verir. Kule sahnede yön bulma referansıdır. Onarım, çatışma ve kaynak ekonomisi sonraki sürümlerde açılır.
