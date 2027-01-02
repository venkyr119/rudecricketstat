const DISMISSAL_TYPES = [
  "BOWLED",
  "CAUGHT",
  "RUN_OUT",
  "STUMPED",
  "HIT_WICKET",
  "RETIRED",
  "OVER_THE_WALL"
];
const BOWLER_CREDITED_DISMISSALS = /* @__PURE__ */ new Set([
  "BOWLED",
  "CAUGHT",
  "STUMPED",
  "HIT_WICKET",
  "OVER_THE_WALL"
]);
const FIELDER_REQUIRED_DISMISSALS = /* @__PURE__ */ new Set([
  "CAUGHT",
  "RUN_OUT",
  "STUMPED"
]);
const DISMISSAL_LABELS = {
  BOWLED: "Bowled",
  CAUGHT: "Caught",
  RUN_OUT: "Run Out",
  STUMPED: "Stumped",
  HIT_WICKET: "Hit Wicket",
  RETIRED: "Retired",
  OVER_THE_WALL: "Over the Wall"
};
function normalizeIllegalRule(rule) {
  if (rule === "AFTER_THIRD") return "AFTER_THIRD";
  if (rule === "NO_RUN") return "NO_RUN";
  return "EVERY";
}
function overLabel(legalBalls) {
  const safe = Math.max(0, Math.floor(legalBalls));
  return `${Math.floor(safe / 6)}.${safe % 6}`;
}
function parseOversToBalls(input) {
  if (input === null || input === void 0 || input === "") return null;
  const raw = String(input).trim();
  if (!raw) return null;
  if (!/^\d+(\.[0-5])?$/.test(raw)) return null;
  const [oversPart, ballsPart] = raw.split(".");
  return Number(oversPart) * 6 + Number(ballsPart || 0);
}
function runRateValue(runs, legalBalls) {
  if (legalBalls <= 0) return 0;
  return runs / (legalBalls / 6);
}
function milestoneBucket(runs) {
  if (runs >= 100) return "100";
  if (runs >= 50) return "50";
  if (runs >= 40) return "40";
  if (runs >= 30) return "30";
  if (runs >= 20) return "20";
  if (runs >= 10) return "10";
  return null;
}
function isBowlerCreditedDismissal(dismissalType) {
  if (!dismissalType) return false;
  return BOWLER_CREDITED_DISMISSALS.has(dismissalType);
}
function computeIllegalPenaltyRuns(rule, priorIllegalBallsInOver) {
  if (rule === "NO_RUN") {
    return 0;
  }
  if (rule === "AFTER_THIRD") {
    return priorIllegalBallsInOver >= 3 ? 1 : 0;
  }
  return 1;
}
function formatDismissalText(dismissalType, bowlerName, fielderName, sameFielderAsBowler = false) {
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
function buildBallLabel(params) {
  const { runsBatter, runsExtra, isWide, isNoBall, isWicket, fieldingEvent } = params;
  const fieldTag = fieldingEvent === "CATCH_DROP" ? "DRP" : fieldingEvent === "MISFIELD" ? "MIS" : "";
  if (isWicket && !isWide && !isNoBall) {
    return runsBatter > 0 ? `${runsBatter}+W` : "W";
  }
  if (isWide) {
    const extraSuffix = runsExtra + runsBatter > 1 ? `+${runsExtra + runsBatter - 1}` : "";
    if (runsExtra + runsBatter === 0) {
      const base = "WD0";
      return isWicket ? `${base}+W` : fieldTag ? `${base}+${fieldTag}` : base;
    }
    const base = `WD${extraSuffix}`;
    return isWicket ? `${base}+W` : fieldTag ? `${base}+${fieldTag}` : base;
  }
  if (isNoBall) {
    const added = runsBatter + (runsExtra > 0 ? runsExtra - 1 : 0);
    if (runsExtra === 0 && runsBatter === 0) {
      const base = "NB0";
      return isWicket ? `${base}+W` : fieldTag ? `${base}+${fieldTag}` : base;
    }
    const base = `NB${added > 0 ? `+${added}` : ""}`;
    return isWicket ? `${base}+W` : fieldTag ? `${base}+${fieldTag}` : base;
  }
  if (fieldTag) {
    return runsBatter > 0 ? `${runsBatter}+${fieldTag}` : fieldTag;
  }
  return String(runsBatter);
}
function buildBallCommentary(params) {
  const {
    batterName,
    bowlerName,
    fielderName,
    runsBatter = 0,
    runsExtra = 0,
    isWide,
    isNoBall,
    isWicket,
    dismissalType,
    fieldingEvent,
    customNote
  } = params;
  const b = bowlerName || "Bowler";
  const bt = batterName || "Batter";
  const f = fielderName || "Fielder";
  const totalRuns = runsBatter + runsExtra;
  let line = "";
  if (fieldingEvent === "CATCH_DROP") {
    line = `Catch Drop! ${f} drops ${bt} off ${b}`;
    if (totalRuns > 0) line += ` — ${totalRuns} run${totalRuns === 1 ? "" : "s"}`;
  } else if (fieldingEvent === "MISFIELD") {
    line = `Misfield by ${f}!`;
    if (totalRuns > 0) line += ` ${bt} takes ${totalRuns} run${totalRuns === 1 ? "" : "s"} off ${b}`;
    else line += ` (${b} to ${bt})`;
  } else if (isWicket) {
    const dText = formatDismissalText(dismissalType, b, f, Boolean(fielderName && bowlerName && fielderName === bowlerName));
    line = `OUT! ${bt} ${dText}${runsBatter > 0 ? ` (${runsBatter} run${runsBatter === 1 ? "" : "s"})` : ""}`;
  } else if (isWide) {
    line = `Wide from ${b} to ${bt}${totalRuns > 0 ? ` (+${totalRuns})` : " (re-bowl, 0 runs)"}`;
  } else if (isNoBall) {
    line = `No ball from ${b} to ${bt}${totalRuns > 0 ? ` (+${totalRuns})` : " (re-bowl, 0 runs)"}`;
  } else if (runsBatter === 6) {
    line = `SIX! ${bt} launches ${b} over the ropes!`;
  } else if (runsBatter === 4) {
    line = `FOUR! ${bt} finds the boundary off ${b}.`;
  } else if (runsBatter === 0) {
    line = `${b} to ${bt}, dot ball.`;
  } else {
    line = `${b} to ${bt}, ${runsBatter} run${runsBatter === 1 ? "" : "s"}.`;
  }
  if (customNote && String(customNote).trim()) {
    line += ` — ${String(customNote).trim()}`;
  }
  return line;
}
function resolveOverrideOversBalls(override) {
  if (override.oversBalls !== null && override.oversBalls !== void 0) {
    return override.oversBalls;
  }
  if (override.overs !== null && override.overs !== void 0) {
    return override.overs * 6;
  }
  return null;
}
function resolveTeamOrder(match) {
  const orderedTeams = [...match.teams || []].sort(
    (a, b) => (a.battingOrder ?? 0) - (b.battingOrder ?? 0)
  );
  const teamMap = /* @__PURE__ */ new Map();
  for (const t of orderedTeams) teamMap.set(t.id, t);
  if (match.matchType !== "TEAM" || orderedTeams.length === 0) {
    return { firstBattingTeamId: null, secondBattingTeamId: null, teamMap };
  }
  let firstId = match.firstBattingTeamId && teamMap.has(match.firstBattingTeamId) ? match.firstBattingTeamId : null;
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
function getOverState(events, rule) {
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
function getOrInitBatter(map, order, playerId, playerMap, teamMap) {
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
function getOrInitBowler(map, order, playerId, playerMap, teamMap) {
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
function getOrInitFielder(map, playerId, playerMap) {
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
      misfields: 0,
      catchDrops: 0,
      total: 0
    };
    map.set(playerId, row);
  }
  return row;
}
function computeInningsCard(params) {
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
  const battingMap = /* @__PURE__ */ new Map();
  const battingOrder = [];
  const bowlingMap = /* @__PURE__ */ new Map();
  const bowlingOrder = [];
  const fieldingMap = /* @__PURE__ */ new Map();
  const fallOfWickets = [];
  const oversBreakdown = [];
  const commentaryLog = [];
  const dismissedSet = /* @__PURE__ */ new Set();
  const battedSet = /* @__PURE__ */ new Set();
  let totalRuns = 0;
  let totalWickets = 0;
  let legalBalls = 0;
  let wides = 0;
  let noBalls = 0;
  let penaltyRuns = 0;
  let currentOverObj = null;
  let overRuns = 0;
  let overLegalBalls = 0;
  let overBowlerRuns = 0;
  let overCompleted = true;
  let activeStrikerId = null;
  let activeNonStrikerId = null;
  let activeBowlerId = null;
  let previousBowlerId = null;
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
    const batterName = ev.batterId ? playerMap.get(ev.batterId)?.nickname || "Batter" : null;
    const bowlerName = ev.bowlerId ? playerMap.get(ev.bowlerId)?.nickname || "Bowler" : null;
    const fielderName = ev.fielderId ? playerMap.get(ev.fielderId)?.nickname || "Fielder" : null;
    const ballCommentary = ev.commentary || buildBallCommentary({
      batterName,
      bowlerName,
      fielderName,
      runsBatter: ev.runsBatter || 0,
      runsExtra: ev.runsExtra || 0,
      isWide: Boolean(ev.isWide),
      isNoBall: Boolean(ev.isNoBall),
      isWicket: Boolean(ev.isWicket),
      dismissalType: ev.dismissalType,
      fieldingEvent: ev.fieldingEvent || null
    });
    const ballItem = {
      id: ev.id,
      sequence: ev.sequence,
      label: ev.label,
      runsBatter: ev.runsBatter || 0,
      runsExtra: ev.runsExtra || 0,
      isWide: Boolean(ev.isWide),
      isNoBall: Boolean(ev.isNoBall),
      isWicket: Boolean(ev.isWicket),
      fieldingEvent: ev.fieldingEvent || null,
      commentary: ballCommentary,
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
    commentaryLog.push({
      id: ev.id,
      sequence: ev.sequence,
      overBall: `${currentOverObj.overNumber - 1}.${overLegalBalls}`,
      label: ev.label,
      text: ballCommentary,
      isWicket: Boolean(ev.isWicket),
      isBoundary: ev.runsBatter === 4 || ev.runsBatter === 6,
      isWide: Boolean(ev.isWide),
      isNoBall: Boolean(ev.isNoBall),
      fieldingEvent: ev.fieldingEvent || null,
      fielderName: fielderName || null,
      batterName: batterName || null,
      bowlerName: bowlerName || null,
      runsTotal: totalBallRuns
    });
    if (ev.batterId) {
      activeStrikerId = ev.batterId;
      battedSet.add(ev.batterId);
      const bRow = getOrInitBatter(battingMap, battingOrder, ev.batterId, playerMap, squadTeamMap);
      bRow.runs += ev.runsBatter || 0;
      if (isLegal) bRow.balls += 1;
      if (ev.runsBatter === 4) bRow.fours += 1;
      if (ev.runsBatter === 6) bRow.sixes += 1;
    }
    if (ev.nonStrikerId) {
      activeNonStrikerId = ev.nonStrikerId;
      battedSet.add(ev.nonStrikerId);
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
    if (ev.isWicket && ev.fielderId) {
      const fRow = getOrInitFielder(fieldingMap, ev.fielderId, playerMap);
      if (ev.dismissalType === "CAUGHT") fRow.catches += 1;
      else if (ev.dismissalType === "RUN_OUT") fRow.runOuts += 1;
      else if (ev.dismissalType === "STUMPED") fRow.stumpings += 1;
      fRow.total = fRow.catches + fRow.runOuts + fRow.stumpings;
    }
    if (ev.fieldingEvent && ev.fielderId) {
      const fRow = getOrInitFielder(fieldingMap, ev.fielderId, playerMap);
      if (ev.fieldingEvent === "MISFIELD") fRow.misfields += 1;
      else if (ev.fieldingEvent === "CATCH_DROP") fRow.catchDrops += 1;
    }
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
    if (match.matchType === "TEAM" && (ev.runsBatter || 0) % 2 === 1 && !ev.isWicket) {
      const tmp = activeStrikerId;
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
        const tmp = activeStrikerId;
        activeStrikerId = activeNonStrikerId;
        activeNonStrikerId = tmp;
      }
      previousBowlerId = ev.bowlerId || currentOverObj?.bowlerId || previousBowlerId;
      activeBowlerId = null;
    }
  }
  if (applyOverrides) {
    for (const [playerId, ov] of overridesByPlayer.entries()) {
      if (appliedOverridePlayers.has(playerId)) continue;
      const pTeamId = squadTeamMap.get(playerId) ?? null;
      const wantsBat = ov.runs !== null && ov.runs !== void 0 || ov.balls !== null && ov.balls !== void 0 || ov.fours !== null && ov.fours !== void 0 || ov.sixes !== null && ov.sixes !== void 0 || ov.isOut !== null && ov.isOut !== void 0;
      const wantsBowl = ov.wickets !== null && ov.wickets !== void 0 || ov.oversBalls !== null && ov.oversBalls !== void 0 || ov.overs !== null && ov.overs !== void 0 || ov.runsConceded !== null && ov.runsConceded !== void 0;
      const wantsField = ov.catches !== null && ov.catches !== void 0 || ov.runOuts !== null && ov.runOuts !== void 0 || ov.stumpings !== null && ov.stumpings !== void 0 || ov.misfields !== null && ov.misfields !== void 0 || ov.catchDrops !== null && ov.catchDrops !== void 0;
      const isBatSide = match.matchType === "INDIVIDUAL" || !battingTeam || !pTeamId || pTeamId === battingTeam.id;
      const isBowlSide = match.matchType === "INDIVIDUAL" || !bowlingTeam || !pTeamId || pTeamId === bowlingTeam.id;
      let touched = false;
      if (wantsBat && isBatSide) {
        const bRow = getOrInitBatter(battingMap, battingOrder, playerId, playerMap, squadTeamMap);
        if (ov.runs !== null && ov.runs !== void 0) bRow.runs = ov.runs;
        if (ov.balls !== null && ov.balls !== void 0) bRow.balls = ov.balls;
        if (ov.fours !== null && ov.fours !== void 0) bRow.fours = ov.fours;
        if (ov.sixes !== null && ov.sixes !== void 0) bRow.sixes = ov.sixes;
        if (ov.isOut !== null && ov.isOut !== void 0) {
          bRow.isOut = ov.isOut;
          if (!ov.isOut) bRow.dismissalText = "not out";
          else if (bRow.dismissalText === "not out") bRow.dismissalText = "out (summary)";
        }
        bRow.hasOverride = true;
        touched = true;
      }
      if (wantsBowl && isBowlSide) {
        const bwRow = getOrInitBowler(bowlingMap, bowlingOrder, playerId, playerMap, squadTeamMap);
        if (ov.wickets !== null && ov.wickets !== void 0) bwRow.wickets = ov.wickets;
        const ovBalls = resolveOverrideOversBalls(ov);
        if (ovBalls !== null) bwRow.oversBalls = ovBalls;
        if (ov.runsConceded !== null && ov.runsConceded !== void 0) bwRow.runsConceded = ov.runsConceded;
        bwRow.hasOverride = true;
        touched = true;
      }
      if (wantsField && isBowlSide) {
        const fRow = getOrInitFielder(fieldingMap, playerId, playerMap);
        if (ov.catches !== null && ov.catches !== void 0) fRow.catches = ov.catches;
        if (ov.runOuts !== null && ov.runOuts !== void 0) fRow.runOuts = ov.runOuts;
        if (ov.stumpings !== null && ov.stumpings !== void 0) fRow.stumpings = ov.stumpings;
        if (ov.misfields !== null && ov.misfields !== void 0) fRow.misfields = ov.misfields;
        if (ov.catchDrops !== null && ov.catchDrops !== void 0) fRow.catchDrops = ov.catchDrops;
        fRow.total = fRow.catches + fRow.runOuts + fRow.stumpings;
        touched = true;
      }
      if (touched && match.matchType === "INDIVIDUAL") {
        appliedOverridePlayers.add(playerId);
      }
    }
  }
  const batting = battingOrder.map((id) => {
    const row = battingMap.get(id);
    row.strikeRate = row.balls > 0 ? row.runs / row.balls * 100 : 0;
    return row;
  });
  const bowling = bowlingOrder.map((id) => {
    const row = bowlingMap.get(id);
    row.overs = overLabel(row.oversBalls);
    row.economy = row.oversBalls > 0 ? row.runsConceded / (row.oversBalls / 6) : null;
    return row;
  });
  if (sorted.length === 0 && (batting.length > 0 || bowling.length > 0)) {
    totalRuns = batting.reduce((sum, b) => sum + b.runs, 0);
    totalWickets = batting.filter((b) => b.isOut).length;
    const sumBalls = bowling.reduce((sum, bw) => sum + bw.oversBalls, 0);
    if (sumBalls > 0) legalBalls = sumBalls;
  }
  const fielding = [...fieldingMap.values()].filter((f) => f.total > 0 || f.misfields > 0 || f.catchDrops > 0).sort((a, b) => b.total - a.total || (a.misfields + a.catchDrops) - (b.misfields + b.catchDrops));
  const allBallsFlat = oversBreakdown.flatMap((o) => o.balls);
  const currentOverState = getOverState(sorted, illegalRule);
  const activeOverObj = !overCompleted && currentOverObj ? currentOverObj : { balls: [], overNumber: currentOverState.overNumber };
  const teamSquadSize = battingTeam ? match.squads.filter((s) => s.teamId === battingTeam.id).length : match.squads.length;
  const maxWickets = match.matchType === "TEAM" ? teamSquadSize > 0 ? match.lastManBatting ? teamSquadSize : Math.max(1, teamSquadSize - 1) : 10 : Math.max(1, teamSquadSize);
  if (match.matchType === "TEAM") {
    if (battingTeam && activeStrikerId && squadTeamMap.get(activeStrikerId) !== battingTeam.id) {
      activeStrikerId = null;
    }
    if (battingTeam && activeNonStrikerId && squadTeamMap.get(activeNonStrikerId) !== battingTeam.id) {
      activeNonStrikerId = null;
    }
    if (bowlingTeam && activeBowlerId && squadTeamMap.get(activeBowlerId) !== bowlingTeam.id) {
      activeBowlerId = null;
    }
    if (bowlingTeam && previousBowlerId && squadTeamMap.get(previousBowlerId) !== bowlingTeam.id) {
      previousBowlerId = null;
    }
  }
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
    commentary: [...commentaryLog].reverse(),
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
    previousBowlerId,
    lastOverCompleted: overCompleted && sorted.length > 0,
    dismissedIds: [...dismissedSet],
    battedIds: [...battedSet],
    maxWickets,
    isAllOut: match.matchType === "TEAM" && totalWickets >= maxWickets && teamSquadSize > 0,
    isOversComplete: legalBalls >= match.oversLimit * 6 && match.oversLimit > 0
  };
}
function computeMatchScorecard(match) {
  const illegalRule = normalizeIllegalRule(match.illegalRule);
  const { firstBattingTeamId, secondBattingTeamId, teamMap } = resolveTeamOrder(match);
  const playerMap = /* @__PURE__ */ new Map();
  const squadTeamMap = /* @__PURE__ */ new Map();
  for (const s of match.squads || []) {
    if (s.player) playerMap.set(s.playerId, s.player);
    squadTeamMap.set(s.playerId, s.teamId ?? null);
  }
  for (const ov of match.overrides || []) {
    if (ov.player) {
      playerMap.set(ov.playerId, ov.player);
    }
  }
  const overridesByPlayer = /* @__PURE__ */ new Map();
  for (const ov of match.overrides || []) overridesByPlayer.set(ov.playerId, ov);
  const appliedOverridePlayers = /* @__PURE__ */ new Set();
  const inn1Events = (match.ballEvents || []).filter((e) => (e.innings || 1) === 1);
  const inn2Events = (match.ballEvents || []).filter((e) => e.innings === 2);
  const firstTeam = firstBattingTeamId ? teamMap.get(firstBattingTeamId) || null : null;
  const secondTeam = secondBattingTeamId ? teamMap.get(secondBattingTeamId) || null : null;
  const inningsList = [];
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
  const showInnings2 = match.matchType === "TEAM" && ((match.currentInnings || 1) >= 2 || inn2Events.length > 0 || secondTeam && match.targetRuns);
  let inn2 = null;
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
  const fieldingMap = /* @__PURE__ */ new Map();
  for (const inn of inningsList) {
    for (const f of inn.fielding) {
      const existing = fieldingMap.get(f.playerId);
      if (existing) {
        existing.catches += f.catches;
        existing.runOuts += f.runOuts;
        existing.stumpings += f.stumpings;
        existing.misfields += f.misfields || 0;
        existing.catchDrops += f.catchDrops || 0;
        existing.total = existing.catches + existing.runOuts + existing.stumpings;
      } else {
        fieldingMap.set(f.playerId, { ...f, misfields: f.misfields || 0, catchDrops: f.catchDrops || 0 });
      }
    }
  }
  const target = match.matchType === "TEAM" && showInnings2 ? match.targetRuns ?? inn1.runs + 1 : match.targetRuns ?? null;
  let runsNeeded = null;
  let ballsRemaining = null;
  let requiredRunRate = null;
  let suggestedResult = null;
  if (match.matchType === "TEAM" && inn2 && target !== null) {
    runsNeeded = Math.max(0, target - inn2.runs);
    ballsRemaining = Math.max(0, match.oversLimit * 6 - inn2.legalBalls);
    requiredRunRate = ballsRemaining > 0 ? runsNeeded / (ballsRemaining / 6) : null;
    if (inn2.runs >= target) {
      const wktsLeft = Math.max(1, inn2.maxWickets - inn2.wickets);
      suggestedResult = `${inn2.battingTeamName} won by ${wktsLeft} wicket${wktsLeft === 1 ? "" : "s"}`;
    } else if (inn2.isOversComplete || inn2.isAllOut || match.status === "COMPLETED") {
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
  const activeInnings = (match.currentInnings || 1) >= 2 && inn2 ? 2 : 1;
  return {
    matchId: match.id,
    matchType: match.matchType === "INDIVIDUAL" ? "INDIVIDUAL" : "TEAM",
    status: match.status || "SCHEDULED",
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
    allFielding: [...fieldingMap.values()].sort((a, b) => b.total - a.total || (a.misfields + a.catchDrops) - (b.misfields + b.catchDrops)),
    overridePlayerIds: [...overridesByPlayer.keys()]
  };
}
function computeCareerStats(matches, players, options) {
  const includeGuests = Boolean(options?.includeGuests);
  const eligiblePlayers = includeGuests ? players : players.filter((p) => !p.isGuest);
  const statsMap = /* @__PURE__ */ new Map();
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
      bestBowlingLabel: "\u2014",
      catches: 0,
      runOuts: 0,
      stumpings: 0,
      misfields: 0,
      catchDrops: 0,
      fieldingTotal: 0,
      matchLog: []
    });
  }
  for (const match of matches) {
    if (match.deletedAt || match.status === "CANCELLED") continue;
    const scorecard = computeMatchScorecard(match);
    const squadIds = new Set(match.squads.map((s) => s.playerId));
    const squadTeamByPlayer = /* @__PURE__ */ new Map();
    for (const s of match.squads) squadTeamByPlayer.set(s.playerId, s.teamId ?? null);
    const teamNameById = /* @__PURE__ */ new Map();
    for (const t of match.teams) teamNameById.set(t.id, t.name);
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
      const mOuts = batRows.filter((r) => r.isOut).length;
      const mNotOuts = batRows.length - mOuts;
      const mDismissal = batRows.find((r) => r.isOut)?.dismissalText || (didBat ? "not out" : "\u2014");
      if (didBat) {
        acc.innings += batRows.length;
        acc.dismissals += mOuts;
        acc.notOuts += mNotOuts;
        acc.runs += mRuns;
        acc.balls += mBalls;
        acc.fours += mFours;
        acc.sixes += mSixes;
        const mOut = mOuts > 0;
        if (mRuns > acc.highestScore || mRuns === acc.highestScore && !mOut && acc.highestNotOut === false) {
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
        if (mWickets > acc.bestBowlingWickets || mWickets === acc.bestBowlingWickets && mWickets > 0 && (acc.bestBowlingLabel === "\u2014" || mConceded < acc.bestBowlingRuns)) {
          acc.bestBowlingWickets = mWickets;
          acc.bestBowlingRuns = mConceded;
          acc.bestBowlingLabel = `${mWickets}/${mConceded}`;
        }
      }
      const mCatches = fieldRow?.catches ?? 0;
      const mRunOuts = fieldRow?.runOuts ?? 0;
      const mStumpings = fieldRow?.stumpings ?? 0;
      const mMisfields = fieldRow?.misfields ?? 0;
      const mCatchDrops = fieldRow?.catchDrops ?? 0;
      acc.catches += mCatches;
      acc.runOuts += mRunOuts;
      acc.stumpings += mStumpings;
      acc.misfields += mMisfields;
      acc.catchDrops += mCatchDrops;
      acc.fieldingTotal = acc.catches + acc.runOuts + acc.stumpings;
      const tId = squadTeamByPlayer.get(playerId) ?? null;
      acc.matchLog.push({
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
        strikeRate: mBalls > 0 ? mRuns / mBalls * 100 : 0,
        isOut: mOuts > 0,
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
        misfields: mMisfields,
        catchDrops: mCatchDrops,
        hasOverride
      });
    }
  }
  return [...statsMap.values()].map((acc) => ({
    ...acc,
    highestLabel: acc.innings > 0 ? `${acc.highestScore}${acc.highestNotOut && acc.highestScore > 0 ? "*" : ""}` : "\u2014",
    battingAverage: acc.dismissals > 0 ? acc.runs / acc.dismissals : null,
    battingAverageLabel: acc.dismissals > 0 ? (acc.runs / acc.dismissals).toFixed(1) : acc.innings > 0 ? `${acc.runs}*` : "\u2014",
    strikeRate: acc.balls > 0 ? acc.runs / acc.balls * 100 : 0,
    overs: overLabel(acc.oversBalls),
    bowlingAverage: acc.wickets > 0 ? acc.runsConceded / acc.wickets : null,
    economy: acc.oversBalls > 0 ? acc.runsConceded / (acc.oversBalls / 6) : null,
    matchLog: (acc.matchLog || []).sort(
      (a, b) => new Date(b.matchDate).getTime() - new Date(a.matchDate).getTime()
    )
  }));
}
function buildMatchListSummary(match) {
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
    inningsSummary: [inn1, inn2].filter((x) => Boolean(x)).map((inn) => ({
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
export {
  BOWLER_CREDITED_DISMISSALS,
  DISMISSAL_LABELS,
  DISMISSAL_TYPES,
  FIELDER_REQUIRED_DISMISSALS,
  buildBallCommentary,
  buildBallLabel,
  buildMatchListSummary,
  computeCareerStats,
  computeIllegalPenaltyRuns,
  computeMatchScorecard,
  formatDismissalText,
  getOverState,
  isBowlerCreditedDismissal,
  milestoneBucket,
  normalizeIllegalRule,
  overLabel,
  parseOversToBalls,
  resolveOverrideOversBalls,
  resolveTeamOrder,
  runRateValue
};
