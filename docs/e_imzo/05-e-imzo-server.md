# 05. E-IMZO-SERVER — o'rnatish va sozlash

E-IMZO-SERVER — Java'da yozilgan REST xizmat. Vazifalari: PKCS#7 imzoni tekshirish, challenge yaratish/tekshirish (autentifikatsiya), timestamp biriktirish, mobil imzo bilan ishlash. Sertifikat statusini (OCSP) va timestamp'ni **TLS-VPN** orqali NIC serverlaridan oladi.

> **Litsenziya:** E-IMZO-SERVER NIC mulki. PKCS#7 tekshirish moduli shartnoma doirasida ishlatiladi; distributiv va VPN kalitlari NIC tomonidan beriladi.

## Talablar

- **JRE 1.8+** (tavsiya Docker image: `amazoncorretto:8-alpine3.19-jre`)
- Internet: `vpn.e-imzo.uz:3443` (production) yoki `testvpn.e-imzo.uz:2443` (test) — **faqat O'zbekiston IP'laridan ochiladi**
- NIC bergan fayllar: `e-imzo-server.jar`, VPN kalit (`*.key`), `vpn.jks`, `truststore.jks`, `config.properties`

## Ishga tushirish

```bash
java -Dfile.encoding=UTF-8 -jar e-imzo-server.jar config.properties
```

## `config.properties`

```properties
# HTTP server
listen.ip=0.0.0.0
listen.port=8080

# VPN (NIC serverlariga)
vpn.tls.enabled=yes
vpn.connect.host=vpn.e-imzo.uz
vpn.connect.port=3443

# VPN kalit fayllari (NIC beradi)
vpn.key.file.path=keys/partners.uz-2026-01-01.key
vpn.key.password=19E581A1AF9382F0
vpn.truststore.file.path=keys/vpn.jks
tsp.jks.file.path=keys/truststore.jks
```

### Bir nechta server (klaster) — Redis

Ikki va undan ortiq E-IMZO-SERVER nusxasi bitta Redis'ga ulanishi kerak (challenge'lar umumiy xotirada saqlanishi uchun):

```properties
cache.type=redis
cache.redis.host=127.0.0.1
cache.redis.port=6379
cache.redis.connect.timeout.ms=2000
cache.redis.so.timeout.ms=2000
cache.redis.password=test
cache.redis.db=0
```

### Mobil imzo uchun qo'shimcha (06-hujjatga qarang)

```properties
mobile.siteId=0000                      # NIC'dan olingan SiteID
mobile.storage.redis.host=127.0.0.1
mobile.storage.redis.password=test
mobile.storage.redis.db=1
```

## Salomatlik tekshiruvi

```bash
curl http://127.0.0.1:8080/ping
```

```json
{
  "serverDateTime": "2026-07-05 16:47:29",
  "yourIP": "127.0.0.1",
  "vpnKeyInfo": {
    "serialNumber": "3",
    "X500Name": "CN=Client",
    "validFrom": "2026-01-24 12:17:24",
    "validTo": "2027-01-24 12:17:24"
  }
}
```

```bash
curl http://127.0.0.1:8080/info
```

```json
{
  "version": "1.11.4",
  "serverTime": "2026.07.05 11:13:57",
  "vpnKeyInfo": {
    "serialNumber": "cd53f2d492dbb643",
    "validFrom": "2025.08.19 13:53:00",
    "validTo": "2027.09.30 13:53:00",
    "subjectInfo": { "UID": "9", "CN": "partners.uz" }
  },
  "trustedCertificates": [
    { "serialNumber": "...", "subjectInfo": { "C": "UZ", "CN": "..." }, "validFrom": "...", "validTo": "..." }
  ]
}
```

> **Monitoring:** `vpnKeyInfo.validTo` — VPN kalit muddati. Tugashidan oldin NIC'dan yangisini olish kerak, aks holda tekshiruvlar to'xtaydi.

## Endpointlar ro'yxati (to'liq)

| Metod | Kim chaqiradi | Vazifasi |
|-------|---------------|----------|
| `POST /frontend/challenge` | Brauzer/backend | Login uchun challenge yaratish |
| `POST /frontend/timestamp/pkcs7` | Brauzer/backend | PKCS#7'ga timestamp biriktirish |
| `POST /frontend/timestamp/data` | Brauzer/backend | Xom ma'lumotga timestamp |
| `POST /frontend/pkcs7/make-attached` | Brauzer/backend | Detached → Attached |
| `POST /frontend/pkcs7/join` | Brauzer/backend | Ikki PKCS#7'ni birlashtirish |
| `POST /backend/auth` | **Faqat backend** | Challenge'li PKCS#7 bo'yicha login tekshirish |
| `POST /backend/pkcs7/verify/attached` | **Faqat backend** | Attached imzoni tekshirish |
| `POST /backend/pkcs7/verify/detached` | **Faqat backend** | Detached imzoni tekshirish |
| `POST /frontend/mobile/auth` | Brauzer/backend | Mobil login boshlash |
| `POST /frontend/mobile/sign` | Brauzer/backend | Mobil imzolash boshlash |
| `POST /frontend/mobile/status` | Brauzer/backend | Mobil jarayon holatini so'rash |
| `POST /frontend/mobile/upload` | NIC tizimi | Mobil PKCS#7'ni qabul qilish (UPLOAD URL) |
| `GET /backend/mobile/authenticate/{DocumentID}` | **Faqat backend** | Mobil login natijasi |
| `POST /backend/mobile/verify` | **Faqat backend** | Mobil imzoni tekshirish |
| `GET /ping`, `GET /info` | Monitoring | Holat va VPN kalit ma'lumoti |

