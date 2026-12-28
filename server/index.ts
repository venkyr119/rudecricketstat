import "dotenv/config";
import express from "express";
import cors from "cors";
import http from "node:http";
import path from "node:path";
import crypto from "node:crypto";
import { Server } from "socket.io";
import { PrismaClient } from "@prisma/client";
import { derivePlayerStats, overLabel } from "../lib/stats.js";

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });
const prisma = new PrismaClient();
const port = Number(process.env.PORT || 4274);

function param(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value || "";
}

function query(value: unknown) {
  if (Array.isArray(value)) return typeof value[0] === "string" ? value[0] : undefined;
  return typeof value === "string" ? value : undefined;
}

app.use(cors());
app.use(express.json({ limit: "1mb" }));

function organiser(req: express.Request, res: express.Response, next: express.NextFunction) {
  if (!process.env.ORGANIZER_CODE && !process.env.ORGANISER_CODE) {
    return res.status(503).json({ error: "Organiser code is not configured" });
  }
  const code = req.header("x-organiser-code");
  const valid = code === (process.env.ORGANIZER_CODE || process.env.ORGANISER_CODE);
  if (!valid) return res.status(403).json({ error: "Organiser code required" });
  next();
}

app.get("/api/health", (_req, res) => res.json({ ok: true }));

app.get("/api/players", async (_req, res) => {
  res.json(await prisma.player.findMany({ orderBy: { fullName: "asc" } }));
});

app.post("/api/players", organiser, async (req, res) => {
  const { fullName, nickname, role, photoUrl, isGuest } = req.body;
  if (!fullName?.trim()) return res.status(400).json({ error: "Player name required" });
  const player = await prisma.player.create({
    data: { fullName: fullName.trim(), nickname: nickname?.trim() || fullName.trim(), role: role || null, photoUrl: photoUrl || null, isGuest: Boolean(isGuest) }
  });
  res.status(201).json(player);
});

app.patch("/api/players/:id", organiser, async (req, res) => {
  const id = param(req.params.id);
  const player = await prisma.player.update({
    where: { id },
    data: {
      ...(req.body.fullName && { fullName: req.body.fullName }),
      ...(req.body.nickname && { nickname: req.body.nickname }),
      ...(req.body.role !== undefined && { role: req.body.role || null }),
      ...(req.body.photoUrl !== undefined && { photoUrl: req.body.photoUrl || null })
    }
  });
  io.emit("players:changed", player);
  res.json(player);
});

app.get("/api/matches", async (req, res) => {
  const status = query(req.query.status);
  const matches = await prisma.match.findMany({
    where: { deletedAt: null, ...(status ? { status: status as "LIVE" | "COMPLETED" | "CANCELLED" | "SCHEDULED" } : {}) },
    include: { teams: true, squads: { include: { player: true } }, ballEvents: true, overrides: true },
    orderBy: { matchDate: "desc" }
  });
  res.json(matches);
});

app.get("/api/matches/:id", async (req, res) => {
  const id = param(req.params.id);
  const match = await prisma.match.findFirst({
    where: { id, deletedAt: null },
    include: {
      teams: true,
      squads: { include: { player: true } },
      ballEvents: { orderBy: { sequence: "asc" } },
      overrides: { include: { player: true } }
    }
  });
  if (!match) return res.status(404).json({ error: "Match not found" });
  res.json(match);
});

app.post("/api/matches", organiser, async (req, res) => {
  const { name, matchType, venue, oversLimit, matchDate, tossWinnerId, tossDecision, lastManBatting, illegalRule, teams } = req.body;
  if (!name?.trim() || !["TEAM", "INDIVIDUAL"].includes(matchType)) {
    return res.status(400).json({ error: "Match name and type required" });
  }
  const match = await prisma.match.create({
    data: {
      name: name.trim(),
      matchType,
      venue: venue || null,
      oversLimit: Number(oversLimit || 20),
      matchDate: new Date(matchDate || Date.now()),
      tossWinnerId: tossWinnerId || null,
      tossDecision: tossDecision || null,
      lastManBatting: Boolean(lastManBatting),
      illegalRule: illegalRule || "EVERY",
      ...(matchType === "TEAM" && teams?.length ? {
        teams: { create: teams.map((team: { name: string; shortName: string }) => ({ name: team.name, shortName: team.shortName })) }
      } : {})
    },
    include: { teams: true }
  });
  io.emit("matches:changed", { id: match.id });
  res.status(201).json(match);
});

