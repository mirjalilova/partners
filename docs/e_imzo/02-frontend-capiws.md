# 02. Frontend: CAPIWS protokoli va JSON formatlari

Frontend E-IMZO.exe bilan **lokal WebSocket** orqali gaplashadi. Har bir chaqiruv — bitta WebSocket sessiya: ulanish → JSON so'rov yuborish → JSON javob olish → ulanish yopiladi.

## WebSocket manzili

```js
// e-imzo.js ichida:
URL = (window.location.protocol === 'https:'
        ? 'wss://127.0.0.1:64443'    // HTTPS sahifadan — TLS port
        : 'ws://127.0.0.1:64646')    // HTTP sahifadan — oddiy port
      + '/service/cryptapi'
```

Agar brauzerda E-IMZO kengaytmasi o'rnatilgan bo'lsa, `CAPIWS` o'rniga `EIMZOEXT` obyekti ishlatiladi (e-imzo.js buni avtomatik aniqlaydi).

## So'rov/javob umumiy formati

**So'rov** (WebSocket'ga yuboriladigan JSON):

```json
{
  "plugin": "plugin_nomi",
  "name": "funksiya_nomi",
  "arguments": ["arg1", "arg2"]
}
```

**Javob** — har doim JSON, muvaffaqiyat belgisi `success`:

```json
{ "success": true,  ...natija maydonlari... }
{ "success": false, "reason": "Xato sababi" }
```

## Pluginsiz (tizim) buyruqlar

### `version` — E-IMZO versiyasi

So'rov / javob:

```json
{ "name": "version" }

{ "success": true, "major": "4", "minor": "60" }
```

`major*100 + minor >= 336` bo'lsa — yangi API (aks holda foydalanuvchidan E-IMZO'ni yangilash so'raladi).

### `apikey` — domen uchun API-KEY o'rnatish

Har sahifa yuklanganda, boshqa funksiyalardan **oldin** chaqiriladi:

```json
{
  "name": "apikey",
  "arguments": [
    "localhost", "96D0C1491615C82B9A54D9989779DF825B690748224C2B04F500F370D51827CE2644D8D4A82C18184D73AB8530BB8ED537269603F61DB0D03D2104ABF789970B",
    "127.0.0.1", "A7BCFA5D490B351BE0754130DF03A068F855DB4333D43921125B9CF2670EF6A40370C646B90401955E1F7BC9CDBF59CE0B2C5467D820BE189C845D0B79CFC96F"
  ]
}

{ "success": true }
```

### `apidoc` — lokal API hujjatini olish

```json
{ "name": "apidoc" }
```

Brauzerda ko'rish: `http://127.0.0.1:64646/apidoc.html`

## `pfx` plugini (PFX fayl kalitlari)

### `list_all_certificates` — barcha sertifikatlarni ro'yxatlash

```json
{ "plugin": "pfx", "name": "list_all_certificates" }
```

Javob:

```json
{
  "success": true,
  "certificates": [
    {
      "disk": "C:",
      "path": "\\DSKEYS",
      "name": "DS3510251470014.pfx",
      "alias": "cn=aliyev vali,1.2.860.3.16.1.1=123456789,1.2.860.3.16.1.2=12345678901234,o=\"OOO EXAMPLE\",serialnumber=5F1E8CA1,validfrom=2025.01.15 10:00:00,validto=2027.01.15 10:00:00,t=direktor"
    }
  ]
}
```

`alias` — vergul bilan ajratilgan X.500 satri. Undan `CN`, `INN` (`1.2.860.3.16.1.1`), `PINFL` (`1.2.860.3.16.1.2`), `O`, `T`, `SERIALNUMBER`, `VALIDFROM`, `VALIDTO`, `UID` ajratib olinadi.

### `load_key` — kalitni yuklash

```json
{
  "plugin": "pfx",
  "name": "load_key",
  "arguments": ["C:", "\\DSKEYS", "DS3510251470014.pfx", "cn=aliyev vali,...to'liq alias..."]
}

{ "success": true, "keyId": "a1b2c3d4-e5f6-..." }
```

`keyId` — **vaqtinchalik** identifikator; keyingi `create_pkcs7` chaqiruvlarida ishlatiladi.

### `verify_password` — parolni tekshirish (parol oynasini ochadi)

```json
{ "plugin": "pfx", "name": "verify_password", "arguments": ["<keyId>"] }

{ "success": true }
```

> Parolni sizning sahifangiz EMAS, E-IMZO.exe o'zi so'raydi — parol hech qachon frontend'ga kelmaydi.

### `change_password` — kalit parolini o'zgartirish

```json
{ "plugin": "pfx", "name": "change_password", "arguments": ["<keyId>"] }
```

## `ftjc` plugini (FT Java-karta / token)

### `list_all_keys`

```json
{ "plugin": "ftjc", "name": "list_all_keys", "arguments": [""] }

{
  "success": true,
  "tokens": [
    {
      "cardUID": "ABCD1234",
      "statusInfo": "...",
      "ownerName": "ALIYEV VALI",
      "info": "cn=aliyev vali,1.2.860.3.16.1.2=12345678901234,...x500 satri..."
    }
  ]
}
```

### `load_key` va `verify_pin`

