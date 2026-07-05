# 04. Hujjatni imzolash va imzoni tekshirish

Partners uchun asosiy stsenariy: **shartnoma PDF'ini ERI bilan imzolash** va keyin istalgan payt imzoning haqiqiyligini tekshirish.

## Umumiy oqim

```
1. Frontend: hujjat (PDF/matn) → Base64 → create_pkcs7(keyId, data, "no") → PKCS#7
2. Frontend: POST /frontend/timestamp/pkcs7  → PKCS#7 + timestamp (TSA tokeni)
3. Backend:  POST /backend/pkcs7/verify/attached → tekshirish natijasi (pkcs7Info)
4. Backend:  PKCS#7 hujjatni arxivda saqlash (bu — yuridik kuchga ega asl nusxa)
```

**Nega timestamp muhim?** `signingTime` — foydalanuvchi kompyuteridagi vaqt, unga ishonib bo'lmaydi. Timestamp tokeni (RFC 3161, TSA — ishonchli uchinchi tomon) imzo aynan shu vaqtda mavjud bo'lganligini kriptografik tasdiqlaydi. Timestamp'siz saqlangan imzo — sertifikat bekor qilinganda bahsli bo'lib qoladi.

## Attached va Detached

| Tur | `detached` arg | Tarkibi | Qachon ishlatiladi |
|-----|----------------|---------|--------------------|
| **Attached** | `"no"` yoki `""` | Asl hujjat + imzo + sertifikat zanjiri bitta faylda | Odatiy holat — arxivlash oson |
| **Detached** | `"yes"` | Faqat imzo + sertifikatlar (asl hujjatsiz) | Katta fayllar; mobil imzo shu formatda keladi |

## 1. Imzolash (frontend)

```js
// PDF faylni imzolash misoli
const bytes = await file.arrayBuffer();
let binary = '';
new Uint8Array(bytes).forEach(b => binary += String.fromCharCode(b));
const data64 = btoa(binary);

CAPIWS.callFunction(
  { plugin: 'pkcs7', name: 'create_pkcs7', arguments: [data64, keyId, 'no'] },
  (event, data) => {
    if (data.success) sendToTimestamp(data.pkcs7_64);
    else alert(data.reason);
  },
  (e) => alert('E-IMZO ulanish xatosi')
);
```

> Matnli hujjat uchun `EIMZOClient.createPkcs7(keyId, text, ...)` yetarli — u UTF-8 matnni o'zi Base64 qiladi.

## 2. Timestamp biriktirish — `/frontend/timestamp/pkcs7`

```
POST https://sizning-domen.uz/frontend/timestamp/pkcs7
Headers: X-Real-IP: <user ip>, Host: <domen>     (Nginx orqali avtomatik)
Body (raw): MIAGCSq...GekNAAAAAAAA               ← Base64 PKCS#7
```

Javob:

```json
{
  "pkcs7b64": "MIAGCSqG...bAAAAAAAA",
  "timestampedSignerList": [
    {
      "serialNumber": "218711a92",
      "subjectName": { "1.2.860.3.16.1.2": "12345678901234", "CN": "ALIYEV VALI" },
      "validFrom": "2025-09-24 17:29:21",
      "validTo": "2027-10-24 17:29:21"
    }
  ],
  "status": 1,
  "message": ""
}
```

- `pkcs7b64` — timestamp biriktirilgan yangi PKCS#7. **Bundan keyin faqat shu versiya saqlanadi.**
- `timestampedSignerList` bo'sh bo'lsa — hujjatda timestamp allaqachon bor edi.

## 3. Tekshirish — `/backend/pkcs7/verify/attached`

```
POST http://e-imzo-server:8080/backend/pkcs7/verify/attached
Headers: X-Real-IP: <user ip>, Host: <domen>
Body (raw): MIAGCSq...GekNAAAAAAAA
```

To'liq javob strukturasi (qisqartirilgan real misol):

