# SON SİNYAL (Last Signal)

SON SİNYAL, çökmüş bir iletişim ağının izini sürdüğün üçüncü şahıs tarayıcı oyunudur. **v0.1.2** sürümünde altı tekerlekli keşif aracını Kızıl Düzlük'ün kayalıkları arasında sürerek ufuktaki çanak antenli röleye ulaşabilirsin.

Three.js · TypeScript · Vite · Vitest

![Kızıl Düzlük'te altı tekerlekli keşif aracı ve uzakta iletişim kulesi](docs/kizil-duzluk.webp)

## Yerelde çalıştır

Node.js 20 (20.19 ve üzeri) veya Node.js 22.12 ve üzeri gerekir. Tarayıcının WebGL 2 desteklemesi gerekir.

```sh
npm ci
npm run dev
```

Vite'ın gösterdiği yerel adresi aç. Telefonda denemek için bilgisayar ve telefonu aynı ağa bağla, `npm run dev -- --host 0.0.0.0` komutunu çalıştır ve Vite'ın gösterdiği ağ adresini telefonda aç.

## Kontroller

| İşlem | Masaüstü | Mobil |
| --- | --- | --- |
| İleri ve geri | `W` ve `S` veya yukarı ve aşağı oklar | Sağdaki yukarı ve aşağı düğmeleri basılı tut |
| Direksiyon | `A` ve `D` veya sol ve sağ oklar | Soldaki yön düğmelerini gazla birlikte kullan |
| Kamerayı döndür | Sahneyi fareyle sürükle | Sahneyi parmağınla sürükle |
| Kamerayı ortala | Sağ üstteki kamera düğmesi | Sağ üstteki hedef simgesi |

Araç konumu ve yönü aynı tarayıcıda otomatik kaydedilir. Araç durduğunda ekranın sağındaki hız göstergesi sıfıra iner. Uzakta görünen röle, araziyi keşfederken yön bulmak için kullanılabilir.

## Doğrulama ve dağıtım

```sh
npm test
npm run build
npm run preview
```

`npm test` seed ve arazi örneklerini, parça havuzunu, araç çarpışmalarını, kamera engellerini, girdi birleştirmeyi ve kayıt verisini kontrol eder. `npm run build` TypeScript denetimini çalıştırır ve statik siteyi `dist/` altında üretir. `npm run preview` ile üretim çıktısı yerelde denenebilir.

Arazi ve özgün düşük poligonlu modeller kodla üretilir. Araç ilerledikçe arazi parçaları havuzdan yeniden kullanılır. Kayalar her parça için GPU instancing ile çizilir. Tek çalışma zamanı bağımlılığı Three.js'tir.

Dört biyom, kaynak yönetimi, kule onarımı ve drone çatışmaları için [oyun tasarım belgesine](docs/oyun-tasarimi.md) bak.

[MIT lisansı](LICENSE)
