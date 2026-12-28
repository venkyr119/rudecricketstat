export type MatchType = "TEAM" | "INDIVIDUAL";
export type MatchStatus = "SCHEDULED" | "LIVE" | "COMPLETED" | "CANCELLED";
export type PlayerRole = "BATSMAN" | "BOWLER" | "ALL_ROUNDER" | "WICKET_KEEPER";
export type TossDecision = "BAT" | "BOWL";
export type IllegalRule = "EVERY" | "AFTER_THIRD";
export type DismissalType =
  | "BOWLED"
  | "CAUGHT"
  | "RUN_OUT"
  | "STUMPED"
  | "HIT_WICKET"
  | "RETIRED"
  | "OVER_THE_WALL";

export const ROLE_LABELS: Record<string, string> = {
  BATSMAN: "Batsman",
  BOWLER: "Bowler",
  ALL_ROUNDER: "All-Rounder",
  WICKET_KEEPER: "Wicket Keeper"
};

export const DISMISSAL_OPTIONS: Array<{ value: DismissalType; label: string; needsFielder: boolean }> = [
  { value: "BOWLED", label: "Bowled", needsFielder: false },
  { value: "CAUGHT", label: "Caught", needsFielder: true },
  { value: "RUN_OUT", label: "Run Out", needsFielder: true },
  { value: "STUMPED", label: "Stumped", needsFielder: true },
  { value: "HIT_WICKET", label: "Hit Wicket", needsFielder: false },
  { value: "RETIRED", label: "Retired", needsFielder: false },
  { value: "OVER_THE_WALL", label: "Over the Wall", needsFielder: false }
];

export interface Player {
  id: string;
  fullName: string;
  nickname: string;
  role?: PlayerRole | null;
  photoUrl?: string | null;
  isGuest: boolean;
  guestMatchId?: string | null;
}

export interface MatchTeam {
  id: string;
  matchId: string;
  name: string;
  shortName: string;
  battingOrder: number;
}

export interface MatchSquad {
  id: string;
  matchId: string;
  teamId?: string | null;
  playerId: string;
  battingOrder?: number | null;
  player: Player;
}

export interface BallChip {
  id: string;
  sequence: number;
  label: string;
  runsBatter: number;
  runsExtra: number;
  isWide: boolean;
  isNoBall: boolean;
  isWicket: boolean;
  legalBall: boolean;
}

export interface InningsSummary {
  innings: number;
  teamId?: string | null;
  teamName: string;
  teamShort: string;
  runs: number;
  wickets: number;
  overs: string;
  legalBalls: number;
  runRate: number;
}

export interface MatchListItem {
  id: string;
  name: string;
  matchType: MatchType;
  venue?: string | null;
  oversLimit: number;
  matchDate: string;
  status: MatchStatus;
  currentInnings: number;
  lastManBatting: boolean;
  illegalRule: IllegalRule;
  tossWinnerId?: string | null;
  tossDecision?: TossDecision | null;
  result?: string | null;
  suggestedResult?: string | null;
  target?: number | null;
  runsNeeded?: number | null;
  ballsRemaining?: number | null;
  requiredRunRate?: number | null;
  teams: MatchTeam[];
  squadCount: number;
  ballCount: number;
  inningsSummary: InningsSummary[];
  recentBalls: BallChip[];
}

export interface BatterRow {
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
  hasOverride: boolean;
}

export interface BowlerRow {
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

export interface FielderRow {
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
  balls: BallChip[];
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
  extras: { wides: number; noBalls: number; penaltyRuns: number; total: number };
  batting: BatterRow[];
  bowling: BowlerRow[];
  fielding: FielderRow[];
  fallOfWickets: FallOfWicket[];
  oversBreakdown: OverSummary[];
  currentOver: {
    overNumber: number;
    legalBallsInOver: number;
    illegalBallsInOver: number;
    nextIllegalGivesRun: boolean;
    balls: BallChip[];
  };
  recentBalls: BallChip[];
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
  allFielding: FielderRow[];
  overridePlayerIds: string[];
}

export interface PlayerOverride {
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

export interface MatchDetailData {
  id: string;
  name: string;
  matchType: MatchType;
  venue?: string | null;
  oversLimit: number;
  matchDate: string;
  status: MatchStatus;
  tossWinnerId?: string | null;
  tossDecision?: TossDecision | null;
  firstBattingTeamId?: string | null;
  currentInnings: number;
  targetRuns?: number | null;
  lastManBatting: boolean;
  illegalRule: IllegalRule;
  result?: string | null;
  notes?: string | null;
  teams: MatchTeam[];
  squads: MatchSquad[];
  overrides: PlayerOverride[];
  scorecard: MatchScorecard;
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

export interface StatsResponse {
  players: CareerStatsRow[];
  availableYears: number[];
  meta: {
    matchCount: number;
    matchType: string;
    year: string | number;
    includeLive: boolean;
  };
}
