import "dotenv/config";
import express from "express";
import cors from "cors";
import http from "node:http";
import path from "node:path";
import crypto from "node:crypto";
import { Server } from "socket.io";
import { PrismaClient } from "@prisma/client";
import {
  DISMISSAL_TYPES,
  FIELDER_REQUIRED_DISMISSALS,
  buildBallCommentary,
  buildBallLabel,
  buildMatchListSummary,
  computeCareerStats,
  computeIllegalPenaltyRuns,
  computeMatchScorecard,
  getOverState,
  normalizeIllegalRule,
  parseOversToBalls,
  resolveTeamOrder
} from "../lib/cricket-engine.js";
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" },
  pingTimeout: 3e4
});
const prisma = new PrismaClient();
const port = Number(process.env.PORT || 4274);
const MATCH_INCLUDE = {
  teams: { orderBy: { battingOrder: "asc" } },
  squads: {
    include: { player: true },
    orderBy: [{ battingOrder: "asc" }, { id: "asc" }]
  },
  ballEvents: { orderBy: { sequence: "asc" } },
  overrides: { include: { player: true } }
};
const VALID_ROLES = /* @__PURE__ */ new Set(["BATSMAN", "BOWLER", "ALL_ROUNDER", "WICKET_KEEPER"]);
const VALID_STATUSES = /* @__PURE__ */ new Set(["SCHEDULED", "LIVE", "COMPLETED", "CANCELLED"]);
const VALID_DISMISSALS = new Set(DISMISSAL_TYPES);
const VALID_FIELDING_EVENTS = /* @__PURE__ */ new Set(["MISFIELD", "CATCH_DROP"]);
function param(value) {
  return Array.isArray(value) ? value[0] : value || "";
}
function query(value) {
  if (Array.isArray(value)) return typeof value[0] === "string" ? value[0] : void 0;
  return typeof value === "string" ? value : void 0;
}
function getConfiguredOrganiserCode() {
  return (process.env.ORGANISER_CODE || process.env.ORGANIZER_CODE || "").trim();
}
function safeEqual(a, b) {
  const hashA = crypto.createHash("sha256").update(a).digest();
  const hashB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}
