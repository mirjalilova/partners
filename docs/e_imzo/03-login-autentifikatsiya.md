# 03. E-IMZO orqali LOGIN (autentifikatsiya) — to'liq oqim

Login ERI bilan **challenge–response** usulida ishlaydi: server tasodifiy matn (`challenge`) beradi, foydalanuvchi uni ERI kaliti bilan imzolaydi, server imzoni tekshiradi va imzo ichidagi challenge o'ziniki ekanligini solishtiradi. Shu tariqa parolsiz, sertifikatga asoslangan kirish hosil bo'ladi.

## Oqim diagrammasi

```
Foydalanuvchi          Frontend (Next.js)         E-IMZO.exe        E-IMZO-SERVER          Backend (FastAPI)
     │  sahifani ochdi       │                        │                    │                      │
     │──────────────────────►│  listAllUserKeys()     │                    │                      │
     │                       │───────────────────────►│                    │                      │
     │   kalitlar ro'yxati   │◄───────────────────────│                    │                      │
     │◄──────────────────────│                        │                    │                      │
     │  kalitni tanladi,     │  loadKey() → keyId     │                    │                      │
     │  "Kirish" bosdi       │───────────────────────►│                    │                      │
     │                       │  POST /frontend/challenge                   │                      │
     │                       │────────────────────────────────────────────►│                      │
     │                       │◄──────────────{challenge, ttl}──────────────│                      │
     │                       │  create_pkcs7(challenge, keyId, "no")       │                      │
     │                       │───────────────────────►│                    │                      │
     │◄───parol so'raydi─────│                        │                    │                      │
     │────parol──────────────┼───────────────────────►│                    │                      │
     │                       │◄──────PKCS#7───────────│                    │                      │
     │                       │  POST /api/auth/eimzo {pkcs7}               │                      │
     │                       │────────────────────────────────────────────────────────────────────►│
     │                       │                        │   POST /backend/auth {pkcs7}              │
     │                       │                        │                    │◄─────────────────────│
     │                       │                        │                    │──{status:1, subject}►│
     │                       │◄──────────────────JWT / sessiya────────────────────────────────────│
```

