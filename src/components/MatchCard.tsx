import { Calendar, MapPin, ChevronRight } from "lucide-react";
import type { BallChip, MatchListItem } from "../types";
import { formatShortDate } from "../lib/api";

export function ballChipClass(ball: BallChip | { label: string; isWicket?: boolean; isWide?: boolean; isNoBall?: boolean; runsBatter?: number }) {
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

export function MatchCard({
  match,
  onOpen
}: {
  match: MatchListItem;
  onOpen: (id: string) => void;
}) {
  const isLive = match.status === "LIVE";
  const isCancelled = match.status === "CANCELLED";
  const isTeam = match.matchType === "TEAM";
  const inn1 = match.inningsSummary[0];
  const inn2 = match.inningsSummary[1];

  const rows = isTeam
    ? [
        inn1 || {
          teamName: match.teams[0]?.name || "Team A",
          teamShort: match.teams[0]?.shortName || "TA",
          runs: 0,
          wickets: 0,
          overs: "0.0",
          hasData: false
        },
        inn2 || {
          teamName: match.teams[1]?.name || "Team B",
          teamShort: match.teams[1]?.shortName || "TB",
          runs: 0,
          wickets: 0,
          overs: "0.0",
          hasData: false
        }
      ]
    : [
        inn1 || {
          teamName: match.name,
          teamShort: "IND",
          runs: 0,
          wickets: 0,
          overs: "0.0",
          hasData: false
        }
      ];

  const statusText =
    match.status === "LIVE"
      ? "LIVE"
      : match.status === "SCHEDULED"
        ? "UPCOMING"
        : match.status === "CANCELLED"
          ? "CANCELLED"
          : "COMPLETED";

  const chaseText =
    isLive && match.target && match.runsNeeded !== null && match.runsNeeded !== undefined && match.ballsRemaining !== null && match.ballsRemaining !== undefined
      ? match.runsNeeded === 0
        ? match.suggestedResult || "Target reached"
        : `Need ${match.runsNeeded} off ${match.ballsRemaining} balls${match.requiredRunRate ? ` · RRR ${match.requiredRunRate.toFixed(2)}` : ""}`
      : null;

  return (
    <button type="button" className={`match-card ${isCancelled ? "is-cancelled" : ""}`} onClick={() => onOpen(match.id)}>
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
          return (
            <div className="team-row" key={idx}>
              <div className={`crest ${idx === 1 ? "crest-alt" : ""}`}>{row.teamShort.slice(0, 3)}</div>
              <div className="team-info">
                <strong>{row.teamName}</strong>
                {idx === 0 && match.currentInnings === 2 && isTeam && match.target && (
                  <small>1st Inns · Target {match.target}</small>
                )}
              </div>
              <div className="team-score tabular">
                {hasScore ? (
                  <>
                    <strong>
                      {row.runs}/{row.wickets}
                    </strong>
                    <small>({row.overs} ov)</small>
                  </>
                ) : (
                  <small className="muted-dash">Yet to bat</small>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {isLive && match.recentBalls.length > 0 && (
        <div className="mini-recent">
          {match.recentBalls.map((b) => (
            <span key={b.id} className={`ball-chip-sm ${ballChipClass(b)}`}>
              {b.label}
            </span>
          ))}
        </div>
      )}

      {(chaseText || match.result || match.suggestedResult) && (
        <div className={`result-text ${chaseText ? "accent-text" : ""}`}>
          {chaseText || match.result || (match.status === "COMPLETED" ? match.suggestedResult : "")}
        </div>
      )}

      <div className="match-footer">
        <span className="footer-item">
          <Calendar size={12} /> {formatShortDate(match.matchDate)}
        </span>
        <span className="footer-item">
          <MapPin size={12} /> {match.venue || "Local Ground"}
        </span>
        <ChevronRight size={14} className="footer-chevron" />
      </div>
    </button>
  );
}
