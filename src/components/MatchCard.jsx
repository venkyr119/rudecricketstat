import { Calendar, MapPin, ChevronRight, Trophy } from "lucide-react";
import { formatShortDate } from "../lib/api";
function ballChipClass(ball) {
  if (ball.fieldingEvent === "CATCH_DROP" || (ball.label && ball.label.includes("DRP"))) {
    return "chip-drop";
  }
  if (ball.fieldingEvent === "MISFIELD" || (ball.label && ball.label.includes("MIS"))) {
    return "chip-misfield";
  }
  if (ball.isWicket || ball.label.includes("W") && !ball.label.startsWith("WD")) {
    return "chip-wicket";
  }
  if (ball.isWide || ball.isNoBall || ball.label.startsWith("WD") || ball.label.startsWith("NB")) {
    return "chip-extra";
  }
  if (ball.runsBatter === 6 || ball.label === "6") return "chip-six";
  if (ball.runsBatter === 4 || ball.label === "4") return "chip-four";
  if (ball.label === "0") return "chip-dot";
  return "chip-run";
}
function MatchCard({
  match,
  onOpen
}) {
  const isLive = match.status === "LIVE";
  const isCancelled = match.status === "CANCELLED";
  const isTeam = match.matchType === "TEAM";
  const inn1 = match.inningsSummary[0];
  const inn2 = match.inningsSummary[1];
  const row1Team = inn2?.teamId
    ? match.teams.find((t) => t.id !== inn2.teamId) || match.teams[0]
    : match.teams[0];
  const row2Team = inn1?.teamId
    ? match.teams.find((t) => t.id !== inn1.teamId) || match.teams[1]
    : match.teams[1];
  const rows = isTeam ? [
    inn1 || {
      teamName: row1Team?.name || "Team A",
      teamShort: row1Team?.shortName || "TA",
      runs: 0,
      wickets: 0,
      overs: "0.0",
      hasData: false
    },
    inn2 || {
      teamName: row2Team?.name || "Team B",
      teamShort: row2Team?.shortName || "TB",
      runs: 0,
      wickets: 0,
      overs: "0.0",
      hasData: false
    }
  ] : [
    inn1 || {
      teamName: match.name,
      teamShort: "IND",
      runs: 0,
      wickets: 0,
      overs: "0.0",
      hasData: false
    }
  ];
  const statusText = match.status === "LIVE" ? "LIVE" : match.status === "SCHEDULED" ? "UPCOMING" : match.status === "CANCELLED" ? "CANCELLED" : "COMPLETED";
  const chaseText = isLive && match.target && match.runsNeeded !== null && match.runsNeeded !== void 0 && match.ballsRemaining !== null && match.ballsRemaining !== void 0 ? match.runsNeeded === 0 ? match.suggestedResult || "Target reached" : `Need ${match.runsNeeded} off ${match.ballsRemaining} balls${match.requiredRunRate ? ` \xB7 RRR ${match.requiredRunRate.toFixed(2)}` : ""}` : null;
  const hasMargin = (txt) => typeof txt === "string" && /\b(won by|tied)\b/i.test(txt);
  const completedResult = match.status === "COMPLETED"
    ? (hasMargin(match.result) ? match.result : match.suggestedResult || match.result)
    : match.result;
  return <button type="button" className={`match-card ${isCancelled ? "is-cancelled" : ""}`} onClick={() => onOpen(match.id)}>
      <div className="match-meta">
        <span className={`status-badge status-${match.status.toLowerCase()}`}>
          {isLive && <i className="live-pulse" />}
          {statusText}
        </span>
        <span className="meta-right">
          <span className="type-tag">{isTeam ? "TEAM" : "INDIV"}</span>
          <span>{match.oversLimit} ov</span>
        </span>
      </div>

      <div className="match-title">{match.name}</div>

      <div className="match-teams">
        {rows.map((row, idx) => {
    const hasScore = "legalBalls" in row && (row.legalBalls > 0 || row.runs > 0 || row.wickets > 0);
    return <div className="team-row" key={idx}>
              <div className={`crest ${idx === 1 ? "crest-alt" : ""}`}>{row.teamShort.slice(0, 3)}</div>
              <div className="team-info">
                <strong>{row.teamName}</strong>
                {idx === 0 && match.currentInnings === 2 && isTeam && match.target && <small>1st Inns · Target {match.target}</small>}
              </div>
              <div className="team-score tabular">
                {hasScore ? <>
                    <strong>
                      {row.runs}/{row.wickets}
                    </strong>
                    <small>({row.overs} ov)</small>
                  </> : <small className="muted-dash">Yet to bat</small>}
              </div>
            </div>;
  })}
      </div>

      {isLive && match.recentBalls.length > 0 && <div className="mini-recent">
          {match.recentBalls.map((b) => <span key={b.id} className={`ball-chip-sm ${ballChipClass(b)}`}>
              {b.label}
            </span>)}
        </div>}

      {(chaseText || completedResult) && <div className={`result-text ${chaseText ? "accent-text" : match.status === "COMPLETED" ? "result-completed" : ""}`}>
          {match.status === "COMPLETED" && !chaseText && <Trophy size={13} />}
          <span>{chaseText || completedResult}</span>
        </div>}

      <div className="match-footer">
        <span className="footer-item">
          <Calendar size={12} /> {formatShortDate(match.matchDate)}
        </span>
        <span className="footer-item">
          <MapPin size={12} /> {match.venue || "Local Ground"}
        </span>
        <ChevronRight size={14} className="footer-chevron" />
      </div>
    </button>;
}
export {
  MatchCard,
  ballChipClass
};
