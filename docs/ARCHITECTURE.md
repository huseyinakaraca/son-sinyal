# SON SİNYAL — Mimari Rehberi (`v0.18.1`)

Bu belge, SON SİNYAL kod tabanının katmanlı yapısını, bağımlılık yönlerini ve temel teknik kararlarını özetler.

## Klasör Yapısı

```text
son-sinyal/
├── .github/workflows/deploy.yml   # Otomatik test, derleme ve GitHub Pages yayını
├── docs/
│   ├── ARCHITECTURE.md            # Bu belge: klasör düzeni ve sistem ilişkileri
│   ├── AUDIO_ASSETS.md            # Prosedürel Web Audio mimari notu
│   ├── DEVELOPMENT_STATUS.md      # Sürüm geçmişi ve doğrulama kayıtları
│   ├── oyun-tasarimi.md           # Tasarım kapsamı ve sürüm kilometre taşları
│   └── screenshots/               # Gerçek oyundan alınan README ekran görüntüleri
├── src/
│   ├── main.ts                    # Uygulama giriş noktası ve 60 Hz döngü orkestrasyonu
│   ├── vite-env.d.ts              # Derleme zamanı sabitleri (__APP_VERSION__)
│   ├── world/                     # Deterministik arazi, biyomlar ve yerleşim (DOM/Three.js yok)
│   │   ├── terrain.ts             # Seed tabanlı yükseklik alanı, yol ve chunk koordinatları
│   │   ├── biomes.ts              # 4 biyom ağırlıkları, sürtünme, enerji ve tehlike eğrileri
│   │   ├── structures.ts          # 8 keşif/görev yapısı ve hikâye kayıtları
│   │   ├── landmarks.ts           # Anıtsal oluşumlar ve katı silindir collider'ları (tek kaynak)
│   │   ├── crates.ts              # Açılabilir erzak kasaları
│   │   └── obstacles.ts           # Kaya kademeleri, biyom çıkıntıları ve NearbyObstacles önbelleği
│   ├── game/                      # Saf oyun simülasyonu ve durum kuralları (DOM/Three.js yok)
│   │   ├── drive.ts               # Sürüş fiziği, alt adımlı çarpışma ve kurtarma
│   │   ├── camera.ts              # Kamera açıklık raycast testi
│   │   ├── clock.ts               # Gündüz-gece döngüsü ve güneş gücü
│   │   ├── combat.ts              # Dron AI, 3 fazlı boss, taret ve görüş hattı (LOS)
│   │   ├── combatConfig.ts        # Savaş denge sabitleri
│   │   ├── energy.ts              # Şarj kaynakları, sabaha kadar bekleme ve mahsur kalma
│   │   ├── energyConfig.ts        # Enerji denge sabitleri
│   │   ├── weather.ts             # Dinamik hava olayları ve sığınak hesabı
│   │   ├── weatherConfig.ts       # Hava olayı sabitleri
│   │   ├── supplies.ts            # Envanter, kaynak toplama, bakım ve kargo atma
│   │   ├── upgrades.ts            # 7 seviyeli yükseltme ve 5 modül kuralları
│   │   ├── mission.ts             # Röle onarımı, savunma/keşif ve etkileşim kuralları
│   │   ├── story.ts               # 8 aşamalı ana hikâye, yan görevler ve başarımlar
│   │   ├── radio.ts               # Öncelik kuyruklu telsiz yayınları
│   │   ├── save.ts                # Sürümlü localStorage kayıt ve göç (v1–v4)
│   │   ├── settings.ts            # Grafik, ses, UI ölçeği, telsiz ve mobil kontrol ayarları
│   │   ├── input.ts               # Klavye/dokunmatik girdi yönetimi
│   │   └── orientation.ts         # Yatay mobil yönlendirme ve tam ekran desteği
│   ├── render/                    # Three.js sahne ve prosedürel 3D varlık üretimi
│   │   ├── scene.ts               # Sahne, ışıklandırma, kalite profilleri ve bellek temizliği
│   │   ├── chunks.ts              # Arazi chunk havuzu ve 12 biyoma özgü kaya geometrisi
│   │   ├── sand.ts                # Prosedürel zemin mikro-dokusu ve teker temas gölgesi
│   │   ├── sky.ts                 # 3 katmanlı ufuk silüeti ve biyom uyumlu gökyüzü shader'ı
│   │   ├── parts.ts               # Düşük poligonlu vertex-color geometri yardımcısı
│   │   ├── rover.ts               # Altı tekerlekli keşif aracı ve modül görselleri
│   │   ├── turret.ts              # Çift namlulu taret modeli
│   │   ├── drones.ts              # Gözcü, Muhafız ve Final Muhafızı modelleri
│   │   ├── relay.ts               # İletişim kulesi ve gökyüzü sinyal ışını
│   │   ├── structures.ts          # 8 keşif yapısının prosedürel modelleri
│   │   ├── landmarks.ts           # Anıtsal biyom oluşumlarının modelleri
│   │   ├── resources.ts           # Metal, kristal ve elektronik parça modelleri
│   │   ├── props.ts               # Tabelalar, enkazlar, kasalar ve biyom çıkıntıları
│   │   ├── combatFx.ts            # Havuzlanmış mermi, duman, parlama ve parçalanma efektleri
│   │   ├── dust.ts                # Tekerlek toz/kar izi havuzu
│   │   └── weatherFx.ts           # Hava parçacık havuzu
│   ├── audio/                     # Sıfır harici dosyalı Web Audio API motoru
│   │   ├── audioConfig.ts         # Kategoriler, bus eşlemesi, cooldown ve varsayılan seviyeler
│   │   └── audioManager.ts        # DynamicsCompressor, voice cap ve prosedürel sentezleyici
│   ├── ui/                        # DOM/Canvas kullanıcı arayüz modülleri
│   │   ├── icons.ts               # Prosedürel inline SVG ikonları
│   │   ├── menu.ts                # Ana menü ve ayarlar penceresi
│   │   ├── radar.ts               # Taktik radar ve aktif hedef kartı
│   │   ├── worldMap.ts            # Topoğrafik 2D dünya haritası ve waypoint
│   │   ├── maintenance.ts         # Bakım ve şafak bekleme arayüzü
│   │   ├── cargoUi.ts             # Kompakt kargo yönetim penceresi
│   │   ├── upgradesUi.ts          # Araç yükseltme ve modül ekranı
│   │   ├── missionsUi.ts          # Görevler, hikâye kayıtları, telsiz arşivi ve başarımlar
│   │   ├── terminalUi.ts          # Merkezî veri terminali ekranı
│   │   └── radioUi.ts             # Süreli/manuel telsiz bandı
│   └── styles/
│       └── main.css               # Ortak bilim kurgu tasarım sistemi ve yatay mobil düzen
└── tests/
    ├── unit/                      # Saf modül ve birim testleri (20 dosya)
    ├── integration/               # Çoklu sistem ve tam akış testleri (2 dosya)
    └── regression/                # Sürüm kalite ve hata önleme testleri (11 dosya)
```

