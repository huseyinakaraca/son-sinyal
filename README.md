# SON SİNYAL

Çökmüş bir iletişim ağını yeniden ayağa kaldırmaya çalıştığın, harici model, doku veya ses dosyası kullanmadan tamamen prosedürel olarak üretilmiş 3D bir keşif ve hayatta kalma tarayıcı oyunu.

**[Canlı Oyna → huseyinakaraca.github.io/son-sinyal](https://huseyinakaraca.github.io/son-sinyal/)**

`v0.19.0` · TypeScript · Three.js · Vite · Vitest · Web Audio API · [MIT](LICENSE)

![SON SİNYAL ana menü](docs/screenshots/ana-menu.jpg)

## Oyun Özellikleri

- **Arazi ve sürüş:** Altı tekerlekli keşif aracı; eğim fiziği, süspansiyon tepkisi, üç kademeli kaya çarpışması, gece farları ve engel duyarlı takip kamerası.
- **Enerji ve gece döngüsü:** Gündüz güneş şarjı, aktif iletişim kulelerinde ve servis istasyonunda şarj, ekonomik sürüş, sabaha kadar bekleme ve mahsur kalmaya karşı güvenli alana çekilme.
- **Savaş ve savunma:** Devriye gezen drone'lar, isteğe bağlı otomatik veya manuel çift namlulu savunma tareti, görüş hattı engelleme ve isabet türüne göre ses/parçacık geri bildirimi.
- **Keşif ve ilerleme:** Seed tabanlı dünyada araştırma yapıları, enkazlar, erzak kasaları, yönlü yol tabelaları, topoğrafik 2D dünya haritası ve kalıcı hedef işaretleme.
- **Araç geliştirme ve kargo:** Servis istasyonunda seviyeli sistem yükseltmeleri, araç üzerinde görünen modüler ekipmanlar ve miktar seçip onaylayarak düzenlenebilen kargo yönetimi.

## Dört Bağlı Biyom

Tek bir seed tabanlı dünya içinde yükleme ekranı olmadan bağlanan dört bölge:

| Biyom | Arazi ve Atmosfer | Hava Olayı |
| --- | --- | --- |
| **Kızıl Düzlük** | Kum tepeleri, erozyonlu kaya kemerleri, başlangıç bölgesi ve iletişim kuleleri | Kum fırtınası |
| **Kristal Havzası** | Kademeli havzalar, dev kristal kümeleri ve elektromanyetik anomali pilonları | Elektromanyetik parazit |
| **Kara Vadi** | Altıgen bazalt sütunları, kül zemini ve ısı yayan lav çatlakları | Kül fırtınası |
| **Donmuş Kuzey** | Buzul duvarları, kaygan kar/buz yüzeyi ve soğuk kaynaklı ek enerji tüketimi | Tipi |

## Ekran Görüntüleri

Masaüstü oynanış, kaya kemeri, servis istasyonu, kule ve kokpit arayüzü:

![Masaüstü oynanış ekranı](docs/screenshots/oynanis-hud.jpg)

Yatay mobil kontroller *(Chrome mobil emülasyonu — fiziksel telefon görüntüsü değildir)*:

![Yatay mobil oynanış ekranı](docs/screenshots/mobil-yatay.jpg)

Dört bağlı biyomu ve keşif rotalarını gösteren 2D dünya haritası:

![Dört biyomlu dünya haritası](docs/screenshots/dunya-haritasi.jpg)

## Kontroller

| İşlem | Masaüstü | Mobil (Yatay) |
| --- | --- | --- |
| İleri / geri | `W` / `S` veya `↑` / `↓` | Sağda gaz ve fren |
| Direksiyon | `A` / `D` veya `←` / `→` | Solda yön düğmeleri |
| Ateş | `Space` | Sağda ateş düğmesi |
| Kamera | Fare sürükle | Parmağınla sürükle |
| Etkileşim / Onarım | `E` | Yaklaşınca beliren düğme |
| Bakım / Geliştir | `B` / `U` | Alt araç çubuğu |
| Görevler / Harita / Menü | `J` / `M` / `Esc` | Alt araç çubuğu |

Mobil cihazlarda oyun yalnızca yatay modda oynanır; telefon dikey tutulduğunda simülasyon otomatik duraklatılır ve yatay dönüş ekranı gösterilir.

## Mimari, Prosedürel Üretim ve Optimizasyon

- **Katmanlı mimari:** Simülasyon (`src/game/`) ve deterministik dünya üretimi (`src/world/`) Three.js ve DOM'dan tamamen ayrılmıştır. Görselleştirme (`src/render/`), Web Audio sentezleyici (`src/audio/`), arayüz (`src/ui/`) ve tasarım sistemi (`src/styles/`) ayrı katmanlardadır; döngüsüz bağımlılık yapısı korunur.
- **Sıfır harici varlık:** Tek çalışma zamanı bağımlılığı `Three.js`'tir. Tüm 3D modeller, 12 biyoma özgü kaya geometrisi, arazi mikro-dokuları ve katmanlı ses efektleri (motor, yüzey, biyom ambiyansı, çatışma, arayüz) çalışma zamanında kodla üretilir.
- **Optimizasyon:** Sabit boyutlu arazi chunk havuzu, GPU `InstancedMesh`, boş efekt havuzlarının gizlenmesi ve GPU buffer yüklemesinin atlanması, görünmeyen yapıların ışık güncellemesini durdurma ve kaynak `dispose()` temizliği uygulanır.
- **Test ve paket boyutu:** Vitest ile `unit/`, `integration/` ve `regression/` altında **35 dosya, 146/146 otomatik test** bulunur. Üretim çıktısı (`dist/`) **~777 kB sıkıştırılmamış (`~216 kB` gzip)** boyutundadır.
- **Otomatik dağıtım:** `main` dalına yapılan her push, `.github/workflows/deploy.yml` ile test edilip derlenir ve GitHub Pages üzerinden yayınlanır.

Ayrıntılı belgeler: [Mimari Rehberi](docs/ARCHITECTURE.md) · [Tasarım Belgesi](docs/oyun-tasarimi.md) · [Geliştirme Durumu](docs/DEVELOPMENT_STATUS.md) · [Geliştirici Kuralları](AGENTS.md)

## Yerel Kurulum

Node.js **20.19+** veya **22.12+** ve WebGL 2 destekli bir tarayıcı gerekir.

```sh
npm ci
npm run dev       # Geliştirme sunucusu
npm test          # Otomatik testler
npm run build     # TypeScript kontrolü ve üretim derlemesi
npm run preview   # Üretim paketini yerelde önizle
```

## Bilinen Sınırlamalar

- Kayıtlar tarayıcı `localStorage` alanında *origin* bazında tutulur; yerel geliştirme kayıtları canlı GitHub Pages adresine taşınmaz.
- Mobil arayüz görseli Chrome emülasyonundan alınmıştır; dokunmatik ergonomi, yön kilidi ve ses dengesi cihazdan cihaza farklılık gösterebilir.
- Görsel ve ses üretimi tamamen prosedürel olduğundan detay seviyesi harici varlık kullanan yapımlara kıyasla daha sadedir.

## Lisans

Bu proje [MIT Lisansı](LICENSE) ile lisanslanmıştır.
