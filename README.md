# Contract Flow

Automated contract management and electronic signing system (MVP).

It fills a ready-made template with data, produces a client-signed PDF contract,
and lets anyone verify the document's authenticity via a QR code.

## Roles

| Role | Platform | Purpose |
|------|----------|---------|
| **Admin (Lawyer)** | Web `/admin` | Business profiles, categories, template builder, monitoring |
| **Business Owner** | Web/PWA `/app` | Pick a template, send the client a link, approve (signature + seal) |
| **Client** | Web `/sign/{token}` | Fill in data, read, sign on canvas (no login) |

## Flow

```
Admin creates a template → Owner fills the terms → link
  → Client fills data + signs (OTP)
    → Owner approves with PIN/SMS (signature + seal, QR, SHA-256 hash)
      → final PDF → archive → QR verification
```

Status: `draft → sent → viewed → client_signed → owner_confirmed → completed (→ revoked)`

## QR verification

Every approved contract gets a `Contract ID` (CT-YEAR-NNNNNN), a 4-digit code and a QR.
The PDF's SHA-256 hash is stored. The public page `/verify/{Contract ID}` shows the
document's authenticity, status and audit trail.

## Tech stack

- **Backend:** FastAPI (Python), SQLAlchemy, PostgreSQL
- **PDF:** `docxtpl` / HTML + LibreOffice (`→ PDF`), `qrcode`
- **Frontend:** Next.js 14 (App Router) + Tailwind CSS
- **Auth:** JWT (admin/owner); client OTP (mock in MVP, provider-abstracted)
- **Security:** client data encrypted with Fernet, audit log (IP/device)

## Run locally

```bash
docker compose up --build
```

- Frontend: http://localhost:3000
- Backend API (Swagger): http://localhost:8000/docs
- Default admin: `admin@contract.flow` / `admin123`

## Production / Deploy

See [DEPLOY.md](DEPLOY.md) for server and GitLab CI/CD setup.
Pushing to `main` triggers the pipeline to deploy to the server automatically.

## Out of MVP scope (next steps)

Real SMS (Eskiz), Click/Payme payments, AWS S3, push notifications, native mobile,
AI contract analysis, HTTPS reverse proxy.
