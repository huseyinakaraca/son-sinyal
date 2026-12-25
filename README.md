# SON SİNYAL (Last Signal)

SON SİNYAL, çökmüş bir iletişim ağının izini sürdüğün üçüncü şahıs tarayıcı oyunudur. **v0.15.0 (Final Visual & Audio Polish)** sürümünde dört biyoma özgü sakin ortam parçacıkları ve lastik toz/kar izleri, hareketli EM anomali pilonları ve lav parlaması, rover fren/geri vites lambaları, kritik zırh dumanı, boss/final efektleri, dinamik sıkıştırıcılı (DynamicsCompressor) ve soğuma kontrollü katmanlı Web Audio sentezleyici, ince UI geçişleri, sadeleştirilmiş maliyet/ödül rozetleri ve mobilde yalnızca yatay ekran (landscape-only) desteği yer alır.

Three.js · TypeScript · Vite · Vitest

![Kızıl Düzlük'te altı tekerlekli keşif aracı ve uzakta iletişim kulesi](docs/kizil-duzluk.webp)

## Yerelde çalıştır

Node.js 20 (20.19 ve üzeri) veya Node.js 22.12 ve üzeri gerekir. Tarayıcının WebGL 2 desteklemesi gerekir.

```sh
npm ci
npm run dev
```

Vite'ın gösterdiği yerel adresi aç. Telefonda denemek için bilgisayar ve telefonu aynı ağa bağla, `npm run dev -- --host 0.0.0.0` komutunu çalıştır ve Vite'ın gösterdiği ağ adresini telefonda aç.

## Ana menü ve ayarlar

Oyun, aracın ve çölün yavaş bir kamera hareketiyle gösterildiği ana menüyle açılır. Menü açıkken simülasyon ve oyun saati ilerlemez, kayıt yazılmaz. Sürüm bilgisi `package.json` ile otomatik senkronizedir.

- **Devam Et** kayıtlı yolculuğu sürdürür. Kayıt yoksa devre dışıdır.
- **Yeni Oyun** kayıt varsa önce onay ister. Onaylarsan kayıt silinir ve oyun baştan başlar.
- **Ayarlar** grafik kalitesi (*Düşük* / *Yüksek*), otomatik savunma, kamera sarsıntısı ve ses seviyelerini (ana, efekt, ambiyans, sessize alma) yönetir. Seçimler ayrı bir `son-sinyal:settings` kaydında tutulur.
- Oyun içinde **Esc** tuşu veya araç çubuğundaki **Menü** düğmesi menüyü açar. Menüde Esc oyuna döner.

## Dört biyom ve dinamik hava olayları

Yükleme ekranı olmadan birbirine bağlı dört biyom (`src/world/biomes.ts`, `src/world/terrain.ts`, `src/game/weather.ts`):

- **Kızıl Düzlük:** Kum tepeleri, kaya kümeleri, başlangıç güvenli alanı, 3 iletişim kulesi ve ilk 4 keşif yapısı. Hava olayı: **Kum fırtınası**.
- **Kristal Havzası:** Mor/turkuaz kristal oluşumları, kademeli havza arazisi ve enerji aktarımı (15 enerji) gerektiren araştırma tesisi. Hava olayı: **Elektromanyetik parazit**.
- **Kara Vadi:** Bazalt sütunları, volkanik teraslar, lav çatlakları ve kayıp güç çekirdeği. Hava olayı: **Kül fırtınası**.
- **Donmuş Kuzey:** Kar tepeleri, buz düzlükleri, kaygan sürüş fiziği ve son veri istasyonu. Hava olayı: **Tipi**.

`M` tuşu veya araç çubuğundaki **Harita** düğmesiyle yumuşatılmış 2D dünya haritası, simge açıklamaları ve hedef işaretleme açılır. Fiziksel sığınak yapıları ve başlangıç güvenli alanı HUD üzerinde ayrı gösterilir.

## Enerji ve gece hayatta kalma

Merkezi enerji yapılandırması (`src/game/energyConfig.ts`, `src/game/energy.ts`):

- **Aktif kule şarjı:** Onarılmış iletişim kulelerinin yakınında (14 m), araç dururken ve çatışma yokken gece/gündüz **%60** sınırına kadar yavaş şarj sağlar.
- **Servis istasyonu:** Güvenli Servis İstasyonu'nda (13 m) gece/gündüz **%100**'e kadar hızlı şarj yapılır.
- **Ekonomik sürüş ve silah maliyeti:** Düşük hızlarda sürüş enerji tüketimi azalır. Enerji kristali **+30** puan şarj eder; taret atışı **0,8** enerji tüketir.
- **Otomatik savunma rezervi:** Enerji **%10**'un altına düştüğünde otomatik savunma durarak kaçış için rezerv korur; manuel `Space`/Ateş atışı kullanılabilir kalır.
- **Sabaha kadar bekleme:** Gece aktif çatışma yokken başlangıç güvenli alanında veya servis istasyonunda **06:00**'ya kadar beklenebilir.
- **Mahsur kalma kurtarması:** Enerji %0'a düşüp şarj erişimi kalmadığında veya dayanıklılık bittiğinde, envanter ve görev ilerlemesi korunarak güvenli alana çekme seçeneği açılır.

## Çatışma, devriyeler ve Final Muhafızı

- **12 biyom devriyesi + boss (`src/game/combatConfig.ts`, `src/game/combat.ts`):** Kızıl Düzlük'te 4 Gözcü ve 2 Muhafız; Kristal Havzası, Kara Vadi ve Donmuş Kuzey'de birer Gözcü ve Muhafız devriyesi bulunur. Başlangıç çevresindeki 36 m güvenli alan korunur.
- **Saldırı uyarısı ve geri bildirim:** Düşmanlar ağır saldırı öncesi görsel ısınma/parlama uyarısı verir. İsabet ve patlamalarda sönümlü kamera sarsıntısı (ayarlardan kapatılabilir) ve kırmızı vinyet uyarısı çalışır.
- **Otomatik savunma tareti:** Menzil (46 m) içindeki saldırgan ve görünür dronları hedefler, iki namludan dönüşümlü ateş eder. Atış başına **0,8 enerji** tüketir. Ayarlardan kapatılıp manuel `Space` / **Ateş** kullanılabilir.
- **Final Muhafızı (`boss-1`):** Sinyal Merkezi'ni koruyan özgün 6 rotorlu komuta dronudur (`src/render/drones.ts`). **Faz 1** (>%50 HP) çift ağır atış yapar; **Faz 2** (≤%50 HP) döngüsel enerji kalkanı (hasar ×0,25) ve 3'lü yaylım ateşi uygular.

## Hikâye, görevler ve araç geliştirme

- **8 aşamalı ana hikâye (`src/game/story.ts`):** 3 iletişim kulesi → drone devriyeleri → araştırma üssü ve enkaz → Kristal Havzası enerji aktarımı → Kara Vadi güç çekirdeği → Donmuş Kuzey veri istasyonu → Sinyal Merkezi keşfi → Final Muhafızı ve son sinyal.
- **Görevler ve arşiv (`J`):** Yan görevler anlık ilerleme sayaçlarıyla takip edilir (*Hurda Uzmanı*, *Devriye Avcısı*, *Saha Mühendisi*). Keşfedilen **Hikâye Kayıtları** aynı pencerede arşivlenir. Final ekranı yolculuk özetini gösterir ve final sonrası keşif devam eder.
- **Araç geliştirme (`U`):** Servis istasyonunda **7 seviyeli yükseltme** (batarya, motor, zırh, kargo, radar, güneş paneli, taret) ve **5 görsel modül** satın alınabilir; istasyon dışında yalnızca önizleme açılır.

## Prosedürel ses (Web Audio)

v0.9.6 ile harici ses dosyasına ihtiyaç duymadan katmanlı Web Audio API sentezleyici eklendi (`src/audio.ts`, `src/game/audioConfig.ts`): hıza duyarlı motor sesi, dört biyoma özgü yüzey/sürüş ve fırtına ambiyansı, taret, drone, patlama, hasar, toplama, şarj, radar, uyarı, arayüz, görev ve final sesleri. Eşzamanlı ses sınırı (`MAX_CONCURRENT_VOICES = 8`), ana/efekt/ambiyans seviye kontrolleri, sessize alma ve sekme gizlendiğinde duraklatma desteklenir. *Not: Otomatik/tarayıcı doğrulama ortamında hoparlörden fiziksel duyum doğrulanmamıştır.*

## Kontroller

> **Mobil yönlendirme:** Mobil cihazlarda oyun **yalnızca yatay (landscape)** modda oynanır. Telefon dikey tutulduğunda simülasyon duraklatılır ve döndürme ekranı gösterilir; yatay çevrildiğinde oyun kaldığı yerden devam eder.

| İşlem | Masaüstü | Mobil (Yatay) |
| --- | --- | --- |
| İleri ve geri | `W` ve `S` veya yukarı ve aşağı oklar | Sağdaki yukarı ve aşağı düğmeleri basılı tut |
| Direksiyon | `A` ve `D` veya sol ve sağ oklar | Soldaki yön düğmelerini gazla birlikte kullan |
| Kamerayı döndür | Sahneyi fareyle sürükle | Sahneyi parmağınla sürükle |
| Kamerayı ortala | Sağ üstteki kamera düğmesi | Sağ üstteki hedef simgesi |
| Ateş | `Space` | Sağ alttaki **Ateş** düğmesi |
| Etkileşim / Onarım | 9–11,5 m içinde `E` | Yaklaşınca görünen etkileşim düğmesi |
| Araç bakımı | `B` | Araç çubuğunda **Bakım** |
| Araç geliştirme | `U` | Araç çubuğunda **Geliştir** |
| Görevler & arşiv | `J` | Araç çubuğunda **Görevler** |
| Dünya haritası | `M` | Araç çubuğunda **Harita** |
| Menü / Ayarlar | `Esc` | Araç çubuğunda **Menü** |

## Teknik mimari

- `src/game` saf TypeScript simülasyonunu (sürüş ve eğim fiziği, çarpışma, enerji, envanter, savaş, biyom/hava, yükseltme, hikâye, kamera engeli, sürümlü LocalStorage kayıtları) içerir.
- `src/world` seed tabanlı arazi, biyom yükseklik formülleri, kaya ve yapı yerleşimini üretir.
- `src/render` Three.js ile araç, süspansiyon, taret, drone/boss, yapılar, GPU instancing ve parçacık havuzlarını çizer.
- `src/audio.ts` sıfır harici varlıklı Web Audio sentezleyiciyi yönetir.
- `src/main.ts` girdiler, 60 Hz sabit simülasyon döngüsü, çizim ve HUD'u birleştirir. Tek çalışma zamanı bağımlılığı Three.js'tir.

## Doğrulama ve dağıtım

```sh
npm test
npm run build
npm run preview
```

Son doğrulama sonuçları ve sürüm geçmişi için [geliştirme durumu](docs/DEVELOPMENT_STATUS.md) ve [oyun tasarım belgesine](docs/oyun-tasarimi.md) bak.

[MIT lisansı](LICENSE)