## Bağımlılık Yönü (Döngüsüz)

```text
main.ts
 ├── ui/ ─────────► game/ , world/ , audio/audioConfig.ts
 ├── render/ ─────► game/ , world/ , three
 ├── audio/ ──────► world/biomes.ts , game/weatherConfig.ts
 ├── game/ ───────► world/ , audio/audioConfig.ts
 └── world/ ──────► (yaprak katman: Three.js ve DOM bağımlılığı yok)
```

- `src/world/` ve `src/game/` katmanları tamamen **Three.js ve DOM'dan bağımsızdır**; bu sayede tüm fizik, savaş, görev, kayıt ve arazi testleri Vitest altında hızlıca çalışır.
- `src/audio/audioConfig.ts` yaprak yapılandırma modülüdür; `src/game/settings.ts` yalnızca buradan tip ve varsayılanları okur.

## Temel Teknik Kararlar

- **60 Hz sabit zaman adımı:** Simülasyon `DRIVE_STEP = 1/60` ile ilerler; yüksek hızda nesne içinden geçmeyi (anti-tunneling) önlemek için uzun adımlar alt adımlara bölünür.
- **Tek kaynaklı dünya & çarpışma:** Anıtsal oluşumlar (`world/landmarks.ts`) ve biyom çıkıntıları (`world/obstacles.ts`) tek deterministik listeden üretilir; `render/` modelleri ile `game/` çarpışma/kamera/LOS kontrolleri aynı koordinatları paylaşır.
- **Performans & havuzlama:** Arazi chunk'ları yeniden kullanılır; kayalar ve çevre objeleri `InstancedMesh` ile çizilir; `CombatFx` boşken havuzlarını gizler ve GPU yüklemesini atlar; `scene.dispose()` tüm benzersiz geometri/materyal/gölge haritalarını temizler.
- **Kayıt uyumluluğu:** Tüm kayıtlar yalnızca yerel `localStorage` anahtarlarında (`son-sinyal:checkpoint`, `son-sinyal:settings`, `son-sinyal:autostart`) tutulur; `v1`–`v4` kayıt göçü korunur.
- **Dağıtım:** Vite `VITE_BASE_PATH` ile hem yerel (`./`) hem GitHub Pages (`/son-sinyal/`) alt dizininde derlenir; `.github/workflows/deploy.yml` her `main` push işleminde test → derleme → Pages yayını yürütür.
