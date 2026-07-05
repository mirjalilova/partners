# 06. ID-CARD E-IMZO MOBILE — telefon orqali login va imzolash

Foydalanuvchida kompyuter/E-IMZO.exe bo'lmasa, u **ID-karta + NFC'li smartfon + E-IMZO ID-CARD ilovasi** bilan login qilishi va hujjat imzolashi mumkin. Sizning tizim (web yoki mobil ilova) **deeplink** orqali E-IMZO ID-CARD ilovasini chaqiradi, foydalanuvchi PIN kiritib ID-kartasini telefonga tekkizadi, imzo NIC tizimi orqali sizning serveringizga yetkaziladi.

## Talablar

**Tizimingizga (Klient IS):**
- Nginx + Redis o'rnatilgan
- Tizim internetdan HTTP/HTTPS orqali ochiq
- Doimiy **UPLOAD URL** (`https://partners.uz/frontend/mobile/upload`)
- NIC'da ro'yxatdan o'tib **SiteID** olingan (`config.properties` → `mobile.siteId`)

**Foydalanuvchiga:**
- ID-karta (chipli)
- NFC'li smartfon
- [E-IMZO ID-CARD ilovasi](https://play.google.com/store/apps/details?id=uz.yt.idcard.eimzo)
- Amaldagi ERI sertifikati

## Atamalar

| Atama | Ma'nosi |
|-------|---------|
| **SiteID** | Sizning UPLOAD URL identifikatoringiz (NIC beradi) |
| **DocumentID** | Har bir operatsiya (login/imzo) uchun unikal ID |
| **Challenge** | Tasodifiy belgilar + vaqt shtampidan iborat matn |
| **UPLOAD URL** | NIC tizimi tayyor PKCS#7'ni yuboradigan manzil — `https://<domen>/frontend/mobile/upload` |

## Login oqimi (mobil)

```
1. Frontend → POST /frontend/mobile/auth
   ← {status:1, siteId:"0000", documentId:"2944F1F2", challange:"F8D2..."}
2. Frontend challenge'dan xesh hosil qiladi va Deeplink yasab ochadi
   (E-IMZO ID-CARD ilovasi ochiladi: SiteID, DocumentID, xesh, CRC32)
3. Foydalanuvchi PIN kiritadi, ID-kartani telefonga tekkizadi
   → ilova imzoni NIC tizimiga yuboradi
   → NIC tizimi PKCS#7 Detached yasab SiteID bo'yicha UPLOAD URL'ga POST qiladi
     (bu so'rov Nginx orqali e-imzo-server'ning /frontend/mobile/upload'iga tushadi)
4. Frontend shu vaqtda /frontend/mobile/status'ni so'rab turadi:
   {status:2} = kutilmoqda, {status:1} = imzo keldi
5. Backend → POST /backend/mobile/authenticate/{DocumentID}
   ← {status:1, subjectCertificateInfo} → sessiya/JWT ochiladi
```

## Imzolash oqimi (mobil)

Login bilan bir xil, farqlari:
- Boshlash: `POST /frontend/mobile/sign` (challenge o'rniga faqat `documentId` qaytadi)
- Xesh **hujjatning o'zidan** olinadi
- Yakuniy tekshiruv: `POST /backend/mobile/verify` (body: `documentId` + `document` Base64)

## Endpointlar (JSON misollar)

### `POST /frontend/mobile/auth` — login boshlash

```bash
curl -X POST https://partners.uz/frontend/mobile/auth
```

```json
{
  "status": 1,
  "message": null,
  "siteId": "0000",
  "documentId": "2944F1F2",
  "challange": "F8D2181DC6C02EA819B88FF3EF49BE0C"
}
```

> Diqqat: maydon nomi rasmiy API'da `challange` (imloviy xato bilan) keladi.

### `POST /frontend/mobile/sign` — imzolash boshlash

```json
{ "status": 1, "siteId": "0000", "documentId": "850FF727" }
```

### Deeplink yasash

Deeplink tarkibi: `SiteID`, `DocumentID`, xesh (challenge yoki hujjatdan), `CRC32`. Tayyor kodlar:

- **Web (JS):** https://test.e-imzo.uz/demo/eimzoidcard/js/e-imzo-mobile.js
- **Flutter (Dart):** https://github.com/qo0p/E-IMZO-INTEGRATION — `lib/login_viewmodel.dart`, `deepLink()` funksiyasi
- **Android (Java):** https://github.com/qo0p/SampleAndroidAppCallDeeplinkEIMZO — `MainActivity.java`, `makeAndCallDeepLink()`

Kompyuter brauzeridan foydalanilsa, deeplink odatda **QR-kod** qilib ko'rsatiladi — foydalanuvchi telefon kamerasi bilan skanerlaydi.

### `POST /frontend/mobile/status` — holat so'rash (polling)

```bash
curl -X POST -d 'documentId=2944F1F2' https://partners.uz/frontend/mobile/status
```

```json
{ "status": 2 }
```

`2` — hali kutilmoqda, `1` — PKCS#7 keldi, manfiy — xato (05-hujjatdagi jadval).

### `GET /backend/mobile/authenticate/{DocumentID}` — login natijasi

```bash
curl -X GET -H 'X-Real-IP: 1.2.3.4' -H 'Host: partners.uz' \
  http://e-imzo-server:8080/backend/mobile/authenticate/2944F1F2
```

```json
{
  "status": 1,
  "subjectCertificateInfo": {
    "serialNumber": "7700000",
    "X500Name": "CN=IVANOV IVAN IVANOVICH,Name=IVAN,SURNAME=IVANOV,UID=400000000,1.2.860.3.16.1.2=30000000000000",
    "subjectName": {
      "UID": "400000000",
      "SURNAME": "IVANOV",
      "1.2.860.3.16.1.2": "30000000000000",
      "CN": "IVANOV IVAN IVANOVICH",
      "Name": "IVAN"
    },
    "validFrom": "2025-09-16 12:21:38",
    "validTo": "2027-09-16 23:59:59"
  }
}
```

### `POST /backend/mobile/verify` — imzolangan hujjatni tekshirish

```bash
curl -X POST -H 'X-Real-IP: 1.2.3.4' -H 'Host: partners.uz' \
  -d 'documentId=850FF727&document=AAAAA...' \
  http://e-imzo-server:8080/backend/mobile/verify
```

Body: URL-encoded `documentId` + `document` (foydalanuvchi hujjati, Base64).

```json
{
  "status": 1,
  "subjectCertificateInfo": {
    "serialNumber": "7700000",
    "subjectName": {
      "UID": "400000000",
      "SURNAME": "IVANOV",
      "1.2.860.3.16.1.2": "30000000000000",
      "CN": "IVANOV IVAN IVANOVICH",
      "Name": "IVAN"
    },
    "validFrom": "2025-09-16 12:21:38",
    "validTo": "2027-09-16 23:59:59"
  },
  "verificationInfo": {
    "policyIdentifiers": ["1.2.860.3.2.2.1.2.1", "1.2.860.3.2.2.1.2.2"],
    "signingTime": "2026-07-05 12:36:12",
    "timestampedTime": "2026-07-05 12:36:15"
  },
  "pkcs7Attached": "MIAGC.....AAAAA=="
}
```

`pkcs7Attached` — timestamp bilan tayyor PKCS#7 Attached; **shuni arxivda saqlaysiz**.

### `POST /frontend/mobile/upload` — NIC tizimi chaqiradi

Bu endpointni **siz chaqirmaysiz** — NIC tizimi tayyor PKCS#7'ni shu manzilga yuboradi. Vazifangiz: `https://partners.uz/frontend/mobile/upload` Nginx orqali e-imzo-server'ga proksilanganligini ta'minlash.

⚠ UPLOAD URL yo'li aynan `/frontend/mobile/upload` bo'lishi shart — boshqa prefiks qo'shsangiz (`/abcde/frontend/mobile/upload`) e-imzo-server 404 qaytaradi.

## Sozlash (`config.properties`)

```properties
mobile.siteId=0000                     # NIC bergan SiteID
mobile.storage.redis.host=127.0.0.1
mobile.storage.redis.password=test
mobile.storage.redis.db=1
```

Tekshirish:

```bash
curl -X POST https://partners.uz/frontend/mobile/auth
# {"status":1,"message":null,"siteId":"0000","documentId":"B7735734","challange":"AB8C2ED5..."}
```

## Polling bo'yicha tavsiya

`/frontend/mobile/status`ni 2–3 soniya oraliqda so'rang; `status: -2` kelsa (yozuv muddati o'tgan) jarayonni boshidan boshlang. Sekin internetda `-9` (vaqt oynasi oshdi) ko'p kelsa, `auth.service.valid.minutes.window` konfiguratsiyasini oshiring.