app.post("/api/matches/:id/balls", organiser, async (req, res) => {
  const id = param(req.params.id);
  const clientBallId = req.body.clientBallId || crypto.randomUUID();
  const existing = await prisma.ballEvent.findUnique({ where: { clientBallId } });
  if (existing) return res.json(existing);

  const match = await prisma.match.findUnique({ where: { id } });
  if (!match || match.deletedAt || match.status === "CANCELLED") return res.status(404).json({ error: "Match unavailable" });

  const count = await prisma.ballEvent.count({ where: { matchId: match.id } });
  const isWide = Boolean(req.body.isWide);
  const isNoBall = Boolean(req.body.isNoBall);
  const isWicket = Boolean(req.body.isWicket);
  const runsBatter = Number(req.body.runsBatter || 0);
  const runsExtra = Number(req.body.runsExtra || 0);
  const legalBall = !isWide && !isNoBall;

  const event = await prisma.ballEvent.create({
    data: {
      clientBallId,
      matchId: match.id,
      innings: Number(req.body.innings || 1),
      sequence: count + 1,
      deliveryNo: count + 1,
      batterId: req.body.batterId || null,
      bowlerId: req.body.bowlerId || null,
      fielderId: req.body.fielderId || null,
      runsBatter,
      runsExtra,
      isWide,
      isNoBall,
      isWicket,
      dismissalType: req.body.dismissalType || null,
      legalBall,
      label: req.body.label || String(runsBatter)
    }
  });
  await prisma.match.update({ where: { id: match.id }, data: { status: "LIVE" } });
  io.to(`match:${match.id}`).emit("match:updated", { matchId: match.id, event });
  io.emit("matches:changed", { id: match.id });
  res.status(201).json(event);
});

app.post("/api/matches/:id/undo", organiser, async (req, res) => {
  const id = param(req.params.id);
  const last = await prisma.ballEvent.findFirst({ where: { matchId: id }, orderBy: { sequence: "desc" } });
  if (!last) return res.status(404).json({ error: "No ball to undo" });
  await prisma.ballEvent.delete({ where: { id: last.id } });
  io.to(`match:${id}`).emit("match:updated", { matchId: id, undone: last.id });
  res.json({ undone: last.id });
});

app.patch("/api/matches/:id", organiser, async (req, res) => {
  const id = param(req.params.id);
  const match = await prisma.match.update({
    where: { id },
    data: {
      ...(req.body.name && { name: req.body.name }),
      ...(req.body.venue !== undefined && { venue: req.body.venue }),
      ...(req.body.oversLimit && { oversLimit: Number(req.body.oversLimit) }),
      ...(req.body.matchDate && { matchDate: new Date(req.body.matchDate) }),
      ...(req.body.tossWinnerId !== undefined && { tossWinnerId: req.body.tossWinnerId || null }),
      ...(req.body.tossDecision !== undefined && { tossDecision: req.body.tossDecision || null }),
      ...(req.body.status && { status: req.body.status }),
      ...(req.body.result !== undefined && { result: req.body.result || null })
    }
  });
  io.emit("matches:changed", { id: match.id });
  res.json(match);
});

app.post("/api/matches/:id/cancel", organiser, async (req, res) => {
  const id = param(req.params.id);
  const match = await prisma.match.update({ where: { id }, data: { status: "CANCELLED" } });
  io.emit("matches:changed", { id: match.id });
  res.json(match);
});

