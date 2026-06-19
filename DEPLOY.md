# Deploy — Contract Flow (server 31.187.74.228)

CI/CD: `main` branchga push bo'lganda GitLab pipeline serverga kodni ko'chiradi va
`docker compose -f docker-compose.prod.yml` bilan qayta ko'taradi.

## 1. Server tayyorlash (bir marta)

Serverda (31.187.74.228):

```bash
# Docker + compose
curl -fsSL https://get.docker.com | sh

# Loyiha papkasi
sudo mkdir -p /opt/contract_flow
sudo chown $USER:$USER /opt/contract_flow

# Production env
cd /opt/contract_flow
# .env.prod ni yarating (namuna: .env.prod.example)
nano .env.prod
```

`.env.prod` ichida `.env.prod.example` dagi barcha qiymatlarni to'ldiring:
- kuchli `POSTGRES_PASSWORD`
- `SECRET_KEY` = `openssl rand -hex 32`
- `ENCRYPTION_KEY` = `python3 -c "import os,base64;print(base64.urlsafe_b64encode(os.urandom(32)).decode())"`
- `PUBLIC_API_URL=http://31.187.74.228:8000/api/v1`
- `PUBLIC_BASE_URL=http://31.187.74.228:3000`

> `.env.prod` git'ga **kirmaydi** va rsync uni **o'chirmaydi** — faqat serverda turadi.

## 2. SSH kalit (CI uchun)

Lokal/CI uchun deploy kaliti yarating va serverga qo'shing:

```bash
ssh-keygen -t ed25519 -f deploy_key -N ""
ssh-copy-id -i deploy_key.pub <user>@31.187.74.228   # yoki public keyni ~/.ssh/authorized_keys ga qo'shing
```

## 3. GitLab CI/CD o'zgaruvchilari

GitLab → Settings → CI/CD → Variables ga qo'shing:

| O'zgaruvchi | Qiymat | Turi |
|-------------|--------|------|
| `SSH_PRIVATE_KEY` | `deploy_key` (private) tarkibi | Masked/File |
| `SERVER_HOST` | `31.187.74.228` | Variable |
| `SERVER_USER` | server foydalanuvchisi (masalan `root`) | Variable |

## 4. Birinchi deploy

`main` branchga push qiling — pipeline avtomatik ishlaydi.
Yoki serverda qo'lda:

```bash
cd /opt/contract_flow
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
```

## 5. Tekshirish

- Frontend: http://31.187.74.228:3000
- Backend:  http://31.187.74.228:8000/docs
- Default admin: `admin@contract.flow` / `admin123` (birinchi kirishdan keyin parolни o'zgartiring)

## Eslatma (production qattiqlashtirish)

- Domen + HTTPS uchun oldiga **Nginx/Caddy** reverse-proxy qo'ying (80/443 → 3000/8000).
- `OTP_MOCK=false` qilib real SMS (Eskiz) ulang.
- Fayl saqlashni AWS S3 ga ko'chiring.
- `admin123` ni darhol o'zgartiring.
