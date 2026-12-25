# SON SİNYAL (Last Signal)

Çökmüş bir iletişim ağının izini sürdüğün, sıfır harici varlıkla tamamen prosedürel olarak üretilmiş üçüncü şahıs 3D keşif, hayatta kalma ve savaş tarayıcı oyunu.

**[Canlı Oyna → https://huseyinakaraca.github.io/son-sinyal/](https://huseyinakaraca.github.io/son-sinyal/)**

> **Sürüm:** `v0.19.0` · **Teknolojiler:** TypeScript · Three.js · Vite · Vitest · Web Audio API · **Lisans:** [MIT](LICENSE)
>
> *Otomatik dağıtım: `main` dalına yapılan her push `.github/workflows/deploy.yml` ile test edilip derlenir ve GitHub Pages üzerinden yayınlanır.*

![SON SİNYAL ana menü ekranı](docs/screenshots/ana-menu.jpg)

## Ekran Görüntüleri

| Gündüz Oynanış ve Kokpit HUD (Masaüstü) | Yatay Mobil Görünüm (Chrome Emülasyonu) |
| --- | --- |
| ![Gündüz oynanış HUD ekran görüntüsü](docs/screenshots/oynanis-hud.jpg) | ![Yatay mobil oynanış ekran görüntüsü](docs/screenshots/mobil-yatay.jpg) |

*(Ekran görüntüleri gerçek çalışan oyundan alınmıştır; `docs/` altındadır ve üretim `dist/` paketine dahil edilmez.)*

## Temel Oyun Mekanikleri

- **Altı tekerlekli keşif aracı:** Eğim fiziği, bağımsız süspansiyon tepkisi, 3 kademeli kaya çarpışmaları, hızlanmaya duyarlı tekerlek/fren/geri lambaları, gece farları ve dinamik hız FOV'u.
- **Enerji ve gece hayatta kalma:** Gündüz güneş şarjı, aktif iletişim kulelerinde yavaş şarj (**%60** sınırı), Güvenli Servis İstasyonu'nda hızlı şarj (**%100**), ekonomik düşük hız sürüşü, sabaha kadar bekleme (`06:00`), `%10` otomatik savunma rezervi ve mahsur kalmaya karşı güvenli alana çekme kurtarması.
- **Çatışma ve otomatik savunma:** Çift namlulu taret (`0,8` enerji/atış), otomatik savunma ayarı, aktif manuel atış avantajı (`×1.25` hasar), yönlü hasar flaşı, normal/kalkan/kritik isabet ayrımı ve **3 fazlı kalkanlı Final Muhafızı** boss karşılaşması.
- **Keşif ve kaynak yönetimi:** Dişli metal, çok yüzeyli kristal kümesi ve devre kartı (elektronik parça) modelleri, açılabilir erzak kasaları, yönlü yol tabelaları, topoğrafik **2D Dünya Haritası (`M`)** ve kalıcı manuel waypoint işaretleme.
- **Dinamik hava olayları:** Her biyoma özgü fırtına, kademeli başlangıç/bitiş, uyarı mesajları, görüş/radar/sürüş etkisi ve fiziksel sığınak koruması.

## Dört Bağlı Biyom

Yükleme ekranı olmadan tek bir seed tabanlı dünya içinde birbirine bağlı dört bölge:

| Biyom | Karakteristik Çevre & Mekanikler | Hava Olayı |
| --- | --- | --- |
| **Kızıl Düzlük** | Doğal kaya kemerleri, kum tepeleri, güvenli başlangıç alanı, 3 iletişim kulesi ve ilk keşif yapıları | Kum fırtınası |
| **Kristal Havzası** | Dev kristal koruları, hareketli EM anomali pilonları, enerji aktarımı gerektiren araştırma tesisi | Elektromanyetik parazit |
| **Kara Vadi** | Yüksek bazalt sütunları, nabız gibi atan lav çatlakları, çevresel ısı hasarı ve güç çekirdeği | Kül fırtınası |
| **Donmuş Kuzey** | Buzul duvarları, kaygan kar/buz sürüş fiziği, artan soğuk enerji tüketimi ve son veri istasyonu | Tipi |

## Hikâye, Görevler ve Araç Geliştirmeleri

- **8 aşamalı ana hikâye:** İletişim kulelerini onar → drone devriyelerini aş → araştırma üssü ve uzay gemisi enkazı → Kristal Havzası enerji sorunu → Kara Vadi güç çekirdeği → Donmuş Kuzey veri istasyonu → Sinyal Merkezi keşfi → Final Muhafızı ve son iletişim sinyali. Final sonrası serbest keşif devam eder.
- **Anlatım ve arşiv (`J`):** Merkezî veri terminalleri, öncelik kuyruklu ve duraklatmaya duyarlı erken telsiz yayınları (`Normal`/`Uzun`/`Manuel kapat`), okunmamış `YENİ` arşivi, 3 yan görev ve yerel başarımlar.
- **Araç geliştirme (`U`):** Güvenli Servis İstasyonu'nda **7 seviyeli yükseltme** (batarya, motor, zırh, kargo, radar, güneş paneli, taret) ve araç üzerinde görünen **5 modüler ekipman** (ek batarya, yan zırh, gelişmiş radar anteni, gece görüşü, çevre kalkanı). İstasyon dışında önizleme ve istasyon işaretleme sunulur.

## Kontroller

> **Mobil yönlendirme:** Mobil cihazlarda oyun **yalnızca yatay (landscape)** modda oynanır. Telefon dikey tutulduğunda simülasyon duraklatılır ve animasyonlu döndürme ekranı gösterilir; yatay çevrildiğinde oyun kaldığı yerden devam eder. Destekleyen tarayıcılarda tam ekran ve yatay kilit (`screen.orientation.lock`) isteğe bağlı olarak denenir.

| İşlem | Masaüstü | Mobil (Yatay) |
| --- | --- | --- |
| İleri ve geri | `W` / `S` veya `↑` / `↓` | Sağda **Gaz / İleri** ve **Fren / Geri** |
| Direksiyon | `A` / `D` veya `←` / `→` | Solda **Sola / Sağa** yön düğmeleri |
| Ateş | `Space` | Sağda **Ateş** düğmesi |
| Kamerayı döndür / ortala | Fare sürükle / sağ üst düğme | Parmağınla sürükle / sağ üst simge |
| Etkileşim / Onarım | `E` | Yaklaşınca beliren etkileşim düğmesi |
| Bakım / Geliştir | `B` / `U` | Alt araç çubuğu |
| Görevler / Harita / Menü | `J` / `M` / `Esc` | Alt araç çubuğu |

## Prosedürel Üretim ve Teknik Mimari

- **Tek çalışma zamanı bağımlılığı:** `Three.js` (sıfır harici doku, 3D model, font veya ses dosyası).
- **Katman ayrımı ([`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)):**
  - `src/world/` — Deterministik seed tabanlı arazi, biyom yükseklik formülleri, kaya/yapı/kasa ve anıt yerleşimi (`landmarks.ts`).
  - `src/game/` — Three.js ve DOM'dan bağımsız 60 Hz sabit zaman adımlı simülasyon, sürüş/eğim fiziği, savaş, enerji, hava, yükseltme, hikâye, yön algılama ve sürümlü `localStorage` kayıtları.
  - `src/render/` — Prosedürel araç, taret, drone/boss, yapılar, biyom mega-yapıları, chunk yöneticisi, GPU `InstancedMesh` ve parçacık havuzları.
  - `src/audio/` — `DynamicsCompressorNode`, eşzamanlı ses sınırı (`MAX_CONCURRENT_VOICES = 8`) ve kategori soğuma süreli (`CATEGORY_COOLDOWN_MS`) katmanlı Web Audio API sentezleyici (`audioManager.ts`, `audioConfig.ts`).
  - `src/ui/` ve `src/styles/` — Arayüz modülleri (menü, radar, dünya haritası, bakım, kargo, geliştirme, görevler, terminal, telsiz) ve ortak CSS tasarım sistemi (`main.css`).
  - `tests/` — `unit/` (20), `integration/` (2) ve `regression/` (13) olarak sınıflandırılmış 35 test dosyası.
- **Gizlilik ve veri güvenliği:** Analitik, reklam, takip kodu veya harici sunucu iletişimi yoktur. Tüm ayarlar ve kayıtlar yalnızca tarayıcının yerel `localStorage` alanında saklanır.

> **Kayıt uyarısı:** Tarayıcılar `localStorage` verilerini *origin* bazında ayırır. `https://huseyinakaraca.github.io/son-sinyal/` adresi `http://localhost:5173/` adresinden farklı bir origin olduğu için yerel geliştirme kayıtları canlı demoya otomatik olarak taşınmaz.

## Testler ve Üretim Boyutu

- **Otomatik testler:** `npm test` — **35 dosya, 146/146 test geçti** (Vitest).
- **Üretim derlemesi:** `dist/` toplam **~777,3 kB** sıkıştırılmamış (**~215,5 kB** gzip) — 1 MB hedefinin altında ve 2 MB üst sınırından çok uzakta.
- **Otomatik dağıtım:** `.github/workflows/deploy.yml` her `main` push işleminde (veya manuel tetiklemede) `npm ci` → `npm test` → `VITE_BASE_PATH=/son-sinyal/ npm run build` adımlarını çalıştırır ve yalnızca `dist/` çıktısını resmi GitHub Pages Actions ile yayınlar.

## Yerel Kurulum

Node.js **20.19+** veya **22.12+** ve WebGL 2 destekli bir tarayıcı gerekir.

```sh
npm ci
npm run dev       # Yerel geliştirme sunucusu
npm test          # Otomatik testleri çalıştır
npm run build     # TypeScript kontrolü ve üretim derlemesi (dist/)
npm run preview   # Üretim derlemesini yerelde önizle
```

## Bilinen Sınırlamalar

- Mobil düzen ve yatay döndürme ekranı Chrome DevTools emülasyonunda doğrulanmıştır; fiziksel telefon dokunmatiği, çentik/Safe Area ve `screen.orientation.lock` davranışı yayın sonrasında gerçek cihazda test edilmelidir.
- Prosedürel Web Audio sentezleyici kod ve birim testleriyle doğrulanmıştır; gerçek hoparlörden miks ve duyum kalitesi otomatik ortamda fiziksel olarak dinlenmemiştir.
- Sayısal FPS ve bellek değerleri otomatik tarayıcı politikası nedeniyle ölçülmemiş ve raporlarda uydurulmamıştır.

## Lisans

Bu proje [MIT Lisansı](LICENSE) ile lisanslanmıştır.
