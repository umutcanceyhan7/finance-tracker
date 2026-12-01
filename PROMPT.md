# Görev: "Harcamalarım" uygulamasını Firebase'de yayınla

Bu klasör hazır bir projedir. Uygulama kodu yazılmış ve denenmiştir. Senin işin Firebase tarafını kurmak, yayınlamak ve çalıştığını kanıtlamak.

## Uygulama ne yapar
- Halkbank kredi kartı ekstresi PDF'lerini tarayıcıda okur. PDF sunucuya gitmez.
- Her harcama için bir hash üretir. Aynı harcama ikinci kez eklenmez.
- Harcamaları ekstre dönemine ve kategoriye göre gösterir.
- Veriyi Firestore'da `users/{uid}/docs/{docId}` yolunda tutar.
- Sadece Google ile giriş vardır. Sadece `umutcanceyhan@gmail.com` veri görebilir.

## Klasördeki dosyalar
- `public/index.html` — uygulamanın tamamı (tek dosya)
- `firestore.rules` — güvenlik kuralları
- `firestore.indexes.json` — boş, indeks gerekmiyor
- `firebase.json` — Hosting ve Firestore ayarı
- `.stack.yml` — onaylı sapmalar (my-stack skill'ine göre)
- `tasks/todo.md` — iş listesi, bitirdikçe kanıtıyla işaretle

## Kesin kurallar
1. **Faturalandırma bağlama.** Proje Spark (ücretsiz) planda kalır. Blaze isteyen hiçbir servisi açma (Cloud Functions, App Hosting, Cloud Storage, Identity Platform).
2. **`public/index.html` içindeki `Core` bölümüne dokunma** (`fold`, `hash`, `parseHalkbank`, `kindOf`, `buildRecords`). Bu kod değişirse hash'ler değişir ve mükerrer kontrolü bozulur.
3. **`firestore.rules` dosyasını gevşetme.** E-posta adresi kurallarda ve `index.html` içindeki `ALLOWED_EMAIL` sabitinde aynı olmalı.
4. Google dışında giriş yöntemi açma.
5. Bir adım başarısız olursa dur ve Umutcan'a sor. Başka bölge, başka servis veya geçici çözüm deneme.

## Adımlar
1. **Proje.** Umutcan'a sor: mevcut bir Firebase projesi mi kullanılacak, yenisi mi açılacak? Yeni açılacaksa önerilen kimlik `harcamalarim-<kısa-ek>`. Plan Spark olmalı. `.firebaserc` dosyasını bu proje kimliğiyle yaz.
2. **Web uygulaması.** Projeye bir web uygulaması kaydet (ör. `firebase apps:create WEB harcamalarim`) ve varsayılan Hosting sitesine bağlı olduğunu doğrula. Sayfa ayarını `/__/firebase/init.js` adresinden alır. Kodun içine config yazman gerekmez.
3. **Giriş.** Authentication'da Google sağlayıcısını aç. Destek e-postası `umutcanceyhan@gmail.com`. Başka sağlayıcı kapalı kalsın. Bunu CLI ile yapamıyorsan konsol yolunu Umutcan'a ver.
4. **Firestore.** `(default)` veritabanını Native modda, **`europe-west1`** konumunda oluştur. Konum sonradan değiştirilemez, oluşturmadan önce kontrol et.
5. **Yayın.** `firebase deploy --only firestore:rules,hosting`
6. **Kural testi.** Emulator ile (`@firebase/rules-unit-testing`) ya da konsoldaki Rules Playground ile şu dört durumu dene ve sonucu yaz:
   - Giriş yok → `users/x/docs/meta` okuma: **reddedilmeli**
   - Başka Google hesabı, kendi uid'i → okuma ve yazma: **reddedilmeli**
   - `umutcanceyhan@gmail.com`, `email_verified: true`, sağlayıcı `google.com`, kendi uid'i → okuma ve yazma: **izin verilmeli**
   - Aynı hesap, başka birinin uid yolu → **reddedilmeli**
7. **Sayfa kontrolü.** Yayın adresini aç:
   - "Google ile giriş yap" düğmesi görünüyor mu?
   - `/__/firebase/init.js` ve `/__/firebase/10.14.1/firebase-app-compat.js` 200 dönüyor mu? (10.14.1 bulunamazsa güncel bir 10.x sürümüne çevir, üç script satırında aynı sürümü kullan.)
   - Tarayıcı konsolunda hata var mı?

## Umutcan'ın yapacağı son deneme (sen yapamazsın, PDF'ler onda)
Giriş yaptıktan sonra iki ekstreyi yükleyecek. Yeni kayıt sayısı ve toplam, ekstredeki değerlerle aynı olmalı.

Aynı PDF ikinci kez yüklenince "0 yeni kayıt" yazmalı.

## Açık konu (Umutcan'a sor)
- **App Check kurulmadı.** my-stack'te "her projede açık" kuralı var. Kurulsun mu, yoksa bu proje için sapma olarak `.stack.yml`'a mı yazılsın?

## Bitince bildir
- Proje kimliği ve yayın adresi
- Her adımın kanıtı (komut çıktısı ya da ekran görüntüsü)
- Kural testinin dört sonucu
- Yapamadığın ya da emin olmadığın her şey
