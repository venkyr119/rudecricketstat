# Rude Cricket

A simple, mobile-first dark-mode PWA for a local/gully cricket group. Built with **plain JavaScript** (zero TypeScript), **Node.js + Express + Socket.IO**, **React + Vite + Tailwind CSS**, and **Neon PostgreSQL (Prisma)**.

## Stack

- **Frontend:** React + Vite + Tailwind CSS (`.jsx` / `.js`, IndexedDB offline queue)
- **Backend:** Node.js + Express + Socket.IO (`server/index.js`)
- **Shared Scoring & Stats Engine:** Pure JavaScript (`lib/cricket-engine.js`)
- **Database:** PostgreSQL on Neon via Prisma ORM (`prisma/schema.prisma`)
- **Deployment:** Render (Node runtime) + Neon PostgreSQL

## Local development

```powershell
npm install
npx prisma generate
npm run dev
```

- Frontend (Vite): `http://localhost:4273`
- Backend API & Socket.IO: `http://localhost:4274`

## Production build & start

```powershell
npm run build
npm run start
```

Render runs `npm ci --include=dev && npx prisma generate && npm run build`, then starts `node server/index.js` on the platform `PORT`.

## Environment variables

```dotenv
DATABASE_URL="pooled-neon-url"
DATABASE_URL_UNPOOLED="direct-neon-url"
ORGANISER_CODE="strong-private-organiser-code"
PORT=4274
```

*(Both `ORGANISER_CODE` and `ORGANIZER_CODE` are supported.)*

## Database & seed

```powershell
npx prisma migrate deploy
npm run db:seed
```

The seed script keeps existing customized nicknames intact and ensures all 18 initial players exist.

## API Overview

Public (zero login):
- `GET /api/health`
- `GET /api/players`
- `GET /api/players/:id`
- `GET /api/matches`
- `GET /api/matches/:id`
- `GET /api/stats`

Organiser (requires `x-organiser-code` header):
- `POST /api/organiser/verify`
- `POST /api/players`, `PATCH /api/players/:id`, `DELETE /api/players/:id`
- `POST /api/matches`, `PATCH /api/matches/:id`, `PUT /api/matches/:id/teams`
- `POST /api/matches/:id/squad`, `DELETE /api/matches/:id/squad/:playerId`
- `POST /api/matches/:id/innings`
- `POST /api/matches/:id/balls`, `POST /api/matches/:id/balls/sync`, `POST /api/matches/:id/undo`
- `PUT /api/matches/:id/overrides/:playerId`, `DELETE /api/matches/:id/overrides/:playerId`
- `POST /api/matches/:id/cancel`, `DELETE /api/matches/:id`
