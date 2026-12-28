export type MatchType = "TEAM" | "INDIVIDUAL";
export type MatchTypeFilter = "ALL" | MatchType;
export type MatchStatus = "SCHEDULED" | "LIVE" | "COMPLETED" | "CANCELLED";
export type PlayerRole = "BATSMAN" | "BOWLER" | "ALL_ROUNDER" | "WICKET_KEEPER";
export type TossDecision = "BAT" | "BOWL";
export type DismissalType =
  | "BOWLED"
  | "CAUGHT"
  | "RUN_OUT"
  | "STUMPED"
  | "HIT_WICKET"
  | "RETIRED"
  | "OVER_THE_WALL";
export type IllegalRule = "EVERY" | "AFTER_THIRD";

export const DISMISSAL_TYPES: DismissalType[] = [
  "BOWLED",
  "CAUGHT",
  "RUN_OUT",
  "STUMPED",
  "HIT_WICKET",
  "RETIRED",
  "OVER_THE_WALL"
];

export const BOWLER_CREDITED_DISMISSALS = new Set<DismissalType>([
  "BOWLED",
  "CAUGHT",
  "STUMPED",
  "HIT_WICKET",
  "OVER_THE_WALL"
]);

export const FIELDER_REQUIRED_DISMISSALS = new Set<DismissalType>([
  "CAUGHT",
  "RUN_OUT",
  "STUMPED"
]);

export const DISMISSAL_LABELS: Record<DismissalType, string> = {
  BOWLED: "Bowled",
  CAUGHT: "Caught",
  RUN_OUT: "Run Out",
  STUMPED: "Stumped",
  HIT_WICKET: "Hit Wicket",
  RETIRED: "Retired",
  OVER_THE_WALL: "Over the Wall"
};

export interface PlayerRecord {
  id: string;
  fullName: string;
  nickname: string;
  role?: PlayerRole | string | null;
  photoUrl?: string | null;
  isGuest: boolean;
  guestMatchId?: string | null;
}

export interface MatchTeamRecord {
  id: string;
  matchId: string;
  name: string;
  shortName: string;
  battingOrder?: number;
}

export interface MatchSquadRecord {
  id: string;
  matchId: string;
  teamId?: string | null;
  playerId: string;
  battingOrder?: number | null;
  player: PlayerRecord;
}

export interface BallEventRecord {
  id: string;
  clientBallId: string;
  matchId: string;
  innings: number;
  battingTeamId?: string | null;
  bowlingTeamId?: string | null;
  sequence: number;
  deliveryNo: number;
  batterId?: string | null;
  nonStrikerId?: string | null;
  dismissedBatterId?: string | null;
  bowlerId?: string | null;
  fielderId?: string | null;
  runsBatter: number;
  runsExtra: number;
  isWide: boolean;
  isNoBall: boolean;
  isWicket: boolean;
  dismissalType?: DismissalType | string | null;
  legalBall: boolean;
  label: string;
  createdAt?: Date | string;
}

export interface OverrideRecord {
  id?: string;
  matchId: string;
  playerId: string;
  runs?: number | null;
  balls?: number | null;
  fours?: number | null;
  sixes?: number | null;
  isOut?: boolean | null;
  wickets?: number | null;
  overs?: number | null;
  oversBalls?: number | null;
  runsConceded?: number | null;
  catches?: number | null;
  runOuts?: number | null;
  stumpings?: number | null;
  notes?: string | null;
}

export interface MatchRecord {
  id: string;
  matchType: MatchType | string;
  name: string;
  venue?: string | null;
  oversLimit: number;
  matchDate: Date | string;
  status: MatchStatus | string;
  tossWinnerId?: string | null;
  tossDecision?: TossDecision | string | null;
  firstBattingTeamId?: string | null;
  currentInnings?: number;
  targetRuns?: number | null;
  winnerTeamId?: string | null;
  lastManBatting: boolean;
  illegalRule: string;
  result?: string | null;
  notes?: string | null;
  deletedAt?: Date | string | null;
  teams: MatchTeamRecord[];
  squads: MatchSquadRecord[];
  ballEvents: BallEventRecord[];
  overrides: OverrideRecord[];
}

export interface BatterCardRow {
  playerId: string;
  nickname: string;
  fullName: string;
  isGuest: boolean;
  teamId?: string | null;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isOut: boolean;
  dismissalType?: string | null;
  dismissalText: string;
  bowlerId?: string | null;
  fielderId?: string | null;
  hasOverride: boolean;
}

export interface BowlerCardRow {
  playerId: string;
  nickname: string;
  fullName: string;
  isGuest: boolean;
  teamId?: string | null;
  oversBalls: number;
  overs: string;
  maidens: number;
  runsConceded: number;
  wickets: number;
  wides: number;
  noBalls: number;
  dots: number;
  economy: number | null;
  hasOverride: boolean;
}

export interface FielderCardRow {
  playerId: string;
  nickname: string;
  fullName: string;
  isGuest: boolean;
  catches: number;
  runOuts: number;
  stumpings: number;
  total: number;
}

export interface FallOfWicket {
  wicketNo: number;
  score: number;
  overs: string;
  batterId?: string | null;
  batterName: string;
  dismissalText: string;
}

export interface OverSummary {
  overNumber: number;
  bowlerId?: string | null;
  bowlerName: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  illegalBalls: number;
  balls: Array<{
    id: string;
    sequence: number;
    label: string;
    runsBatter: number;
    runsExtra: number;
    isWide: boolean;
    isNoBall: boolean;
    isWicket: boolean;
    legalBall: boolean;
  }>;
}

