# 08 — Deploy va CI/CD

## Muhitlar

| | Dev (lokal) | Production |
|---|---|---|
| Compose | `docker-compose.yml` | `docker-compose.prod.yml` |
| Servislar | db, backend, frontend, **bot** | db, backend, frontend (**bot yo'q!**) |
| Frontend port | 3000 | **3232** (host) → 3000 (konteyner) |
| Backend port | 8000 | 8000 |
| DB port | 5432 ochiq | tashqariga ochilmagan |
| Kod | bind mount + hot reload (`--reload`, `next dev`) | image ichida (`npm run build` + `next start`) |
| Secretlar | qotirilgan (postgres/postgres) | `.env.prod` dan |
| Restart | — | `always` |
| Server | — | `31.187.74.228`, papka `/root/contract_flow` |

Volume'lar (ikkalasida): `pgdata` (PostgreSQL), `storage` (PDF fayllar, backend va bot bo'lishadi).

## Dockerfile'lar

- **backend/Dockerfile** — `python:3.12-slim` + **libreoffice-writer + fonts-dejavu** (PDF konvertatsiya uchun), pip install, `CMD uvicorn app.main:app`. Bot xuddi shu image'dan `python -m app.bot` buyrug'i bilan ishlaydi.
- **frontend/Dockerfile** (dev) — `node:20-alpine`, `npm run dev`.
- **frontend/Dockerfile.prod** — `ARG NEXT_PUBLIC_API_URL` → ENV → `npm run build` → `npm start`. ⚠️ API URL **build vaqtida** klient bundle'iga bake qilinadi — URL o'zgarsa qayta build kerak.

## Env o'zgaruvchilar (`.env.prod.example`)

| O'zgaruvchi | Ma'nosi |
|-------------|---------|
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | DB kirish (kuchli parol!) |
| `SECRET_KEY` | JWT imzo kaliti — `openssl rand -hex 32` |
| `ENCRYPTION_KEY` | Fernet kaliti — `python3 -c "import os,base64;print(base64.urlsafe_b64encode(os.urandom(32)).decode())"` |
| `OTP_MOCK` | `true` = mock SMS (kod javobda); Eskiz ulanganida `false` |
| `PUBLIC_API_URL` | Brauzer ko'radigan API bazasi (`http://31.187.74.228:8000/api/v1`) — frontend build'iga bake |
| `PUBLIC_BASE_URL` | Ommaviy sayt bazasi havolalar + QR uchun (`http://31.187.74.228:3232`) |

⚠️ `TELEGRAM_BOT_TOKEN` / `TELEGRAM_BOT_USERNAME` example faylda **yo'q** — bot prod'ga chiqarilsa qo'shish kerak.

Backend prod'da qo'shimcha himoya: `DEBUG=false` bo'lganda default `SECRET_KEY`/`ENCRYPTION_KEY` bilan **ishga tushmaydi** (`main.py:_check_prod_secrets`, RuntimeError).

## CI/CD (`.gitlab-ci.yml`)

Ikki bosqich:

1. **validate-backend** (MR va har branch): `python:3.12-slim`, requirements o'rnatish (`|| true`), `python -m compileall -q app/` — sintaksis tekshiruvi.
2. **deploy** (faqat `main`): `alpine`, SSH kalitni 3 formatda qabul qiladi (File-type, raw PEM, base64) → `rsync -az --delete` server'ga (`/root/contract_flow`), istisno: `.git`, `node_modules`, `.next`, **`.env.prod`**, **`backend/data`** (server secretlari va ma'lumotlari saqlanadi) → serverda `docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build && docker image prune -f`.

GitLab CI/CD variables: `SSH_PRIVATE_KEY`, `SERVER_HOST` (31.187.74.228), `SERVER_USER`.

Registry yo'q — kod rsync bilan ko'chirilib serverda build qilinadi.

## Lokal ishga tushirish

```bash
docker compose up --build
# Frontend: http://localhost:3000
# Swagger:  http://localhost:8000/docs
# Admin:    admin@contract.flow / admin123
# Bot (ixtiyoriy): TELEGRAM_BOT_TOKEN va TELEGRAM_BOT_USERNAME host env'da bo'lsa ishlaydi
```

Testlar: `cd backend && python -m pytest` (yoki konteyner ichida).

## Qo'lda prod deploy

```bash
cd /root/contract_flow   # DEPLOY.md'da /opt/contract_flow deyilgan — ESKIRGAN, CI /root ishlatadi
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
```

## Production qattiqlashtirish rejasi (DEPLOY.md'dan)

- Domen + HTTPS uchun Nginx/Caddy reverse-proxy (80/443 → 3232/8000)
- `OTP_MOCK=false` + real SMS (Eskiz)
- Fayl saqlashni S3 ga ko'chirish
- `admin123` parolini darhol almashtirish
