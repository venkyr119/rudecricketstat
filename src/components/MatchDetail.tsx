import { useEffect, useState } from "react";
import type { Socket } from "socket.io-client";
import { ArrowLeft, Calendar, MapPin, ShieldCheck, Trophy, Zap } from "lucide-react";
import type { MatchDetailData } from "../types";
import { apiFetch, formatShortDate } from "../lib/api";
import { ballChipClass } from "./MatchCard";

export function MatchDetail({
  matchId,
  socket,
  organiser,
  onBack,
  onScore,
  onOpenPlayer
}: {
  matchId: string;
  socket: Socket;
  organiser: boolean;
  onBack: () => void;
  onScore: (id: string) => void;
  onOpenPlayer: (playerId: string) => void;
}) {
  const [match, setMatch] = useState<MatchDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedInnings, setSelectedInnings] = useState<number>(1);
  const [subTab, setSubTab] = useState<"scorecard" | "overs" | "squads">("scorecard");

  async function loadMatch() {
    try {
      const data = await apiFetch<MatchDetailData>(`/api/matches/${matchId}`);
      setMatch(data);
      setSelectedInnings((prev) => {
        if (data.scorecard.innings.some((i) => i.innings === prev)) return prev;
        return data.scorecard.currentInnings || 1;
      });
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load match");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setLoading(true);
    loadMatch();
    socket.emit("match:join", matchId);
    const onUpdated = (payload: { matchId?: string; deleted?: boolean }) => {
      if (payload?.matchId !== matchId) return;
      if (payload.deleted) {
        onBack();
        return;
      }
      loadMatch();
    };
    const onPlayersChanged = () => loadMatch();
    socket.on("match:updated", onUpdated);
    socket.on("players:changed", onPlayersChanged);
    return () => {
      socket.emit("match:leave", matchId);
      socket.off("match:updated", onUpdated);
      socket.off("players:changed", onPlayersChanged);
    };
  }, [matchId]);

  if (loading) return <div className="loading">Loading match scorecard…</div>;
  if (error || !match) {
    return (
      <div className="section-card">
        <button type="button" className="text-btn" onClick={onBack}>
          <ArrowLeft size={16} /> Back to matches
        </button>
        <p className="error-text">{error || "Match not found"}</p>
      </div>
    );
  }

  const sc = match.scorecard;
  const activeInn =
    sc.innings.find((i) => i.innings === selectedInnings) || sc.innings[sc.innings.length - 1] || sc.innings[0];
  const liveInn = sc.innings.find((i) => i.innings === sc.currentInnings) || activeInn;
  const isLive = match.status === "LIVE";
  const tossWinnerName = match.teams.find((t) => t.id === match.tossWinnerId)?.name;

  const progressPct =
    sc.matchType === "TEAM" && liveInn.innings === 2 && sc.target
      ? Math.min(100, Math.round((liveInn.runs / sc.target) * 100))
      : Math.min(100, Math.round((liveInn.legalBalls / Math.max(1, match.oversLimit * 6)) * 100));

  return (
    <div className="detail-page">
      <div className="detail-topbar">
        <button type="button" className="text-btn" onClick={onBack}>
          <ArrowLeft size={17} /> Back
        </button>
        <div className="detail-top-right">
          {organiser && match.status !== "CANCELLED" && (
            <button type="button" className="pill-action" onClick={() => onScore(match.id)}>
              <ShieldCheck size={14} /> Score / Manage
            </button>
          )}
        </div>
      </div>

      {/* Live / Header Scoreboard */}
      <section className="scoreboard">
        <div className="scoreboard-meta">
          <span className={`status-badge status-${match.status.toLowerCase()}`}>
            {isLive && <i className="live-pulse" />}
            {match.status}
          </span>
          <span className="meta-chip">{match.matchType === "TEAM" ? "Team Match" : "Individual"} · {match.oversLimit} ov</span>
        </div>

        <h1 className="detail-title">{match.name}</h1>

        <div className="score-main">
          <div>
            <small>{liveInn.battingTeamName}</small>
            <strong className="tabular">
              {liveInn.runs}/{liveInn.wickets}
            </strong>
          </div>
          <div className="overs tabular">
            <strong>{liveInn.overs}</strong>
            <small>CRR {liveInn.runRate.toFixed(2)}</small>
          </div>
        </div>

        {sc.target !== null && sc.innings.length >= 2 && (
          <div className="chase">
            <div className="chase-row">
              <span>Target <strong>{sc.target}</strong></span>
              {sc.runsNeeded !== null && sc.ballsRemaining !== null && (
                <span>
                  {sc.runsNeeded === 0
                    ? sc.suggestedResult || "Target reached"
                    : `Need ${sc.runsNeeded} off ${sc.ballsRemaining}b${sc.requiredRunRate ? ` · RRR ${sc.requiredRunRate.toFixed(2)}` : ""}`}
                </span>
              )}
            </div>
            <div className="progress"><i style={{ width: `${progressPct}%` }} /></div>
          </div>
        )}

        {(match.result || sc.suggestedResult) && (
          <div className="result-banner">
            <Trophy size={14} />
            <span>{match.result || sc.suggestedResult}</span>
          </div>
        )}

        <div className="detail-info-strip">
          <span><Calendar size={12} /> {formatShortDate(match.matchDate)}</span>
          <span><MapPin size={12} /> {match.venue || "Local Ground"}</span>
          <span>
            <Zap size={12} /> {sc.illegalRule === "AFTER_THIRD" ? "WD/NB: +1 after 3rd" : "WD/NB: +1 every"}
          </span>
          {match.lastManBatting && match.matchType === "TEAM" && <span>Last Man Batting ON</span>}
        </div>
        {tossWinnerName && (
          <div className="toss-note">
            Toss: {tossWinnerName} won and elected to {match.tossDecision === "BOWL" ? "bowl" : "bat"} first
          </div>
        )}
      </section>

      {/* This Over Strip */}
      {liveInn.recentBalls.length > 0 && (
        <section className="section-card compact-card">
          <div className="row-between">
            <span className="eyebrow">
              {isLive ? `OVER ${liveInn.currentOver.overNumber}` : "RECENT BALLS"}
            </span>
            {isLive && sc.illegalRule === "AFTER_THIRD" && (
              <span className="mini-badge">
                WD/NB this over: {liveInn.currentOver.illegalBallsInOver}
                {liveInn.currentOver.nextIllegalGivesRun ? " (next +1)" : ""}
              </span>
            )}
          </div>
          <div className="ball-strip">
            {(isLive && liveInn.currentOver.balls.length > 0
              ? liveInn.currentOver.balls
              : liveInn.recentBalls
            ).map((b) => (
              <span key={b.id} className={`ball-chip ${ballChipClass(b)}`}>
                {b.label}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Innings Switcher */}
      {sc.innings.length > 1 && (
        <div className="tabs">
          {sc.innings.map((inn) => (
            <button
              key={inn.innings}
              type="button"
              className={selectedInnings === inn.innings ? "active" : ""}
              onClick={() => setSelectedInnings(inn.innings)}
            >
              {inn.battingTeamShort} · {inn.runs}/{inn.wickets} ({inn.overs})
            </button>
          ))}
        </div>
      )}

      {/* Sub-navigation */}
      <div className="subtabs">
        <button type="button" className={subTab === "scorecard" ? "active" : ""} onClick={() => setSubTab("scorecard")}>
          Scorecard
        </button>
        <button type="button" className={subTab === "overs" ? "active" : ""} onClick={() => setSubTab("overs")}>
          Overs ({activeInn.oversBreakdown.length})
        </button>
        <button type="button" className={subTab === "squads" ? "active" : ""} onClick={() => setSubTab("squads")}>
          Squads ({match.squads.length})
        </button>
      </div>

      {subTab === "scorecard" && (
        <>
          {/* Batting Card */}
          <section className="section-card">
            <div className="row-between">
              <h2>Batting — {activeInn.battingTeamName}</h2>
              <span className="muted-sm tabular">{activeInn.runs}/{activeInn.wickets} ({activeInn.overs})</span>
            </div>
            {activeInn.batting.length === 0 ? (
              <p className="empty-sm">No batting records yet.</p>
            ) : (
              <div className="table-wrap">
                <table className="stat-table">
                  <thead>
                    <tr>
                      <th className="col-name">Batter</th>
                      <th>R</th>
                      <th>B</th>
                      <th>4s</th>
                      <th>6s</th>
                      <th>SR</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeInn.batting.map((row) => (
                      <tr key={row.playerId}>
                        <td className="col-name">
                          <button type="button" className="player-link" onClick={() => onOpenPlayer(row.playerId)}>
                            <span className="player-nick">
                              {row.nickname}
                              {row.isGuest && <em className="guest-tag">Guest</em>}
                              {row.hasOverride && <em className="ov-tag">Edited</em>}
                            </span>
                            <small className={row.isOut ? "dismissal-out" : "dismissal-notout"}>
                              {row.dismissalText}
                            </small>
                          </button>
                        </td>
                        <td className="tabular font-bold">{row.runs}</td>
                        <td className="tabular">{row.balls}</td>
                        <td className="tabular">{row.fours}</td>
                        <td className="tabular">{row.sixes}</td>
                        <td className="tabular muted-sm">{row.strikeRate.toFixed(0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="extras-row tabular">
              <span>Extras</span>
              <span>
                <strong>{activeInn.extras.total}</strong>{" "}
                <small>(WD {activeInn.extras.wides}, NB {activeInn.extras.noBalls})</small>
              </span>
            </div>
          </section>

          {/* Fall of Wickets */}
          {activeInn.fallOfWickets.length > 0 && (
            <section className="section-card">
              <h2>Fall of Wickets</h2>
              <div className="fow-list">
                {activeInn.fallOfWickets.map((f) => (
                  <span key={f.wicketNo} className="fow-chip tabular">
                    <strong>{f.score}-{f.wicketNo}</strong> ({f.batterName}, {f.overs})
                  </span>
                ))}
              </div>
            </section>
          )}

          {/* Bowling Card */}
          <section className="section-card">
            <h2>Bowling — {activeInn.bowlingTeamName}</h2>
            {activeInn.bowling.length === 0 ? (
              <p className="empty-sm">No bowling records yet.</p>
            ) : (
              <div className="table-wrap">
                <table className="stat-table">
                  <thead>
                    <tr>
                      <th className="col-name">Bowler</th>
                      <th>O</th>
                      <th>M</th>
                      <th>R</th>
                      <th>W</th>
                      <th>EC</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeInn.bowling.map((row) => (
                      <tr key={row.playerId}>
                        <td className="col-name">
                          <button type="button" className="player-link" onClick={() => onOpenPlayer(row.playerId)}>
                            <span className="player-nick">
                              {row.nickname}
                              {row.isGuest && <em className="guest-tag">Guest</em>}
                              {row.hasOverride && <em className="ov-tag">Edited</em>}
                            </span>
                            {(row.wides > 0 || row.noBalls > 0) && (
                              <small className="muted-sm">WD {row.wides} · NB {row.noBalls}</small>
                            )}
                          </button>
                        </td>
                        <td className="tabular">{row.overs}</td>
                        <td className="tabular">{row.maidens}</td>
                        <td className="tabular">{row.runsConceded}</td>
                        <td className="tabular font-bold accent-text">{row.wickets}</td>
                        <td className="tabular muted-sm">{row.economy !== null ? row.economy.toFixed(1) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Fielding Card */}
          {sc.allFielding.length > 0 && (
            <section className="section-card">
              <h2>Fielding Impact</h2>
              <div className="table-wrap">
                <table className="stat-table">
                  <thead>
                    <tr>
                      <th className="col-name">Fielder</th>
                      <th>Ct</th>
                      <th>RO</th>
                      <th>St</th>
                      <th>Tot</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sc.allFielding.map((f) => (
                      <tr key={f.playerId}>
                        <td className="col-name">
                          <button type="button" className="player-link" onClick={() => onOpenPlayer(f.playerId)}>
                            <span className="player-nick">
                              {f.nickname}
                              {f.isGuest && <em className="guest-tag">Guest</em>}
                            </span>
                          </button>
                        </td>
                        <td className="tabular">{f.catches}</td>
                        <td className="tabular">{f.runOuts}</td>
                        <td className="tabular">{f.stumpings}</td>
                        <td className="tabular font-bold">{f.total}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}

      {subTab === "overs" && (
        <section className="section-card">
          <h2>Over-by-Over Timeline</h2>
          {activeInn.oversBreakdown.length === 0 ? (
            <p className="empty-sm">No balls bowled in this innings yet.</p>
          ) : (
            <div className="overs-timeline">
              {[...activeInn.oversBreakdown].reverse().map((ov) => (
                <div key={ov.overNumber} className="over-row">
                  <div className="over-row-head">
                    <strong>Over {ov.overNumber} · {ov.bowlerName}</strong>
                    <span className="tabular accent-text">
                      {ov.runs} runs {ov.wickets > 0 ? `· ${ov.wickets}w` : ""}
                    </span>
                  </div>
                  <div className="ball-strip">
                    {ov.balls.map((b) => (
                      <span key={b.id} className={`ball-chip-sm ${ballChipClass(b)}`}>
                        {b.label}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {subTab === "squads" && (
        <section className="section-card">
          {match.matchType === "TEAM" ? (
            <div className="squad-grid">
              {match.teams.map((team) => {
                const members = match.squads.filter((s) => s.teamId === team.id);
                return (
                  <div key={team.id} className="squad-col">
                    <h3>{team.name} ({members.length})</h3>
                    {members.length === 0 ? (
                      <p className="empty-sm">No players assigned.</p>
                    ) : (
                      members.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          className="squad-player"
                          onClick={() => onOpenPlayer(s.playerId)}
                        >
                          <span>{s.player.nickname}</span>
                          {s.player.isGuest ? (
                            <em className="guest-tag">Guest</em>
                          ) : (
                            <small>{s.player.fullName}</small>
                          )}
                        </button>
                      ))
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="squad-list">
              <h3>Players ({match.squads.length})</h3>
              {match.squads.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className="squad-player"
                  onClick={() => onOpenPlayer(s.playerId)}
                >
                  <span>{s.player.nickname}</span>
                  {s.player.isGuest ? (
                    <em className="guest-tag">Guest</em>
                  ) : (
                    <small>{s.player.fullName}</small>
                  )}
                </button>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