export interface InningsScorecard {
  innings: number;
  battingTeamId?: string | null;
  battingTeamName: string;
  battingTeamShort: string;
  bowlingTeamId?: string | null;
  bowlingTeamName: string;
  bowlingTeamShort: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  extras: {
    wides: number;
    noBalls: number;
    penaltyRuns: number;
    total: number;
  };
  batting: BatterCardRow[];
  bowling: BowlerCardRow[];
  fielding: FielderCardRow[];
  fallOfWickets: FallOfWicket[];
  oversBreakdown: OverSummary[];
  currentOver: {
    overNumber: number;
    legalBallsInOver: number;
    illegalBallsInOver: number;
    nextIllegalGivesRun: boolean;
    balls: OverSummary["balls"];
  };
  recentBalls: OverSummary["balls"];
  activeStrikerId: string | null;
  activeNonStrikerId: string | null;
  activeBowlerId: string | null;
  dismissedIds: string[];
  maxWickets: number;
  isAllOut: boolean;
  isOversComplete: boolean;
}

export interface MatchScorecard {
  matchId: string;
  matchType: MatchType;
  status: MatchStatus;
  currentInnings: number;
  illegalRule: IllegalRule;
  lastManBatting: boolean;
  oversLimit: number;
  firstBattingTeamId: string | null;
  secondBattingTeamId: string | null;
  target: number | null;
  runsNeeded: number | null;
  ballsRemaining: number | null;
  requiredRunRate: number | null;
  innings: InningsScorecard[];
  suggestedResult: string | null;
  allFielding: FielderCardRow[];
  overridePlayerIds: string[];
}

export interface PlayerMatchLogEntry {
  matchId: string;
  matchName: string;
  matchDate: string;
  matchType: MatchType;
  venue: string | null;
  status: MatchStatus;
  teamName: string | null;
  result: string | null;
  didBat: boolean;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isOut: boolean;
  dismissalText: string;
  didBowl: boolean;
  oversBalls: number;
  overs: string;
  wickets: number;
  runsConceded: number;
  maidens: number;
  economy: number | null;
  catches: number;
  runOuts: number;
  stumpings: number;
  hasOverride: boolean;
}

export interface CareerStatsRow {
  id: string;
  fullName: string;
  nickname: string;
  role: string | null;
  photoUrl: string | null;
  isGuest: boolean;
  matches: number;
  innings: number;
  notOuts: number;
  dismissals: number;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  highestScore: number;
  highestNotOut: boolean;
  highestLabel: string;
  battingAverage: number | null;
  strikeRate: number;
  tens: number;
  twenties: number;
  thirties: number;
  forties: number;
  fifties: number;
  hundreds: number;
  bowlingInnings: number;
  oversBalls: number;
  overs: string;
  maidens: number;
  wickets: number;
  runsConceded: number;
  wides: number;
  noBalls: number;
  bowlingAverage: number | null;
  economy: number | null;
  bestBowlingWickets: number;
  bestBowlingRuns: number;
  bestBowlingLabel: string;
  catches: number;
  runOuts: number;
  stumpings: number;
  fieldingTotal: number;
  matchLog?: PlayerMatchLogEntry[];
}

export function normalizeIllegalRule(rule?: string | null): IllegalRule {
  return rule === "AFTER_THIRD" ? "AFTER_THIRD" : "EVERY";
}

export function overLabel(legalBalls: number): string {
  const safe = Math.max(0, Math.floor(legalBalls));
  return `${Math.floor(safe / 6)}.${safe % 6}`;
}

export function parseOversToBalls(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined || input === "") return null;
  const raw = String(input).trim();
  if (!raw) return null;
  if (!/^\d+(\.[0-5])?$/.test(raw)) return null;
  const [oversPart, ballsPart] = raw.split(".");
  return Number(oversPart) * 6 + Number(ballsPart || 0);
}

export function runRateValue(runs: number, legalBalls: number): number {
  if (legalBalls <= 0) return 0;
  return runs / (legalBalls / 6);
}

export function milestoneBucket(runs: number): "10" | "20" | "30" | "40" | "50" | "100" | null {
  if (runs >= 100) return "100";
  if (runs >= 50) return "50";
  if (runs >= 40) return "40";
  if (runs >= 30) return "30";
  if (runs >= 20) return "20";
  if (runs >= 10) return "10";
  return null;
}

export function isBowlerCreditedDismissal(dismissalType?: string | null): boolean {
  if (!dismissalType) return false;
  return BOWLER_CREDITED_DISMISSALS.has(dismissalType as DismissalType);
}

export function computeIllegalPenaltyRuns(
  rule: IllegalRule,
  priorIllegalBallsInOver: number
): number {
  if (rule === "AFTER_THIRD") {
    return priorIllegalBallsInOver >= 3 ? 1 : 0;
  }
  return 1;
}

export function formatDismissalText(
  dismissalType: string | null | undefined,
  bowlerName: string | null | undefined,
  fielderName: string | null | undefined,
  sameFielderAsBowler = false
): string {
  if (!dismissalType) return "out";
  const b = bowlerName || "Unknown";
  const f = fielderName || "Unknown";
  switch (dismissalType) {
    case "BOWLED":
      return `b ${b}`;
    case "CAUGHT":
      return sameFielderAsBowler ? `c&b ${b}` : `c ${f} b ${b}`;
    case "RUN_OUT":
      return `run out (${f})`;
    case "STUMPED":
      return `st ${f} b ${b}`;
    case "HIT_WICKET":
      return `hit wkt b ${b}`;
    case "RETIRED":
      return "retired";
    case "OVER_THE_WALL":
      return `over wall b ${b}`;
    default:
      return "out";
  }
}

export function buildBallLabel(params: {
  runsBatter: number;
  runsExtra: number;
  isWide: boolean;
  isNoBall: boolean;
  isWicket: boolean;
  dismissalType?: string | null;
}): string {
  const { runsBatter, runsExtra, isWide, isNoBall, isWicket } = params;
  if (isWicket && !isWide && !isNoBall) {
    return runsBatter > 0 ? `${runsBatter}+W` : "W";
  }
  if (isWide) {
    const extraSuffix = runsExtra + runsBatter > 1 ? `+${runsExtra + runsBatter - 1}` : "";
    if (runsExtra + runsBatter === 0) return "WD0";
    return isWicket ? `WD${extraSuffix}+W` : `WD${extraSuffix}`;
  }
  if (isNoBall) {
    const added = runsBatter + (runsExtra > 0 ? runsExtra - 1 : 0);
    if (runsExtra === 0 && runsBatter === 0) return "NB0";
    return isWicket ? `NB${added > 0 ? `+${added}` : ""}+W` : `NB${added > 0 ? `+${added}` : ""}`;
  }
  return String(runsBatter);
}