**Muhim xavfsizlik qoidalari:**
- `challenge`ni **faqat E-IMZO-SERVER** yaratadi va vaqtinchalik xotirasida saqlaydi (`ttl` = 120 soniya). Tekshiruvda ishlatilgach o'chiriladi — **replay hujumi mumkin emas**.
- `/frontend/challenge` javobi **kesh qilinmasligi** shart (proxy/CDN'da).
- `/backend/auth` faqat sizning backend'dan chaqiriladi (Nginx orqali tashqariga yopiq).

## 1-qadam. Challenge olish

Frontend (yoki backend-proxy) chaqiradi:

```
GET/POST https://sizning-domen.uz/frontend/challenge
```

Javob:

```json
{
  "challenge": "9b573e40-cefd-42cc-a534-f6e78b27c2ae",
  "ttl": 120,
  "status": 1,
  "message": ""
}
```

| Maydon | Ma'nosi |
|--------|---------|
| `challenge` | Imzolanishi kerak bo'lgan tasodifiy qiymat |
| `ttl` | Amal qilish muddati (soniya) |
| `status` | 1 — muvaffaqiyat |

## 2-qadam. Frontend'da challenge'ni imzolash

```js
// e-imzo.js va e-imzo-client.js yuklangan deb hisoblaymiz
EIMZOClient.createPkcs7(
  keyId,               // loadKey() dan olingan
  challenge,           // 1-qadamdagi qiymat (oddiy matn — wrapper o'zi Base64 qiladi)
  null,                // timestamper kerak emas (login uchun)
  function (pkcs7_64) {
    // backend'ga yuboramiz
    fetch('/api/auth/eimzo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pkcs7: pkcs7_64 })
    }).then(...);
  },
  function (e, reason) { alert(reason || 'E-IMZO xatosi'); }
);
```

## 3-qadam. Backend'da tekshirish — `/backend/auth`

Backend PKCS#7'ni E-IMZO-SERVER'ga yuboradi:

```
POST http://e-imzo-server:8080/backend/auth
Headers:
  X-Real-IP: <foydalanuvchining haqiqiy IP manzili>
  Host: <sizning domeningiz, masalan partners.uz>
Body (raw):
  MIAGCSqGSIb...ak5wAAAAAAAA=        ← Base64 PKCS#7, boshqa hech narsa
```

Muvaffaqiyatli javob:

```json
{
  "subjectCertificateInfo": {
    "serialNumber": "218711a92",
    "subjectName": {
      "1.2.860.3.16.1.2": "12345678901234",
      "UID": "123456789",
      "CN": "ALIYEV VALI",
      "O": "OOO EXAMPLE",
      "T": "DIREKTOR"
    },
    "validFrom": "2025-09-24 17:29:21",
    "validTo": "2027-10-24 17:29:21"
  },
  "status": 1,
  "message": ""
}
```

### `/backend/auth` status kodlari

| status | Ma'nosi |
|--------|---------|
| `1` | Muvaffaqiyatli — foydalanuvchi tasdiqlandi |
| `-1` | Sertifikat statusini tekshirib bo'lmadi (VPN/log tekshiring) |
| `-5` | Imzo vaqti noto'g'ri — foydalanuvchi kompyuterida sana/vaqt xato |
| `-10` | ERI haqiqiy emas |
| `-11` | Sertifikat haqiqiy emas |
| `-12` | Sertifikat imzo sanasida amal qilmagan |
| `-20` | Challenge topilmadi yoki muddati o'tgan — qaytadan boshlash kerak |

## 4-qadam. Sessiya ochish

`status == 1` bo'lgach backend `subjectCertificateInfo.subjectName` dan foydalanuvchini aniqlaydi:

- **Jismoniy shaxs:** `1.2.860.3.16.1.2` (PINFL) yoki `UID` (jismoniy INN)
- **Yuridik shaxs:** `1.2.860.3.16.1.1` (yuridik INN) + `UID` (vakilning INN'i)

Shu identifikator bo'yicha `users` jadvalidan topiladi (yoki yaratiladi) va odatdagi JWT/sessiya beriladi.

## FastAPI namunasi (Partners backend uchun)

`backend/app/api/routes_eimzo.py` (namuna; `httpx` kutubxonasi kerak — `requirements.txt`ga qo'shiladi):

```python
import httpx
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

router = APIRouter(prefix="/auth/eimzo", tags=["eimzo"])

EIMZO_SERVER = "http://e-imzo-server:8080"   # docker-compose ichki nomi
SITE_HOST = "partners.uz"                    # NIC'da ro'yxatdan o'tgan domen

AUTH_ERRORS = {
    -1: "Sertifikat statusini tekshirib bo'lmadi",
    -5: "Kompyuteringizda sana/vaqt noto'g'ri",
    -10: "ERI haqiqiy emas",
    -11: "Sertifikat haqiqiy emas",
    -12: "Sertifikat imzo sanasida amal qilmagan",
    -20: "Challenge muddati o'tgan, qaytadan urinib ko'ring",
}


class EimzoLoginIn(BaseModel):
    pkcs7: str  # Base64 PKCS#7 (ichida challenge)


@router.get("/challenge")
async def get_challenge():
    """Frontend uchun proxy: challenge'ni E-IMZO-SERVER'dan olib beradi."""
    async with httpx.AsyncClient() as client:
        r = await client.post(f"{EIMZO_SERVER}/frontend/challenge")
    data = r.json()
    if data.get("status") != 1:
        raise HTTPException(503, data.get("message") or "E-IMZO server xatosi")
    return {"challenge": data["challenge"], "ttl": data["ttl"]}


@router.post("/login")
async def eimzo_login(body: EimzoLoginIn, request: Request):
    headers = {
        "X-Real-IP": request.client.host,
        "Host": SITE_HOST,
    }
    async with httpx.AsyncClient() as client:
        r = await client.post(
            f"{EIMZO_SERVER}/backend/auth",
            content=body.pkcs7,
            headers=headers,
        )
    data = r.json()
    status = data.get("status")
    if status != 1:
        raise HTTPException(401, AUTH_ERRORS.get(status, data.get("message") or "Autentifikatsiya xatosi"))

    subject = data["subjectCertificateInfo"]["subjectName"]
    pinfl = subject.get("1.2.860.3.16.1.2")
    inn_yur = subject.get("1.2.860.3.16.1.1")
    inn_fiz = subject.get("UID")
    full_name = subject.get("CN")

    # TODO: users jadvalidan PINFL/INN bo'yicha topish yoki yaratish,
    #       so'ng mavjud JWT mexanizmi bilan token berish (routes_auth.py dagidek)
    return {
        "pinfl": pinfl,
        "inn": inn_yur or inn_fiz,
        "full_name": full_name,
        "valid_to": data["subjectCertificateInfo"]["validTo"],
    }
```

> **Eslatma:** agar frontend `/frontend/challenge`ni Nginx orqali to'g'ridan-to'g'ri chaqirsa, yuqoridagi `GET /challenge` proxy shart emas. Lekin proxy usuli CORS va kesh muammolarini yo'q qiladi.

## Next.js namunasi (login sahifa qismi)

```tsx
'use client';
import { useEffect, useState } from 'react';
// e-imzo.js va e-imzo-client.js ni public/ ga qo'yib <Script> bilan yuklang

type EriKey = { CN: string; TIN: string; PINFL: string; O: string;
                serialNumber: string; validTo: Date; type: string };

export default function EimzoLogin() {
  const [keys, setKeys] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const C = (window as any).EIMZOClient;
    C.checkVersion(
      () => C.installApiKeys(
        () => C.listAllUserKeys(
          (v: EriKey, i: number) => `k-${i}`,
          (_id: string, v: EriKey) => v,          // item = vo o'zi
          (items: EriKey[]) => setKeys(items),
          (_e: any, r: string) => setError(r || 'Kalit topilmadi')),
        (_e: any, r: string) => setError(r || 'API-KEY xatosi')),
      (_e: any, r: string) => setError(r || "E-IMZO o'rnatilmagan yoki ishga tushirilmagan"));
  }, []);

  async function login() {
    const C = (window as any).EIMZOClient;
    C.loadKey(selected, async (keyId: string) => {
      const { challenge } = await fetch('/api/auth/eimzo/challenge').then(r => r.json());
      C.createPkcs7(keyId, challenge, null, async (pkcs7: string) => {
        const res = await fetch('/api/auth/eimzo/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pkcs7 }),
        });
        if (res.ok) window.location.href = '/app';
        else setError((await res.json()).detail);
      }, (_e: any, r: string) => setError(r));
    }, (_e: any, r: string) => setError(r || 'Parol xato'));
  }

  return (
    <div>
      {error && <p className="text-red-600">{error}</p>}
      <select onChange={e => setSelected(keys[+e.target.value])}>
        <option>ERI kalitni tanlang…</option>
        {keys.map((k, i) => (
          <option key={i} value={i}>
            {k.CN} — {k.TIN || k.PINFL} ({k.O || 'jismoniy shaxs'})
          </option>
        ))}
      </select>
      <button disabled={!selected} onClick={login}>ERI bilan kirish</button>
    </div>
  );
}
```

## Qo'shimcha tekshiruvlar (backend'da tavsiya)

1. `validTo` — sertifikat muddati tugagan foydalanuvchini kirgizmaslik (E-IMZO-SERVER o'zi ham tekshiradi, `-11`).
2. Foydalanuvchi bazada yo'q bo'lsa — rolga qarab ro'yxatdan o'tkazish oqimiga yo'naltirish.
3. Kirish loglarini saqlash: PINFL/INN, IP, sertifikat seriyasi, vaqt.
4. PKCS#7'ning o'zini ham saqlab qo'yish mumkin — kim, qachon kirgani isboti bo'lib xizmat qiladi.
