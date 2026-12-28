# Rude Cricket

A mobile-first dark-mode PWA for a local/gully cricket group. It includes live match updates, complete match history, player profiles, career statistics and leaderboards.

## Stack

- React + TypeScript + Vite
- Tailwind CSS
- Express + TypeScript
- Socket.IO
- Prisma + PostgreSQL
- Neon PostgreSQL
- Render
- IndexedDB offline queue

## Local development

```powershell
npm install
npx prisma generate
npm run dev
```

The Vite frontend uses port `4273`. The Express API and Socket.IO server use port `4274`.

Create `.env` from `.env.example` and set:

```dotenv
DATABASE_URL="pooled-or-direct-neon-url"
DATABASE_URL_UNPOOLED="direct-neon-url"
ORGANIZER_CODE="strong-private-organiser-code"
PORT=4274
```

## Neon

Apply the schema:

```powershell
npx prisma migrate dev --name init
npm run db:seed
```

Use the pooled Neon URL for application traffic and the direct/unpooled URL for migrations when they are available.

## Seeded player roster

Venky, Chaitu, Vamsi, Srinu, Islam, Prasad, Ram Krishna, Hari Srinadh, Hari, Leela, Suresh, Madhav, Narendra, Guru, Mohansai, Yalamanda, Siddu and Tirupu.

Each player has a nickname and full name. Nickname changes are designed to automatically appear everywhere because records reference `player_id`.

## Organiser access

Viewers do not log in. They can read all public matches and statistics.

Organisers press the lock button and enter `ORGANIZER_CODE`. Protected requests use the `x-organiser-code` header.

The organiser code can be handed to another organiser immediately. There is no single-user scoring lock.

## API

Public routes:

- `GET /api/health`
- `GET /api/players`
- `GET /api/matches`
- `GET /api/matches/:id`
- `GET /api/stats`

Organiser routes require `x-organiser-code`:

- `POST /api/matches`
- `PATCH /api/matches/:id`
- `POST /api/matches/:id/cancel`
- `POST /api/matches/:id/balls`
- `POST /api/matches/:id/undo`
- `PUT /api/matches/:id/overrides/:playerId`
- `POST /api/players`
- `PATCH /api/players/:id`

## Production build

```powershell
npm run build
npm run start
```

Render runs the Express server on the platform-provided `PORT` and serves the Vite `dist` directory.