export function resolveOverrideOversBalls(override: OverrideRecord): number | null {
  if (override.oversBalls !== null && override.oversBalls !== undefined) {
    return override.oversBalls;
  }
  if (override.overs !== null && override.overs !== undefined) {
    return override.overs * 6;
  }
  return null;
}

export function resolveTeamOrder(match: MatchRecord): {
  firstBattingTeamId: string | null;
  secondBattingTeamId: string | null;
  teamMap: Map<string, MatchTeamRecord>;
} {
  const orderedTeams = [...(match.teams || [])].sort(
    (a, b) => (a.battingOrder ?? 0) - (b.battingOrder ?? 0)
  );
  const teamMap = new Map<string, MatchTeamRecord>();
  for (const t of orderedTeams) teamMap.set(t.id, t);

  if (match.matchType !== "TEAM" || orderedTeams.length === 0) {
    return { firstBattingTeamId: null, secondBattingTeamId: null, teamMap };
  }

  let firstId: string | null = match.firstBattingTeamId && teamMap.has(match.firstBattingTeamId)
    ? match.firstBattingTeamId
    : null;

  if (!firstId && match.tossWinnerId && teamMap.has(match.tossWinnerId)) {
    const other = orderedTeams.find((t) => t.id !== match.tossWinnerId);
    if (match.tossDecision === "BOWL" && other) {
      firstId = other.id;
    } else {
      firstId = match.tossWinnerId;
    }
  }

  if (!firstId) {
    firstId = orderedTeams[0].id;
  }

  const secondId = orderedTeams.find((t) => t.id !== firstId)?.id ?? null;
  return { firstBattingTeamId: firstId, secondBattingTeamId: secondId, teamMap };
}

export function getOverState(events: BallEventRecord[], rule: IllegalRule) {
  const sorted = [...events].sort((a, b) => a.sequence - b.sequence);
  let overNumber = 1;
  let legalInOver = 0;
  let illegalInOver = 0;

  for (const ev of sorted) {
    if (legalInOver === 6) {
      overNumber += 1;
      legalInOver = 0;
      illegalInOver = 0;
    }
    if (ev.legalBall && !ev.isWide && !ev.isNoBall) {
      legalInOver += 1;
    } else {
      illegalInOver += 1;
    }
  }

  if (legalInOver === 6) {
    overNumber += 1;
    legalInOver = 0;
    illegalInOver = 0;
  }

  return {
    overNumber,
    legalBallsInOver: legalInOver,
    illegalBallsInOver: illegalInOver,
    nextIllegalGivesRun: computeIllegalPenaltyRuns(rule, illegalInOver) === 1
  };
}

function getOrInitBatter(
  map: Map<string, BatterCardRow>,
  order: string[],
  playerId: string,
  playerMap: Map<string, PlayerRecord>,
  teamMap: Map<string, string | null>
): BatterCardRow {
  let row = map.get(playerId);
  if (!row) {
    const p = playerMap.get(playerId);
    row = {
      playerId,
      nickname: p?.nickname || "Unknown",
      fullName: p?.fullName || "Unknown",
      isGuest: Boolean(p?.isGuest),
      teamId: teamMap.get(playerId) ?? null,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      strikeRate: 0,
      isOut: false,
      dismissalType: null,
      dismissalText: "not out",
      bowlerId: null,
      fielderId: null,
      hasOverride: false
    };
    map.set(playerId, row);
    order.push(playerId);
  }
  return row;
}

function getOrInitBowler(
  map: Map<string, BowlerCardRow>,
  order: string[],
  playerId: string,
  playerMap: Map<string, PlayerRecord>,
  teamMap: Map<string, string | null>
): BowlerCardRow {
  let row = map.get(playerId);
  if (!row) {
    const p = playerMap.get(playerId);
    row = {
      playerId,
      nickname: p?.nickname || "Unknown",
      fullName: p?.fullName || "Unknown",
      isGuest: Boolean(p?.isGuest),
      teamId: teamMap.get(playerId) ?? null,
      oversBalls: 0,
      overs: "0.0",
      maidens: 0,
      runsConceded: 0,
      wickets: 0,
      wides: 0,
      noBalls: 0,
      dots: 0,
      economy: null,
      hasOverride: false
    };
    map.set(playerId, row);
    order.push(playerId);
  }
  return row;
}

function getOrInitFielder(
  map: Map<string, FielderCardRow>,
  playerId: string,
  playerMap: Map<string, PlayerRecord>
): FielderCardRow {
  let row = map.get(playerId);
  if (!row) {
    const p = playerMap.get(playerId);
    row = {
      playerId,
      nickname: p?.nickname || "Unknown",
      fullName: p?.fullName || "Unknown",
      isGuest: Boolean(p?.isGuest),
      catches: 0,
      runOuts: 0,
      stumpings: 0,
      total: 0
    };
    map.set(playerId, row);
  }
  return row;
}

