# SON SİNYAL (Last Signal)

SON SİNYAL, çökmüş bir iletişim ağının izini sürdüğün üçüncü şahıs tarayıcı oyunudur. **v0.2.0** sürümünde altı tekerlekli keşif aracınla Kızıl Düzlük'ü keşfet, enerjini yönet ve sınırlı kargo alanına metal, enerji kristali ve elektronik parça topla.

Three.js · TypeScript · Vite · Vitest

![Kızıl Düzlük'te altı tekerlekli keşif aracı ve uzakta iletişim kulesi](docs/kizil-duzluk.webp)

## Yerelde çalıştır

Node.js 20 (20.19 ve üzeri) veya Node.js 22.12 ve üzeri gerekir. Tarayıcının WebGL 2 desteklemesi gerekir.

```sh
npm ci
npm run dev
```

Vite'ın gösterdiği yerel adresi aç. Telefonda denemek için bilgisayar ve telefonu aynı ağa bağla, `npm run dev -- --host 0.0.0.0` komutunu çalıştır ve Vite'ın gösterdiği ağ adresini telefonda aç.

## Oynanış

- Röleyi yön işareti olarak kullan. Yol üzerinde ilk üç kaynak türünü bulabilirsin. Bir kaynağa yaklaşık 2,4 metre yaklaşınca araç onu otomatik olarak toplar. Envanter toplam **18 birim** alır.
- Gaz veya geri komutu enerji tüketir. Pedalı bırakınca güneş panelleri aküyü şarj eder. Enerji azaldıkça araç yavaşlar.
- Sert kaya ve röle çarpışmaları dayanıklılığı düşürür. Hasarlı araç daha yavaş hareket eder.
- HUD enerji, dayanıklılık, kargo kapasitesi ve her kaynak türünün miktarını gösterir. Konum, yön, enerji, dayanıklılık ve toplanan kaynaklar tarayıcıda otomatik kaydedilir. Önceki sürümden kalan konum kayıtları v0.2 ile açılır.

## Kontroller

| İşlem | Masaüstü | Mobil |
| --- | --- | --- |
| İleri ve geri | `W` ve `S` veya yukarı ve aşağı oklar | Sağdaki yukarı ve aşağı düğmeleri basılı tut |
| Direksiyon | `A` ve `D` veya sol ve sağ oklar | Soldaki yön düğmelerini gazla birlikte kullan |
| Kamerayı döndür | Sahneyi fareyle sürükle | Sahneyi parmağınla sürükle |
| Kamerayı ortala | Sağ üstteki kamera düğmesi | Sağ üstteki hedef simgesi |

## Teknik mimari

- `src/game` sabit zaman adımlı araç simülasyonunu, çarpışma etkisini, enerji ve envanter kurallarını, kamera engel hesabını ve sürümlü LocalStorage kayıtlarını içerir.
- `src/world` dünya tohumundan arazi yüksekliğini ve kaya konumlarını üretir. Kaynak noktaları da aynı tohumla tekrar üretilebilir.
- `src/render` ortamı, altı tekerlekli aracı, röleyi ve kaynakları Three.js ile prosedürel olarak çizer. Arazi parçaları yeniden kullanılır. Kayalar, küçük taşlar ve kaynak modelleri GPU instancing ile çizilir.
- `src/main.ts` klavye ve dokunmatik girdileri, simülasyonu, çizimi ve HUD'u birleştirir. Tek çalışma zamanı bağımlılığı Three.js'tir.

## Doğrulama ve dağıtım

```sh
npm test
npm run build
npm run preview
```

`npm test` araziyi, araç çarpışmalarını, kamera engellerini, altı tekerleğin zemin temasını, enerji ve kargo kurallarını, girdileri ve kayıt geçişini kontrol eder. `npm run build` TypeScript denetimini çalıştırır ve statik siteyi `dist/` altında üretir. `npm run preview` ile üretim çıktısı yerelde denenebilir.

v0.2.0 üretim çıktısı dört dosyada **537.770 bayt (537,8 kB)**. Dosyaları ayrı ayrı gzip ile sıkıştırınca toplam **141.949 bayt (141,9 kB)**. Bu sayfadaki ekran görüntüsü oyun çıktısının dışında tutulur.

Dört biyom, kaynak yönetimi, kule onarımı ve drone çatışmaları için [oyun tasarım belgesine](docs/oyun-tasarimi.md) bak.

[MIT lisansı](LICENSE)
