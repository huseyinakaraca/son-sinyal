# SON SİNYAL

Çökmüş bir iletişim ağını yeniden ayağa kaldırmaya çalıştığın, harici model veya ses dosyası kullanmadan prosedürel olarak üretilmiş 3D bir keşif ve hayatta kalma tarayıcı oyunu.

**[Canlı Oyna → huseyinakaraca.github.io/son-sinyal](https://huseyinakaraca.github.io/son-sinyal/)**

`v0.19.0` · TypeScript · Three.js · Vite · Web Audio API · [MIT](LICENSE)

![SON SİNYAL ana menü](docs/screenshots/ana-menu.jpg)

## Özellikler

- **Arazi ve sürüş:** Altı tekerlekli keşif aracı, eğime duyarlı fizik, üç kademeli kaya çarpışması ve dinamik takip kamerası.
- **Dört bağlı biyom:** Yükleme ekranı olmadan bağlanan Kızıl Düzlük, Kristal Havzası, Kara Vadi ve Donmuş Kuzey; her bölgede farklı yüzey, tehlike ve hava olayı.
- **Enerji ve gece döngüsü:** Gündüz güneş şarjı, aktif kulelerde ve servis istasyonunda şarj, ekonomik sürüş, sabaha kadar bekleme ve mahsur kalmaya karşı kurtarma.
- **Savaş ve keşif:** Devriye gezen drone'lar, isteğe bağlı otomatik veya manuel savunma tareti, araştırma yapıları, kargo yönetimi ve kademeli araç geliştirmeleri.
- **Prosedürel üretim:** Tüm 3D modeller, arazi dokuları ve katmanlı Web Audio sesleri çalışma zamanında kodla üretilir; kayıtlar yalnızca tarayıcının yerel depolama alanında tutulur.

## Ekran Görüntüleri

Masaüstü oynanış ve kokpit arayüzü:

![Masaüstü oynanış ekranı](docs/screenshots/oynanis-hud.jpg)

Yatay mobil kontroller *(Chrome mobil emülasyonu — fiziksel telefon görüntüsü değildir)*:

![Yatay mobil oynanış ekranı](docs/screenshots/mobil-yatay.jpg)

Dört bağlı biyomu gösteren 2D dünya haritası:

![Dört biyomlu dünya haritası](docs/screenshots/dunya-haritasi.jpg)

## Kontroller

| İşlem | Masaüstü | Mobil (Yatay) |
| --- | --- | --- |
| Sürüş | `W` `A` `S` `D` / Yön tuşları | Solda yön, sağda gaz ve fren |
| Ateş | `Space` | Sağda ateş düğmesi |
| Kamera | Fare sürükle | Parmağınla sürükle |
| Etkileşim | `E` | Yaklaşınca beliren düğme |
| Bakım / Geliştir | `B` / `U` | Alt araç çubuğu |
| Görevler / Harita / Menü | `J` / `M` / `Esc` | Alt araç çubuğu |

Mobil cihazlarda oyun yatay modda oynanır; telefon dikey tutulduğunda otomatik olarak duraklatılır.

## Mimari ve Teknik Özet

Simülasyon ve dünya üretimi Three.js ve DOM'dan ayrı tutulmuştur; bu sayede çekirdek mantık Vitest altında doğrudan test edilir.

- **Otomatik testler:** `146/146` geçti (`35` dosya)
- **Üretim paketi:** `~777 kB` sıkıştırılmamış (`~216 kB` gzip)
- **Ayrıntılı belgeler:** [Mimari Rehberi](docs/ARCHITECTURE.md) · [Tasarım Belgesi](docs/oyun-tasarimi.md) · [Geliştirme Durumu](docs/DEVELOPMENT_STATUS.md) · [Geliştirici Kuralları](AGENTS.md)

## Yerel Kurulum

Node.js 20.19+ veya 22.12+ ve WebGL 2 destekli bir tarayıcı gerekir.

```sh
npm ci
npm run dev       # Geliştirme sunucusu
npm test          # Otomatik testler
npm run build     # TypeScript kontrolü ve üretim derlemesi
npm run preview   # Üretim paketini yerelde önizle
```

## Bilinen Sınırlamalar

- Tarayıcılar `localStorage` verilerini *origin* bazında ayırdığı için yerel geliştirme kayıtları canlı GitHub Pages adresine otomatik taşınmaz.
- Mobil arayüz görseli Chrome emülasyonundan alınmıştır; gerçek cihaz ergonomisi ve hoparlör ses dengesi tarayıcıya ve cihaza göre değişebilir.
- Görseller ve sesler tamamen prosedürel üretildiğinden detay seviyesi ve ses zenginliği harici varlık kullanan ticari yapımlarla kıyaslanmamalıdır.

## Lisans

[MIT Lisansı](LICENSE)