function computeInningsCard(params: {
  match: MatchRecord;
  innings: number;
  events: BallEventRecord[];
  battingTeam: MatchTeamRecord | null;
  bowlingTeam: MatchTeamRecord | null;
  playerMap: Map<string, PlayerRecord>;
  squadTeamMap: Map<string, string | null>;
  illegalRule: IllegalRule;
  applyOverrides: boolean;
  overridesByPlayer: Map<string, OverrideRecord>;
  appliedOverridePlayers: Set<string>;
}): InningsScorecard {
  const {
    match,
    innings,
    events,
    battingTeam,
    bowlingTeam,
    playerMap,
    squadTeamMap,
    illegalRule,
    applyOverrides,
    overridesByPlayer,
    appliedOverridePlayers
  } = params;

  const sorted = [...events].sort((a, b) => a.sequence - b.sequence);
  const battingMap = new Map<string, BatterCardRow>();
  const battingOrder: string[] = [];
  const bowlingMap = new Map<string, BowlerCardRow>();
  const bowlingOrder: string[] = [];
  const fieldingMap = new Map<string, FielderCardRow>();
  const fallOfWickets: FallOfWicket[] = [];
  const oversBreakdown: OverSummary[] = [];
  const dismissedSet = new Set<string>();

  let totalRuns = 0;
  let totalWickets = 0;
  let legalBalls = 0;
  let wides = 0;
  let noBalls = 0;
  let penaltyRuns = 0;

  let currentOverObj: OverSummary | null = null;
  let overRuns = 0;
  let overLegalBalls = 0;
  let overBowlerRuns = 0;
  let overCompleted = true;

  let activeStrikerId: string | null = null;
  let activeNonStrikerId: string | null = null;
  let activeBowlerId: string | null = null;

  for (const ev of sorted) {
    const isLegal = Boolean(ev.legalBall && !ev.isWide && !ev.isNoBall);
    const totalBallRuns = (ev.runsBatter || 0) + (ev.runsExtra || 0);

    if (!currentOverObj || overCompleted) {
      const nextOverNum = oversBreakdown.length + 1;
      currentOverObj = {
        overNumber: nextOverNum,
        bowlerId: ev.bowlerId || null,
        bowlerName: ev.bowlerId ? playerMap.get(ev.bowlerId)?.nickname || "Unknown" : "Bowler",
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        illegalBalls: 0,
        balls: []
      };
      oversBreakdown.push(currentOverObj);
      overRuns = 0;
      overLegalBalls = 0;
      overBowlerRuns = 0;
      overCompleted = false;
    }

    if (ev.bowlerId && !currentOverObj.bowlerId) {
      currentOverObj.bowlerId = ev.bowlerId;
      currentOverObj.bowlerName = playerMap.get(ev.bowlerId)?.nickname || "Unknown";
    }

    const ballItem = {
      id: ev.id,
      sequence: ev.sequence,
      label: ev.label,
      runsBatter: ev.runsBatter || 0,
      runsExtra: ev.runsExtra || 0,
      isWide: Boolean(ev.isWide),
      isNoBall: Boolean(ev.isNoBall),
      isWicket: Boolean(ev.isWicket),
      legalBall: isLegal
    };
    currentOverObj.balls.push(ballItem);
    currentOverObj.runs += totalBallRuns;
    overRuns += totalBallRuns;
    overBowlerRuns += totalBallRuns;

    totalRuns += totalBallRuns;
    penaltyRuns += ev.runsExtra || 0;
    if (ev.isWide) wides += 1;
    if (ev.isNoBall) noBalls += 1;

    if (isLegal) {
      legalBalls += 1;
      overLegalBalls += 1;
      currentOverObj.legalBalls += 1;
    } else {
      currentOverObj.illegalBalls += 1;
    }

    // Track striker/non-striker/bowler
    if (ev.batterId) {
      activeStrikerId = ev.batterId;
      const bRow = getOrInitBatter(battingMap, battingOrder, ev.batterId, playerMap, squadTeamMap);
      bRow.runs += ev.runsBatter || 0;
      if (isLegal) bRow.balls += 1;
      if (ev.runsBatter === 4) bRow.fours += 1;
      if (ev.runsBatter === 6) bRow.sixes += 1;
    }
    if (ev.nonStrikerId) {
      activeNonStrikerId = ev.nonStrikerId;
      getOrInitBatter(battingMap, battingOrder, ev.nonStrikerId, playerMap, squadTeamMap);
    }

    if (ev.bowlerId) {
      activeBowlerId = ev.bowlerId;
      const bwRow = getOrInitBowler(bowlingMap, bowlingOrder, ev.bowlerId, playerMap, squadTeamMap);
      bwRow.runsConceded += totalBallRuns;
      if (isLegal) {
        bwRow.oversBalls += 1;
        if (totalBallRuns === 0) bwRow.dots += 1;
      }
      if (ev.isWide) bwRow.wides += 1;
      if (ev.isNoBall) bwRow.noBalls += 1;
      if (ev.isWicket && isBowlerCreditedDismissal(ev.dismissalType)) {
        bwRow.wickets += 1;
      }
    }

    // Fielding attribution
    if (ev.isWicket && ev.fielderId) {
      const fRow = getOrInitFielder(fieldingMap, ev.fielderId, playerMap);
      if (ev.dismissalType === "CAUGHT") fRow.catches += 1;
      else if (ev.dismissalType === "RUN_OUT") fRow.runOuts += 1;
      else if (ev.dismissalType === "STUMPED") fRow.stumpings += 1;
      fRow.total = fRow.catches + fRow.runOuts + fRow.stumpings;
    }

    // Wicket handling
    if (ev.isWicket) {
      totalWickets += 1;
      currentOverObj.wickets += 1;
      const outId = ev.dismissedBatterId || ev.batterId || null;
      const bowlerName = ev.bowlerId ? playerMap.get(ev.bowlerId)?.nickname : null;
      const fielderName = ev.fielderId ? playerMap.get(ev.fielderId)?.nickname : null;
      const dText = formatDismissalText(
        ev.dismissalType,
        bowlerName,
        fielderName,
        Boolean(ev.fielderId && ev.bowlerId && ev.fielderId === ev.bowlerId)
      );

      if (outId) {
        dismissedSet.add(outId);
        const outRow = getOrInitBatter(battingMap, battingOrder, outId, playerMap, squadTeamMap);
        outRow.isOut = true;
        outRow.dismissalType = ev.dismissalType || null;
        outRow.dismissalText = dText;
        outRow.bowlerId = ev.bowlerId || null;
        outRow.fielderId = ev.fielderId || null;

        if (activeStrikerId === outId) activeStrikerId = null;
        if (activeNonStrikerId === outId) activeNonStrikerId = null;
      }

      fallOfWickets.push({
        wicketNo: totalWickets,
        score: totalRuns,
        overs: overLabel(legalBalls),
        batterId: outId,
        batterName: outId ? playerMap.get(outId)?.nickname || "Unknown" : "Unknown",
        dismissalText: dText
      });
    }

    // Strike rotation on odd batter runs (team mode only makes sense to auto-swap)
    if (match.matchType === "TEAM" && (ev.runsBatter || 0) % 2 === 1 && !ev.isWicket) {
      const tmp: string | null = activeStrikerId;
      activeStrikerId = activeNonStrikerId;
      activeNonStrikerId = tmp;
    }

    if (overLegalBalls === 6) {
      overCompleted = true;
      if (overBowlerRuns === 0 && ev.bowlerId) {
        const bwRow = bowlingMap.get(ev.bowlerId);
        if (bwRow) bwRow.maidens += 1;
      }
      if (match.matchType === "TEAM") {
        const tmp: string | null = activeStrikerId;
        activeStrikerId = activeNonStrikerId;
        activeNonStrikerId = tmp;
      }
      // Bowler needs to be picked for next over
      activeBowlerId = null;
    }
  }

  // Apply Summary Overrides where appropriate (if player belongs to batting/bowling side or has no events)
  if (applyOverrides) {
    for (const [playerId, ov] of overridesByPlayer.entries()) {
      if (appliedOverridePlayers.has(playerId)) continue;
      const pTeamId = squadTeamMap.get(playerId) ?? null;

      const wantsBat =
        ov.runs !== null && ov.runs !== undefined ||
        ov.balls !== null && ov.balls !== undefined ||
        ov.fours !== null && ov.fours !== undefined ||
        ov.sixes !== null && ov.sixes !== undefined ||
        ov.isOut !== null && ov.isOut !== undefined;

      const wantsBowl =
        ov.wickets !== null && ov.wickets !== undefined ||
        ov.oversBalls !== null && ov.oversBalls !== undefined ||
        ov.overs !== null && ov.overs !== undefined ||
        ov.runsConceded !== null && ov.runsConceded !== undefined;

      const wantsField =
        ov.catches !== null && ov.catches !== undefined ||
        ov.runOuts !== null && ov.runOuts !== undefined ||
        ov.stumpings !== null && ov.stumpings !== undefined;

      const isBatSide =
        match.matchType === "INDIVIDUAL" ||
        !battingTeam ||
        !pTeamId ||
        pTeamId === battingTeam.id;

      const isBowlSide =
        match.matchType === "INDIVIDUAL" ||
        !bowlingTeam ||
        !pTeamId ||
        pTeamId === bowlingTeam.id;

      let touched = false;
      if (wantsBat && isBatSide) {
        const bRow = getOrInitBatter(battingMap, battingOrder, playerId, playerMap, squadTeamMap);
        if (ov.runs !== null && ov.runs !== undefined) bRow.runs = ov.runs;
        if (ov.balls !== null && ov.balls !== undefined) bRow.balls = ov.balls;
        if (ov.fours !== null && ov.fours !== undefined) bRow.fours = ov.fours;
        if (ov.sixes !== null && ov.sixes !== undefined) bRow.sixes = ov.sixes;
        if (ov.isOut !== null && ov.isOut !== undefined) {
          bRow.isOut = ov.isOut;
          if (!ov.isOut) bRow.dismissalText = "not out";
          else if (bRow.dismissalText === "not out") bRow.dismissalText = "out (summary)";
        }
        bRow.hasOverride = true;
        touched = true;
      }

      if (wantsBowl && isBowlSide) {
        const bwRow = getOrInitBowler(bowlingMap, bowlingOrder, playerId, playerMap, squadTeamMap);
        if (ov.wickets !== null && ov.wickets !== undefined) bwRow.wickets = ov.wickets;
        const ovBalls = resolveOverrideOversBalls(ov);
        if (ovBalls !== null) bwRow.oversBalls = ovBalls;
        if (ov.runsConceded !== null && ov.runsConceded !== undefined) bwRow.runsConceded = ov.runsConceded;
        bwRow.hasOverride = true;
        touched = true;
      }

      if (wantsField && isBowlSide) {
        const fRow = getOrInitFielder(fieldingMap, playerId, playerMap);
        if (ov.catches !== null && ov.catches !== undefined) fRow.catches = ov.catches;
        if (ov.runOuts !== null && ov.runOuts !== undefined) fRow.runOuts = ov.runOuts;
        if (ov.stumpings !== null && ov.stumpings !== undefined) fRow.stumpings = ov.stumpings;
        fRow.total = fRow.catches + fRow.runOuts + fRow.stumpings;
        touched = true;
      }

      if (touched && match.matchType === "INDIVIDUAL") {
        appliedOverridePlayers.add(playerId);
      }
    }
  }

  // Finalize rates
  const batting: BatterCardRow[] = battingOrder.map((id) => {
    const row = battingMap.get(id)!;
    row.strikeRate = row.balls > 0 ? (row.runs / row.balls) * 100 : 0;
    return row;
  });

  const bowling: BowlerCardRow[] = bowlingOrder.map((id) => {
    const row = bowlingMap.get(id)!;
    row.overs = overLabel(row.oversBalls);
    row.economy = row.oversBalls > 0 ? row.runsConceded / (row.oversBalls / 6) : null;
    return row;
  });

  // If no ball events exist yet but summary overrides were applied, reflect aggregate runs/wickets/overs nicely
  if (sorted.length === 0 && (batting.length > 0 || bowling.length > 0)) {
    totalRuns = batting.reduce((sum, b) => sum + b.runs, 0);
    totalWickets = batting.filter((b) => b.isOut).length;
    const sumBalls = bowling.reduce((sum, bw) => sum + bw.oversBalls, 0);
    if (sumBalls > 0) legalBalls = sumBalls;
  }

  const fielding = [...fieldingMap.values()].filter((f) => f.total > 0).sort((a, b) => b.total - a.total);
  const allBallsFlat = oversBreakdown.flatMap((o) => o.balls);
  const currentOverState = getOverState(sorted, illegalRule);
  const activeOverObj =
    !overCompleted && currentOverObj
      ? currentOverObj
      : { balls: [] as OverSummary["balls"], overNumber: currentOverState.overNumber };

  const teamSquadSize = battingTeam
    ? match.squads.filter((s) => s.teamId === battingTeam.id).length
    : match.squads.length;
  const maxWickets =
    match.matchType === "TEAM"
      ? teamSquadSize > 0
        ? match.lastManBatting
          ? teamSquadSize
          : Math.max(1, teamSquadSize - 1)
        : 10
      : Math.max(1, teamSquadSize);

  return {
    innings,
    battingTeamId: battingTeam?.id ?? null,
    battingTeamName: battingTeam?.name || (match.matchType === "INDIVIDUAL" ? "Individual Match" : "Team A"),
    battingTeamShort: battingTeam?.shortName || (match.matchType === "INDIVIDUAL" ? "IND" : "TA"),
    bowlingTeamId: bowlingTeam?.id ?? null,
    bowlingTeamName: bowlingTeam?.name || (match.matchType === "INDIVIDUAL" ? "All Players" : "Team B"),
    bowlingTeamShort: bowlingTeam?.shortName || (match.matchType === "INDIVIDUAL" ? "ALL" : "TB"),
    runs: totalRuns,
    wickets: totalWickets,
    legalBalls,
    overs: overLabel(legalBalls),
    runRate: runRateValue(totalRuns, legalBalls),
    extras: {
      wides,
      noBalls,
      penaltyRuns,
      total: penaltyRuns
    },
    batting,
    bowling,
    fielding,
    fallOfWickets,
    oversBreakdown,
    currentOver: {
      overNumber: currentOverState.overNumber,
      legalBallsInOver: currentOverState.legalBallsInOver,
      illegalBallsInOver: currentOverState.illegalBallsInOver,
      nextIllegalGivesRun: currentOverState.nextIllegalGivesRun,
      balls: activeOverObj.balls
    },
    recentBalls: allBallsFlat.slice(-12),
    activeStrikerId,
    activeNonStrikerId,
    activeBowlerId,
    dismissedIds: [...dismissedSet],
    maxWickets,
    isAllOut: match.matchType === "TEAM" && totalWickets >= maxWickets && teamSquadSize > 0,
    isOversComplete: legalBalls >= match.oversLimit * 6 && match.oversLimit > 0
  };
}