```json
{
  "pkcs7Info": {
    "documentBase64": "c29tZSBkb2N1bWVudA==",
    "signers": [
      {
        "signerId": { "issuer": "CN=DSTU CA...", "subjectSerialNumber": "218711a92" },
        "signingTime": "2026-07-05 11:17:53",
        "signature": "a88ab92b...",
        "digest": "3369cd52...",
        "verified": true,
        "certificateVerified": true,
        "certificateValidAtSigningTime": true,
        "certificate": [
          { "subjectInfo": { "1.2.860.3.16.1.2": "12345678901234", "CN": "ALIYEV VALI" },
            "issuerInfo": { "CN": "..." },
            "serialNumber": "218711a92",
            "validFrom": "2025-09-24 17:29:21",
            "validTo": "2027-10-24 17:29:21",
            "publicKey": { "keyAlgName": "OZDST-1092-2009-2", "publicKey": "MGAw..." },
            "signature": { "signAlgName": "OZDST-1106-2009-2-AwithOZDST-1092-2009-2", "signature": "..." } },
          { "...": "ЦРК (CA) sertifikati" },
          { "...": "ildiz (root) sertifikati, bo'lsa" }
        ],
        "OCSPResponse": "MIIGdTCBr...",
        "statusUpdatedAt": "2026-07-05 11:26:07",
        "statusNextUpdateAt": "2026-07-05 11:27:07",
        "trustedCertificate": { "...": "ishonchli ildiz sertifikat ma'lumoti" },
        "policyIdentifiers": ["1.3.6.1.4.1.46709.1.2.1", "..."],
        "timeStampInfo": {
          "verified": true,
          "digestVerified": true,
          "certificateVerified": true,
          "certificateValidAtSigningTime": true,
          "time": "2026-07-05 11:18:53",
          "tsa": "6: http://e-imzo.uz/cams/tst",
          "tsaPolicy": "1.2.860.3.2.11.1",
          "serialNumber": "13219ec520231519",
          "hashAlgorithm": "1.2.860.3.15.1.3.2.1.1",
          "messageImprintDigest": "e9637734...",
          "certificate": [ { "...": "TSA sertifikat zanjiri" } ],
          "OCSPResponse": "..."
        }
      }
    ]
  },
  "status": 1,
  "message": ""
}
```

### Asosiy maydonlar