```json
{ "plugin": "ftjc", "name": "load_key", "arguments": ["<cardUID>"] }
{ "success": true, "keyId": "..." }

{ "plugin": "ftjc", "name": "verify_pin", "arguments": ["<keyId>", "1"] }
{ "success": true }
```

PIN o'zgartirish: `change_pin`, argumentlari `["<keyId>", "1"]`.

## `pkcs7` plugini (imzo yaratish)

### `create_pkcs7` — asosiy imzolash funksiyasi

```json
{
  "plugin": "pkcs7",
  "name": "create_pkcs7",
  "arguments": [
    "PGRhdGE+...",   // 1. Imzolanadigan ma'lumot — BASE64 kodda
    "<id>",          // 2. Kalit identifikatori: keyId | "idcard" | "baikey" | "ckc"
    "no"             // 3. detached: "no"/"" — attached (asl hujjat ichida),
                     //    "yes" — detached (faqat imzo, asl hujjatsiz)
  ]
}
```

Javob:

```json
{
  "success": true,
  "pkcs7_64": "MIAGCSqGSIb...AAAA=",       // PKCS#7 hujjat (Base64)
  "signer_serial_number": "5F1E8CA1",       // imzolagan sertifikat seriyasi
  "signature_hex": "a88ab92b..."            // imzo (hex) — timestamp so'rash uchun
}
```

Chaqirilganda E-IMZO.exe foydalanuvchidan **parol so'raydi** (agar hali kiritilmagan bo'lsa).

### `attach_timestamp_token_pkcs7` — timestamp tokenni biriktirish

TSA'dan (E-IMZO-SERVER `/frontend/timestamp/pkcs7` yoki alohida TSA) olingan tokenni PKCS#7 ga qo'shish:

```json
{
  "plugin": "pkcs7",
  "name": "attach_timestamp_token_pkcs7",
  "arguments": ["<pkcs7_64>", "<signer_serial_number>", "<timestamp_token_64>"]
}

{ "success": true, "pkcs7_64": "MIAGCSqG...(timestamp bilan)" }
```

> Amalda osonroq yo'l: PKCS#7'ni to'g'ridan-to'g'ri E-IMZO-SERVER'ning `/frontend/timestamp/pkcs7` metodiga yuborish — u tayyor `pkcs7b64` qaytaradi (04-hujjatga qarang).

## `idcard` plugini (ID-karta, kartrider orqali)

ID-karta uchun alohida `load_key` shart emas — `create_pkcs7` da `id = "idcard"` yuborilaveradi. Karta ulanganligini tekshirish uchun plugin funksiyalari mavjud (`list_readers` va h.k. — to'liq ro'yxat `http://127.0.0.1:64646/apidoc.html` da).

## `EIMZOClient` wrapper (e-imzo-client.js)

Yuqoridagi past darajali chaqiruvlarni qo'lda yozmaslik uchun tayyor wrapper ishlatiladi:

| Funksiya | Vazifasi |
|----------|----------|
| `EIMZOClient.checkVersion(success, fail)` | Versiya tekshirish, `NEW_API` flagini o'rnatadi |
| `EIMZOClient.installApiKeys(success, fail)` | `EIMZOClient.API_KEYS` ro'yxatini o'rnatadi |
| `EIMZOClient.listAllUserKeys(idGen, uiGen, success, fail)` | PFX + token kalitlarini bitta ro'yxatga yig'adi. `success(items, firstId)` — har bir item: `{disk, path, name, alias, serialNumber, validFrom, validTo, CN, TIN, UID, PINFL, O, T, type: 'pfx'|'ftjc'}` |
| `EIMZOClient.loadKey(item, success, fail)` | `load_key` + `verify_password`/`verify_pin` → `success(keyId)` |
| `EIMZOClient.createPkcs7(keyId, data, timestamper, success, fail)` | `Base64.encode(data)` qilib `create_pkcs7` chaqiradi; `timestamper` berilsa timestamp'ni ham biriktiradi → `success(pkcs7_64)` |
| `EIMZOClient.changeKeyPassword(item, success, fail)` | Parol/PIN almashtirish |

Fayllarni olish: `test.e-imzo.uz/demo/` sahifasi ishlatadigan `e-imzo.js` va `e-imzo-client.js` (yoki demo PHP misoli `example.uz/php/demo/` ichida, `qo0p/e-imzo-doc` repoda havola qilingan).

## Xatolarni tutish

Har bir chaqiruvda ikkita xato kanali bor:

1. **WebSocket xatosi** (`error` callback) — E-IMZO.exe ishga tushirilmagan / o'rnatilmagan. Foydalanuvchiga "E-IMZO dasturini o'rnating yoki ishga tushiring" deb ko'rsatiladi (yuklab olish: https://e-imzo.uz/main/install).
2. **`success: false`** (`data.reason`) — API-KEY noto'g'ri, parol xato, kalit topilmadi va h.k. `reason` matnini foydalanuvchiga ko'rsatish kifoya.

Tipik tekshiruv tartibi sahifa yuklanganda:

```
checkVersion → (versiya < 3.36 bo'lsa: "E-IMZO'ni yangilang")
  → installApiKeys → (xato: "API-KEY noto'g'ri")
    → listAllUserKeys → (bo'sh: "ERI kalit topilmadi")
```
