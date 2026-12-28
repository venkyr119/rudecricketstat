import { useEffect, useMemo, useState } from "react";
import type { Socket } from "socket.io-client";
import {
  ArrowLeft,
  ArrowLeftRight,
  Ban,
  CloudOff,
  Eye,
  Plus,
  RefreshCw,
  Trash2,
  Undo2,
  UserPlus,
  X
} from "lucide-react";
import {
  DISMISSAL_OPTIONS,
  type DismissalType,
  type IllegalRule,
  type MatchDetailData,
  type MatchListItem,
  type MatchStatus,
  type MatchType,
  type Player
} from "../types";
import { apiFetch, formatShortDate } from "../lib/api";
import { enqueueBall, flushBallQueue, getBallQueue } from "../lib/offlineQueue";
import { ballChipClass } from "./MatchCard";

export function OrganiserPanel({
  matches,
  players,
  organiserCode,
  initialMatchId,
  socket,
  online,
  onClearInitialMatch,
  onOpenScorecard,
  onRefreshAll,
  onLock
}: {
  matches: MatchListItem[];
  players: Player[];
  organiserCode: string | null;
  initialMatchId: string | null;
  socket: Socket;
  online: boolean;
  onClearInitialMatch: () => void;
  onOpenScorecard: (id: string) => void;
  onRefreshAll: () => void;
  onLock: () => void;
}) {
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(initialMatchId);
  const [creating, setCreating] = useState(false);
  const [queueCount, setQueueCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (initialMatchId) {
      setSelectedMatchId(initialMatchId);
      setCreating(false);
      onClearInitialMatch();
    }
  }, [initialMatchId]);

  useEffect(() => {
    getBallQueue().then((q) => setQueueCount(q.length));
  }, [selectedMatchId, online]);

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? "" : cur)), 2800);
  }

  async function syncNow() {
    if (!organiserCode || syncing) return;
    setSyncing(true);
    try {
      const res = await flushBallQueue(organiserCode);
      setQueueCount(res.remaining);
      if (res.syncedCount > 0) {
        flash(`Synced ${res.syncedCount} offline ball${res.syncedCount === 1 ? "" : "s"}`);
        onRefreshAll();
      } else if (res.remaining > 0) {
        flash(`${res.remaining} ball(s) still waiting to sync`);
      }
    } finally {
      setSyncing(false);
    }
  }

  useEffect(() => {
    if (online && queueCount > 0 && organiserCode) {
      syncNow();
    }
  }, [online]);

  if (creating) {
    return (
      <NewMatchWizard
        players={players}
        organiserCode={organiserCode}
        onCancel={() => setCreating(false)}
        onCreated={(id) => {
          setCreating(false);
          setSelectedMatchId(id);
          onRefreshAll();
          flash("Match created!");
        }}
      />
    );
  }

  if (selectedMatchId) {
    return (
      <>
        {toast && <div className="toast-banner">{toast}</div>}
        <MatchWorkbench
          matchId={selectedMatchId}
          players={players}
          organiserCode={organiserCode}
          socket={socket}
          online={online}
          queueCount={queueCount}
          syncing={syncing}
          onQueueCountChange={setQueueCount}
          onSyncNow={syncNow}
          onFlash={flash}
          onBack={() => {
            setSelectedMatchId(null);
            onRefreshAll();
          }}
          onOpenScorecard={onOpenScorecard}
          onRefreshAll={onRefreshAll}
        />
      </>
    );
  }

  const liveOrScheduled = matches.filter((m) => m.status === "LIVE" || m.status === "SCHEDULED");
  const past = matches.filter((m) => m.status === "COMPLETED" || m.status === "CANCELLED");

  return (
    <>
      {toast && <div className="toast-banner">{toast}</div>}
      <div className="title-row">
        <div>
          <span className="eyebrow">ORGANISER MODE · UNLOCKED</span>
          <h1>Control Center</h1>
        </div>
        <button type="button" className="secondary-sm" onClick={onLock}>
          Lock
        </button>
      </div>

      {queueCount > 0 && (
        <div className="sync-banner">
          <CloudOff size={15} />
          <span>{queueCount} offline ball{queueCount === 1 ? "" : "s"} queued</span>
          <button type="button" onClick={syncNow} disabled={!online || syncing}>
            <RefreshCw size={13} className={syncing ? "spin" : ""} /> Sync
          </button>
        </div>
      )}

      <button type="button" className="primary-cta" onClick={() => setCreating(true)}>
        <Plus size={18} /> Create New Match
      </button>

      <section className="section-card">
        <h2>Live & Upcoming Matches ({liveOrScheduled.length})</h2>
        {liveOrScheduled.length === 0 ? (
          <p className="empty-sm">No active matches. Tap "Create New Match" to start scoring.</p>
        ) : (
          liveOrScheduled.map((m) => (
            <button key={m.id} type="button" className="org-match-row" onClick={() => setSelectedMatchId(m.id)}>
              <div>
                <div className="org-match-head">
                  <span className={`status-badge status-${m.status.toLowerCase()}`}>{m.status}</span>
                  <span className="type-tag">{m.matchType === "TEAM" ? "TEAM" : "INDIV"}</span>
                </div>
                <strong>{m.name}</strong>
                <small>{formatShortDate(m.matchDate)} · {m.oversLimit} ov · {m.venue || "Local Ground"}</small>
              </div>
              <span className="org-go">Score ›</span>
            </button>
          ))
        )}
      </section>

      <section className="section-card">
        <h2>Past & Cancelled Matches ({past.length})</h2>
        {past.length === 0 ? (
          <p className="empty-sm">Completed and cancelled matches appear here for editing or summary overrides.</p>
        ) : (
          past.map((m) => (
            <button key={m.id} type="button" className="org-match-row" onClick={() => setSelectedMatchId(m.id)}>
              <div>
                <div className="org-match-head">
                  <span className={`status-badge status-${m.status.toLowerCase()}`}>{m.status}</span>
                  <span className="type-tag">{m.matchType === "TEAM" ? "TEAM" : "INDIV"}</span>
                </div>
                <strong>{m.name}</strong>
                <small>{formatShortDate(m.matchDate)} · {m.result || m.suggestedResult || `${m.oversLimit} ov`}</small>
              </div>
              <span className="org-go">Edit ›</span>
            </button>
          ))
        )}
      </section>

      <p className="note-line">
        Seamless handover: Anyone with the organiser code can immediately open any match and continue scoring.
      </p>
    </>
  );
}

// ─── New Match Wizard ──────────────────────────────────────────────────────

