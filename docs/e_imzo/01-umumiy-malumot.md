# 01. E-IMZO — umumiy ma'lumot

## E-IMZO nima?

E-IMZO — O'zbekistonda elektron raqamli imzo (ERI) bilan:
1. **foydalanuvchini identifikatsiya qilish** (login) va
2. **elektron hujjatlarni imzolash / imzoni tekshirish**

uchun mo'ljallangan dasturiy kompleks. Kriptografiya O'zbekiston davlat standartlariga asoslanadi:

- **O'zDSt 1092:2009** — ERI shakllantirish va tekshirish (algoritm nomi: `OZDST-1092-2009-2`)
- **O'zDSt 1106:2009** — xesh funksiya (`OZDST-1106-2009-2-A`)
- Imzo formati — **PKCS#7 / CMS** ([RFC 2315](https://www.rfc-editor.org/rfc/rfc2315))

Operator: **NIC** (Научно-информационный центр новых технологий / Yangi texnologiyalar ilmiy-axborot markazi) — [e-imzo.uz](https://e-imzo.uz).

## Komponentlar

| Komponent | Qayerda ishlaydi | Vazifasi |
|-----------|------------------|----------|
| **E-IMZO.exe** (E-IMZO klient) | Foydalanuvchi kompyuterida | Kalitlarni boshqaradi, parol so'raydi, PKCS#7 yaratadi. Lokal WebSocket server: `ws://127.0.0.1:64646` va `wss://127.0.0.1:64443`, yo'l: `/service/cryptapi` |
| **E-IMZO brauzer kengaytmasi** | Chrome/Firefox (ixtiyoriy) | WebSocket o'rniga kengaytma orqali ulanish (`EIMZOEXT` obyekti) |
| **e-imzo.js** | Frontend | `CAPIWS` obyekti — WebSocket orqali E-IMZO.exe funksiyalarini chaqirish + `Base64` util |
| **e-imzo-client.js** | Frontend | `EIMZOClient` — qulay wrapper: versiya tekshirish, kalitlar ro'yxati, imzolash |
| **E-IMZO-SERVER** | Sizning serveringizda (Java, JRE 1.8+) | PKCS#7 imzoni tekshirish, autentifikatsiya, timestamp. VPN orqali `vpn.e-imzo.uz` bilan ishlaydi |
| **ID-CARD E-IMZO MOBILE** | NIC infratuzilmasi + mobil ilova | Telefon (NFC + ID-karta) orqali login/imzolash |

## ERI kalit turlari

Foydalanuvchi kaliti quyidagi ko'rinishlarda bo'lishi mumkin. `create_pkcs7` funksiyasidagi `id` parametri kalit turiga bog'liq:

| Kalit turi | Tashuvchi | `id` qiymati |
|------------|-----------|--------------|
| **PFX fayl** | Disk (odatda `C:\DSKEYS\*.pfx`) | `pfx.load_key` funksiyasidan qaytgan `keyId` |
| **ID-karta** | Plastik ID-karta (kartrider orqali) | `"idcard"` |
| **BAIK-token** | USB token | `"baikey"` |
| **Mos USB-token** (BAIK yoki ID-karta) | USB | `"ckc"` |
| **FT Java-karta** | Smart-karta | `ftjc.load_key` funksiyasidan qaytgan `keyId` |

## Sertifikat maydonlari (X.500 / OID)

Sertifikat `subjectName` ichida quyidagi maydonlar keladi — backend'da foydalanuvchini aynan shulardan aniqlaysiz:

| Maydon / OID | Ma'nosi |
|--------------|---------|
| `CN` | F.I.Sh. (yoki tashkilot vakili nomi) |
| `UID` | Jismoniy shaxs INN (Физ.ИНН) |
| `1.2.860.3.16.1.1` | **Yuridik shaxs INN** (agar subyekt jismoniy shaxs bo'lsa, bu maydon bo'lmaydi) |
| `1.2.860.3.16.1.2` | **PINFL (ЖШШИР)** |
| `O` | Tashkilot nomi |
| `T` | Lavozim |
| `Name`, `SURNAME` | Ism, familiya (ID-karta sertifikatlarida) |
| `SERIALNUMBER` | Sertifikat seriya raqami |
| `validFrom` / `validTo` | Amal qilish muddati |

> Eslatma: `e-imzo-client.js` PFX alias satrida `1.2.860.3.16.1.1=` ni `INN=`, `1.2.860.3.16.1.2=` ni `PINFL=` ga almashtirib o'qiydi.

## API-KEY (domen kaliti)

E-IMZO.exe funksiyalarini chaqirishdan oldin **sahifa yuklanganda** (`window.onload`) chaqiruvchi domen uchun API-KEY o'rnatilishi shart. Aks holda barcha chaqiruvlar rad etiladi.

**Ochiq test kalitlar** (har kimga ishlaydi, faqat lokal ishlab chiqish uchun):

```js
var API_KEYS = [
  'localhost', '96D0C1491615C82B9A54D9989779DF825B690748224C2B04F500F370D51827CE2644D8D4A82C18184D73AB8530BB8ED537269603F61DB0D03D2104ABF789970B',
  '127.0.0.1', 'A7BCFA5D490B351BE0754130DF03A068F855DB4333D43921125B9CF2670EF6A40370C646B90401955E1F7BC9CDBF59CE0B2C5467D820BE189C845D0B79CFC96F'
  // production domeningiz va uning API-KEY'i shu yerga qo'shiladi
];
```

**Production domen uchun API-KEY** — NIC'dan olinadi (e-imzo.uz orqali ariza / murojaat). Kalit aynan domen nomiga bog'langan bo'ladi (masalan `partners.uz`).

## Production uchun kerak bo'ladigan narsalar (checklist)

1. ☐ NIC bilan **yozma shartnoma** (E-IMZO-SERVER'dan foydalanish litsenziyasi shartnoma talab qiladi).
2. ☐ Domeningiz uchun **API-KEY**.
3. ☐ **E-IMZO-SERVER** distributivi (`e-imzo-server.jar`) + **VPN kalitlari** (`*.key`, `vpn.jks`, `truststore.jks`) — NIC beradi.
4. ☐ Server O'zbekistonda joylashgan bo'lishi (VPN `vpn.e-imzo.uz:3443` faqat O'zbekiston IP'laridan ochiladi).
5. ☐ Nginx: `/frontend/*` → E-IMZO-SERVER (ommaviy), `/backend/*` → faqat ichki tarmoq.
6. ☐ Mobil imzo kerak bo'lsa: **SiteID** ro'yxatdan o'tkazish + Redis.

## Rasmiy havolalar

| Nima | Havola |
|------|--------|
| Integratsiya qo'llanmasi (rasmiy) | https://github.com/qo0p/e-imzo-doc |
| Demo sayt (jonli misol) | https://test.e-imzo.uz/demo/ |
| Mobil demo | https://test.e-imzo.uz/demo/eimzoidcard/ |
| E-IMZO klient yuklab olish | https://e-imzo.uz/main/install |
| E-IMZO.exe lokal API hujjati (klient o'rnatilgach) | http://127.0.0.1:64646/apidoc.html |
| E-IMZO ID-CARD mobil ilova (Android) | https://play.google.com/store/apps/details?id=uz.yt.idcard.eimzo |
| Java misol (mobil) | https://github.com/mkbakhodirov/e-imzo-id-card-guice |
| Flutter deeplink misoli | https://github.com/qo0p/E-IMZO-INTEGRATION |