export function computeMatchScorecard(match: MatchRecord): MatchScorecard {
  const illegalRule = normalizeIllegalRule(match.illegalRule);
  const { firstBattingTeamId, secondBattingTeamId, teamMap } = resolveTeamOrder(match);

  const playerMap = new Map<string, PlayerRecord>();
  const squadTeamMap = new Map<string, string | null>();
  for (const s of match.squads || []) {
    if (s.player) playerMap.set(s.playerId, s.player);
    squadTeamMap.set(s.playerId, s.teamId ?? null);
  }
  for (const ov of match.overrides || []) {
    if ((ov as OverrideRecord & { player?: PlayerRecord }).player) {
      playerMap.set(ov.playerId, (ov as OverrideRecord & { player: PlayerRecord }).player);
    }
  }

  const overridesByPlayer = new Map<string, OverrideRecord>();
  for (const ov of match.overrides || []) overridesByPlayer.set(ov.playerId, ov);
  const appliedOverridePlayers = new Set<string>();

  const inn1Events = (match.ballEvents || []).filter((e) => (e.innings || 1) === 1);
  const inn2Events = (match.ballEvents || []).filter((e) => e.innings === 2);

  const firstTeam = firstBattingTeamId ? teamMap.get(firstBattingTeamId) || null : null;
  const secondTeam = secondBattingTeamId ? teamMap.get(secondBattingTeamId) || null : null;

  const inningsList: InningsScorecard[] = [];
  const inn1 = computeInningsCard({
    match,
    innings: 1,
    events: inn1Events,
    battingTeam: firstTeam,
    bowlingTeam: secondTeam,
    playerMap,
    squadTeamMap,
    illegalRule,
    applyOverrides: true,
    overridesByPlayer,
    appliedOverridePlayers
  });
  inningsList.push(inn1);

  const showInnings2 =
    match.matchType === "TEAM" &&
    ((match.currentInnings || 1) >= 2 || inn2Events.length > 0 || (secondTeam && match.targetRuns));

  let inn2: InningsScorecard | null = null;
  if (showInnings2) {
    inn2 = computeInningsCard({
      match,
      innings: 2,
      events: inn2Events,
      battingTeam: secondTeam,
      bowlingTeam: firstTeam,
      playerMap,
      squadTeamMap,
      illegalRule,
      applyOverrides: true,
      overridesByPlayer,
      appliedOverridePlayers
    });
    inningsList.push(inn2);
  }

  // Merge fielding summary across innings
  const fieldingMap = new Map<string, FielderCardRow>();
  for (const inn of inningsList) {
    for (const f of inn.fielding) {
      const existing = fieldingMap.get(f.playerId);
      if (existing) {
        existing.catches += f.catches;
        existing.runOuts += f.runOuts;
        existing.stumpings += f.stumpings;
        existing.total = existing.catches + existing.runOuts + existing.stumpings;
      } else {
        fieldingMap.set(f.playerId, { ...f });
      }
    }
  }

  const target =
    match.matchType === "TEAM" && showInnings2
      ? match.targetRuns ?? inn1.runs + 1
      : match.targetRuns ?? null;

  let runsNeeded: number | null = null;
  let ballsRemaining: number | null = null;
  let requiredRunRate: number | null = null;
  let suggestedResult: string | null = null;

  if (match.matchType === "TEAM" && inn2 && target !== null) {
    runsNeeded = Math.max(0, target - inn2.runs);
    ballsRemaining = Math.max(0, match.oversLimit * 6 - inn2.legalBalls);
    requiredRunRate = ballsRemaining > 0 ? runsNeeded / (ballsRemaining / 6) : null;

    if (inn2.runs >= target) {
      const wktsLeft = Math.max(1, inn2.maxWickets - inn2.wickets);
      suggestedResult = `${inn2.battingTeamName} won by ${wktsLeft} wicket${wktsLeft === 1 ? "" : "s"}`;
    } else if (inn2.isOversComplete || inn2.isAllOut) {
      if (inn2.runs === inn1.runs) {
        suggestedResult = "Match tied";
      } else {
        const margin = inn1.runs - inn2.runs;
        suggestedResult = `${inn1.battingTeamName} won by ${margin} run${margin === 1 ? "" : "s"}`;
      }
    }
  } else if (match.matchType === "INDIVIDUAL" && inn1.batting.length > 0) {
    const top = [...inn1.batting].sort((a, b) => b.runs - a.runs)[0];
    if (top && top.runs > 0) {
      suggestedResult = `Top scorer: ${top.nickname} (${top.runs})`;
    }
  }

  const activeInnings =
    (match.currentInnings || 1) >= 2 && inn2 ? 2 : 1;

  return {
    matchId: match.id,
    matchType: match.matchType === "INDIVIDUAL" ? "INDIVIDUAL" : "TEAM",
    status: (match.status as MatchStatus) || "SCHEDULED",
    currentInnings: activeInnings,
    illegalRule,
    lastManBatting: Boolean(match.lastManBatting),
    oversLimit: match.oversLimit,
    firstBattingTeamId,
    secondBattingTeamId,
    target,
    runsNeeded,
    ballsRemaining,
    requiredRunRate,
    innings: inningsList,
    suggestedResult,
    allFielding: [...fieldingMap.values()].sort((a, b) => b.total - a.total),
    overridePlayerIds: [...overridesByPlayer.keys()]
  };
}