function NewMatchWizard({
  players,
  organiserCode,
  onCancel,
  onCreated
}: {
  players: Player[];
  organiserCode: string | null;
  onCancel: () => void;
  onCreated: (matchId: string) => void;
}) {
  const [matchType, setMatchType] = useState<MatchType>("TEAM");
  const [name, setName] = useState("");
  const [venue, setVenue] = useState("");
  const [oversLimit, setOversLimit] = useState(6);
  const [matchDate, setMatchDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [illegalRule, setIllegalRule] = useState<IllegalRule>("EVERY");
  const [lastManBatting, setLastManBatting] = useState(true);
  const [tossWinner, setTossWinner] = useState<"TEAM_0" | "TEAM_1" | "">("TEAM_0");
  const [tossDecision, setTossDecision] = useState<"BAT" | "BOWL">("BAT");
  const [startLive, setStartLive] = useState(true);

  const [teamAName, setTeamAName] = useState("Team A");
  const [teamAShort, setTeamAShort] = useState("TA");
  const [teamBName, setTeamBName] = useState("Team B");
  const [teamBShort, setTeamBShort] = useState("TB");
  const [teamAIds, setTeamAIds] = useState<string[]>([]);
  const [teamBIds, setTeamBIds] = useState<string[]>([]);
  const [teamAGuests, setTeamAGuests] = useState(0);
  const [teamBGuests, setTeamBGuests] = useState(0);

  const [indivIds, setIndivIds] = useState<string[]>([]);
  const [indivGuests, setIndivGuests] = useState(0);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function assignPlayer(id: string, target: "A" | "B" | "NONE") {
    setTeamAIds((prev) => prev.filter((x) => x !== id));
    setTeamBIds((prev) => prev.filter((x) => x !== id));
    if (target === "A") setTeamAIds((prev) => [...prev, id]);
    if (target === "B") setTeamBIds((prev) => [...prev, id]);
  }

  function toggleIndiv(id: string) {
    setIndivIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const finalName =
      name.trim() ||
      (matchType === "TEAM" ? `${teamAName.trim() || "Team A"} vs ${teamBName.trim() || "Team B"}` : "Gully Individual Match");

    setSaving(true);
    setError("");
    try {
      const body =
        matchType === "TEAM"
          ? {
              name: finalName,
              matchType,
              venue: venue.trim() || null,
              oversLimit,
              matchDate,
              illegalRule,
              lastManBatting,
              tossWinnerId: tossWinner || null,
              tossDecision,
              startLive,
              teams: [
                { name: teamAName.trim() || "Team A", shortName: teamAShort.trim() || "TA", playerIds: teamAIds, guestCount: teamAGuests },
                { name: teamBName.trim() || "Team B", shortName: teamBShort.trim() || "TB", playerIds: teamBIds, guestCount: teamBGuests }
              ]
            }
          : {
              name: finalName,
              matchType,
              venue: venue.trim() || null,
              oversLimit,
              matchDate,
              illegalRule,
              lastManBatting: false,
              startLive,
              playerIds: indivIds,
              guestCount: indivGuests
            };

      const created = await apiFetch<MatchDetailData>("/api/matches", {
        method: "POST",
        organiserCode,
        body: JSON.stringify(body)
      });
      onCreated(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create match");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="detail-page" onSubmit={submit}>
      <div className="detail-topbar">
        <button type="button" className="text-btn" onClick={onCancel}>
          <ArrowLeft size={17} /> Back
        </button>
        <span className="eyebrow">NEW MATCH</span>
      </div>

      <section className="section-card">
        <h2>Match Mode</h2>
        <div className="tabs" style={{ marginBottom: 4 }}>
          <button type="button" className={matchType === "TEAM" ? "active" : ""} onClick={() => setMatchType("TEAM")}>
            Team vs Team
          </button>
          <button type="button" className={matchType === "INDIVIDUAL" ? "active" : ""} onClick={() => setMatchType("INDIVIDUAL")}>
            Individual (FFA)
          </button>
        </div>
        <p className="empty-sm">
          {matchType === "TEAM"
            ? "Split players into 2 teams with innings, toss, target, and optional Last Man Batting."
            : "Everyone plays free-for-all. Pick current batter & bowler manually each turn."}
        </p>

        <label className="field-label">Match Name</label>
        <input
          className="form-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={matchType === "TEAM" ? "e.g. Sunday Morning Showdown" : "e.g. Evening Single-Wicket"}
        />

        <div className="form-row-2">
          <div>
            <label className="field-label">Overs</label>
            <input
              className="form-input"
              type="number"
              min={1}
              max={50}
              value={oversLimit}
              onChange={(e) => setOversLimit(Math.max(1, Number(e.target.value) || 6))}
            />
          </div>
          <div>
            <label className="field-label">Date</label>
            <input className="form-input" type="date" value={matchDate} onChange={(e) => setMatchDate(e.target.value)} />
          </div>
        </div>

        <label className="field-label">Venue / Ground</label>
        <input className="form-input" value={venue} onChange={(e) => setVenue(e.target.value)} placeholder="e.g. Colony Park Ground" />
      </section>

      <section className="section-card">
        <h2>Gully Rules</h2>
        <label className="field-label">Wide / No-Ball Scoring Rule</label>
        <div className="radio-stack">
          <button
            type="button"
            className={`rule-option ${illegalRule === "EVERY" ? "active" : ""}`}
            onClick={() => setIllegalRule("EVERY")}
          >
            <strong>Option A: Every WD/NB = +1 run</strong>
            <small>Standard rule — every wide or no-ball awards 1 run and is re-bowled.</small>
          </button>
          <button
            type="button"
            className={`rule-option ${illegalRule === "AFTER_THIRD" ? "active" : ""}`}
            onClick={() => setIllegalRule("AFTER_THIRD")}
          >
            <strong>Option B: Run only after 3rd WD/NB in an over</strong>
            <small>First 3 illegal balls in an over are free re-bowls (0 run); 4th+ gives +1 run.</small>
          </button>
        </div>

        {matchType === "TEAM" && (
          <label className="toggle-row">
            <span>
              <strong>Last Man Batting</strong>
              <small>Allow the final remaining batter to bat alone</small>
            </span>
            <input type="checkbox" checked={lastManBatting} onChange={(e) => setLastManBatting(e.target.checked)} />
          </label>
        )}

        <label className="toggle-row">
          <span>
            <strong>Start Live Immediately</strong>
            <small>Show under Live Matches right away</small>
          </span>
          <input type="checkbox" checked={startLive} onChange={(e) => setStartLive(e.target.checked)} />
        </label>
      </section>

      {matchType === "TEAM" ? (
        <>
          <section className="section-card">
            <h2>Teams & Toss</h2>
            <div className="form-row-2">
              <div>
                <label className="field-label">Team A Name</label>
                <input className="form-input" value={teamAName} onChange={(e) => setTeamAName(e.target.value)} />
              </div>
              <div>
                <label className="field-label">Short</label>
                <input className="form-input" maxLength={4} value={teamAShort} onChange={(e) => setTeamAShort(e.target.value)} />
              </div>
            </div>
            <div className="form-row-2">
              <div>
                <label className="field-label">Team B Name</label>
                <input className="form-input" value={teamBName} onChange={(e) => setTeamBName(e.target.value)} />
              </div>
              <div>
                <label className="field-label">Short</label>
                <input className="form-input" maxLength={4} value={teamBShort} onChange={(e) => setTeamBShort(e.target.value)} />
              </div>
            </div>

            <div className="form-row-2">
              <div>
                <label className="field-label">Toss Winner</label>
                <select className="form-input" value={tossWinner} onChange={(e) => setTossWinner(e.target.value as "TEAM_0" | "TEAM_1" | "")}>
                  <option value="TEAM_0">{teamAName || "Team A"}</option>
                  <option value="TEAM_1">{teamBName || "Team B"}</option>
                  <option value="">Skip for now</option>
                </select>
              </div>
              <div>
                <label className="field-label">Elected To</label>
                <select className="form-input" value={tossDecision} onChange={(e) => setTossDecision(e.target.value as "BAT" | "BOWL")}>
                  <option value="BAT">Bat First</option>
                  <option value="BOWL">Bowl First</option>
                </select>
              </div>
            </div>
          </section>

          <section className="section-card">
            <div className="row-between">
              <h2>Assign Squads</h2>
              <span className="muted-sm">A: {teamAIds.length + teamAGuests} · B: {teamBIds.length + teamBGuests}</span>
            </div>
            <p className="empty-sm">Tap A or B to assign each player. You can always edit squads later.</p>
            <div className="assign-list">
              {players.map((p) => {
                const inA = teamAIds.includes(p.id);
                const inB = teamBIds.includes(p.id);
                return (
                  <div key={p.id} className="assign-row">
                    <div>
                      <strong>{p.nickname}</strong>
                      {p.nickname !== p.fullName && <small>{p.fullName}</small>}
                    </div>
                    <div className="assign-btns">
                      <button
                        type="button"
                        className={inA ? "team-pick active-a" : "team-pick"}
                        onClick={() => assignPlayer(p.id, inA ? "NONE" : "A")}
                      >
                        A
                      </button>
                      <button
                        type="button"
                        className={inB ? "team-pick active-b" : "team-pick"}
                        onClick={() => assignPlayer(p.id, inB ? "NONE" : "B")}
                      >
                        B
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="form-row-2" style={{ marginTop: 12 }}>
              <div>
                <label className="field-label">Unknown Guests ({teamAShort || "A"})</label>
                <input className="form-input" type="number" min={0} max={10} value={teamAGuests} onChange={(e) => setTeamAGuests(Math.max(0, Number(e.target.value) || 0))} />
              </div>
              <div>
                <label className="field-label">Unknown Guests ({teamBShort || "B"})</label>
                <input className="form-input" type="number" min={0} max={10} value={teamBGuests} onChange={(e) => setTeamBGuests(Math.max(0, Number(e.target.value) || 0))} />
              </div>
            </div>
          </section>
        </>
      ) : (
        <section className="section-card">
          <div className="row-between">
            <h2>Select Players ({indivIds.length + indivGuests})</h2>
            <button type="button" className="text-btn-sm" onClick={() => setIndivIds(indivIds.length === players.length ? [] : players.map((p) => p.id))}>
              {indivIds.length === players.length ? "Clear all" : "Select all"}
            </button>
          </div>
          <div className="chip-picker">
            {players.map((p) => {
              const selected = indivIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`pick-chip ${selected ? "selected" : ""}`}
                  onClick={() => toggleIndiv(p.id)}
                >
                  {p.nickname}
                </button>
              );
            })}
          </div>
          <label className="field-label" style={{ marginTop: 12 }}>Unknown / Guest Players (Unknown 1, 2...)</label>
          <input className="form-input" type="number" min={0} max={15} value={indivGuests} onChange={(e) => setIndivGuests(Math.max(0, Number(e.target.value) || 0))} />
        </section>
      )}

      {error && <p className="error-text" style={{ padding: "0 4px" }}>{error}</p>}

      <button className="primary-cta" type="submit" disabled={saving}>
        {saving ? "Creating match…" : "Create Match & Open Scoring Pad"}
      </button>
    </form>
  );
}

// ─── Match Workbench (Scoring + Summary Override + Manage) ────────────────

function MatchWorkbench({
  matchId,
  players,
  organiserCode,
  socket,
  online,
  queueCount,
  syncing,
  onQueueCountChange,
  onSyncNow,
  onFlash,
  onBack,
  onOpenScorecard,
  onRefreshAll
}: {
  matchId: string;
  players: Player[];
  organiserCode: string | null;
  socket: Socket;
  online: boolean;
  queueCount: number;
  syncing: boolean;
  onQueueCountChange: (n: number) => void;
  onSyncNow: () => void;
  onFlash: (msg: string) => void;
  onBack: () => void;
  onOpenScorecard: (id: string) => void;
  onRefreshAll: () => void;
}) {
  const [match, setMatch] = useState<MatchDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"score" | "summary" | "manage">("score");

  async function loadMatch() {
    try {
      const data = await apiFetch<MatchDetailData>(`/api/matches/${matchId}`);
      setMatch(data);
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
    socket.on("match:updated", onUpdated);
    socket.on("players:changed", loadMatch);
    return () => {
      socket.emit("match:leave", matchId);
      socket.off("match:updated", onUpdated);
      socket.off("players:changed", loadMatch);
    };
  }, [matchId]);

  if (loading || !match) return <div className="loading">Loading match controls…</div>;

  return (
    <div className="detail-page">
      <div className="detail-topbar">
        <button type="button" className="text-btn" onClick={onBack}>
          <ArrowLeft size={17} /> Hub
        </button>
        <button type="button" className="pill-action" onClick={() => onOpenScorecard(match.id)}>
          <Eye size={14} /> Live Card
        </button>
      </div>

      {queueCount > 0 && (
        <div className="sync-banner">
          <CloudOff size={15} />
          <span>{queueCount} queued offline</span>
          <button type="button" onClick={onSyncNow} disabled={!online || syncing}>
            <RefreshCw size={13} className={syncing ? "spin" : ""} /> Sync now
          </button>
        </div>
      )}

      <div className="subtabs">
        <button type="button" className={mode === "score" ? "active" : ""} onClick={() => setMode("score")}>
          Ball-by-Ball
        </button>
        <button type="button" className={mode === "summary" ? "active" : ""} onClick={() => setMode("summary")}>
          Quick Summary
        </button>
        <button type="button" className={mode === "manage" ? "active" : ""} onClick={() => setMode("manage")}>
          Match Admin
        </button>
      </div>

      {mode === "score" && (
        <ScoringPad
          match={match}
          organiserCode={organiserCode}
          online={online}
          onQueueCountChange={onQueueCountChange}
          onReload={loadMatch}
          onFlash={onFlash}
          onRefreshAll={onRefreshAll}
        />
      )}
      {mode === "summary" && (
        <SummaryOverrideTab
          match={match}
          allPlayers={players}
          organiserCode={organiserCode}
          onReload={loadMatch}
          onFlash={onFlash}
        />
      )}
      {mode === "manage" && (
        <MatchAdminTab
          match={match}
          allPlayers={players}
          organiserCode={organiserCode}
          onReload={loadMatch}
          onFlash={onFlash}
          onDeleted={() => {
            onRefreshAll();
            onBack();
          }}
        />
      )}
    </div>
  );
}

// ─── Ball-by-Ball Scoring Pad ──────────────────────────────────────────────

function ScoringPad({
  match,
  organiserCode,
  online,
  onQueueCountChange,
  onReload,
  onFlash,
  onRefreshAll
}: {
  match: MatchDetailData;
  organiserCode: string | null;
  online: boolean;
  onQueueCountChange: (n: number) => void;
  onReload: () => void;
  onFlash: (msg: string) => void;
  onRefreshAll: () => void;
}) {
  const sc = match.scorecard;
  const inn = sc.innings.find((i) => i.innings === sc.currentInnings) || sc.innings[0];

  const [strikerId, setStrikerId] = useState<string>("");
  const [nonStrikerId, setNonStrikerId] = useState<string>("");
  const [bowlerId, setBowlerId] = useState<string>("");
  const [sending, setSending] = useState(false);

  const [extraModal, setExtraModal] = useState<"WIDE" | "NO_BALL" | null>(null);
  const [wicketModal, setWicketModal] = useState(false);
  const [endModal, setEndModal] = useState(false);

  // Sync suggested striker/non-striker/bowler when scorecard updates
  useEffect(() => {
    setStrikerId((prev) => inn.activeStrikerId || prev);
    setNonStrikerId((prev) => inn.activeNonStrikerId || prev);
    setBowlerId((prev) => inn.activeBowlerId || prev);
  }, [inn.activeStrikerId, inn.activeNonStrikerId, inn.activeBowlerId, inn.innings]);

  const battingSquad = useMemo(() => {
    if (match.matchType === "INDIVIDUAL") return match.squads;
    return inn.battingTeamId
      ? match.squads.filter((s) => s.teamId === inn.battingTeamId)
      : match.squads;
  }, [match, inn.battingTeamId]);

  const bowlingSquad = useMemo(() => {
    if (match.matchType === "INDIVIDUAL") return match.squads;
    return inn.bowlingTeamId
      ? match.squads.filter((s) => s.teamId === inn.bowlingTeamId)
      : match.squads;
  }, [match, inn.bowlingTeamId]);

  const allFielders = bowlingSquad.length > 0 ? bowlingSquad : match.squads;

  async function sendBall(body: Record<string, unknown>, label: string) {
    if (sending) return;
    setSending(true);
    const clientBallId = crypto.randomUUID();
    const payload = {
      clientBallId,
      innings: inn.innings,
      batterId: strikerId || null,
      nonStrikerId: match.matchType === "TEAM" ? nonStrikerId || null : null,
      bowlerId: bowlerId || null,
      ...body
    };

    try {
      if (!online) throw new Error("OFFLINE");
      await apiFetch(`/api/matches/${match.id}/balls`, {
        method: "POST",
        organiserCode,
        body: JSON.stringify(payload)
      });
      onFlash(`Recorded: ${label}`);
      onReload();
    } catch (err) {
      const isNetworkErr =
        !online || (err instanceof Error && (err.message === "OFFLINE" || /fetch|network/i.test(err.message)));
      if (isNetworkErr) {
        const q = await enqueueBall(match.id, payload);
        onQueueCountChange(q.length);
        onFlash(`Offline — queued ${label}`);
      } else {
        onFlash(err instanceof Error ? err.message : "Could not record ball");
      }
    } finally {
      setSending(false);
    }
  }

  async function undoLast() {
    if (sending) return;
    setSending(true);
    try {
      await apiFetch(`/api/matches/${match.id}/undo`, {
        method: "POST",
        organiserCode,
        body: JSON.stringify({ innings: inn.innings })
      });
      onFlash("Undid last delivery");
      onReload();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : "Nothing to undo");
    } finally {
      setSending(false);
    }
  }

  function swapStrike() {
    const tmp = strikerId;
    setStrikerId(nonStrikerId);
    setNonStrikerId(tmp);
    onFlash("Swapped strike");
  }

  async function startSecondInnings() {
    try {
      await apiFetch(`/api/matches/${match.id}/innings`, {
        method: "POST",
        organiserCode,
        body: JSON.stringify({ innings: 2 })
      });
      setStrikerId("");
      setNonStrikerId("");
      setBowlerId("");
      onFlash(`2nd Innings started! Target: ${inn.runs + 1}`);
      onReload();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : "Failed to switch innings");
    }
  }

  const strikerStats = inn.batting.find((b) => b.playerId === strikerId);
  const nonStrikerStats = inn.batting.find((b) => b.playerId === nonStrikerId);
  const bowlerStats = inn.bowling.find((b) => b.playerId === bowlerId);

  return (
    <>
      <section className="scoreboard compact-sb">
        <div className="scoreboard-meta">
          <span className={`status-badge status-${match.status.toLowerCase()}`}>{match.status}</span>
          <span className="meta-chip">{inn.battingTeamName} · Inns {inn.innings}</span>
        </div>
        <div className="score-main">
          <div>
            <strong className="tabular">{inn.runs}/{inn.wickets}</strong>
            <small>
              {sc.target !== null && inn.innings === 2
                ? `Target ${sc.target} · Need ${sc.runsNeeded ?? 0} off ${sc.ballsRemaining ?? 0}b`
                : `${match.oversLimit} overs match`}
            </small>
          </div>
          <div className="overs tabular">
            <strong>{inn.overs}</strong>
            <small>CRR {inn.runRate.toFixed(2)}</small>
          </div>
        </div>
      </section>

      {/* Active Batter / Bowler Selectors */}
      <section className="section-card compact-card">
        <div className="selector-grid">
          <div>
            <label className="field-label-xs">
              {match.matchType === "TEAM" ? "Striker *" : "Current Batter"}
              {strikerStats ? ` · ${strikerStats.runs}(${strikerStats.balls})` : ""}
            </label>
            <select className="form-input-sm" value={strikerId} onChange={(e) => setStrikerId(e.target.value)}>
              <option value="">Select batter…</option>
              {battingSquad.map((s) => (
                <option key={s.playerId} value={s.playerId}>
                  {s.player.nickname}{inn.dismissedIds.includes(s.playerId) ? " (out)" : ""}
                </option>
              ))}
            </select>
          </div>

          {match.matchType === "TEAM" && (
            <div>
              <label className="field-label-xs">
                Non-Striker
                {nonStrikerStats ? ` · ${nonStrikerStats.runs}(${nonStrikerStats.balls})` : ""}
              </label>
              <select className="form-input-sm" value={nonStrikerId} onChange={(e) => setNonStrikerId(e.target.value)}>
                <option value="">Select…</option>
                {battingSquad.map((s) => (
                  <option key={s.playerId} value={s.playerId}>
                    {s.player.nickname}{inn.dismissedIds.includes(s.playerId) ? " (out)" : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="field-label-xs">
              Bowler
              {bowlerStats ? ` · ${bowlerStats.wickets}/${bowlerStats.runsConceded} (${bowlerStats.overs})` : ""}
            </label>
            <select className="form-input-sm" value={bowlerId} onChange={(e) => setBowlerId(e.target.value)}>
              <option value="">Select bowler…</option>
              {bowlingSquad.map((s) => (
                <option key={s.playerId} value={s.playerId}>{s.player.nickname}</option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Current Over Strip */}
      <section className="section-card compact-card">
        <div className="row-between">
          <span className="eyebrow">OVER {inn.currentOver.overNumber} ({inn.currentOver.legalBallsInOver}/6)</span>
          <span className={`mini-badge ${inn.currentOver.nextIllegalGivesRun ? "badge-warn" : ""}`}>
            {sc.illegalRule === "AFTER_THIRD"
              ? `WD/NB: ${inn.currentOver.illegalBallsInOver}/3 · Next +${inn.currentOver.nextIllegalGivesRun ? 1 : 0}`
              : "WD/NB: +1 every"}
          </span>
        </div>
        <div className="ball-strip">
          {inn.currentOver.balls.length === 0 ? (
            <span className="empty-sm">New over — tap a button below to record ball 1.</span>
          ) : (
            inn.currentOver.balls.map((b) => (
              <span key={b.id} className={`ball-chip ${ballChipClass(b)}`}>
                {b.label}
              </span>
            ))
          )}
        </div>
      </section>

      {/* Thumb-Friendly Scoring Buttons */}
      <section className="section-card">
        <div className="run-grid">
          {[0, 1, 2, 3, 4, 6].map((r) => (
            <button
              key={r}
              type="button"
              disabled={sending || match.status === "CANCELLED"}
              className={`run-btn ${r === 4 ? "btn-four" : r === 6 ? "btn-six" : ""}`}
              onClick={() => sendBall({ runsBatter: r, isWide: false, isNoBall: false, isWicket: false }, String(r))}
            >
              <b>{r}</b>
              <small>{r === 0 ? "Dot" : r === 4 ? "Four" : r === 6 ? "Six" : r === 1 ? "Single" : r === 2 ? "Two" : "Three"}</small>
            </button>
          ))}
        </div>

        <div className="pad-actions-row">
          <button
            type="button"
            className="run-btn action-extra"
            disabled={sending || match.status === "CANCELLED"}
            onClick={() => setExtraModal("WIDE")}
          >
            <b>WD</b>
            <small>Wide</small>
          </button>
          <button
            type="button"
            className="run-btn action-extra"
            disabled={sending || match.status === "CANCELLED"}
            onClick={() => setExtraModal("NO_BALL")}
          >
            <b>NB</b>
            <small>No Ball</small>
          </button>
          <button
            type="button"
            className="run-btn wicket"
            disabled={sending || match.status === "CANCELLED"}
            onClick={() => setWicketModal(true)}
          >
            <b>W</b>
            <small>Wicket</small>
          </button>
        </div>

        <div className="pad-util-row">
          <button type="button" className="util-btn" onClick={undoLast} disabled={sending}>
            <Undo2 size={16} /> UNDO
          </button>
          {match.matchType === "TEAM" && (
            <button type="button" className="util-btn" onClick={swapStrike}>
              <ArrowLeftRight size={16} /> SWAP STRIKE
            </button>
          )}
        </div>
      </section>

      {/* Innings / End Match Controls */}
      <div className="pad-footer-btns">
        {match.matchType === "TEAM" && inn.innings === 1 && (
          <button type="button" className="secondary-btn" onClick={startSecondInnings}>
            Start 2nd Innings (Target {inn.runs + 1})
          </button>
        )}
        <button type="button" className="primary-sm" onClick={() => setEndModal(true)}>
          Complete Match / Set Result
        </button>
      </div>

      {/* Wide / No-Ball Extra Sheet */}
      {extraModal && (
        <div className="modal-backdrop" onClick={() => setExtraModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="row-between">
              <span className="eyebrow">ILLEGAL DELIVERY</span>
              <button type="button" className="clear-icon" onClick={() => setExtraModal(null)}><X size={16} /></button>
            </div>
            <h2>{extraModal === "WIDE" ? "Wide Ball (WD)" : "No Ball (NB)"}</h2>
            <p>
              {sc.illegalRule === "AFTER_THIRD"
                ? `Illegal balls this over: ${inn.currentOver.illegalBallsInOver}. This delivery awards +${inn.currentOver.nextIllegalGivesRun ? 1 : 0} penalty run and must be re-bowled.`
                : "Awards +1 penalty run and must be re-bowled."}
            </p>
            <div className="run-grid">
              {[0, 1, 2, 3, 4, 6].map((extraBat) => (
                <button
                  key={extraBat}
                  type="button"
                  className="run-btn"
                  onClick={() => {
                    const isWide = extraModal === "WIDE";
                    const isNoBall = extraModal === "NO_BALL";
                    sendBall(
                      {
                        isWide,
                        isNoBall,
                        isWicket: false,
                        runsBatter: isNoBall ? extraBat : 0,
                        bonusExtraRuns: isWide ? extraBat : 0
                      },
                      `${isWide ? "WD" : "NB"}${extraBat > 0 ? `+${extraBat}` : ""}`
                    );
                    setExtraModal(null);
                  }}
                >
                  <b>{extraBat === 0 ? (extraModal === "WIDE" ? "WD" : "NB") : `+${extraBat}`}</b>
                  <small>{extraBat === 0 ? "Only" : extraModal === "NO_BALL" ? "Off bat" : "Extras"}</small>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Wicket Modal (NO LBW) */}
      {wicketModal && (
        <WicketModal
          battingSquad={battingSquad}
          fieldingSquad={allFielders}
          defaultBatterId={strikerId}
          nonStrikerId={nonStrikerId}
          isTeam={match.matchType === "TEAM"}
          onClose={() => setWicketModal(false)}
          onSubmit={(payload, label) => {
            sendBall(payload, label);
            setWicketModal(false);
          }}
        />
      )}

      {/* End Match Modal */}
      {endModal && (
        <EndMatchModal
          match={match}
          organiserCode={organiserCode}
          onClose={() => setEndModal(false)}
          onDone={() => {
            setEndModal(false);
            onReload();
            onRefreshAll();
            onFlash("Match marked COMPLETED");
          }}
        />
      )}
    </>
  );
}

function WicketModal({
  battingSquad,
  fieldingSquad,
  defaultBatterId,
  nonStrikerId,
  isTeam,
  onClose,
  onSubmit
}: {
  battingSquad: MatchDetailData["squads"];
  fieldingSquad: MatchDetailData["squads"];
  defaultBatterId: string;
  nonStrikerId: string;
  isTeam: boolean;
  onClose: () => void;
  onSubmit: (payload: Record<string, unknown>, label: string) => void;
}) {
  const [dismissalType, setDismissalType] = useState<DismissalType>("BOWLED");
  const [fielderId, setFielderId] = useState("");
  const [dismissedBatterId, setDismissedBatterId] = useState(defaultBatterId);
  const [runsOnBall, setRunsOnBall] = useState(0);
  const [error, setError] = useState("");

  const selectedOpt = DISMISSAL_OPTIONS.find((d) => d.value === dismissalType)!;

  function confirm() {
    if (selectedOpt.needsFielder && !fielderId) {
      setError(`Please select the fielder for ${selectedOpt.label}`);
      return;
    }
    onSubmit(
      {
        isWicket: true,
        isWide: false,
        isNoBall: false,
        dismissalType,
        fielderId: selectedOpt.needsFielder ? fielderId : null,
        dismissedBatterId: dismissedBatterId || defaultBatterId || null,
        runsBatter: runsOnBall
      },
      runsOnBall > 0 ? `${runsOnBall}+W` : "W"
    );
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-scroll" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <span className="eyebrow">WICKET (NO LBW)</span>
          <button type="button" className="clear-icon" onClick={onClose}><X size={16} /></button>
        </div>
        <h2>How Out?</h2>

        <div className="chip-picker" style={{ marginTop: 10 }}>
          {DISMISSAL_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={`pick-chip ${dismissalType === opt.value ? "selected-danger" : ""}`}
              onClick={() => {
                setDismissalType(opt.value);
                setError("");
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {selectedOpt.needsFielder && (
          <>
            <label className="field-label">Select Fielder (for {selectedOpt.label} stat) *</label>
            <select value={fielderId} onChange={(e) => { setFielderId(e.target.value); setError(""); }}>
              <option value="">Choose fielder…</option>
              {fieldingSquad.map((s) => (
                <option key={s.playerId} value={s.playerId}>
                  {s.player.nickname}{s.player.isGuest ? " (Guest)" : ""}
                </option>
              ))}
            </select>
          </>
        )}

        {dismissalType === "RUN_OUT" && isTeam && (
          <>
            <label className="field-label">Who Got Run Out?</label>
            <select value={dismissedBatterId} onChange={(e) => setDismissedBatterId(e.target.value)}>
              {defaultBatterId && (
                <option value={defaultBatterId}>
                  Striker — {battingSquad.find((s) => s.playerId === defaultBatterId)?.player.nickname || "Batter"}
                </option>
              )}
              {nonStrikerId && (
                <option value={nonStrikerId}>
                  Non-Striker — {battingSquad.find((s) => s.playerId === nonStrikerId)?.player.nickname || "Non-Striker"}
                </option>
              )}
            </select>
            <label className="field-label">Completed Runs Before Run Out</label>
            <select value={runsOnBall} onChange={(e) => setRunsOnBall(Number(e.target.value))}>
              <option value={0}>0</option>
              <option value={1}>1</option>
              <option value={2}>2</option>
              <option value={3}>3</option>
            </select>
          </>
        )}

        {error && <p className="error-text">{error}</p>}

        <button type="button" className="primary danger-bg" onClick={confirm}>
          Confirm Wicket
        </button>
        <button type="button" className="secondary" onClick={onClose}>Cancel</button>
      </div>
    </div>
  );
}

function EndMatchModal({
  match,
  organiserCode,
  onClose,
  onDone
}: {
  match: MatchDetailData;
  organiserCode: string | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [result, setResult] = useState(match.result || match.scorecard.suggestedResult || "");
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch(`/api/matches/${match.id}`, {
        method: "PATCH",
        organiserCode,
        body: JSON.stringify({ status: "COMPLETED", result: result.trim() || null })
      });
      onDone();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal" onSubmit={submit} onClick={(e) => e.stopPropagation()}>
        <span className="eyebrow">FINISH MATCH</span>
        <h2>Complete Match</h2>
        <p>Completed matches count toward career statistics and leaderboards.</p>
        <label className="field-label">Match Result Summary</label>
        <input value={result} onChange={(e) => setResult(e.target.value)} placeholder="e.g. Team A won by 12 runs" />
        <button className="primary" type="submit" disabled={saving}>
          {saving ? "Saving…" : "Mark Completed"}
        </button>
        <button className="secondary" type="button" onClick={onClose}>Cancel</button>
      </form>
    </div>
  );
}

// ─── Quick Summary Override Tab ────────────────────────────────────────────

function SummaryOverrideTab({
  match,
  allPlayers,
  organiserCode,
  onReload,
  onFlash
}: {
  match: MatchDetailData;
  allPlayers: Player[];
  organiserCode: string | null;
  onReload: () => void;
  onFlash: (msg: string) => void;
}) {
  const playerOptions = useMemo(() => {
    const map = new Map<string, Player>();
    for (const s of match.squads) map.set(s.playerId, s.player);
    for (const p of allPlayers) if (!map.has(p.id)) map.set(p.id, p);
    return [...map.values()];
  }, [match.squads, allPlayers]);

  const [playerId, setPlayerId] = useState(playerOptions[0]?.id || "");
  const [runs, setRuns] = useState("");
  const [balls, setBalls] = useState("");
  const [fours, setFours] = useState("");
  const [sixes, setSixes] = useState("");
  const [isOut, setIsOut] = useState("");
  const [wickets, setWickets] = useState("");
  const [oversInput, setOversInput] = useState("");
  const [runsConceded, setRunsConceded] = useState("");
  const [catches, setCatches] = useState("");
  const [runOuts, setRunOuts] = useState("");
  const [stumpings, setStumpings] = useState("");
  const [saving, setSaving] = useState(false);

  const existingOverride = match.overrides.find((o) => o.playerId === playerId);

  useEffect(() => {
    const ov = match.overrides.find((o) => o.playerId === playerId);
    setRuns(ov?.runs != null ? String(ov.runs) : "");
    setBalls(ov?.balls != null ? String(ov.balls) : "");
    setFours(ov?.fours != null ? String(ov.fours) : "");
    setSixes(ov?.sixes != null ? String(ov.sixes) : "");
    setIsOut(ov?.isOut === true ? "true" : ov?.isOut === false ? "false" : "");
    setWickets(ov?.wickets != null ? String(ov.wickets) : "");
    if (ov?.oversBalls != null) {
      setOversInput(`${Math.floor(ov.oversBalls / 6)}.${ov.oversBalls % 6}`);
    } else if (ov?.overs != null) {
      setOversInput(String(ov.overs));
    } else {
      setOversInput("");
    }
    setRunsConceded(ov?.runsConceded != null ? String(ov.runsConceded) : "");
    setCatches(ov?.catches != null ? String(ov.catches) : "");
    setRunOuts(ov?.runOuts != null ? String(ov.runOuts) : "");
    setStumpings(ov?.stumpings != null ? String(ov.stumpings) : "");
  }, [playerId, match.overrides]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!playerId) return;
    setSaving(true);
    try {
      await apiFetch(`/api/matches/${match.id}/overrides/${playerId}`, {
        method: "PUT",
        organiserCode,
        body: JSON.stringify({
          runs: runs === "" ? null : Number(runs),
          balls: balls === "" ? null : Number(balls),
          fours: fours === "" ? null : Number(fours),
          sixes: sixes === "" ? null : Number(sixes),
          isOut: isOut === "" ? null : isOut === "true",
          wickets: wickets === "" ? null : Number(wickets),
          oversInput: oversInput.trim() || null,
          runsConceded: runsConceded === "" ? null : Number(runsConceded),
          catches: catches === "" ? null : Number(catches),
          runOuts: runOuts === "" ? null : Number(runOuts),
          stumpings: stumpings === "" ? null : Number(stumpings)
        })
      });
      onFlash("Summary override saved");
      onReload();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : "Failed to save override");
    } finally {
      setSaving(false);
    }
  }

  async function clearOverride() {
    if (!playerId) return;
    setSaving(true);
    try {
      await apiFetch(`/api/matches/${match.id}/overrides/${playerId}`, {
        method: "DELETE",
        organiserCode
      });
      onFlash("Cleared override — using ball events");
      onReload();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="section-card" onSubmit={save}>
      <h2>Quick Summary Update</h2>
      <p className="empty-sm">
        Directly enter or override a player's match totals (leave blank to keep ball-by-ball values). Overs supports decimals like <code>2.3</code>.
      </p>

      <label className="field-label">Select Player</label>
      <select className="form-input" value={playerId} onChange={(e) => setPlayerId(e.target.value)}>
        {playerOptions.map((p) => {
          const hasOv = match.overrides.some((o) => o.playerId === p.id);
          return (
            <option key={p.id} value={p.id}>
              {p.nickname} ({p.fullName}){hasOv ? " ★ Edited" : ""}
            </option>
          );
        })}
      </select>

      <div className="override-group-title">Batting</div>
      <div className="form-row-3">
        <div><label className="field-label-xs">Runs</label><input className="form-input" type="number" min={0} value={runs} onChange={(e) => setRuns(e.target.value)} /></div>
        <div><label className="field-label-xs">Balls</label><input className="form-input" type="number" min={0} value={balls} onChange={(e) => setBalls(e.target.value)} /></div>
        <div><label className="field-label-xs">Dismissed?</label>
          <select className="form-input" value={isOut} onChange={(e) => setIsOut(e.target.value)}>
            <option value="">Auto</option>
            <option value="true">Out</option>
            <option value="false">Not Out</option>
          </select>
        </div>
      </div>
      <div className="form-row-2">
        <div><label className="field-label-xs">4s</label><input className="form-input" type="number" min={0} value={fours} onChange={(e) => setFours(e.target.value)} /></div>
        <div><label className="field-label-xs">6s</label><input className="form-input" type="number" min={0} value={sixes} onChange={(e) => setSixes(e.target.value)} /></div>
      </div>

      <div className="override-group-title">Bowling</div>
      <div className="form-row-3">
        <div><label className="field-label-xs">Wickets</label><input className="form-input" type="number" min={0} value={wickets} onChange={(e) => setWickets(e.target.value)} /></div>
        <div><label className="field-label-xs">Overs (e.g. 2.3)</label><input className="form-input" value={oversInput} onChange={(e) => setOversInput(e.target.value)} placeholder="2.3" /></div>
        <div><label className="field-label-xs">Runs Given</label><input className="form-input" type="number" min={0} value={runsConceded} onChange={(e) => setRunsConceded(e.target.value)} /></div>
      </div>

      <div className="override-group-title">Fielding</div>
      <div className="form-row-3">
        <div><label className="field-label-xs">Catches</label><input className="form-input" type="number" min={0} value={catches} onChange={(e) => setCatches(e.target.value)} /></div>
        <div><label className="field-label-xs">Run Outs</label><input className="form-input" type="number" min={0} value={runOuts} onChange={(e) => setRunOuts(e.target.value)} /></div>
        <div><label className="field-label-xs">Stumpings</label><input className="form-input" type="number" min={0} value={stumpings} onChange={(e) => setStumpings(e.target.value)} /></div>
      </div>

      <button className="primary-cta" type="submit" disabled={saving} style={{ marginTop: 14 }}>
        {saving ? "Saving…" : "Save Summary Override"}
      </button>
      {existingOverride && (
        <button className="danger-outline" type="button" onClick={clearOverride} disabled={saving}>
          Clear Override (Revert to Ball Events)
        </button>
      )}
    </form>
  );
}

// ─── Match Admin Tab (Edit, Squads, Guests, Cancel, Delete) ────────────────

function MatchAdminTab({
  match,
  allPlayers,
  organiserCode,
  onReload,
  onFlash,
  onDeleted
}: {
  match: MatchDetailData;
  allPlayers: Player[];
  organiserCode: string | null;
  onReload: () => void;
  onFlash: (msg: string) => void;
  onDeleted: () => void;
}) {
  const [name, setName] = useState(match.name);
  const [venue, setVenue] = useState(match.venue || "");
  const [oversLimit, setOversLimit] = useState(match.oversLimit);
  const [matchDate, setMatchDate] = useState(new Date(match.matchDate).toISOString().slice(0, 10));
  const [illegalRule, setIllegalRule] = useState<IllegalRule>(match.illegalRule);
  const [lastManBatting, setLastManBatting] = useState(match.lastManBatting);
  const [status, setStatus] = useState<MatchStatus>(match.status);
  const [result, setResult] = useState(match.result || "");

  const [addPlayerId, setAddPlayerId] = useState("");
  const [addTeamId, setAddTeamId] = useState(match.teams[0]?.id || "");
  const [guestLabel, setGuestLabel] = useState("");

  async function saveDetails(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch(`/api/matches/${match.id}`, {
        method: "PATCH",
        organiserCode,
        body: JSON.stringify({
          name: name.trim(),
          venue: venue.trim() || null,
          oversLimit,
          matchDate,
          illegalRule,
          lastManBatting,
          status,
          result: result.trim() || null
        })
      });
      onFlash("Match updated");
      onReload();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : "Failed to update match");
    }
  }

  async function addSquadPlayer() {
    if (!addPlayerId) return;
    await apiFetch(`/api/matches/${match.id}/squad`, {
      method: "POST",
      organiserCode,
      body: JSON.stringify({ playerId: addPlayerId, teamId: match.matchType === "TEAM" ? addTeamId || null : null })
    });
    setAddPlayerId("");
    onFlash("Player added to match");
    onReload();
  }

  async function addGuest() {
    await apiFetch(`/api/matches/${match.id}/squad`, {
      method: "POST",
      organiserCode,
      body: JSON.stringify({
        createGuest: true,
        count: 1,
        label: guestLabel.trim() || undefined,
        teamId: match.matchType === "TEAM" ? addTeamId || null : null
      })
    });
    setGuestLabel("");
    onFlash("Unknown guest added");
    onReload();
  }

  async function removeSquad(playerId: string) {
    await apiFetch(`/api/matches/${match.id}/squad/${playerId}`, { method: "DELETE", organiserCode });
    onFlash("Removed from squad");
    onReload();
  }

  async function cancelMatch() {
    if (!confirm("Cancel this match? Cancelled matches are excluded from all career stats and leaderboards.")) return;
    await apiFetch(`/api/matches/${match.id}/cancel`, { method: "POST", organiserCode });
    onFlash("Match cancelled");
    onReload();
  }

  async function deleteMatch() {
    if (!confirm("Delete this match? It will be hidden from all views and excluded from stats.")) return;
    await apiFetch(`/api/matches/${match.id}`, { method: "DELETE", organiserCode });
    onDeleted();
  }

  const unusedPlayers = allPlayers.filter((p) => !match.squads.some((s) => s.playerId === p.id));

  return (
    <>
      <form className="section-card" onSubmit={saveDetails}>
        <h2>Edit Match Details</h2>
        <label className="field-label">Match Name</label>
        <input className="form-input" value={name} onChange={(e) => setName(e.target.value)} />

        <div className="form-row-2">
          <div><label className="field-label">Overs</label><input className="form-input" type="number" min={1} max={100} value={oversLimit} onChange={(e) => setOversLimit(Number(e.target.value) || 6)} /></div>
          <div><label className="field-label">Date</label><input className="form-input" type="date" value={matchDate} onChange={(e) => setMatchDate(e.target.value)} /></div>
        </div>

        <label className="field-label">Venue</label>
        <input className="form-input" value={venue} onChange={(e) => setVenue(e.target.value)} />

        <div className="form-row-2">
          <div>
            <label className="field-label">Status</label>
            <select className="form-input" value={status} onChange={(e) => setStatus(e.target.value as MatchStatus)}>
              <option value="SCHEDULED">SCHEDULED</option>
              <option value="LIVE">LIVE</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
          </div>
          <div>
            <label className="field-label">WD/NB Rule</label>
            <select className="form-input" value={illegalRule} onChange={(e) => setIllegalRule(e.target.value as IllegalRule)}>
              <option value="EVERY">+1 every WD/NB</option>
              <option value="AFTER_THIRD">+1 after 3rd in over</option>
            </select>
          </div>
        </div>

        {match.matchType === "TEAM" && (
          <label className="toggle-row">
            <span><strong>Last Man Batting</strong></span>
            <input type="checkbox" checked={lastManBatting} onChange={(e) => setLastManBatting(e.target.checked)} />
          </label>
        )}

        <label className="field-label">Result Text</label>
        <input className="form-input" value={result} onChange={(e) => setResult(e.target.value)} placeholder="e.g. Team A won by 2 wickets" />

        <button className="primary-cta" type="submit" style={{ marginTop: 12 }}>Save Match Details</button>
      </form>

      <section className="section-card">
        <h2>Manage Squad & Unknown Guests</h2>
        {match.matchType === "TEAM" && (
          <div style={{ marginBottom: 8 }}>
            <label className="field-label-xs">Assign new player/guest to team</label>
            <select className="form-input" value={addTeamId} onChange={(e) => setAddTeamId(e.target.value)}>
              {match.teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
        )}

        <div className="inline-add">
          <select className="form-input" value={addPlayerId} onChange={(e) => setAddPlayerId(e.target.value)}>
            <option value="">Add roster player…</option>
            {unusedPlayers.map((p) => <option key={p.id} value={p.id}>{p.nickname} ({p.fullName})</option>)}
          </select>
          <button type="button" className="secondary-sm" onClick={addSquadPlayer} disabled={!addPlayerId}>
            <Plus size={14} /> Add
          </button>
        </div>

        <div className="inline-add" style={{ marginTop: 8 }}>
          <input className="form-input" value={guestLabel} onChange={(e) => setGuestLabel(e.target.value)} placeholder="Custom label or auto Unknown N" />
          <button type="button" className="secondary-sm" onClick={addGuest}>
            <UserPlus size={14} /> Guest
          </button>
        </div>

        <div className="squad-admin-list">
          {match.squads.map((s) => {
            const team = match.teams.find((t) => t.id === s.teamId);
            return (
              <div key={s.id} className="squad-admin-row">
                <div>
                  <strong>{s.player.nickname}</strong>
                  {s.player.isGuest && <em className="guest-tag">Guest</em>}
                  {team && <small>{team.name}</small>}
                </div>
                <button type="button" className="icon-sm-btn danger-text" onClick={() => removeSquad(s.playerId)}>
                  <X size={14} />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <section className="section-card danger-card">
        <h2>Cancel or Delete Match</h2>
        <p className="empty-sm">Cancelled matches stay visible in History (marked Cancelled) and are excluded from all statistics.</p>
        <div className="form-row-2">
          <button type="button" className="danger-outline" onClick={cancelMatch} disabled={match.status === "CANCELLED"}>
            <Ban size={14} /> Cancel Match
          </button>
          <button type="button" className="danger-outline" onClick={deleteMatch}>
            <Trash2 size={14} /> Delete Match
          </button>
        </div>
      </section>
    </>
  );
}
