# SON SİNYAL (Last Signal)

SON SİNYAL, çökmüş bir iletişim ağının izini sürdüğün üçüncü şahıs tarayıcı oyunudur. **v0.8.0** sürümünde dört bağlı biyom, dinamik hava olayları, 7 seviyeli araç geliştirme sistemi ve 5 modüler donanım, 8 aşamalı ana hikâye, Sinyal Merkezi final karşılaşması, yan görevler, başarımlar ve modüler ses altyapısı (lisanssız ses indirilmeden sessiz hazır) yer alır.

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

## Enerji ve gece hayatta kalma

v0.5.1, merkezi enerji yapılandırmasıyla (`src/game/energyConfig.ts`, `src/game/energy.ts`) gece ve çatışma enerji yönetimini dengeler:

- **Aktif kule şarjı:** Onarılmış iletişim kulelerinin yakınında (14 m), araç dururken ve çatışma yokken gece/gündüz **%60** sınırına kadar yavaş şarj sağlar.
- **Servis istasyonu:** Güvenli Servis İstasyonu'nda (13 m) gece/gündüz **%100**'e kadar hızlı şarj yapılır.
- **Ekonomik sürüş ve silah maliyeti:** Düşük hızlarda sürüş enerji tüketimi azalır. Enerji kristali **+30** puan şarj eder; taret atışı **0,8** enerji tüketir.
- **Otomatik savunma rezervi:** Enerji **%10**'un altına düştüğünde otomatik savunma durarak kaçış için rezerv korur; manuel `Space`/Ateş atışı kullanılabilir kalır.
- **Sabaha kadar bekleme:** Gece aktif çatışma yokken başlangıç güvenli alanında veya servis istasyonunda **06:00**'ya kadar beklenebilir.
- **Mahsur kalma kurtarması:** Gece şarj erişimi olmadan enerji %0'a düşerse veya dayanıklılık biterse, envanter ve görev ilerlemesi korunarak güvenli alana çekme seçeneği açılır.

## Dünya ve keşif yapıları

v0.5.0, mevcut Kızıl Düzlük çölünü dört özgün low-poly yapı ve yol çevresi detaylarıyla zenginleştirir (`src/world/structures.ts`, `src/render/structures.ts`, `src/render/props.ts`):

- **Güvenli Servis İstasyonu:** Başlangıç bölgesine yakın araç giriş platformu, tamir köprüsü, güneş panelleri ve bakım etkileşimi (`E` veya düğme).
- **Terk Edilmiş Araştırma Üssü:** Laboratuvar modülü, iletişim antenleri ve kısa hikâye kayıtları sunan veri terminali.
- **Uzay Gemisi Enkazı:** Kuma gömülü hasarlı gövde, kırık kanat, itici motor ve tek seferlik değerli parça/veri modülü (**+1 metal, +2 elektronik parça**).
- **Maden Tesisi:** Çıkarım kulesi, konveyör hattı, silolar ve tek seferlik kristal rezervleri (**+2 metal, +2 enerji kristali**).
- **Çevre çeşitliliği ve teknik bütünlük:** Yol işaret levhaları, terk edilmiş kasalar ve küçük enkaz parçaları GPU instancing ile yerleştirilir. Tüm yapılar seed tabanlı, kayalar/kaynaklar/kulelerle çakışmayacak şekilde üretilir; araç çarpışması, kamera engeli ve savaş görüş hattı kurallarına dahildir.
- **Keşif görev zinciri:** Savunma görevi tamamlandıktan sonra 4 aşamalı **Keşif görevi** açılır (Araştırma üssü terminali → Enkaz veri modülü → Maden kaynakları → Servis istasyonu). Tamamlandığında tek seferlik **3 metal, 3 enerji kristali ve 2 elektronik parça** ödülü verilir. Önceki v0.4.1 kayıtları doğrudan uyumludur.

## Çatışma ve savunma tareti

v0.4.0 ve v0.4.1, Gözcü ve Muhafız dronları ile aracın çift namlulu savunma taretini işlevsel hale getirir (`src/game/combat.ts`, `src/game/combatConfig.ts`, `src/render/combatFx.ts`):

- **Yapay zekâ:** Dronlar devriye, algılama, takip, saldırı ve devriyeye dönüş durumları arasında geçiş yapar. Başlangıç çevresindeki 36 m yarıçaplı güvenli alana girmezler. Arazi, kayalar ve kulelerle görüş hattı kontrolü uygulanır. Saldırı öncesi tepki süresi (algılama ve ısınma) ile atışlar arası aralık oyuncuya manevra alanı tanır.
- **Gözcü ve Muhafız:** 4 Gözcü (hızlı, 55 HP, 6 hasar, 1,85 s atış aralığı) ve 2 Muhafız (zırhlı, 165 HP, 13 hasar, 2,25 s atış aralığı, çift silah podu) güvenli alan dışında devriye gezer. Yok edildiklerinde kargo kapasitesine uygun kaynak düşürürler. Gece kırmızı ışık ve mermi parlaması güçlendirilir.
- **Otomatik savunma ve taret:** Menzil (46 m) içindeki saldırgan ve görünür dronları öncelikli hedef alır, hareket öngörüsü ve eğimli atış açısıyla otomatik nişan alıp ateş eder. Her atış **1,5 enerji** tüketir ve hafif geri tepme ile namlu parlaması üretir. Ayarlardan otomatik savunma açılıp kapatılabilir; **Space** (mobil: **Ateş**) manuel atışı korur. Hedeflenen dron üzerinde turkuaz hedef işareti ve belirgin sağlık çubuğu görünür.
- **Savunma görevi:** Üç iletişim kulesi aktif olduğunda **3 Gözcü ve 1 Muhafız** görevi açılır. Tamamlandığında tek seferlik **3 metal, 2 enerji kristali ve 2 elektronik parça** ödülü verilir. Önceki v4 kayıtlarında üç kuleyi tamamlamış oyuncular göreve doğrudan erişir.
- **Kurtarma:** Araç dayanıklılığı sıfırlanırsa ilerleme, kaynaklar ve kuleler korunarak **Güvenli Alana Çek ve Onar** seçeneği sunulur.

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
| Ateş | `Space` | Sağ alttaki **Ateş** düğmesi |
| Kule onarımı / Yapı etkileşimi | 9–11,5 m içinde `E` | Yaklaşınca görünen **Onar** veya etkileşim düğmesi |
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

v0.8.0 üretim çıktısı dört dosyada **659.761 bayt (659,8 kB)**. Dosyaları ayrı ayrı gzip ile sıkıştırınca toplam **179.720 bayt (179,7 kB)**. Bu sayfadaki ekran görüntüsü oyun çıktısının dışında tutulur.

Dört biyom, kaynak yönetimi, kule onarımı ve drone çatışmaları için [oyun tasarım belgesine](docs/oyun-tasarimi.md) bak.

[MIT lisansı](LICENSE)