app.put("/api/matches/:id/overrides/:playerId", organiser, async (req, res) => {
  const id = param(req.params.id);
  const playerId = param(req.params.playerId);
  const override = await prisma.playerSummaryOverride.upsert({
    where: { matchId_playerId: { matchId: id, playerId } },
    update: {
      runs: req.body.runs ?? null, balls: req.body.balls ?? null, fours: req.body.fours ?? null,
      sixes: req.body.sixes ?? null, wickets: req.body.wickets ?? null,
      overs: req.body.overs ?? null, runsConceded: req.body.runsConceded ?? null
    },
    create: {
      matchId: id, playerId,
      runs: req.body.runs ?? null, balls: req.body.balls ?? null, fours: req.body.fours ?? null,
      sixes: req.body.sixes ?? null, wickets: req.body.wickets ?? null,
      overs: req.body.overs ?? null, runsConceded: req.body.runsConceded ?? null
    }
  });
  io.to(`match:${id}`).emit("match:updated", { matchId: id, override: true });
  res.json(override);
});

app.get("/api/stats", async (req, res) => {
  const matchType = query(req.query.matchType);
  const yearValue = query(req.query.year);
  const year = yearValue ? Number(yearValue) : undefined;
  const matches = await prisma.match.findMany({
    where: {
      deletedAt: null,
      status: "COMPLETED",
      ...(matchType && matchType !== "ALL" ? { matchType: matchType as "TEAM" | "INDIVIDUAL" } : {}),
      ...(year ? { matchDate: { gte: new Date(year, 0, 1), lt: new Date(year + 1, 0, 1) } } : {})
    },
    include: { ballEvents: true, squads: { include: { player: true } }, overrides: true }
  });
  const players = await prisma.player.findMany({ where: { isGuest: false } });
  const stats = players.map((player) => {
    let runs = 0, balls = 0, fours = 0, sixes = 0, wickets = 0, oversBalls = 0, runsConceded = 0, innings = 0, highest = 0;
    for (const match of matches) {
      const events = match.ballEvents.filter((event) => event.batterId === player.id);
      const override = match.overrides.find((item) => item.playerId === player.id);
      const derived = derivePlayerStats(events, override ? {
        runs: override.runs, balls: override.balls, fours: override.fours, sixes: override.sixes,
        wickets: override.wickets, overs: override.overs, runsConceded: override.runsConceded
      } : undefined);
      if (events.length || override) innings += 1;
      runs += derived.runs; balls += derived.balls; fours += derived.fours; sixes += derived.sixes;
      highest = Math.max(highest, derived.runs);
      const bowling = match.ballEvents.filter((event) => event.bowlerId === player.id);
      const bowlingStats = derivePlayerStats(bowling);
      wickets += override?.wickets ?? bowlingStats.wickets;
      oversBalls += override?.overs != null ? override.overs * 6 : bowlingStats.oversBalls;
      runsConceded += override?.runsConceded ?? bowlingStats.runsConceded;
    }
    return { ...player, runs, balls, fours, sixes, wickets, overs: overLabel(oversBalls), oversBalls, runsConceded, innings, highest,
      battingAverage: innings ? runs / innings : 0,
      strikeRate: balls ? (runs / balls) * 100 : 0,
      bowlingAverage: wickets ? runsConceded / wickets : null,
      economy: oversBalls ? (runsConceded / (oversBalls / 6)) : null
    };
  });
  res.json(stats);
});

io.on("connection", (socket) => {
  socket.on("match:join", (matchId: string) => socket.join(`match:${matchId}`));
  socket.on("match:leave", (matchId: string) => socket.leave(`match:${matchId}`));
});

const dist = path.resolve(process.cwd(), "dist");
app.use(express.static(dist));
app.use((_req, res) => res.sendFile(path.join(dist, "index.html")));

server.listen(port, () => console.log(`Cricket API running on port ${port}`));
