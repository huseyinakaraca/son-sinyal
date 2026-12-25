# SON SİNYAL

SON SİNYAL, TypeScript ve Three.js ile geliştirilen, Vite tabanlı özgün bir tarayıcı oyunudur. Kapsam ve kilometre taşları [oyun tasarım belgesinde](docs/oyun-tasarimi.md), klasör yapısı ve bağımlılık kuralları [mimari rehberde](docs/ARCHITECTURE.md) bulunur.

## Klasör Düzeni

- `src/world/`: Deterministik seed tabanlı arazi, biyomlar, yapılar, anıtlar ve çarpışma kaynakları (Three.js/DOM bağımsız).
- `src/game/`: 60 Hz simülasyon, sürüş, savaş, enerji, hava, görev, hikâye ve kayıt mantığı (Three.js/DOM bağımsız).
- `src/render/`: Three.js sahnesi, prosedürel modeller, chunk yöneticisi ve parçacık havuzları.
- `src/audio/`: Sıfır harici varlıklı Web Audio API motoru (`audioManager.ts`, `audioConfig.ts`).
- `src/ui/` ve `src/styles/`: Arayüz modülleri ve ortak CSS tasarım sistemi (`main.css`).
- `tests/`: `unit/`, `integration/` ve `regression/` olarak sınıflandırılmış Vitest testleri.

## Geliştirme

- Bağımlılıkları `npm ci` ile kur. Kilit dosyasını bağımlılık değişiklikleriyle birlikte güncelle.
- `npm run dev` ile çalıştır. Değişiklikleri `npm test` ve `npm run build` ile doğrula. Görsel veya girdi değişikliklerinde masaüstü ve mobil görünümü de tarayıcıda dene.
- Simülasyon ve arazi örnekleme mantığını Three.js ve DOM'dan bağımsız tut. Three.js sahnesi simülasyon durumunu görselleştirir. Katmanlar arası döngüsel bağımlılık oluşturma.
- Prosedürel üretimde seed'i açıkça geçir. Kare içindeki yeni nesne oluşturma ve draw call sayısını gözet. Arazi üretimi değiştiğinde aynı seed ile kayıt uyumluluğunu incele.
- Türkçe kullanıcı arayüzünü ve klavye ile dokunmatik kontrolleri birlikte koru. Pencere odağını kaybettiğinde veya dokunma iptal edildiğinde hareket girdisini bırak.
- Harici varlık ve yeni çalışma zamanı bağımlılıklarını düşük tut. Üretim çıktısının sıkıştırılmamış toplam boyutu için hedef 2 MB'dir (tercihen < 1 MB).

## Git

- Anlamlı ve doğrulanmış aşamaları yerel commit'lere ayır.
- Kullanıcının açık onayı olmadan uzak repoya push yapma.
