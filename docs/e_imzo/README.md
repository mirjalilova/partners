# E-IMZO integratsiyasi — To'liq hujjatlar

**E-IMZO** — O'zbekiston Respublikasining elektron raqamli imzo (ERI/ЭЦП) tizimi. Uni ishlab chiqaruvchi va operator — **NIC** (Yangi texnologiyalar ilmiy-axborot markazi, [e-imzo.uz](https://e-imzo.uz)). Ushbu papka Partners loyihasiga E-IMZO'ni integratsiya qilish uchun kerak bo'lgan **barcha** ma'lumotni o'z ichiga oladi: arxitektura, JSON formatlari, login (autentifikatsiya) oqimi, hujjat imzolash, backend tekshiruv va mobil imzo.

## Mundarija

| Fayl | Mazmuni |
|------|---------|
| [01-umumiy-malumot.md](01-umumiy-malumot.md) | E-IMZO nima, komponentlar, kalit turlari, API-KEY olish, rasmiy havolalar |
| [02-frontend-capiws.md](02-frontend-capiws.md) | CAPIWS WebSocket protokoli, `e-imzo.js`, barcha plugin funksiyalari va JSON formatlari |
| [03-login-autentifikatsiya.md](03-login-autentifikatsiya.md) | E-IMZO orqali **login qilish** (challenge oqimi) — to'liq, FastAPI + Next.js kod bilan |
| [04-hujjat-imzolash-tekshirish.md](04-hujjat-imzolash-tekshirish.md) | Shartnoma/hujjatni imzolash, timestamp, PKCS#7 tekshirish JSON javoblari |
| [05-e-imzo-server.md](05-e-imzo-server.md) | E-IMZO-SERVER o'rnatish, config, Nginx, Redis, barcha status kodlari |
| [06-mobil-idcard.md](06-mobil-idcard.md) | ID-CARD E-IMZO MOBILE — telefon orqali (NFC/deeplink) login va imzolash |

## Tizim qisqacha (bir sahifada)

```
┌─────────────┐  WebSocket (127.0.0.1:64646/64443)   ┌──────────────────┐
│ Brauzer      │◄────────────────────────────────────►│ E-IMZO.exe        │
│ (Next.js)    │   e-imzo.js / CAPIWS                 │ (foydalanuvchi PC)│
└──────┬──────┘                                       └────────┬─────────┘
       │ PKCS#7 (Base64)                                       │ parol
       ▼                                                       ▼
┌─────────────┐   POST /backend/auth                 ┌──────────────────┐
│ Backend      │─────────────────────────────────────►│ E-IMZO-SERVER    │
│ (FastAPI)    │◄─────────────────────────────────────│ (java, VPN)      │
└─────────────┘   {status:1, subjectCertificateInfo} └────────┬─────────┘
                                                               │ TLS-VPN
                                                               ▼
                                                      vpn.e-imzo.uz:3443
                                                      (sertifikat statusi,
                                                       timestamp — TSA)
```

1. **Frontend** foydalanuvchi kompyuteridagi **E-IMZO.exe** dasturiga lokal WebSocket orqali ulanadi, kalitlar ro'yxatini oladi va **PKCS#7** imzo hosil qiladi.
2. **Backend** hosil bo'lgan PKCS#7 hujjatni **E-IMZO-SERVER**'ga yuborib tekshiradi. E-IMZO-SERVER VPN orqali `vpn.e-imzo.uz` bilan bog'lanib sertifikat statusini (bekor qilinmaganligini) tekshiradi va timestamp beradi.
3. **Login** — backend bergan tasodifiy `challenge` matnini imzolash va tekshirish orqali amalga oshadi.

## Muhim faktlar

- Demo/test sayt: **https://test.e-imzo.uz/demo/**
- Rasmiy integratsiya qo'llanmasi: **https://github.com/qo0p/e-imzo-doc**
- E-IMZO klientini yuklab olish: **https://e-imzo.uz/main/install**
- `/backend/*` endpointlar **faqat serverdan** chaqirilishi shart (Nginx bilan izolyatsiya), `/frontend/*` — brauzerdan ham mumkin.
- Production uchun **domen API-KEY** va **E-IMZO-SERVER VPN kalitlari** NIC bilan yozma shartnoma asosida olinadi (`localhost`/`127.0.0.1` uchun ochiq test kalitlar mavjud).
- VPN serverlar (`vpn.e-imzo.uz:3443`, test: `testvpn.e-imzo.uz:2443`) **faqat O'zbekiston IP'laridan** ochiladi.

> Hujjatlar 2026-07-05 holatiga ko'ra, rasmiy `qo0p/e-imzo-doc` qo'llanmasi va `test.e-imzo.uz` demo kodlari asosida yozilgan.
