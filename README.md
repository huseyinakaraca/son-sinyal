# SON SİNYAL (Last Signal)

SON SİNYAL, çökmüş bir iletişim ağının izini sürdüğün üçüncü şahıs tarayıcı oyunudur. **v0.3.5** sürümünde altı tekerlekli keşif aracınla Kızıl Düzlük'te kaynak topla, aracına bakım yap ve üç iletişim kulesini yeniden devreye al.

Three.js · TypeScript · Vite · Vitest

![Kızıl Düzlük'te altı tekerlekli keşif aracı ve uzakta iletişim kulesi](docs/kizil-duzluk.webp)

## Yerelde çalıştır

Node.js 20 (20.19 ve üzeri) veya Node.js 22.12 ve üzeri gerekir. Tarayıcının WebGL 2 desteklemesi gerekir.

```sh
npm ci
npm run dev
```

Vite'ın gösterdiği yerel adresi aç. Telefonda denemek için bilgisayar ve telefonu aynı ağa bağla, `npm run dev -- --host 0.0.0.0` komutunu çalıştır ve Vite'ın gösterdiği ağ adresini telefonda aç.

## Ana menü

Oyun, aracın ve çölün yavaş bir kamera hareketiyle gösterildiği ana menüyle açılır. Menü açıkken simülasyon ve oyun saati ilerlemez, kayıt yazılmaz.

- **Devam Et** kayıtlı yolculuğu sürdürür. Kayıt yoksa devre dışıdır.
- **Yeni Oyun** kayıt varsa önce onay ister. Onaylarsan kayıt silinir ve oyun baştan başlar.
- **Ayarlar** grafik kalitesini seçtirir. *Düşük* gölgeleri kapatır ve çözünürlüğü 1× ile sınırlar, *Yüksek* mevcut görünümü korur. Seçim ayrı bir `son-sinyal:settings` kaydında tutulur.
- Oyun içinde **Esc** tuşu veya envanter panelindeki **Menü** düğmesi menüyü açar. Menüde Esc oyuna döner.

## Düşman drone modelleri

v0.3.4, iki düşman drone modelini görsel örnek olarak ekler. **Gözcü** küçük ve çevik, **Muhafız** büyük, zırhlı ve çift silah modüllüdür. Başlangıç yolunun kuzeyinde ikisi de havada süzülür. Rotorlar döner ve kırmızı ışıklar nabız gibi atar. Örnekler zararsızdır: çarpışma, radar işareti, yapay zekâ, saldırı veya hasar yoktur. Modeller `src/render/drones.ts` içinde `Parts` ile üretilir.

## Savunma taret modeli

v0.3.5, araçın çatısındaki `defense-mount` noktasına kompakt bir çift namlulu taret takar (`src/render/turret.ts`). Beyaz ve turuncu zırh, koyu metal gövde, döner taban ve turkuaz hedefleme sensörü içerir. Yatay dönüş (`yaw`) ve dikey dönüş (`pitch`) ayrı hareketli parçalardır. Tarama çapı radar ve antenin dışında kalır. Bu sürüm yalnızca görsel modeldir: ateş etme, hedefleme, hasar ve satın alma yoktur.

## Oynanış

- **İlk sinyal** görevinde bir kuleye 25 metre yaklaşarak onu keşfet. 9 metre içinde **E** tuşuna bas veya **Onar** düğmesine dokun. Her onarım **1 metal ve 1 elektronik parça** tüketir. Kule ışıkları turuncudan turkuaza döner.
- Radarın üstü aracın ileri yönünü gösterir. 60 metre içindeki kareler envanter renkleriyle eşleşen kaynakları, turuncu ve turkuaz işaretler arızalı ve aktif kuleleri gösterir. Menzil dışındaki en yakın arızalı kuleyi çemberin kenarındaki okla takip et. Hedef panelindeki açı kuzeyden saat yönünde ölçülür.
- İlk üç kaynak türü başlangıcın kuzeyindeki yol üzerindedir. Bir kaynağa yaklaşık 2,4 metre yaklaşınca araç onu otomatik olarak toplar. Envanter **18 birim** alır. Onarım malzemesi eksikken envanter dolarsa **Bırak** düğmesi fazla kaynağı ilk konumuna geri koyar.
- Bir oyun günü 10 dakika sürer. Pusulanın altındaki saat ilk sürüşte 07:00'yi gösterir. Bakım menüsünde ve sekme gizliyken saat durur. Kayıt yüklediğinde kaldığın saatten devam edersin.
- Gaz veya geri komutu enerji tüketir. Pedalı bırakınca güneş panelleri 06:00–18:00 arasında aküyü şarj eder. Hava kararınca farlar otomatik açılır. Gece bakım menüsünde enerji kristaliyle şarj yapabilirsin.
- Sert kaya ve röle çarpışmaları dayanıklılığı düşürür. Hasarlı araç daha yavaş hareket eder.
- HUD enerji, dayanıklılık, envanter ve görev ilerlemesini gösterir. Konum, yön, enerji, dayanıklılık, toplanan kaynaklar, keşif adımı ve onarılan kuleler aynı tarayıcıda otomatik kaydedilir. v0.1 ve v0.2 kayıtları ilk kayıtta v0.3 biçimine geçer.

## Kontroller

| İşlem | Masaüstü | Mobil |
| --- | --- | --- |
| İleri ve geri | `W` ve `S` veya yukarı ve aşağı oklar | Sağdaki yukarı ve aşağı düğmeleri basılı tut |
| Direksiyon | `A` ve `D` veya sol ve sağ oklar | Soldaki yön düğmelerini gazla birlikte kullan |
| Kamerayı döndür | Sahneyi fareyle sürükle | Sahneyi parmağınla sürükle |
| Kamerayı ortala | Sağ üstteki kamera düğmesi | Sağ üstteki hedef simgesi |
| Kule onarımı | 9 m içinde `E` | Kuleye yaklaşınca görünen **Onar** düğmesi |
| Araç bakımı | `B` ile aç, `Tab` ve `Enter` ile seç, `Esc` ile kapat | Envanterde **Bakım** düğmesine ve istediğin işleme dokun |

Bakım menüsü açıkken simülasyon durur. 2 metal dayanıklılığı 25 puan, 1 enerji kristali enerjiyi 20 puan artırır. Her iki gösterge de %100 ile sınırlıdır. Kargo kapasitesi 4 metal ve 2 elektronik parçayla bir kez 18'den 24'e çıkar. Her işlemden sonra harcanan malzemeler ve araç durumu otomatik kaydedilir.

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

`npm test` araziyi, araç çarpışmalarını, kamera engellerini, altı tekerleğin zemin temasını, enerji ve kargo kurallarını, hedef seçimini, kule onarımını, girdileri ve kayıt geçişini kontrol eder. `npm run build` TypeScript denetimini çalıştırır ve statik siteyi `dist/` altında üretir. `npm run preview` ile üretim çıktısı yerelde denenebilir.

v0.3.5 üretim çıktısı dört dosyada **572.470 bayt (572,5 kB)**. Dosyaları ayrı ayrı gzip ile sıkıştırınca toplam yaklaşık **152 kB**. Bu sayfadaki ekran görüntüsü oyun çıktısının dışında tutulur.

Dört biyom, kaynak yönetimi, kule onarımı ve drone çatışmaları için [oyun tasarım belgesine](docs/oyun-tasarimi.md) bak.

[MIT lisansı](LICENSE)