export function computeCareerStats(
  matches: MatchRecord[],
  players: PlayerRecord[],
  options?: { includeGuests?: boolean }
): CareerStatsRow[] {
  const includeGuests = Boolean(options?.includeGuests);
  const eligiblePlayers = includeGuests ? players : players.filter((p) => !p.isGuest);
  const statsMap = new Map<string, CareerStatsRow>();

  for (const p of eligiblePlayers) {
    statsMap.set(p.id, {
      id: p.id,
      fullName: p.fullName,
      nickname: p.nickname,
      role: p.role || null,
      photoUrl: p.photoUrl || null,
      isGuest: Boolean(p.isGuest),
      matches: 0,
      innings: 0,
      notOuts: 0,
      dismissals: 0,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      highestScore: 0,
      highestNotOut: false,
      highestLabel: "0",
      battingAverage: null,
      strikeRate: 0,
      tens: 0,
      twenties: 0,
      thirties: 0,
      forties: 0,
      fifties: 0,
      hundreds: 0,
      bowlingInnings: 0,
      oversBalls: 0,
      overs: "0.0",
      maidens: 0,
      wickets: 0,
      runsConceded: 0,
      wides: 0,
      noBalls: 0,
      bowlingAverage: null,
      economy: null,
      bestBowlingWickets: 0,
      bestBowlingRuns: 0,
      bestBowlingLabel: "—",
      catches: 0,
      runOuts: 0,
      stumpings: 0,
      fieldingTotal: 0,
      matchLog: []
    });
  }

  for (const match of matches) {
    if (match.deletedAt || match.status === "CANCELLED") continue;
    const scorecard = computeMatchScorecard(match);
    const squadIds = new Set(match.squads.map((s) => s.playerId));
    const squadTeamByPlayer = new Map<string, string | null>();
    for (const s of match.squads) squadTeamByPlayer.set(s.playerId, s.teamId ?? null);
    const teamNameById = new Map<string, string>();
    for (const t of match.teams) teamNameById.set(t.id, t.name);

    // Aggregate per player across innings of this match
    for (const [playerId, acc] of statsMap.entries()) {
      const batRows = scorecard.innings.flatMap((inn) => inn.batting.filter((b) => b.playerId === playerId));
      const bowlRows = scorecard.innings.flatMap((inn) => inn.bowling.filter((b) => b.playerId === playerId));
      const fieldRow = scorecard.allFielding.find((f) => f.playerId === playerId);
      const hasOverride = scorecard.overridePlayerIds.includes(playerId);
      const played = squadIds.has(playerId) || batRows.length > 0 || bowlRows.length > 0 || Boolean(fieldRow) || hasOverride;

      if (!played) continue;
      acc.matches += 1;

      const didBat = batRows.length > 0;
      const mRuns = batRows.reduce((s, r) => s + r.runs, 0);
      const mBalls = batRows.reduce((s, r) => s + r.balls, 0);
      const mFours = batRows.reduce((s, r) => s + r.fours, 0);
      const mSixes = batRows.reduce((s, r) => s + r.sixes, 0);
      const mOut = batRows.some((r) => r.isOut);
      const mDismissal = batRows.find((r) => r.isOut)?.dismissalText || (didBat ? "not out" : "—");

      if (didBat) {
        acc.innings += 1;
        if (mOut) acc.dismissals += 1;
        else acc.notOuts += 1;
        acc.runs += mRuns;
        acc.balls += mBalls;
        acc.fours += mFours;
        acc.sixes += mSixes;

        if (mRuns > acc.highestScore || (mRuns === acc.highestScore && !mOut && acc.highestNotOut === false)) {
          acc.highestScore = mRuns;
          acc.highestNotOut = !mOut;
          acc.highestLabel = `${mRuns}${!mOut && mRuns > 0 ? "*" : ""}`;
        }

        const bucket = milestoneBucket(mRuns);
        if (bucket === "100") acc.hundreds += 1;
        else if (bucket === "50") acc.fifties += 1;
        else if (bucket === "40") acc.forties += 1;
        else if (bucket === "30") acc.thirties += 1;
        else if (bucket === "20") acc.twenties += 1;
        else if (bucket === "10") acc.tens += 1;
      }

      const didBowl = bowlRows.length > 0;
      const mOversBalls = bowlRows.reduce((s, r) => s + r.oversBalls, 0);
      const mWickets = bowlRows.reduce((s, r) => s + r.wickets, 0);
      const mConceded = bowlRows.reduce((s, r) => s + r.runsConceded, 0);
      const mMaidens = bowlRows.reduce((s, r) => s + r.maidens, 0);
      const mWides = bowlRows.reduce((s, r) => s + r.wides, 0);
      const mNoBalls = bowlRows.reduce((s, r) => s + r.noBalls, 0);

      if (didBowl) {
        acc.bowlingInnings += 1;
        acc.oversBalls += mOversBalls;
        acc.wickets += mWickets;
        acc.runsConceded += mConceded;
        acc.maidens += mMaidens;
        acc.wides += mWides;
        acc.noBalls += mNoBalls;

        if (
          mWickets > acc.bestBowlingWickets ||
          (mWickets === acc.bestBowlingWickets &&
            mWickets > 0 &&
            (acc.bestBowlingLabel === "—" || mConceded < acc.bestBowlingRuns))
        ) {
          acc.bestBowlingWickets = mWickets;
          acc.bestBowlingRuns = mConceded;
          acc.bestBowlingLabel = `${mWickets}/${mConceded}`;
        }
      }

      const mCatches = fieldRow?.catches ?? 0;
      const mRunOuts = fieldRow?.runOuts ?? 0;
      const mStumpings = fieldRow?.stumpings ?? 0;
      acc.catches += mCatches;
      acc.runOuts += mRunOuts;
      acc.stumpings += mStumpings;
      acc.fieldingTotal = acc.catches + acc.runOuts + acc.stumpings;

      const tId = squadTeamByPlayer.get(playerId) ?? null;
      acc.matchLog!.push({
        matchId: match.id,
        matchName: match.name,
        matchDate: typeof match.matchDate === "string" ? match.matchDate : match.matchDate.toISOString(),
        matchType: scorecard.matchType,
        venue: match.venue ?? null,
        status: scorecard.status,
        teamName: tId ? teamNameById.get(tId) ?? null : null,
        result: match.result || scorecard.suggestedResult || null,
        didBat,
        runs: mRuns,
        balls: mBalls,
        fours: mFours,
        sixes: mSixes,
        strikeRate: mBalls > 0 ? (mRuns / mBalls) * 100 : 0,
        isOut: mOut,
        dismissalText: mDismissal,
        didBowl,
        oversBalls: mOversBalls,
        overs: overLabel(mOversBalls),
        wickets: mWickets,
        runsConceded: mConceded,
        maidens: mMaidens,
        economy: mOversBalls > 0 ? mConceded / (mOversBalls / 6) : null,
        catches: mCatches,
        runOuts: mRunOuts,
        stumpings: mStumpings,
        hasOverride
      });
    }
  }

  return [...statsMap.values()].map((acc) => ({
    ...acc,
    highestLabel: acc.innings > 0 ? `${acc.highestScore}${acc.highestNotOut && acc.highestScore > 0 ? "*" : ""}` : "—",
    battingAverage: acc.dismissals > 0 ? acc.runs / acc.dismissals : acc.innings > 0 ? null : null,
    strikeRate: acc.balls > 0 ? (acc.runs / acc.balls) * 100 : 0,
    overs: overLabel(acc.oversBalls),
    bowlingAverage: acc.wickets > 0 ? acc.runsConceded / acc.wickets : null,
    economy: acc.oversBalls > 0 ? acc.runsConceded / (acc.oversBalls / 6) : null,
    matchLog: (acc.matchLog || []).sort(
      (a, b) => new Date(b.matchDate).getTime() - new Date(a.matchDate).getTime()
    )
  }));
}