function requireOrganiser(req, res, next) {
  const configured = getConfiguredOrganiserCode();
  if (!configured) {
    return res.status(503).json({ error: "Organiser code is not configured on the server." });
  }
  const provided = (req.header("x-organiser-code") || "").trim();
  if (!provided || !safeEqual(provided, configured)) {
    return res.status(403).json({ error: "Invalid or missing organiser code." });
  }
  next();
}
function parseIntOrNull(val) {
  if (val === null || val === void 0 || val === "") return null;
  const n = Number(val);
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : null;
}
function parseBoolOrNull(val) {
  if (val === null || val === void 0 || val === "") return null;
  if (typeof val === "boolean") return val;
  if (val === "true") return true;
  if (val === "false") return false;
  return null;
}
function makeShortName(name, fallback) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return fallback;
}
async function fetchFullMatch(id) {
  return prisma.match.findFirst({
    where: { id, deletedAt: null },
    include: MATCH_INCLUDE
  });
}
async function nextGuestNumber(matchId) {
  const guests = await prisma.player.findMany({
    where: { isGuest: true, guestMatchId: matchId },
    select: { fullName: true }
  });
  let max = 0;
  for (const g of guests) {
    const m = g.fullName.match(/Unknown\s+(\d+)/i);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return max > 0 ? max + 1 : guests.length + 1;
}
async function broadcastMatch(matchId, eventName, extra) {
  const match = await fetchFullMatch(matchId);
  if (match) {
    const scorecard = computeMatchScorecard(match);
    const summary = buildMatchListSummary(match);
    io.to(`match:${matchId}`).emit("match:updated", { matchId, event: eventName, summary, scorecard, ...extra });
    io.emit("matches:changed", { id: matchId, event: eventName, summary });
    return { match, scorecard, summary };
  }
  io.to(`match:${matchId}`).emit("match:updated", { matchId, event: eventName, ...extra });
  io.emit("matches:changed", { id: matchId, event: eventName });
  return null;
}
app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok", timestamp: (/* @__PURE__ */ new Date()).toISOString() });
});
app.get("/api/health", (_req, res) => {
  res.status(200).json({ ok: true, status: "ok", timestamp: (/* @__PURE__ */ new Date()).toISOString() });
});
app.post("/api/organiser/verify", requireOrganiser, (_req, res) => {
  res.json({ valid: true });
});
app.get("/api/players", async (req, res) => {
  const includeGuests = query(req.query.includeGuests) === "true";
  const players = await prisma.player.findMany({
    where: includeGuests ? {} : { isGuest: false },
    orderBy: [{ isGuest: "asc" }, { nickname: "asc" }, { fullName: "asc" }]
  });
  res.json(players);
});
app.get("/api/players/:id", async (req, res) => {
  const id = param(req.params.id);
  const player = await prisma.player.findUnique({ where: { id } });
  if (!player) return res.status(404).json({ error: "Player not found" });
  const matchType = query(req.query.matchType);
  const yearValue = query(req.query.year);
  const year = yearValue && yearValue !== "ALL" ? Number(yearValue) : void 0;
  const includeLive = query(req.query.includeLive) === "true";
  const statusFilter = includeLive ? ["COMPLETED", "LIVE"] : ["COMPLETED"];
  const matches = await prisma.match.findMany({
    where: {
      deletedAt: null,
      status: { in: statusFilter },
      ...matchType && matchType !== "ALL" ? { matchType } : {},
      ...year && Number.isFinite(year) ? { matchDate: { gte: new Date(year, 0, 1), lt: new Date(year + 1, 0, 1) } } : {}
    },
    include: MATCH_INCLUDE,
    orderBy: { matchDate: "desc" }
  });
  const [stats] = computeCareerStats(
    matches,
    [player],
    { includeGuests: true }
  );
  const allMatchDates = await prisma.match.findMany({
    where: { deletedAt: null, status: { in: ["COMPLETED", "LIVE"] } },
    select: { matchDate: true }
  });
  const availableYears = [...new Set(allMatchDates.map((m) => new Date(m.matchDate).getFullYear()))].sort(
    (a, b) => b - a
  );
  res.json({ player, stats, availableYears });
});
app.post("/api/players", requireOrganiser, async (req, res) => {
  const fullName = String(req.body.fullName || "").trim();
  if (!fullName) return res.status(400).json({ error: "Player full name is required" });
  const nickname = String(req.body.nickname || "").trim() || fullName;
  const roleRaw = req.body.role ? String(req.body.role).toUpperCase() : null;
  if (roleRaw && !VALID_ROLES.has(roleRaw)) {
    return res.status(400).json({ error: "Invalid player role" });
  }
  const photoUrl = req.body.photoUrl ? String(req.body.photoUrl).trim() : null;
  const player = await prisma.player.create({
    data: {
      fullName,
      nickname,
      role: roleRaw,
      photoUrl: photoUrl || null,
      isGuest: Boolean(req.body.isGuest),
      guestMatchId: req.body.guestMatchId || null
    }
  });
  io.emit("players:changed", { id: player.id, player });
  res.status(201).json(player);
});
app.patch("/api/players/:id", requireOrganiser, async (req, res) => {
  const id = param(req.params.id);
  const data = {};
  if (req.body.fullName !== void 0) {
    const trimmed = String(req.body.fullName).trim();
    if (!trimmed) return res.status(400).json({ error: "Full name cannot be empty" });
    data.fullName = trimmed;
  }
  if (req.body.nickname !== void 0) {
    const trimmed = String(req.body.nickname).trim();
    if (!trimmed) return res.status(400).json({ error: "Nickname cannot be empty" });
    data.nickname = trimmed;
  }
  if (req.body.role !== void 0) {
    if (!req.body.role) {
      data.role = null;
    } else {
      const roleRaw = String(req.body.role).toUpperCase();
      if (!VALID_ROLES.has(roleRaw)) return res.status(400).json({ error: "Invalid player role" });
      data.role = roleRaw;
    }
  }
  if (req.body.photoUrl !== void 0) {
    const trimmed = req.body.photoUrl ? String(req.body.photoUrl).trim() : "";
    data.photoUrl = trimmed || null;
  }
  const player = await prisma.player.update({ where: { id }, data });
  io.emit("players:changed", { id: player.id, player });
  io.emit("matches:changed", { playerId: player.id, event: "player:updated" });
  res.json(player);
});
app.delete("/api/players/:id", requireOrganiser, async (req, res) => {
  const id = param(req.params.id);
  const usedInSquads = await prisma.matchSquad.count({ where: { playerId: id } });
  const usedInBalls = await prisma.ballEvent.count({
    where: {
      OR: [{ batterId: id }, { bowlerId: id }, { fielderId: id }, { nonStrikerId: id }, { dismissedBatterId: id }]
    }
  });
  if (usedInSquads > 0 || usedInBalls > 0) {
    return res.status(409).json({
      error: "Cannot delete a player who appears in match records. Edit their name or role instead."
    });
  }
  await prisma.player.delete({ where: { id } });
  io.emit("players:changed", { id, deleted: true });
  res.json({ deleted: id });
});
app.get("/api/matches", async (req, res) => {
  const status = query(req.query.status);
  const matchType = query(req.query.matchType);
  const yearValue = query(req.query.year);
  const year = yearValue && yearValue !== "ALL" ? Number(yearValue) : void 0;
  const matches = await prisma.match.findMany({
    where: {
      deletedAt: null,
      ...status && status !== "ALL" && VALID_STATUSES.has(status) ? { status } : {},
      ...matchType && matchType !== "ALL" && ["TEAM", "INDIVIDUAL"].includes(matchType) ? { matchType } : {},
      ...year && Number.isFinite(year) ? { matchDate: { gte: new Date(year, 0, 1), lt: new Date(year + 1, 0, 1) } } : {}
    },
    include: MATCH_INCLUDE,
    orderBy: [{ status: "asc" }, { matchDate: "desc" }]
  });
  const statusOrder = { LIVE: 0, SCHEDULED: 1, COMPLETED: 2, CANCELLED: 3 };
  const sorted = [...matches].sort((a, b) => {
    const sDiff = (statusOrder[a.status] ?? 9) - (statusOrder[b.status] ?? 9);
    if (sDiff !== 0) return sDiff;
    return new Date(b.matchDate).getTime() - new Date(a.matchDate).getTime();
  });
  res.json(sorted.map((m) => buildMatchListSummary(m)));
});
app.get("/api/matches/:id", async (req, res) => {
  const id = param(req.params.id);
  const match = await fetchFullMatch(id);
  if (!match) return res.status(404).json({ error: "Match not found" });
  const scorecard = computeMatchScorecard(match);
  res.json({ ...match, scorecard });
});
app.post("/api/matches", requireOrganiser, async (req, res) => {
  const name = String(req.body.name || "").trim();
  const matchType = String(req.body.matchType || "").toUpperCase();
  if (!name || !["TEAM", "INDIVIDUAL"].includes(matchType)) {
    return res.status(400).json({ error: "Match name and type (TEAM or INDIVIDUAL) are required" });
  }
  const oversLimit = Math.max(1, Math.min(100, Number(req.body.oversLimit || 6)));
  const illegalRule = normalizeIllegalRule(req.body.illegalRule);
  const tossDecision = req.body.tossDecision === "BAT" || req.body.tossDecision === "BOWL" ? req.body.tossDecision : null;
  const venue = req.body.venue ? String(req.body.venue).trim() : null;
  const matchDate = req.body.matchDate ? new Date(req.body.matchDate) : /* @__PURE__ */ new Date();
  const lastManBatting = Boolean(req.body.lastManBatting);
  const startLive = Boolean(req.body.startLive);
  const guestCount = Math.max(0, Math.min(20, Number(req.body.guestCount || 0)));
  const created = await prisma.$transaction(async (tx) => {
    const match = await tx.match.create({
      data: {
        name,
        matchType,
        venue,
        oversLimit,
        matchDate: Number.isNaN(matchDate.getTime()) ? /* @__PURE__ */ new Date() : matchDate,
        status: startLive ? "LIVE" : "SCHEDULED",
        tossDecision,
        lastManBatting,
        illegalRule,
        currentInnings: 1,
        notes: req.body.notes ? String(req.body.notes).trim() : null
      }
    });
    const createdTeams = [];
    if (matchType === "TEAM") {
      const inputTeams = Array.isArray(req.body.teams) && req.body.teams.length >= 2 ? req.body.teams.slice(0, 2) : [{ name: "Team A", shortName: "TA" }, { name: "Team B", shortName: "TB" }];
      for (let i = 0; i < inputTeams.length; i++) {
        const t = inputTeams[i];
        const tName = String(t.name || `Team ${i === 0 ? "A" : "B"}`).trim();
        const tShort = String(t.shortName || "").trim() || makeShortName(tName, i === 0 ? "TA" : "TB");
        const team = await tx.matchTeam.create({
          data: { matchId: match.id, name: tName, shortName: tShort.slice(0, 4).toUpperCase(), battingOrder: i }
        });
        createdTeams.push({ id: team.id, index: i });
        const pIds = Array.isArray(t.playerIds) ? [...new Set(t.playerIds.filter(Boolean))] : [];
        for (let idx = 0; idx < pIds.length; idx++) {
          await tx.matchSquad.upsert({
            where: { matchId_playerId: { matchId: match.id, playerId: pIds[idx] } },
            update: { teamId: team.id, battingOrder: idx },
            create: { matchId: match.id, teamId: team.id, playerId: pIds[idx], battingOrder: idx }
          });
        }
        const tGuestCount = Math.max(0, Math.min(10, Number(t.guestCount || 0)));
        if (tGuestCount > 0) {
          let gNum = await tx.player.count({ where: { isGuest: true, guestMatchId: match.id } });
          for (let g = 0; g < tGuestCount; g++) {
            gNum += 1;
            const guest = await tx.player.create({
              data: { fullName: `Unknown ${gNum}`, nickname: `Unknown ${gNum}`, isGuest: true, guestMatchId: match.id }
            });
            await tx.matchSquad.create({
              data: { matchId: match.id, teamId: team.id, playerId: guest.id }
            });
          }
        }
      }
      let tossWinnerId = null;
      if (req.body.tossWinnerId === "TEAM_0" && createdTeams[0]) tossWinnerId = createdTeams[0].id;
      else if (req.body.tossWinnerId === "TEAM_1" && createdTeams[1]) tossWinnerId = createdTeams[1].id;
      else if (req.body.tossWinnerId && createdTeams.some((ct) => ct.id === req.body.tossWinnerId)) {
        tossWinnerId = req.body.tossWinnerId;
      }
      let firstBattingTeamId = createdTeams[0]?.id ?? null;
      if (tossWinnerId && tossDecision) {
        const other = createdTeams.find((ct) => ct.id !== tossWinnerId);
        firstBattingTeamId = tossDecision === "BOWL" && other ? other.id : tossWinnerId;
      }
      await tx.match.update({
        where: { id: match.id },
        data: { tossWinnerId, firstBattingTeamId }
      });
    } else {
      const pIds = Array.isArray(req.body.playerIds) ? [...new Set(req.body.playerIds.map((x) => String(x || "")).filter(Boolean))] : [];
      for (let idx = 0; idx < pIds.length; idx++) {
        await tx.matchSquad.create({
          data: { matchId: match.id, playerId: pIds[idx], battingOrder: idx }
        });
      }
      if (guestCount > 0) {
        for (let g = 1; g <= guestCount; g++) {
          const guest = await tx.player.create({
            data: { fullName: `Unknown ${g}`, nickname: `Unknown ${g}`, isGuest: true, guestMatchId: match.id }
          });
          await tx.matchSquad.create({
            data: { matchId: match.id, playerId: guest.id }
          });
        }
      }
      if (req.body.tossWinnerId) {
        await tx.match.update({
          where: { id: match.id },
          data: { tossWinnerId: String(req.body.tossWinnerId) }
        });
      }
    }
    return match;
  });
  const payload = await broadcastMatch(created.id, "match:created");
  res.status(201).json(payload ? { ...payload.match, scorecard: payload.scorecard } : created);
});
app.patch("/api/matches/:id", requireOrganiser, async (req, res) => {
  const id = param(req.params.id);
  const existing = await prisma.match.findFirst({ where: { id, deletedAt: null }, include: { teams: true } });
  if (!existing) return res.status(404).json({ error: "Match not found" });
  const data = {};
  if (req.body.name !== void 0) {
    const trimmed = String(req.body.name).trim();
    if (!trimmed) return res.status(400).json({ error: "Match name cannot be empty" });
    data.name = trimmed;
  }
  if (req.body.venue !== void 0) data.venue = req.body.venue ? String(req.body.venue).trim() : null;
  if (req.body.oversLimit !== void 0) data.oversLimit = Math.max(1, Math.min(100, Number(req.body.oversLimit)));
  if (req.body.matchDate !== void 0) {
    const d = new Date(req.body.matchDate);
    if (!Number.isNaN(d.getTime())) data.matchDate = d;
  }
  if (req.body.tossWinnerId !== void 0) data.tossWinnerId = req.body.tossWinnerId || null;
  if (req.body.tossDecision !== void 0) {
    data.tossDecision = req.body.tossDecision === "BAT" || req.body.tossDecision === "BOWL" ? req.body.tossDecision : null;
  }
  if (req.body.firstBattingTeamId !== void 0) data.firstBattingTeamId = req.body.firstBattingTeamId || null;
  if (req.body.currentInnings !== void 0) {
    const inn = Number(req.body.currentInnings);
    data.currentInnings = inn >= 2 ? 2 : 1;
  }
  if (req.body.targetRuns !== void 0) data.targetRuns = parseIntOrNull(req.body.targetRuns);
  if (req.body.winnerTeamId !== void 0) data.winnerTeamId = req.body.winnerTeamId || null;
  if (req.body.lastManBatting !== void 0) data.lastManBatting = Boolean(req.body.lastManBatting);
  if (req.body.illegalRule !== void 0) data.illegalRule = normalizeIllegalRule(req.body.illegalRule);
  if (req.body.status !== void 0) {
    const st = String(req.body.status).toUpperCase();
    if (!VALID_STATUSES.has(st)) return res.status(400).json({ error: "Invalid match status" });
    data.status = st;
  }
  if (req.body.result !== void 0) data.result = req.body.result ? String(req.body.result).trim() : null;
  if (req.body.notes !== void 0) data.notes = req.body.notes ? String(req.body.notes).trim() : null;
  await prisma.match.update({ where: { id }, data });
  const payload = await broadcastMatch(id, "match:edited");
  res.json(payload ? { ...payload.match, scorecard: payload.scorecard } : { id });
});
app.put("/api/matches/:id/teams", requireOrganiser, async (req, res) => {
  const id = param(req.params.id);
  const existing = await prisma.match.findFirst({ where: { id, deletedAt: null }, include: { teams: true } });
  if (!existing) return res.status(404).json({ error: "Match not found" });
  const teams = Array.isArray(req.body.teams) ? req.body.teams : [];
  if (teams.length === 0) return res.status(400).json({ error: "Teams list is required" });
  await prisma.$transaction(async (tx) => {
    for (let i = 0; i < teams.length; i++) {
      const t = teams[i];
      if (!t.id) continue;
      if (!existing.teams.some((et) => et.id === t.id)) continue;
      const name = String(t.name || "").trim();
      if (!name) throw Object.assign(new Error("Team name cannot be empty"), { status: 400 });
      const shortName = String(t.shortName || "").trim() || makeShortName(name, `T${i + 1}`);
      await tx.matchTeam.update({
        where: { id: t.id },
        data: { name, shortName: shortName.slice(0, 4).toUpperCase(), battingOrder: i }
      });
    }
  });
  const payload = await broadcastMatch(id, "teams:updated");
  res.json(payload ? { ...payload.match, scorecard: payload.scorecard } : { id });
});
app.post("/api/matches/:id/squad", requireOrganiser, async (req, res) => {
  const id = param(req.params.id);
  const match = await prisma.match.findFirst({ where: { id, deletedAt: null } });
  if (!match) return res.status(404).json({ error: "Match not found" });
  const teamId = req.body.teamId ? String(req.body.teamId) : null;
  if (req.body.createGuest) {
    const count = Math.max(1, Math.min(10, Number(req.body.count || 1)));
    const createdGuests = [];
    let num = await nextGuestNumber(id);
    for (let i = 0; i < count; i++) {
      const customLabel = count === 1 && req.body.label ? String(req.body.label).trim() : "";
      const guestName = customLabel || `Unknown ${num}`;
      const guest = await prisma.player.create({
        data: {
          fullName: guestName,
          nickname: guestName,
          isGuest: true,
          guestMatchId: id
        }
      });
      await prisma.matchSquad.create({
        data: { matchId: id, teamId, playerId: guest.id }
      });
      createdGuests.push(guest);
      num += 1;
    }
    const payload2 = await broadcastMatch(id, "squad:guest-added");
    return res.status(201).json({ guests: createdGuests, scorecard: payload2?.scorecard, match: payload2?.match });
  }
  const playerId = String(req.body.playerId || "");
  if (!playerId) return res.status(400).json({ error: "playerId or createGuest is required" });
  await prisma.matchSquad.upsert({
    where: { matchId_playerId: { matchId: id, playerId } },
    update: { teamId },
    create: { matchId: id, playerId, teamId }
  });
  const payload = await broadcastMatch(id, "squad:updated");
  res.status(201).json({ match: payload?.match, scorecard: payload?.scorecard });
});
app.delete("/api/matches/:id/squad/:playerId", requireOrganiser, async (req, res) => {
  const id = param(req.params.id);
  const playerId = param(req.params.playerId);
  await prisma.matchSquad.deleteMany({ where: { matchId: id, playerId } });
  const player = await prisma.player.findUnique({ where: { id: playerId } });
  if (player?.isGuest && player.guestMatchId === id) {
    const used = await prisma.ballEvent.count({
      where: {
        matchId: id,
        OR: [
          { batterId: playerId },
          { bowlerId: playerId },
          { fielderId: playerId },
          { nonStrikerId: playerId },
          { dismissedBatterId: playerId }
        ]
      }
    });
    const ov = await prisma.playerSummaryOverride.count({ where: { matchId: id, playerId } });
    if (used === 0 && ov === 0) {
      await prisma.player.delete({ where: { id: playerId } }).catch(() => void 0);
    }
  }
  const payload = await broadcastMatch(id, "squad:removed");
  res.json({ match: payload?.match, scorecard: payload?.scorecard });
});
app.post("/api/matches/:id/innings", requireOrganiser, async (req, res) => {
  const id = param(req.params.id);
  const innings = Number(req.body.innings) >= 2 ? 2 : 1;
  const match = await fetchFullMatch(id);
  if (!match) return res.status(404).json({ error: "Match not found" });
  let targetRuns = match.targetRuns;
  if (innings === 2 && match.matchType === "TEAM" && targetRuns == null) {
    const sc = computeMatchScorecard(match);
    const inn1 = sc.innings[0];
    if (inn1) targetRuns = inn1.runs + 1;
  }
  if (req.body.targetRuns !== void 0) {
    targetRuns = parseIntOrNull(req.body.targetRuns);
  }
  await prisma.match.update({
    where: { id },
    data: { currentInnings: innings, targetRuns, status: match.status === "SCHEDULED" ? "LIVE" : match.status }
  });
  const payload = await broadcastMatch(id, "innings:changed", { innings });
  res.json(payload ? { ...payload.match, scorecard: payload.scorecard } : { id, innings });
});
async function recordBallEvent(matchId, input) {
  const clientBallId = input.clientBallId || crypto.randomUUID();
  const existing = await prisma.ballEvent.findUnique({ where: { clientBallId } });
  if (existing) return { event: existing, duplicate: true };
  const match = await prisma.match.findFirst({
    where: { id: matchId, deletedAt: null },
    include: { teams: { orderBy: { battingOrder: "asc" } }, squads: { include: { player: true } }, ballEvents: { orderBy: { sequence: "asc" } }, overrides: true }
  });
  if (!match) throw Object.assign(new Error("Match not found"), { status: 404 });
  if (match.status === "CANCELLED") throw Object.assign(new Error("Cannot score a cancelled match"), { status: 400 });
  const isWide = Boolean(input.isWide);
  const isNoBall = Boolean(input.isNoBall);
  const isWicket = Boolean(input.isWicket);
  const innings = Number(input.innings || match.currentInnings || 1) >= 2 ? 2 : 1;
  const runsBatter = Math.max(0, Math.min(12, Math.round(Number(input.runsBatter || 0))));
  const fieldingEventRaw = input.fieldingEvent ? String(input.fieldingEvent).toUpperCase() : null;
  let fieldingEvent = null;
  if (fieldingEventRaw) {
    if (!VALID_FIELDING_EVENTS.has(fieldingEventRaw)) {
      throw Object.assign(
        new Error("Invalid fieldingEvent. Must be MISFIELD or CATCH_DROP"),
        { status: 400 }
      );
    }
    if (!input.fielderId) {
      throw Object.assign(
        new Error(`Fielder selection is required for ${fieldingEventRaw}`),
        { status: 400 }
      );
    }
    fieldingEvent = fieldingEventRaw;
  }
  const legalBall = !isWide && !isNoBall && input.legalBall !== false;
  let dismissalType = null;
  if (isWicket) {
    const dt = String(input.dismissalType || "").toUpperCase();
    if (!VALID_DISMISSALS.has(dt)) {
      throw Object.assign(
        new Error(`Valid dismissalType required (LBW not allowed): ${DISMISSAL_TYPES.join(", ")}`),
        { status: 400 }
      );
    }
    dismissalType = dt;
    if (FIELDER_REQUIRED_DISMISSALS.has(dismissalType) && !input.fielderId) {
      throw Object.assign(
        new Error(`Fielder selection is required for ${dismissalType}`),
        { status: 400 }
      );
    }
  }
  const rule = normalizeIllegalRule(match.illegalRule);
  const inningsEvents = match.ballEvents.filter((e) => (e.innings || 1) === innings);
  const overState = getOverState(inningsEvents, rule);
  let runsExtra = 0;
  if (isWide || isNoBall) {
    const penalty = computeIllegalPenaltyRuns(rule, overState.illegalBallsInOver);
    const bonusExtra = Math.max(0, Math.round(Number(input.bonusExtraRuns || 0)));
    runsExtra = input.runsExtra !== void 0 ? Math.max(0, Math.round(Number(input.runsExtra))) : penalty + bonusExtra;
  } else if (input.bonusExtraRuns || input.runsExtra) {
    runsExtra = Math.max(0, Math.round(Number(input.bonusExtraRuns ?? input.runsExtra ?? 0)));
  }
  const { firstBattingTeamId, secondBattingTeamId } = resolveTeamOrder(match);
  const battingTeamId = match.matchType === "TEAM" ? innings === 1 ? firstBattingTeamId : secondBattingTeamId : null;
  const bowlingTeamId = match.matchType === "TEAM" ? innings === 1 ? secondBattingTeamId : firstBattingTeamId : null;
  const lastSeq = match.ballEvents.length ? match.ballEvents[match.ballEvents.length - 1].sequence : 0;
  const label = buildBallLabel({ runsBatter, runsExtra, isWide, isNoBall, isWicket, dismissalType, fieldingEvent });
  const playerNames = /* @__PURE__ */ new Map();
  for (const s of match.squads) {
    if (s.player) playerNames.set(s.playerId, s.player.nickname);
  }
  const commentary = input.commentary ? String(input.commentary).trim() : buildBallCommentary({
    batterName: input.batterId ? playerNames.get(input.batterId) : null,
    bowlerName: input.bowlerId ? playerNames.get(input.bowlerId) : null,
    fielderName: input.fielderId ? playerNames.get(input.fielderId) : null,
    runsBatter,
    runsExtra,
    isWide,
    isNoBall,
    isWicket,
    dismissalType,
    fieldingEvent,
    customNote: input.note || input.commentaryNote
  });
  const event = await prisma.ballEvent.create({
    data: {
      clientBallId,
      matchId: match.id,
      innings,
      battingTeamId,
      bowlingTeamId,
      sequence: lastSeq + 1,
      deliveryNo: inningsEvents.length + 1,
      batterId: input.batterId || null,
      nonStrikerId: input.nonStrikerId || null,
      dismissedBatterId: isWicket ? input.dismissedBatterId || input.batterId || null : null,
      bowlerId: input.bowlerId || null,
      fielderId: isWicket || fieldingEvent ? input.fielderId || null : null,
      runsBatter,
      runsExtra,
      isWide,
      isNoBall,
      isWicket,
      dismissalType,
      fieldingEvent,
      commentary,
      legalBall,
      label
    }
  });
  if (match.status === "SCHEDULED") {
    await prisma.match.update({ where: { id: match.id }, data: { status: "LIVE" } });
  }
  return { event, duplicate: false };
}
app.post("/api/matches/:id/balls", requireOrganiser, async (req, res) => {
  const id = param(req.params.id);
  const result = await recordBallEvent(id, req.body);
  const payload = await broadcastMatch(id, result.duplicate ? "ball:duplicate" : "ball:recorded", { ball: result.event });
  res.status(result.duplicate ? 200 : 201).json({
    event: result.event,
    duplicate: result.duplicate,
    scorecard: payload?.scorecard
  });
});
app.post("/api/matches/:id/balls/sync", requireOrganiser, async (req, res) => {
  const id = param(req.params.id);
  const balls = Array.isArray(req.body.balls) ? req.body.balls : [];
  const synced = [];
  const skipped = [];
  const errors = [];
  for (const ball of balls) {
    try {
      const result = await recordBallEvent(id, ball);
      if (result.duplicate) skipped.push(result.event.clientBallId);
      else synced.push(result.event.clientBallId);
    } catch (err) {
      errors.push({ clientBallId: ball.clientBallId, error: err instanceof Error ? err.message : "Failed" });
    }
  }
  const payload = await broadcastMatch(id, "balls:synced", { syncedCount: synced.length });
  res.json({ synced, skipped, errors, scorecard: payload?.scorecard });
});
app.post("/api/matches/:id/undo", requireOrganiser, async (req, res) => {
  const id = param(req.params.id);
  const inningsFilter = req.body?.innings ? Number(req.body.innings) : void 0;
  const last = await prisma.ballEvent.findFirst({
    where: { matchId: id, ...inningsFilter ? { innings: inningsFilter } : {} },
    orderBy: { sequence: "desc" }
  });
  if (!last) return res.status(404).json({ error: "No ball to undo" });
  await prisma.ballEvent.delete({ where: { id: last.id } });
  const payload = await broadcastMatch(id, "ball:undone", { undone: last.id });
  res.json({ undone: last.id, scorecard: payload?.scorecard });
});
app.put("/api/matches/:id/overrides/:playerId", requireOrganiser, async (req, res) => {
  const id = param(req.params.id);
  const playerId = param(req.params.playerId);
  const match = await prisma.match.findFirst({ where: { id, deletedAt: null } });
  if (!match) return res.status(404).json({ error: "Match not found" });
  await prisma.matchSquad.upsert({
    where: { matchId_playerId: { matchId: id, playerId } },
    update: {},
    create: { matchId: id, playerId, teamId: req.body.teamId || null }
  });
  const oversBallsParsed = req.body.oversInput !== void 0 && req.body.oversInput !== null && req.body.oversInput !== "" ? parseOversToBalls(req.body.oversInput) : req.body.oversBalls !== void 0 ? parseIntOrNull(req.body.oversBalls) : req.body.overs !== void 0 && req.body.overs !== null && req.body.overs !== "" ? parseOversToBalls(req.body.overs) : null;
  if (req.body.oversInput !== void 0 && req.body.oversInput !== null && String(req.body.oversInput).trim() !== "" && oversBallsParsed === null) {
    return res.status(400).json({ error: "Invalid overs format. Use e.g. 2 or 2.3 (balls 0-5)." });
  }
  const data = {
    runs: parseIntOrNull(req.body.runs),
    balls: parseIntOrNull(req.body.balls),
    fours: parseIntOrNull(req.body.fours),
    sixes: parseIntOrNull(req.body.sixes),
    isOut: parseBoolOrNull(req.body.isOut),
    wickets: parseIntOrNull(req.body.wickets),
    overs: oversBallsParsed !== null ? Math.floor(oversBallsParsed / 6) : null,
    oversBalls: oversBallsParsed,
    runsConceded: parseIntOrNull(req.body.runsConceded),
    catches: parseIntOrNull(req.body.catches),
    runOuts: parseIntOrNull(req.body.runOuts),
    stumpings: parseIntOrNull(req.body.stumpings),
    misfields: parseIntOrNull(req.body.misfields),
    catchDrops: parseIntOrNull(req.body.catchDrops),
    notes: req.body.notes ? String(req.body.notes).trim() : null
  };
  const override = await prisma.playerSummaryOverride.upsert({
    where: { matchId_playerId: { matchId: id, playerId } },
    update: data,
    create: { matchId: id, playerId, ...data }
  });
  if (match.status === "SCHEDULED") {
    await prisma.match.update({ where: { id }, data: { status: "LIVE" } });
  }
  const payload = await broadcastMatch(id, "override:updated", { playerId });
  res.json({ override, scorecard: payload?.scorecard });
});
app.delete("/api/matches/:id/overrides/:playerId", requireOrganiser, async (req, res) => {
  const id = param(req.params.id);
  const playerId = param(req.params.playerId);
  await prisma.playerSummaryOverride.deleteMany({ where: { matchId: id, playerId } });
  const payload = await broadcastMatch(id, "override:deleted", { playerId });
  res.json({ deleted: true, scorecard: payload?.scorecard });
});
app.post("/api/matches/:id/cancel", requireOrganiser, async (req, res) => {
  const id = param(req.params.id);
  await prisma.match.update({ where: { id }, data: { status: "CANCELLED" } });
  const payload = await broadcastMatch(id, "match:cancelled");
  res.json(payload ? { ...payload.match, scorecard: payload.scorecard } : { id, status: "CANCELLED" });
});
app.delete("/api/matches/:id", requireOrganiser, async (req, res) => {
  const id = param(req.params.id);
  await prisma.match.update({ where: { id }, data: { deletedAt: /* @__PURE__ */ new Date() } });
  io.to(`match:${id}`).emit("match:updated", { matchId: id, deleted: true });
  io.emit("matches:changed", { id, deleted: true });
  res.json({ deleted: id });
});
app.get("/api/stats", async (req, res) => {
  const matchType = query(req.query.matchType) || "ALL";
  const yearValue = query(req.query.year);
  const year = yearValue && yearValue !== "ALL" ? Number(yearValue) : void 0;
  const includeLive = query(req.query.includeLive) === "true";
  const statusFilter = includeLive ? ["COMPLETED", "LIVE"] : ["COMPLETED"];
  const [matches, allMatchDates, players] = await Promise.all([
    prisma.match.findMany({
      where: {
        deletedAt: null,
        status: { in: statusFilter },
        ...matchType !== "ALL" && ["TEAM", "INDIVIDUAL"].includes(matchType) ? { matchType } : {},
        ...year && Number.isFinite(year) ? { matchDate: { gte: new Date(year, 0, 1), lt: new Date(year + 1, 0, 1) } } : {}
      },
      include: MATCH_INCLUDE
    }),
    prisma.match.findMany({
      where: { deletedAt: null, status: { not: "CANCELLED" } },
      select: { matchDate: true }
    }),
    prisma.player.findMany({ where: { isGuest: false }, orderBy: { nickname: "asc" } })
  ]);
  const rows = computeCareerStats(matches, players, {
    includeGuests: false
  }).map(({ matchLog: _omit, ...rest }) => rest);
  const currentYear = (/* @__PURE__ */ new Date()).getFullYear();
  const yearsSet = /* @__PURE__ */ new Set([currentYear]);
  for (const m of allMatchDates) yearsSet.add(new Date(m.matchDate).getFullYear());
  const availableYears = [...yearsSet].sort((a, b) => b - a);
  res.json({
    players: rows,
    availableYears,
    meta: {
      matchCount: matches.length,
      matchType,
      year: year || "ALL",
      includeLive
    }
  });
});
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API route not found" });
});
app.use((err, _req, res, _next) => {
  const e = err;
  if (e?.code === "P2025") return res.status(404).json({ error: "Record not found" });
  if (e?.code === "P2002") return res.status(409).json({ error: "Duplicate record" });
  const status = e?.status && e.status >= 400 && e.status < 600 ? e.status : 500;
  console.error("[API Error]", e?.message || err);
  res.status(status).json({ error: e?.message || "Internal server error" });
});
io.on("connection", (socket) => {
  socket.on("match:join", (matchId) => {
    if (typeof matchId === "string" && matchId) socket.join(`match:${matchId}`);
  });
  socket.on("match:leave", (matchId) => {
    if (typeof matchId === "string" && matchId) socket.leave(`match:${matchId}`);
  });
});
const dist = path.resolve(process.cwd(), "dist");
app.use(express.static(dist));
app.use((_req, res) => res.sendFile(path.join(dist, "index.html")));
server.keepAliveTimeout = 120000;
server.headersTimeout = 125000;

process.on("unhandledRejection", (reason) => {
  console.error("[Unhandled Rejection]", reason);
});

process.on("uncaughtException", (err) => {
  console.error("[Uncaught Exception]", err);
});

server.listen(port, "0.0.0.0", () => console.log(`Rude Cricket API running on port ${port}`));
