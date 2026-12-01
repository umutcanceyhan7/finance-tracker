# Harcamalarım — Firebase kurulumu

## Amaç
Tek sayfalık harcama uygulamasını Firebase Hosting'de ücretsiz planda yayınlamak. Sadece umutcanceyhan@gmail.com Google hesabı veri görebilir.

## İşler
- [x] Firebase projesi (Spark, faturalandırma yok) — `finance-tracker-uc26`, `billingEnabled: false`
- [x] Web uygulaması kaydı — `1:813626922494:web:ddeb37eb11848294bedcaf`. Yayın GitHub Pages; config `public/firebase-config.js` içinde
- [x] Google ile giriş açık, başka sağlayıcı kapalı — API: `[google.com: enabled]`, destek e-postası umutcanceyhan@gmail.com. Yetkili alan adı: umutcanceyhan.com
- [x] Firestore `(default)`, Native, `europe-west1`
- [x] `firebase deploy --only firestore:rules` — kurallar yayında. Sayfa GitHub Pages ile yayınlanır (umutcanceyhan.com/finance-tracker)
- [x] Kural testleri — `npm run test:rules`, 7/7 geçti (4 zorunlu durum + 3 ek)
- [x] Umutcan'ın kendi denemesi: giriş + iki PDF — Umutcan onayladı, sayılar doğru (2026-12-01). İlk deneme 'Missing or insufficient permissions' verdi: büyük olasılıkla App Check öncesi önbellekteki eski sayfa.

## Açık sorular
- [x] App Check kuruldu (reCAPTCHA Enterprise, Firestore için zorunlu). Umutcan onayladı: 2026-12-01.

## Review
(Kurulumdan sonra doldur: ne yapıldı, kanıtlar, kalan işler.)