| Maydon | Ma'nosi |
|--------|---------|
| `pkcs7Info.documentBase64` | Imzolangan asl hujjat (Base64) — undan PDF'ni qayta tiklash mumkin |
| `signers[N].verified` | **ERI haqiqiymi** (true/false) |
| `signers[N].certificateVerified` | Sertifikat zanjiri haqiqiymi |
| `signers[N].certificateValidAtSigningTime` | Imzo sanasida sertifikat amalda bo'lganmi (sana: `signingTime` yoki timestamp vaqti) |
| `signers[N].signingTime` | Foydalanuvchi kompyuteridagi imzo vaqti (**timestamp bo'lmasa real vaqt bilan solishtirish shart**) |
| `signers[N].certificate[0]` | Foydalanuvchi sertifikati |
| `signers[N].certificate[1]` | ЦРК (CA) sertifikati |
| `signers[N].certificate[2]` | Ildiz sertifikati (bo'lsa) |
| `signers[N].OCSPResponse` | ЦРК serveridan OCSP javobi (bekor qilinmaganligi isboti) |
| `signers[N].revokedStatusInfo` | Sertifikat to'xtatilgan/bekor qilingan bo'lsa — sana va sabab |
| `signers[N].exception` | Tekshiruvda yuz bergan xato tafsiloti |
| `signers[N].timeStampInfo` | Timestamp tekshiruvi (bo'lsa) |
| `UID` | Jismoniy INN |
| `1.2.860.3.16.1.1` | Yuridik INN (jismoniy shaxsda bo'lmaydi) |
| `1.2.860.3.16.1.2` | PINFL |

### Status kodlari (verify)

| status | Ma'nosi |
|--------|---------|
| `1` | Muvaffaqiyatli |
| `-1` | Sertifikat statusini tekshirib bo'lmadi |
| `-10` | ERI haqiqiy emas |
| `-11` | Sertifikat haqiqiy emas |
| `-12` | Sertifikat imzo sanasida amal qilmagan |
| `-20` | Timestamp sertifikat statusini tekshirib bo'lmadi |
| `-21` | Timestamp ERI yoki xeshi haqiqiy emas |
| `-22` | Timestamp sertifikati haqiqiy emas |
| `-23` | Timestamp sertifikati imzo sanasida amal qilmagan |

> **Qabul mezoni (backend'da):** `status == 1` **va** har bir signer uchun `verified && certificateVerified && certificateValidAtSigningTime == true`.

## 4. Detached tekshirish — `/backend/pkcs7/verify/detached`

Body: asl hujjat va imzo **`|` belgisi bilan ajratilgan** ikkita Base64:

```
POST /backend/pkcs7/verify/detached
Body: c29tZSBkb2N1bWVudA==|MIAGCSq...GekNAAAAAAAA
```

Javob `verify/attached` bilan bir xil, faqat `pkcs7Info.documentBase64` bo'lmaydi.

## 5. Yordamchi metodlar

### `/frontend/pkcs7/make-attached` — detached'dan attached yasash

```
Body: <asl_hujjat_base64>|<detached_pkcs7_base64>
Javob: { "pkcs7b64": "MIAGCSqG...", "status": 1, "message": "" }
```

### `/frontend/pkcs7/join` — ikki imzoni birlashtirish (ikki tomonlama shartnoma!)

Ikkala tomon **bir xil hujjatni** alohida imzolagan bo'lsa, ikkita PKCS#7 Attached'ni bitta hujjatga birlashtiradi:

```
Body: <pkcs7_1_base64>|<pkcs7_2_base64>
Javob: { "pkcs7b64": "MIAGCSqG...", "status": 1, "message": "" }
```

Partners uchun tipik ishlatilishi: Owner imzolaydi → Client imzolaydi → `join` → bitta faylda ikkala imzo → arxiv.

### `/frontend/timestamp/data` — xom ma'lumotga timestamp

PKCS#7'siz, oddiy ma'lumot uchun timestamp tokeni olish.

## FastAPI namunasi (tekshirish)

```python
@router.post("/verify")
async def verify_signed_contract(body: VerifyIn, request: Request):
    async with httpx.AsyncClient() as client:
        r = await client.post(
            f"{EIMZO_SERVER}/backend/pkcs7/verify/attached",
            content=body.pkcs7,
            headers={"X-Real-IP": request.client.host, "Host": SITE_HOST},
        )
    data = r.json()
    if data.get("status") != 1:
        raise HTTPException(400, data.get("message") or "Imzo tekshiruvdan o'tmadi")

    result = []
    for s in data["pkcs7Info"]["signers"]:
        ok = s["verified"] and s["certificateVerified"] and s["certificateValidAtSigningTime"]
        subj = s["certificate"][0]["subjectInfo"]
        result.append({
            "valid": ok,
            "signer": subj.get("CN"),
            "pinfl": subj.get("1.2.860.3.16.1.2"),
            "inn": subj.get("1.2.860.3.16.1.1") or subj.get("UID"),
            "signed_at": (s.get("timeStampInfo") or {}).get("time") or s["signingTime"],
            "has_timestamp": "timeStampInfo" in s,
        })
    return {"signers": result, "document_b64": data["pkcs7Info"].get("documentBase64")}
```

## Saqlash tavsiyasi (Partners DB)

Shartnoma jadvaliga qo'shiladigan maydonlar:

```
eimzo_pkcs7        TEXT      -- timestamp bilan PKCS#7 (Base64) — yuridik asl nusxa
eimzo_signed_at    TIMESTAMP -- timeStampInfo.time
eimzo_signer_pinfl VARCHAR   -- imzolagan shaxs PINFL
eimzo_signer_cn    VARCHAR   -- F.I.Sh.
eimzo_cert_serial  VARCHAR   -- sertifikat seriyasi
```

PDF'dagi vizual imzo (canvas) — faqat ko'rinish; yuridik kuch **PKCS#7 faylda**. QR-verify sahifasida (`/verify/{publicId}`) PKCS#7'ni qayta tekshirib "ERI haqiqiy" statusini ko'rsatish mumkin.
