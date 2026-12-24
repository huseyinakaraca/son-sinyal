# Ses Varlıkları (v0.8.0)

Bu sürümde modüler `AudioManager` altyapısı (`src/audio.ts`, `src/game/audioConfig.ts`) eklendi. Telifli veya doğrulanmamış hiçbir ses dosyası indirilmedi; **oyun şu an güvenli biçimde sessiz çalışır**.

Kullanım hakkı açık veya kendi ürettiğin ses dosyalarını `public/audio/` dizinine aşağıdaki adlarla eklediğinde altyapı doğrudan kullanılmaya hazırdır:

| Dosya | Kategori | Döngü |
| --- | --- | --- |
| `public/audio/engine.ogg` | Motor ve tekerlek | Evet |
| `public/audio/weather.ogg` | Fırtına ve çevre ambiyansı | Evet |
| `public/audio/pickup.ogg` | Kaynak toplama | Hayır |
| `public/audio/charge.ogg` | Şarj başlangıcı | Hayır |
| `public/audio/turret.ogg` | Taret atışı | Hayır |
| `public/audio/drone.ogg` | Drone atışı ve imha | Hayır |
| `public/audio/damage.ogg` | Hasar darbesi | Hayır |
| `public/audio/ui.ogg` | Menü etkileşimi | Hayır |
| `public/audio/quest.ogg` | Görev başarısı | Hayır |
| `public/audio/warning.ogg` | Kritik uyarı | Hayır |