**Umumiy qoidalar:**
- `/backend/*` metodlarga tashqaridan kirish **taqiqlanishi shart** (Nginx).
- Har bir so'rovda `X-Real-IP` (foydalanuvchi IP) va `Host` (sayt domeni) headerlarini uzatish kerak.
- HTTP 200 — so'rov bajarildi (natija `status` maydonida); HTTP 400 — parametr xato; HTTP 503 — server/VPN muammosi (logga qarang).

## Nginx konfiguratsiyasi

```nginx
server {
    listen 443 ssl;
    server_name partners.uz;

    # Ommaviy: faqat /frontend
    location /frontend {
        proxy_set_header Host            $host;
        proxy_set_header X-Real-IP       $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_pass http://e-imzo-server:8080;
    }

    # /backend YO'Q — tashqaridan kirib bo'lmaydi.
    # Backend konteyner e-imzo-server:8080 ga docker tarmog'i orqali boradi.

    location /api {
        proxy_pass http://backend:8000;
    }
    location / {
        proxy_pass http://frontend:3000;
    }
}
```

> `/frontend/challenge` javobi **kesh qilinmasligi** kerak: `proxy_no_cache 1; add_header Cache-Control "no-store";`

## Docker-compose namunasi (Partners'ga qo'shish)

```yaml
services:
  e-imzo-server:
    image: amazoncorretto:8-alpine3.19-jre
    working_dir: /e-imzo-server
    command: java -Dfile.encoding=UTF-8 -jar e-imzo-server.jar config.properties
    volumes:
      - ./e-imzo-server:/e-imzo-server   # jar, config.properties, keys/
    expose:
      - "8080"                           # faqat ichki tarmoq — portni tashqariga ochmang!
    restart: unless-stopped
```

## Barcha status kodlari (yig'ma jadval)

### `/backend/auth`

| status | Ma'nosi |
|--------|---------|
| 1 | Muvaffaqiyatli |
| -1 | Sertifikat statusi tekshirilmadi (log/VPN) |
| -5 | Imzo vaqti noto'g'ri (foydalanuvchi soati xato) |
| -10 | ERI haqiqiy emas |
| -11 | Sertifikat haqiqiy emas |
| -12 | Sertifikat imzo sanasida amal qilmagan |
| -20 | Challenge topilmadi / muddati o'tgan |

### `/backend/pkcs7/verify/*`

| status | Ma'nosi |
|--------|---------|
| 1 | Muvaffaqiyatli |
| -1 | Sertifikat statusi tekshirilmadi |
| -10 | ERI haqiqiy emas |
| -11 | Sertifikat haqiqiy emas |
| -12 | Sertifikat imzo sanasida amal qilmagan |
| -20 | Timestamp sertifikat statusi tekshirilmadi |
| -21 | Timestamp ERI/xesh haqiqiy emas |
| -22 | Timestamp sertifikati haqiqiy emas |
| -23 | Timestamp sertifikati imzo sanasida amal qilmagan |

### `/frontend/mobile/*`

| status | Ma'nosi |
|--------|---------|
| 1 | Muvaffaqiyatli |
| 2 | PKCS#7 hali yuklanmagan (kutish davom etadi) |
| -1 | Redis xatosi |
| -2 | DocumentID Redis'da topilmadi (muddati o'tgan) |
| -9, -10 | Server xatosi (logga qarang) |

### `/backend/mobile/*`

| status | Ma'nosi |
|--------|---------|
| 1 | Muvaffaqiyatli |
| 2 | PKCS#7 hali yuklanmagan |
| -1 | Redis xatosi |
| -2 | DocumentID topilmadi (muddati o'tgan) |
| -4 | PKCS#7 strukturasi noto'g'ri |
| -5 | ERI haqiqiy emas |
| -6 | Sertifikat haqiqiy emas |
| -7 | Sertifikat imzo vaqtida amal qilmagan |
| -8 | Sertifikat statusini tekshirishda xato |
| -9 | Telefondagi imzo vaqti bilan server tekshiruv vaqti orasidagi ruxsat etilgan farq oshib ketdi (`auth.service.valid.minutes.window` ni oshirish mumkin) |
| -3, -10, -11, -99, -100 | Server xatosi (logga qarang) |