export function buildMatchListSummary(match: MatchRecord) {
  const scorecard = computeMatchScorecard(match);
  const inn1 = scorecard.innings[0] || null;
  const inn2 = scorecard.innings[1] || null;
  return {
    id: match.id,
    name: match.name,
    matchType: scorecard.matchType,
    venue: match.venue ?? null,
    oversLimit: match.oversLimit,
    matchDate: typeof match.matchDate === "string" ? match.matchDate : match.matchDate.toISOString(),
    status: scorecard.status,
    currentInnings: scorecard.currentInnings,
    lastManBatting: scorecard.lastManBatting,
    illegalRule: scorecard.illegalRule,
    tossWinnerId: match.tossWinnerId ?? null,
    tossDecision: match.tossDecision ?? null,
    result: match.result || (scorecard.status === "COMPLETED" ? scorecard.suggestedResult : null),
    suggestedResult: scorecard.suggestedResult,
    target: scorecard.target,
    runsNeeded: scorecard.runsNeeded,
    ballsRemaining: scorecard.ballsRemaining,
    requiredRunRate: scorecard.requiredRunRate,
    teams: match.teams,
    squadCount: match.squads.length,
    ballCount: match.ballEvents.length,
    inningsSummary: [inn1, inn2]
      .filter((x): x is InningsScorecard => Boolean(x))
      .map((inn) => ({
        innings: inn.innings,
        teamId: inn.battingTeamId,
        teamName: inn.battingTeamName,
        teamShort: inn.battingTeamShort,
        runs: inn.runs,
        wickets: inn.wickets,
        overs: inn.overs,
        legalBalls: inn.legalBalls,
        runRate: inn.runRate
      })),
    recentBalls: (scorecard.innings[scorecard.currentInnings - 1] || inn1)?.recentBalls.slice(-6) || []
  };
}
