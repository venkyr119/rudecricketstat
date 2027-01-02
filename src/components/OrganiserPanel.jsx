import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowLeftRight,
  Ban,
  CloudOff,
  Eye,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  Undo2,
  UserPlus,
  X
} from "lucide-react";
import {
  DISMISSAL_OPTIONS,
  FIELDING_EVENT_OPTIONS
} from "../constants";
import { apiFetch, formatShortDate, isWakeableError } from "../lib/api";
import { enqueueBall, flushBallQueue, getBallQueue } from "../lib/offlineQueue";
import { ballChipClass } from "./MatchCard";
import { OversComboBox } from "./OversComboBox";

const NEW_MATCH_DRAFT_KEY = "rude-new-match-draft-v1";

function loadNewMatchDraft() {
  try {
    const raw = window.localStorage.getItem(NEW_MATCH_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function saveNewMatchDraft(draft) {
  try {
    window.localStorage.setItem(NEW_MATCH_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // ignore storage quota errors
  }
}

function clearNewMatchDraft() {
  try {
    window.localStorage.removeItem(NEW_MATCH_DRAFT_KEY);
  } catch {
    // ignore
  }
}

function findNextAvailableBatter(battingSquad, dismissedIds, battedIds, excludeIds = []) {
  const excluded = new Set([...dismissedIds, ...excludeIds]);
  const fresh = battingSquad.find((s) => !excluded.has(s.playerId) && !battedIds.includes(s.playerId));
  if (fresh) return fresh.playerId;
  const fallback = battingSquad.find((s) => !excluded.has(s.playerId));
  return fallback ? fallback.playerId : "";
}

function pickNextBowler(bowlingSquad, previousBowlerId) {
  if (!bowlingSquad || bowlingSquad.length === 0) return "";
  if (bowlingSquad.length === 1) return bowlingSquad[0].playerId;
  const prevIdx = bowlingSquad.findIndex((s) => s.playerId === previousBowlerId);
  if (prevIdx === -1) {
    const other = bowlingSquad.find((s) => s.playerId !== previousBowlerId);
    return other ? other.playerId : bowlingSquad[0].playerId;
  }
  return bowlingSquad[(prevIdx + 1) % bowlingSquad.length].playerId;
}
function OrganiserPanel({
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
}) {
  const [selectedMatchId, setSelectedMatchId] = useState(initialMatchId);
  const [creating, setCreating] = useState(false);
  const [cloneSourceId, setCloneSourceId] = useState(null);
  const [hasDraft, setHasDraft] = useState(() => Boolean(loadNewMatchDraft()));
  const [queueCount, setQueueCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState("");
  useEffect(() => {
    setHasDraft(Boolean(loadNewMatchDraft()));
  }, [creating]);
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
  function flash(msg) {
    setToast(msg);
    setTimeout(() => setToast((cur) => cur === msg ? "" : cur), 2800);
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
    return <NewMatchWizard
      players={players}
      matches={matches}
      organiserCode={organiserCode}
      initialCloneMatchId={cloneSourceId}
      onClearClone={() => setCloneSourceId(null)}
      onPlayersChanged={onRefreshAll}
      onFlash={flash}
      onCancel={() => {
        setCloneSourceId(null);
        setCreating(false);
      }}
      onCreated={(id) => {
        clearNewMatchDraft();
        setCloneSourceId(null);
        setHasDraft(false);
        setCreating(false);
        setSelectedMatchId(id);
        onRefreshAll();
        flash("Match created!");
      }}
    />;
  }
  if (selectedMatchId) {
    return <>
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
      </>;
  }
  const liveOrScheduled = matches.filter((m) => m.status === "LIVE" || m.status === "SCHEDULED");
  const past = matches.filter((m) => m.status === "COMPLETED" || m.status === "CANCELLED");
  return <>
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

      {queueCount > 0 && <div className="sync-banner">
          <CloudOff size={15} />
          <span>{queueCount} offline ball{queueCount === 1 ? "" : "s"} queued</span>
          <button type="button" onClick={syncNow} disabled={!online || syncing}>
            <RefreshCw size={13} className={syncing ? "spin" : ""} /> Sync
          </button>
        </div>}

      <button type="button" className="primary-cta" onClick={() => setCreating(true)}>
        <Plus size={18} /> {hasDraft ? "Resume Match Draft" : "Create New Match"}
      </button>
      {hasDraft && <button
        type="button"
        className="secondary-btn"
        style={{ marginTop: 8 }}
        onClick={() => {
          clearNewMatchDraft();
          setHasDraft(false);
          flash("Cleared saved match draft");
        }}
      >
        <RotateCcw size={14} /> Discard Saved Draft
      </button>}

      <section className="section-card">
        <h2>Live & Upcoming Matches ({liveOrScheduled.length})</h2>
        {liveOrScheduled.length === 0 ? <p className="empty-sm">No active matches. Tap "Create New Match" to start scoring.</p> : liveOrScheduled.map((m) => <button key={m.id} type="button" className="org-match-row" onClick={() => setSelectedMatchId(m.id)}>
              <div>
                <div className="org-match-head">
                  <span className={`status-badge status-${m.status.toLowerCase()}`}>{m.status}</span>
                  <span className="type-tag">{m.matchType === "TEAM" ? "TEAM" : "INDIV"}</span>
                </div>
                <strong>{m.name}</strong>
                <small>{formatShortDate(m.matchDate)} · {m.oversLimit} ov · {m.venue || "Local Ground"}</small>
              </div>
              <span className="org-go">Score ›</span>
            </button>)}
      </section>

      <section className="section-card">
        <h2>Past & Cancelled Matches ({past.length})</h2>
        {past.length === 0 ? <p className="empty-sm">Completed and cancelled matches appear here for editing or summary overrides.</p> : past.map((m) => <div key={m.id} className="org-match-row">
              <button type="button" style={{ flex: 1, background: "none", border: 0, color: "inherit", textAlign: "left", padding: 0 }} onClick={() => setSelectedMatchId(m.id)}>
                <div className="org-match-head">
                  <span className={`status-badge status-${m.status.toLowerCase()}`}>{m.status}</span>
                  <span className="type-tag">{m.matchType === "TEAM" ? "TEAM" : "INDIV"}</span>
                </div>
                <strong>{m.name}</strong>
                <small>{formatShortDate(m.matchDate)} · {m.result || m.suggestedResult || `${m.oversLimit} ov`}</small>
              </button>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                {m.status !== "CANCELLED" && <button
                  type="button"
                  className="pill-action"
                  title="Create new match with same teams, players & overs"
                  onClick={() => {
                    setCloneSourceId(m.id);
                    setCreating(true);
                  }}
                >
                  Rematch
                </button>}
                <button type="button" className="org-go" style={{ background: "none", border: 0, padding: "4px 2px" }} onClick={() => setSelectedMatchId(m.id)}>
                  Edit ›
                </button>
              </div>
            </div>)}
      </section>

      <p className="note-line">
        Seamless handover: Anyone with the organiser code can immediately open any match and continue scoring.
      </p>
    </>;
}
function NewMatchWizard({
  players,
  matches,
  organiserCode,
  initialCloneMatchId,
  onClearClone,
  onPlayersChanged,
  onFlash,
  onCancel,
  onCreated
}) {
  const saved = useMemo(() => loadNewMatchDraft(), []);
  const templateCandidates = useMemo(
    () => (matches || []).filter((m) => m.status === "COMPLETED" || m.status === "LIVE"),
    [matches]
  );
  const [clonePickId, setClonePickId] = useState(() => templateCandidates[0]?.id || "");
  const [loadingTemplate, setLoadingTemplate] = useState(false);
  const [matchType, setMatchType] = useState(saved?.matchType || "TEAM");
  const [name, setName] = useState(saved?.name || "");
  const [venue, setVenue] = useState(saved?.venue || "");
  const [oversLimit, setOversLimit] = useState(saved?.oversLimit || 6);
  const [matchDate, setMatchDate] = useState(() => saved?.matchDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10));
  const [illegalRule, setIllegalRule] = useState(saved?.illegalRule || "EVERY");
  const [lastManBatting, setLastManBatting] = useState(saved?.lastManBatting ?? true);
  const [tossWinner, setTossWinner] = useState(saved?.tossWinner ?? "TEAM_0");
  const [tossDecision, setTossDecision] = useState(saved?.tossDecision || "BAT");
  const [startLive, setStartLive] = useState(saved?.startLive ?? true);
  const [teamAName, setTeamAName] = useState(saved?.teamAName || "Team A");
  const [teamAShort, setTeamAShort] = useState(saved?.teamAShort || "TA");
  const [teamBName, setTeamBName] = useState(saved?.teamBName || "Team B");
  const [teamBShort, setTeamBShort] = useState(saved?.teamBShort || "TB");
  const [teamAIds, setTeamAIds] = useState(Array.isArray(saved?.teamAIds) ? saved.teamAIds : []);
  const [teamBIds, setTeamBIds] = useState(Array.isArray(saved?.teamBIds) ? saved.teamBIds : []);
  const [teamAGuests, setTeamAGuests] = useState(saved?.teamAGuests || 0);
  const [teamBGuests, setTeamBGuests] = useState(saved?.teamBGuests || 0);
  const [indivIds, setIndivIds] = useState(Array.isArray(saved?.indivIds) ? saved.indivIds : []);
  const [indivGuests, setIndivGuests] = useState(saved?.indivGuests || 0);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function loadTemplateFromMatch(matchId) {
    if (!matchId) return;
    setLoadingTemplate(true);
    setError("");
    try {
      const src = await apiFetch(`/api/matches/${matchId}`);
      const mType = src.matchType === "INDIVIDUAL" ? "INDIVIDUAL" : "TEAM";
      setMatchType(mType);
      setName(src.name || "");
      setVenue(src.venue || "");
      setOversLimit(src.oversLimit || 6);
      setMatchDate((/* @__PURE__ */ new Date()).toISOString().slice(0, 10));
      setIllegalRule(src.illegalRule || "EVERY");
      setLastManBatting(Boolean(src.lastManBatting));
      setTossDecision(src.tossDecision === "BOWL" ? "BOWL" : "BAT");
      setStartLive(true);
      if (mType === "TEAM") {
        const orderedTeams = [...src.teams || []].sort((a, b) => (a.battingOrder ?? 0) - (b.battingOrder ?? 0));
        const t0 = orderedTeams[0];
        const t1 = orderedTeams[1];
        setTeamAName(t0?.name || "Team A");
        setTeamAShort(t0?.shortName || "TA");
        setTeamBName(t1?.name || "Team B");
        setTeamBShort(t1?.shortName || "TB");
        const t0Squad = t0 ? (src.squads || []).filter((s) => s.teamId === t0.id) : [];
        const t1Squad = t1 ? (src.squads || []).filter((s) => s.teamId === t1.id) : [];
        const validIds = new Set(players.map((p) => p.id));
        setTeamAIds(t0Squad.filter((s) => !s.player?.isGuest && validIds.has(s.playerId)).map((s) => s.playerId));
        setTeamBIds(t1Squad.filter((s) => !s.player?.isGuest && validIds.has(s.playerId)).map((s) => s.playerId));
        setTeamAGuests(t0Squad.filter((s) => s.player?.isGuest).length);
        setTeamBGuests(t1Squad.filter((s) => s.player?.isGuest).length);
        if (src.tossWinnerId && t0 && src.tossWinnerId === t0.id) setTossWinner("TEAM_0");
        else if (src.tossWinnerId && t1 && src.tossWinnerId === t1.id) setTossWinner("TEAM_1");
        else setTossWinner("TEAM_0");
        setIndivIds([]);
        setIndivGuests(0);
      } else {
        const validIds = new Set(players.map((p) => p.id));
        const squad = src.squads || [];
        setIndivIds(squad.filter((s) => !s.player?.isGuest && validIds.has(s.playerId)).map((s) => s.playerId));
        setIndivGuests(squad.filter((s) => s.player?.isGuest).length);
        setTeamAIds([]);
        setTeamBIds([]);
        setTeamAGuests(0);
        setTeamBGuests(0);
      }
      if (onFlash) onFlash(`Loaded setup from "${src.name}"`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load match template");
    } finally {
      setLoadingTemplate(false);
    }
  }
  useEffect(() => {
    if (initialCloneMatchId) {
      setClonePickId(initialCloneMatchId);
      loadTemplateFromMatch(initialCloneMatchId);
      if (onClearClone) onClearClone();
    }
  }, [initialCloneMatchId]);
  useEffect(() => {
    saveNewMatchDraft({
      matchType,
      name,
      venue,
      oversLimit,
      matchDate,
      illegalRule,
      lastManBatting,
      tossWinner,
      tossDecision,
      startLive,
      teamAName,
      teamAShort,
      teamBName,
      teamBShort,
      teamAIds,
      teamBIds,
      teamAGuests,
      teamBGuests,
      indivIds,
      indivGuests
    });
  }, [
    matchType,
    name,
    venue,
    oversLimit,
    matchDate,
    illegalRule,
    lastManBatting,
    tossWinner,
    tossDecision,
    startLive,
    teamAName,
    teamAShort,
    teamBName,
    teamBShort,
    teamAIds,
    teamBIds,
    teamAGuests,
    teamBGuests,
    indivIds,
    indivGuests
  ]);
  function resetForm() {
    clearNewMatchDraft();
    setMatchType("TEAM");
    setName("");
    setVenue("");
    setOversLimit(6);
    setMatchDate((/* @__PURE__ */ new Date()).toISOString().slice(0, 10));
    setIllegalRule("EVERY");
    setLastManBatting(true);
    setTossWinner("TEAM_0");
    setTossDecision("BAT");
    setStartLive(true);
    setTeamAName("Team A");
    setTeamAShort("TA");
    setTeamBName("Team B");
    setTeamBShort("TB");
    setTeamAIds([]);
    setTeamBIds([]);
    setTeamAGuests(0);
    setTeamBGuests(0);
    setIndivIds([]);
    setIndivGuests(0);
  }
  function assignPlayer(id, target) {
    setTeamAIds((prev) => prev.filter((x) => x !== id));
    setTeamBIds((prev) => prev.filter((x) => x !== id));
    if (target === "A") setTeamAIds((prev) => [...prev, id]);
    if (target === "B") setTeamBIds((prev) => [...prev, id]);
  }
  function toggleIndiv(id) {
    setIndivIds((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  }
  async function submit(e) {
    e.preventDefault();
    const finalName = name.trim() || (matchType === "TEAM" ? `${teamAName.trim() || "Team A"} vs ${teamBName.trim() || "Team B"}` : "Gully Individual Match");
    setSaving(true);
    setError("");
    try {
      const body = matchType === "TEAM" ? {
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
      } : {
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
      const created = await apiFetch("/api/matches", {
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
  return <form className="detail-page" onSubmit={submit}>
      <div className="detail-topbar">
        <button type="button" className="text-btn" onClick={onCancel}>
          <ArrowLeft size={17} /> Back
        </button>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button type="button" className="text-btn-sm" onClick={resetForm}>
            Reset
          </button>
          <span className="eyebrow">NEW MATCH</span>
        </div>
      </div>

      {templateCandidates.length > 0 && <section className="section-card compact-card">
          <div className="row-between" style={{ marginBottom: 6 }}>
            <span className="eyebrow">QUICK FILL</span>
            <span className="muted-sm">Reuse teams, players & overs</span>
          </div>
          <div className="inline-add">
            <select
              className="form-input"
              value={clonePickId}
              onChange={(e) => setClonePickId(e.target.value)}
              aria-label="Select recent match to load"
            >
              {templateCandidates.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} · {m.matchType === "TEAM" ? "Team" : "Indiv"} · {m.oversLimit} ov ({formatShortDate(m.matchDate)})
                </option>
              ))}
            </select>
            <button
              type="button"
              className="pill-action"
              style={{ height: 42, padding: "0 14px" }}
              disabled={!clonePickId || loadingTemplate}
              onClick={() => loadTemplateFromMatch(clonePickId)}
            >
              {loadingTemplate ? "Loading\u2026" : "Load"}
            </button>
          </div>
        </section>}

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
          {matchType === "TEAM" ? "Split players into 2 teams with innings, toss, target, and optional Last Man Batting." : "Everyone plays free-for-all. Pick current batter & bowler manually each turn."}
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
            <label className="field-label" htmlFor="new-match-overs">Overs (1–100)</label>
            <OversComboBox id="new-match-overs" value={oversLimit} onChange={setOversLimit} />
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
            <strong>Option A: +1 run per Wide / No-Ball</strong>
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
          <button
    type="button"
    className={`rule-option ${illegalRule === "NO_RUN" ? "active" : ""}`}
    onClick={() => setIllegalRule("NO_RUN")}
  >
            <strong>Option C: No run for Wides</strong>
            <small>Re-bowl only — 0 extra runs awarded for wide/no-ball deliveries.</small>
          </button>
        </div>

        {matchType === "TEAM" && <label className="toggle-row">
            <span>
              <strong>Last Man Batting</strong>
              <small>Allow the final remaining batter to bat alone</small>
            </span>
            <input type="checkbox" checked={lastManBatting} onChange={(e) => setLastManBatting(e.target.checked)} />
          </label>}

        <label className="toggle-row">
          <span>
            <strong>Start Live Immediately</strong>
            <small>Show under Live Matches right away</small>
          </span>
          <input type="checkbox" checked={startLive} onChange={(e) => setStartLive(e.target.checked)} />
        </label>
      </section>

      {matchType === "TEAM" ? <>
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
                <select className="form-input" value={tossWinner} onChange={(e) => setTossWinner(e.target.value)}>
                  <option value="TEAM_0">{teamAName || "Team A"}</option>
                  <option value="TEAM_1">{teamBName || "Team B"}</option>
                  <option value="">Skip for now</option>
                </select>
              </div>
              <div>
                <label className="field-label">Elected To</label>
                <select className="form-input" value={tossDecision} onChange={(e) => setTossDecision(e.target.value)}>
                  <option value="BAT">Bat First</option>
                  <option value="BOWL">Bowl First</option>
                </select>
              </div>
            </div>
          </section>

          <section className="section-card">
            <div className="row-between">
              <h2>Assign Squads</h2>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span className="muted-sm">A: {teamAIds.length + teamAGuests} · B: {teamBIds.length + teamBGuests}</span>
                <button type="button" className="pill-action" onClick={() => setQuickAddOpen(true)}>
                  <UserPlus size={12} /> Add Player
                </button>
              </div>
            </div>
            <p className="empty-sm">Tap A or B to assign each player. Your form draft is auto-saved even if you switch tabs.</p>
            <div className="assign-list">
              {players.map((p) => {
    const inA = teamAIds.includes(p.id);
    const inB = teamBIds.includes(p.id);
    return <div key={p.id} className="assign-row">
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
                  </div>;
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
        </> : <section className="section-card">
          <div className="row-between">
            <h2>Select Players ({indivIds.length + indivGuests})</h2>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <button type="button" className="text-btn-sm" onClick={() => setIndivIds(indivIds.length === players.length ? [] : players.map((p) => p.id))}>
                {indivIds.length === players.length ? "Clear all" : "Select all"}
              </button>
              <button type="button" className="pill-action" onClick={() => setQuickAddOpen(true)}>
                <UserPlus size={12} /> Add Player
              </button>
            </div>
          </div>
          <div className="chip-picker">
            {players.map((p) => {
    const selected = indivIds.includes(p.id);
    return <button
      key={p.id}
      type="button"
      className={`pick-chip ${selected ? "selected" : ""}`}
      onClick={() => toggleIndiv(p.id)}
    >
                  {p.nickname}
                </button>;
  })}
          </div>
          <label className="field-label" style={{ marginTop: 12 }}>Unknown / Guest Players (Unknown 1, 2...)</label>
          <input className="form-input" type="number" min={0} max={15} value={indivGuests} onChange={(e) => setIndivGuests(Math.max(0, Number(e.target.value) || 0))} />
        </section>}

      {error && <p className="error-text" style={{ padding: "0 4px" }}>{error}</p>}

      <button className="primary-cta" type="submit" disabled={saving}>
        {saving ? "Creating match\u2026" : "Create Match & Open Scoring Pad"}
      </button>

      {quickAddOpen && <QuickAddPlayerModal
        organiserCode={organiserCode}
        onClose={() => setQuickAddOpen(false)}
        onCreated={() => {
          setQuickAddOpen(false);
          onPlayersChanged();
        }}
      />}
    </form>;
}

function QuickAddPlayerModal({ organiserCode, onClose, onCreated }) {
  const [fullName, setFullName] = useState("");
  const [nickname, setNickname] = useState("");
  const [role, setRole] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function submit(e) {
    e.preventDefault();
    e.stopPropagation();
    if (!fullName.trim()) {
      setError("Full name is required");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await apiFetch("/api/players", {
        method: "POST",
        organiserCode,
        body: JSON.stringify({
          fullName: fullName.trim(),
          nickname: nickname.trim() || fullName.trim(),
          role: role || null
        })
      });
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add player");
    } finally {
      setSaving(false);
    }
  }
  return <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <span className="eyebrow">QUICK ADD</span>
          <button type="button" className="clear-icon" onClick={onClose}><X size={16} /></button>
        </div>
        <h2>Add Player</h2>
        <p>Your match creation form is preserved automatically.</p>
        <label className="field-label">Full Name</label>
        <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="e.g. Kiran Kumar" autoFocus />
        <label className="field-label">Nickname</label>
        <input value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder="e.g. Kiran" />
        <label className="field-label">Role (optional)</label>
        <select value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="">No specific role</option>
          <option value="BATSMAN">Batsman</option>
          <option value="BOWLER">Bowler</option>
          <option value="ALL_ROUNDER">All-Rounder</option>
          <option value="WICKET_KEEPER">Wicket Keeper</option>
        </select>
        {error && <p className="error-text">{error}</p>}
        <button type="button" className="primary" onClick={submit} disabled={saving}>
          {saving ? "Adding\u2026" : "Add to Roster"}
        </button>
        <button type="button" className="secondary" onClick={onClose}>Cancel</button>
      </div>
    </div>;
}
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
}) {
  const [match, setMatch] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState("score");
  async function loadMatch() {
    try {
      const data = await apiFetch(`/api/matches/${matchId}`);
      setMatch(data);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    setLoading(true);
    loadMatch();
    socket.emit("match:join", matchId);
    const onUpdated = (payload) => {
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
  return <div className="detail-page">
      <div className="detail-topbar">
        <button type="button" className="text-btn" onClick={onBack}>
          <ArrowLeft size={17} /> Hub
        </button>
        <button type="button" className="pill-action" onClick={() => onOpenScorecard(match.id)}>
          <Eye size={14} /> Live Card
        </button>
      </div>

      {queueCount > 0 && <div className="sync-banner">
          <CloudOff size={15} />
          <span>{queueCount} queued offline</span>
          <button type="button" onClick={onSyncNow} disabled={!online || syncing}>
            <RefreshCw size={13} className={syncing ? "spin" : ""} /> Sync now
          </button>
        </div>}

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

      {mode === "score" && <ScoringPad
    match={match}
    organiserCode={organiserCode}
    online={online}
    onQueueCountChange={onQueueCountChange}
    onReload={loadMatch}
    onFlash={onFlash}
    onRefreshAll={onRefreshAll}
  />}
      {mode === "summary" && <SummaryOverrideTab
    match={match}
    allPlayers={players}
    organiserCode={organiserCode}
    onReload={loadMatch}
    onFlash={onFlash}
  />}
      {mode === "manage" && <MatchAdminTab
    match={match}
    allPlayers={players}
    organiserCode={organiserCode}
    onReload={loadMatch}
    onFlash={onFlash}
    onDeleted={() => {
      onRefreshAll();
      onBack();
    }}
  />}
    </div>;
}
function ScoringPad({
  match,
  organiserCode,
  online,
  onQueueCountChange,
  onReload,
  onFlash,
  onRefreshAll
}) {
  const sc = match.scorecard;
  const [selectedInnings, setSelectedInnings] = useState(sc.currentInnings || 1);
  useEffect(() => {
    setSelectedInnings((prev) => (sc.innings.some((i) => i.innings === prev) ? prev : sc.currentInnings || 1));
  }, [match.id, sc.currentInnings, sc.innings.length]);
  const inn = sc.innings.find((i) => i.innings === selectedInnings) || sc.innings.find((i) => i.innings === sc.currentInnings) || sc.innings[0];
  const [strikerId, setStrikerId] = useState("");
  const [nonStrikerId, setNonStrikerId] = useState("");
  const [bowlerId, setBowlerId] = useState("");
  const [sending, setSending] = useState(false);
  const [extraModal, setExtraModal] = useState(null);
  const [wicketModal, setWicketModal] = useState(false);
  const [fieldingModal, setFieldingModal] = useState(null);
  const [endModal, setEndModal] = useState(false);
  const [promptQueue, setPromptQueue] = useState([]);
  const [lastRotatedKey, setLastRotatedKey] = useState("");
  const battingSquad = useMemo(() => {
    if (match.matchType === "INDIVIDUAL") return match.squads;
    return inn.battingTeamId ? match.squads.filter((s) => s.teamId === inn.battingTeamId) : match.squads;
  }, [match, inn.battingTeamId]);
  const bowlingSquad = useMemo(() => {
    if (match.matchType === "INDIVIDUAL") return match.squads;
    return inn.bowlingTeamId ? match.squads.filter((s) => s.teamId === inn.bowlingTeamId) : match.squads;
  }, [match, inn.bowlingTeamId]);
  const battingIdsSet = useMemo(() => new Set(battingSquad.map((s) => s.playerId)), [battingSquad]);
  const bowlingIdsSet = useMemo(() => new Set(bowlingSquad.map((s) => s.playerId)), [bowlingSquad]);
  const allFielders = bowlingSquad.length > 0 ? bowlingSquad : match.squads;
  const dismissedIds = inn.dismissedIds || [];
  const battedIds = inn.battedIds || [];
  useEffect(() => {
    const validPrevStriker = strikerId && battingIdsSet.has(strikerId) && !dismissedIds.includes(strikerId) ? strikerId : "";
    const validPrevNonStriker = nonStrikerId && battingIdsSet.has(nonStrikerId) && !dismissedIds.includes(nonStrikerId) ? nonStrikerId : "";
    const engineStriker = inn.activeStrikerId && battingIdsSet.has(inn.activeStrikerId) && !dismissedIds.includes(inn.activeStrikerId) ? inn.activeStrikerId : "";
    const engineNonStriker = inn.activeNonStrikerId && battingIdsSet.has(inn.activeNonStrikerId) && !dismissedIds.includes(inn.activeNonStrikerId) ? inn.activeNonStrikerId : "";

    let resolvedStriker = engineStriker || validPrevStriker;
    let resolvedNonStriker = match.matchType === "TEAM" ? (engineNonStriker || validPrevNonStriker) : "";

    if (resolvedStriker && resolvedNonStriker && resolvedStriker === resolvedNonStriker) {
      resolvedNonStriker = "";
    }
    if (!resolvedStriker) {
      resolvedStriker = findNextAvailableBatter(
        battingSquad,
        dismissedIds,
        battedIds,
        resolvedNonStriker ? [resolvedNonStriker] : []
      );
    }
    if (match.matchType === "TEAM" && !resolvedNonStriker) {
      resolvedNonStriker = findNextAvailableBatter(
        battingSquad,
        dismissedIds,
        battedIds,
        resolvedStriker ? [resolvedStriker] : []
      );
    }

    if (resolvedStriker !== strikerId) setStrikerId(resolvedStriker);
    if (match.matchType === "TEAM" && resolvedNonStriker !== nonStrikerId) setNonStrikerId(resolvedNonStriker);

    const overKey = `${inn.innings}-${inn.currentOver.overNumber}`;
    if (inn.activeBowlerId && bowlingIdsSet.has(inn.activeBowlerId)) {
      if (bowlerId !== inn.activeBowlerId) setBowlerId(inn.activeBowlerId);
    } else if (inn.lastOverCompleted && inn.previousBowlerId && bowlingIdsSet.has(inn.previousBowlerId) && lastRotatedKey !== overKey) {
      const nextBowler = pickNextBowler(bowlingSquad, inn.previousBowlerId);
      setBowlerId(nextBowler);
      setLastRotatedKey(overKey);
    } else if (bowlerId && !bowlingIdsSet.has(bowlerId)) {
      setBowlerId(bowlingSquad[0]?.playerId || "");
    } else if (!bowlerId && bowlingSquad.length > 0 && !inn.lastOverCompleted) {
      setBowlerId(bowlingSquad[0].playerId);
    }
  }, [
    inn.innings,
    inn.battingTeamId,
    inn.bowlingTeamId,
    inn.activeStrikerId,
    inn.activeNonStrikerId,
    inn.activeBowlerId,
    inn.lastOverCompleted,
    inn.previousBowlerId,
    inn.currentOver.overNumber,
    dismissedIds.join(","),
    battingSquad.length,
    bowlingSquad.length
  ]);
  async function handleAutoEndInnings(updatedScorecard) {
    const updatedInn = updatedScorecard.innings.find((i) => i.innings === updatedScorecard.currentInnings) || updatedScorecard.innings[0];
    const updatedDismissed = updatedInn.dismissedIds || [];
    const remaining = battingSquad.filter((s) => !updatedDismissed.includes(s.playerId));
    if (battingSquad.length === 0) return false;
    const isInningsDone = match.matchType === "TEAM" ? match.lastManBatting ? remaining.length === 0 : remaining.length <= 1 : remaining.length === 0;
    if (!isInningsDone) return false;
    if (match.matchType === "TEAM" && updatedInn.innings === 1) {
      await apiFetch(`/api/matches/${match.id}/innings`, {
        method: "POST",
        organiserCode,
        body: JSON.stringify({ innings: 2 })
      });
      setStrikerId("");
      setNonStrikerId("");
      setBowlerId("");
      setLastRotatedKey("");
      onFlash(`All out! 1st innings ended \u2014 2nd innings started (Target ${updatedInn.runs + 1})`);
      onRefreshAll();
      return true;
    }
    await apiFetch(`/api/matches/${match.id}`, {
      method: "PATCH",
      organiserCode,
      body: JSON.stringify({
        status: "COMPLETED",
        result: updatedScorecard.suggestedResult || match.result || null
      })
    });
    onFlash("All out! Innings & match ended automatically");
    onRefreshAll();
    return true;
  }
  async function sendBall(body, label) {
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
      const res = await apiFetch(`/api/matches/${match.id}/balls`, {
        method: "POST",
        organiserCode,
        retry: false,
        timeoutMs: 12000,
        body: JSON.stringify(payload)
      });
      const updatedSc = res?.scorecard;
      const nextPrompts = [];
      let autoEnded = false;
      if (body.isWicket && updatedSc) {
        autoEnded = await handleAutoEndInnings(updatedSc);
      }
      if (!autoEnded && updatedSc) {
        const updatedInn = updatedSc.innings.find((i) => i.innings === updatedSc.currentInnings) || updatedSc.innings[0];
        const upDismissed = updatedInn.dismissedIds || [];
        const upBatted = updatedInn.battedIds || [];
        const sameInnings = updatedInn.innings === inn.innings;
        let wicketFlash = "";
        if (sameInnings && body.isWicket) {
          const outId = body.dismissedBatterId || strikerId;
          const isNonStrikerOut = match.matchType === "TEAM" && outId === nonStrikerId;
          const otherEndId = match.matchType === "TEAM" ? (isNonStrikerOut ? strikerId : nonStrikerId) : "";
          const nextId = findNextAvailableBatter(
            battingSquad,
            upDismissed,
            upBatted,
            otherEndId && !upDismissed.includes(otherEndId) ? [otherEndId] : []
          );
          if (isNonStrikerOut) setNonStrikerId(nextId);
          else setStrikerId(nextId);
          const dismissedName = battingSquad.find((s) => s.playerId === outId)?.player.nickname || "Batter";
          if (nextId) {
            nextPrompts.push({
              type: "NEXT_BATTER",
              slot: isNonStrikerOut ? "nonStriker" : "striker",
              dismissedName,
              outId,
              suggestedId: nextId,
              otherEndId: otherEndId && !upDismissed.includes(otherEndId) ? otherEndId : "",
              dismissedIds: upDismissed,
              battedIds: upBatted
            });
            const nextName = battingSquad.find((s) => s.playerId === nextId)?.player.nickname;
            wicketFlash = nextName ? `Wicket! Next batter: ${nextName}` : `Recorded: ${label}`;
          } else {
            wicketFlash = `Recorded: ${label}`;
          }
        }
        const overJustCompleted =
          sameInnings &&
          updatedInn.lastOverCompleted &&
          !updatedInn.isOversComplete &&
          !updatedInn.isAllOut &&
          updatedInn.currentOver.overNumber > inn.currentOver.overNumber;
        if (overJustCompleted) {
          const prevBowlerId = updatedInn.previousBowlerId || bowlerId;
          const prevBowlerName = bowlingSquad.find((s) => s.playerId === prevBowlerId)?.player.nickname || "Previous bowler";
          const suggestedBowlerId = pickNextBowler(bowlingSquad, prevBowlerId);
          const overKey = `${updatedInn.innings}-${updatedInn.currentOver.overNumber}`;
          setBowlerId(suggestedBowlerId);
          setLastRotatedKey(overKey);
          nextPrompts.push({
            type: "NEXT_BOWLER",
            overNumber: updatedInn.currentOver.overNumber - 1,
            previousBowlerId: prevBowlerId,
            previousBowlerName,
            suggestedId: suggestedBowlerId,
            bowlingStats: updatedInn.bowling || []
          });
        }
        if (nextPrompts.length > 0) {
          const total = nextPrompts.length;
          setPromptQueue(nextPrompts.map((p, idx) => ({ ...p, stepIndex: idx + 1, totalSteps: total })));
          if (nextPrompts.length === 2) {
            onFlash("Wicket & over complete! Choose next batter, then next bowler.");
          } else if (nextPrompts[0].type === "NEXT_BATTER") {
            onFlash(wicketFlash || "Wicket! Choose next batsman");
          } else {
            onFlash(`Over ${nextPrompts[0].overNumber} complete! Choose next bowler`);
          }
        } else {
          onFlash(wicketFlash || `Recorded: ${label}`);
        }
      } else if (!autoEnded) {
        onFlash(`Recorded: ${label}`);
      }
      onReload();
    } catch (err) {
      const shouldQueue = !online || isWakeableError(err);
      if (shouldQueue) {
        const q = await enqueueBall(match.id, payload);
        onQueueCountChange(q.length);
        onFlash(online ? `Server waking \u2014 queued ${label}` : `Offline \u2014 queued ${label}`);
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
      setPromptQueue([]);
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
      setLastRotatedKey("");
      setPromptQueue([]);
      setSelectedInnings(2);
      onFlash(`2nd Innings started! Target: ${inn.runs + 1}`);
      onReload();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : "Failed to switch innings");
    }
  }
  const strikerStats = inn.batting.find((b) => b.playerId === strikerId);
  const nonStrikerStats = inn.batting.find((b) => b.playerId === nonStrikerId);
  const bowlerStats = inn.bowling.find((b) => b.playerId === bowlerId);
  return <>
      {sc.innings.length > 1 && <div className="tabs" style={{ marginTop: 0, marginBottom: 8 }}>
          {sc.innings.map((item) => <button
            key={item.innings}
            type="button"
            className={inn.innings === item.innings ? "active" : ""}
            onClick={() => {
              setSelectedInnings(item.innings);
              setStrikerId("");
              setNonStrikerId("");
              setBowlerId("");
              setLastRotatedKey("");
            }}
          >
            Inns {item.innings}: {item.battingTeamShort} ({item.runs}/{item.wickets})
          </button>)}
        </div>}

      <section className="scoreboard compact-sb">
        <div className="scoreboard-meta">
          <span className={`status-badge status-${match.status.toLowerCase()}`}>{match.status}</span>
          <span className="meta-chip">{inn.battingTeamName} · Inns {inn.innings}</span>
        </div>
        <div className="score-main">
          <div>
            <strong className="tabular">{inn.runs}/{inn.wickets}</strong>
            <small>
              {sc.target !== null && inn.innings === 2 ? `Target ${sc.target} \xB7 Need ${sc.runsNeeded ?? 0} off ${sc.ballsRemaining ?? 0}b` : `${match.oversLimit} overs match`}
            </small>
          </div>
          <div className="overs tabular">
            <strong>{inn.overs}</strong>
            <small>CRR {inn.runRate.toFixed(2)}</small>
          </div>
        </div>
      </section>

      {
    /* Active Batter / Bowler Selectors */
  }
      <section className="section-card compact-card">
        <div className="selector-grid">
          <div>
            <label className="field-label-xs">
              {match.matchType === "TEAM" ? `Striker (${inn.battingTeamShort}) *` : "Current Batter"}
              {strikerStats ? ` \xB7 ${strikerStats.runs}(${strikerStats.balls})` : ""}
            </label>
            <select className="form-input-sm" value={strikerId} onChange={(e) => setStrikerId(e.target.value)}>
              <option value="">Select batter…</option>
              {battingSquad.map((s) => {
                const isOut = dismissedIds.includes(s.playerId);
                const isNonStriker = match.matchType === "TEAM" && Boolean(nonStrikerId) && s.playerId === nonStrikerId;
                const isDisabled = isOut || isNonStriker;
                const tag = isOut ? " (Out)" : isNonStriker ? " (Non-Striker)" : "";
                return <option key={s.playerId} value={s.playerId} disabled={isDisabled} className={isDisabled ? "option-out" : ""}>
                  {s.player.nickname}{tag}
                </option>;
              })}
            </select>
          </div>

          {match.matchType === "TEAM" && <div>
              <label className="field-label-xs">
                Non-Striker ({inn.battingTeamShort})
                {nonStrikerStats ? ` \xB7 ${nonStrikerStats.runs}(${nonStrikerStats.balls})` : ""}
              </label>
              <select className="form-input-sm" value={nonStrikerId} onChange={(e) => setNonStrikerId(e.target.value)}>
                <option value="">Select…</option>
                {battingSquad.map((s) => {
                  const isOut = dismissedIds.includes(s.playerId);
                  const isStriker = Boolean(strikerId) && s.playerId === strikerId;
                  const isDisabled = isOut || isStriker;
                  const tag = isOut ? " (Out)" : isStriker ? " (Striker)" : "";
                  return <option key={s.playerId} value={s.playerId} disabled={isDisabled} className={isDisabled ? "option-out" : ""}>
                    {s.player.nickname}{tag}
                  </option>;
                })}
              </select>
            </div>}

          <div>
            <label className="field-label-xs">
              {match.matchType === "TEAM" ? `Bowler (${inn.bowlingTeamShort})` : "Bowler"}
              {bowlerStats ? ` \xB7 ${bowlerStats.wickets}/${bowlerStats.runsConceded} (${bowlerStats.overs})` : ""}
            </label>
            <select className="form-input-sm" value={bowlerId} onChange={(e) => setBowlerId(e.target.value)}>
              <option value="">Select bowler…</option>
              {bowlingSquad.map((s) => <option key={s.playerId} value={s.playerId}>{s.player.nickname}</option>)}
            </select>
          </div>
        </div>
      </section>

      {
    /* Current Over Strip */
  }
      <section className="section-card compact-card">
        <div className="row-between">
          <span className="eyebrow">OVER {inn.currentOver.overNumber} ({inn.currentOver.legalBallsInOver}/6)</span>
          <span className={`mini-badge ${inn.currentOver.nextIllegalGivesRun ? "badge-warn" : ""}`}>
            {sc.illegalRule === "NO_RUN"
              ? "WD/NB: 0 run (re-bowl)"
              : sc.illegalRule === "AFTER_THIRD"
                ? `WD/NB: ${inn.currentOver.illegalBallsInOver}/3 \xB7 Next +${inn.currentOver.nextIllegalGivesRun ? 1 : 0}`
                : "WD/NB: +1 every"}
          </span>
        </div>
        <div className="ball-strip">
          {inn.currentOver.balls.length === 0 ? <span className="empty-sm">New over — tap a button below to record ball 1.</span> : inn.currentOver.balls.map((b) => <span key={b.id} className={`ball-chip ${ballChipClass(b)}`}>
                {b.label}
              </span>)}
        </div>
      </section>

      {
    /* Thumb-Friendly Scoring Buttons */
  }
      <section className="section-card">
        <div className="run-grid">
          {[0, 1, 2, 3, 4, 6].map((r) => <button
    key={r}
    type="button"
    disabled={sending || match.status === "CANCELLED"}
    className={`run-btn ${r === 4 ? "btn-four" : r === 6 ? "btn-six" : ""}`}
    onClick={() => sendBall({ runsBatter: r, isWide: false, isNoBall: false, isWicket: false }, String(r))}
  >
              <b>{r}</b>
              <small>{r === 0 ? "Dot" : r === 4 ? "Four" : r === 6 ? "Six" : r === 1 ? "Single" : r === 2 ? "Two" : "Three"}</small>
            </button>)}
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

        <div className="pad-field-row">
          <button
            type="button"
            className="field-evt-btn btn-drop"
            disabled={sending || match.status === "CANCELLED"}
            onClick={() => setFieldingModal("CATCH_DROP")}
          >
            Catch Drop
          </button>
          <button
            type="button"
            className="field-evt-btn btn-misfield"
            disabled={sending || match.status === "CANCELLED"}
            onClick={() => setFieldingModal("MISFIELD")}
          >
            Misfield
          </button>
        </div>

        <div className="pad-util-row">
          <button type="button" className="util-btn" onClick={undoLast} disabled={sending}>
            <Undo2 size={16} /> UNDO
          </button>
          {match.matchType === "TEAM" && <button type="button" className="util-btn" onClick={swapStrike}>
              <ArrowLeftRight size={16} /> SWAP STRIKE
            </button>}
        </div>
      </section>

      {
    /* Innings / End Match Controls */
  }
      <div className="pad-footer-btns">
        {match.matchType === "TEAM" && inn.innings === 1 && <button type="button" className="secondary-btn" onClick={startSecondInnings}>
            Start 2nd Innings (Target {inn.runs + 1})
          </button>}
        <button type="button" className="primary-sm" onClick={() => setEndModal(true)}>
          Complete Match / Set Result
        </button>
      </div>

      {
    /* Wide / No-Ball Extra Sheet */
  }
      {extraModal && <div className="modal-backdrop" onClick={() => setExtraModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="row-between">
              <span className="eyebrow">ILLEGAL DELIVERY</span>
              <button type="button" className="clear-icon" onClick={() => setExtraModal(null)}><X size={16} /></button>
            </div>
            <h2>{extraModal === "WIDE" ? "Wide Ball (WD)" : "No Ball (NB)"}</h2>
            <p>
              {sc.illegalRule === "NO_RUN"
                ? "No run rule active — awards 0 extra runs and must be re-bowled."
                : sc.illegalRule === "AFTER_THIRD"
                  ? `Illegal balls this over: ${inn.currentOver.illegalBallsInOver}. This delivery awards +${inn.currentOver.nextIllegalGivesRun ? 1 : 0} penalty run and must be re-bowled.`
                  : "Awards +1 penalty run and must be re-bowled."}
            </p>
            <div className="run-grid">
              {[0, 1, 2, 3, 4, 6].map((extraBat) => <button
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
                  <b>{extraBat === 0 ? extraModal === "WIDE" ? "WD" : "NB" : `+${extraBat}`}</b>
                  <small>{extraBat === 0 ? "Only" : extraModal === "NO_BALL" ? "Off bat" : "Extras"}</small>
                </button>)}
            </div>
          </div>
        </div>}

      {
    /* Wicket Modal (NO LBW) */
  }
      {wicketModal && <WicketModal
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
  />}

      {fieldingModal && <FieldingEventModal
    eventType={fieldingModal}
    fieldingSquad={allFielders}
    onClose={() => setFieldingModal(null)}
    onSubmit={(payload, label) => {
      sendBall(payload, label);
      setFieldingModal(null);
    }}
  />}

      {
    /* End Match Modal */
  }
      {endModal && <EndMatchModal
    match={match}
    organiserCode={organiserCode}
    onClose={() => setEndModal(false)}
    onDone={() => {
      setEndModal(false);
      onReload();
      onRefreshAll();
      onFlash("Match marked COMPLETED");
    }}
  />}

      {promptQueue.length > 0 && promptQueue[0].type === "NEXT_BATTER" && <NextBatterModal
    prompt={promptQueue[0]}
    totalSteps={promptQueue[0].totalSteps || 1}
    battingSquad={battingSquad}
    teamShort={inn.battingTeamShort}
    onSelect={(playerId) => {
      if (promptQueue[0].slot === "nonStriker") setNonStrikerId(playerId);
      else setStrikerId(playerId);
      const pickedName = battingSquad.find((s) => s.playerId === playerId)?.player.nickname;
      if (pickedName) onFlash(`New batter: ${pickedName}`);
      setPromptQueue((q) => q.slice(1));
    }}
    onSkip={() => setPromptQueue((q) => q.slice(1))}
  />}

      {promptQueue.length > 0 && promptQueue[0].type === "NEXT_BOWLER" && <NextBowlerModal
    prompt={promptQueue[0]}
    totalSteps={promptQueue[0].totalSteps || 1}
    bowlingSquad={bowlingSquad}
    teamShort={inn.bowlingTeamShort}
    onSelect={(playerId) => {
      setBowlerId(playerId);
      const pickedName = bowlingSquad.find((s) => s.playerId === playerId)?.player.nickname;
      if (pickedName) onFlash(`Next bowler: ${pickedName}`);
      setPromptQueue((q) => q.slice(1));
    }}
    onSkip={() => setPromptQueue((q) => q.slice(1))}
  />}
    </>;
}

function NextBatterModal({ prompt, totalSteps, battingSquad, teamShort, onSelect, onSkip }) {
  const [selectedId, setSelectedId] = useState(prompt.suggestedId || "");
  useEffect(() => {
    setSelectedId(prompt.suggestedId || "");
  }, [prompt.suggestedId, prompt.outId]);
  const dismissedSet = new Set(prompt.dismissedIds || []);
  const battedSet = new Set(prompt.battedIds || []);
  const ordered = [...battingSquad].sort((a, b) => {
    const aOut = dismissedSet.has(a.playerId) ? 2 : a.playerId === prompt.otherEndId ? 1 : battedSet.has(a.playerId) ? 0.5 : 0;
    const bOut = dismissedSet.has(b.playerId) ? 2 : b.playerId === prompt.otherEndId ? 1 : battedSet.has(b.playerId) ? 0.5 : 0;
    return aOut - bOut;
  });
  return <div className="modal-backdrop">
      <div className="modal modal-scroll" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <span className="eyebrow">NEXT BATSMAN · {teamShort}</span>
          {totalSteps > 1 && <span className="step-pill">1 of {totalSteps}</span>}
        </div>
        <h2>Choose Next Batter</h2>
        <p>
          <strong>{prompt.dismissedName}</strong> is out. Tap the incoming {prompt.slot === "nonStriker" ? "non-striker" : "batter"}
          {totalSteps > 1 ? " — you'll pick the next bowler right after." : "."}
        </p>

        <div className="picker-list">
          {ordered.map((s) => {
            const isOut = dismissedSet.has(s.playerId);
            const isOtherEnd = Boolean(prompt.otherEndId) && s.playerId === prompt.otherEndId;
            const disabled = isOut || isOtherEnd;
            const isSuggested = s.playerId === prompt.suggestedId;
            const isActive = s.playerId === selectedId;
            const statusTag = isOut ? "Out" : isOtherEnd ? "At crease" : battedSet.has(s.playerId) ? "Batted" : "Yet to bat";
            return <button
              key={s.playerId}
              type="button"
              disabled={disabled}
              className={`picker-row ${isActive && !disabled ? "active" : ""} ${isSuggested && !disabled ? "suggested" : ""} ${disabled ? "is-disabled" : ""}`}
              onClick={() => onSelect(s.playerId)}
            >
              <span>
                <strong>{s.player.nickname}</strong>
                {s.player.isGuest && <em className="guest-tag">Guest</em>}
              </span>
              <small>{statusTag}</small>
            </button>;
          })}
        </div>

        <button type="button" className="secondary" onClick={onSkip}>
          {totalSteps > 1 ? "Keep Suggested & Pick Bowler" : "Keep Suggested Batter"}
        </button>
      </div>
    </div>;
}

function NextBowlerModal({ prompt, totalSteps, bowlingSquad, teamShort, onSelect, onSkip }) {
  const [selectedId, setSelectedId] = useState(prompt.suggestedId || "");
  useEffect(() => {
    setSelectedId(prompt.suggestedId || "");
  }, [prompt.suggestedId, prompt.overNumber]);
  const statsMap = new Map((prompt.bowlingStats || []).map((b) => [b.playerId, b]));
  const ordered = [...bowlingSquad].sort((a, b) => {
    const aPrev = a.playerId === prompt.previousBowlerId ? 1 : 0;
    const bPrev = b.playerId === prompt.previousBowlerId ? 1 : 0;
    return aPrev - bPrev;
  });
  return <div className="modal-backdrop">
      <div className="modal modal-scroll" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <span className="eyebrow">OVER {prompt.overNumber} COMPLETE · {teamShort}</span>
          {totalSteps > 1 && <span className="step-pill">2 of 2</span>}
        </div>
        <h2>Choose Next Bowler</h2>
        <p>
          Over {prompt.overNumber} by <strong>{prompt.previousBowlerName}</strong> is finished. Tap who bowls Over {prompt.overNumber + 1}.
        </p>

        <div className="picker-list">
          {ordered.map((s) => {
            const st = statsMap.get(s.playerId);
            const isPrev = s.playerId === prompt.previousBowlerId;
            const isSuggested = s.playerId === prompt.suggestedId;
            const isActive = s.playerId === selectedId;
            const figs = st ? `${st.wickets}/${st.runsConceded} (${st.overs})` : "0/0 (0.0)";
            return <button
              key={s.playerId}
              type="button"
              className={`picker-row ${isActive ? "active" : ""} ${isSuggested && !isPrev ? "suggested" : ""}`}
              onClick={() => onSelect(s.playerId)}
            >
              <span>
                <strong>{s.player.nickname}</strong>
                {s.player.isGuest && <em className="guest-tag">Guest</em>}
                {isPrev && <em className="ov-tag">Prev over</em>}
              </span>
              <small className="tabular">{figs}</small>
            </button>;
          })}
        </div>

        <button type="button" className="secondary" onClick={onSkip}>
          Keep Suggested Bowler
        </button>
      </div>
    </div>;
}
function WicketModal({
  battingSquad,
  fieldingSquad,
  defaultBatterId,
  nonStrikerId,
  isTeam,
  onClose,
  onSubmit
}) {
  const [dismissalType, setDismissalType] = useState("BOWLED");
  const [fielderId, setFielderId] = useState("");
  const [dismissedBatterId, setDismissedBatterId] = useState(defaultBatterId);
  const [runsOnBall, setRunsOnBall] = useState(0);
  const [error, setError] = useState("");
  const selectedOpt = DISMISSAL_OPTIONS.find((d) => d.value === dismissalType);
  function confirm2() {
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
  return <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-scroll" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <span className="eyebrow">WICKET (NO LBW)</span>
          <button type="button" className="clear-icon" onClick={onClose}><X size={16} /></button>
        </div>
        <h2>How Out?</h2>

        <div className="chip-picker" style={{ marginTop: 10 }}>
          {DISMISSAL_OPTIONS.map((opt) => <button
    key={opt.value}
    type="button"
    className={`pick-chip ${dismissalType === opt.value ? "selected-danger" : ""}`}
    onClick={() => {
      setDismissalType(opt.value);
      setError("");
    }}
  >
              {opt.label}
            </button>)}
        </div>

        {selectedOpt.needsFielder && <>
            <label className="field-label">Select Fielder (for {selectedOpt.label} stat) *</label>
            <select value={fielderId} onChange={(e) => {
    setFielderId(e.target.value);
    setError("");
  }}>
              <option value="">Choose fielder…</option>
              {fieldingSquad.map((s) => <option key={s.playerId} value={s.playerId}>
                  {s.player.nickname}{s.player.isGuest ? " (Guest)" : ""}
                </option>)}
            </select>
          </>}

        {dismissalType === "RUN_OUT" && isTeam && <>
            <label className="field-label">Who Got Run Out?</label>
            <select value={dismissedBatterId} onChange={(e) => setDismissedBatterId(e.target.value)}>
              {defaultBatterId && <option value={defaultBatterId}>
                  Striker — {battingSquad.find((s) => s.playerId === defaultBatterId)?.player.nickname || "Batter"}
                </option>}
              {nonStrikerId && <option value={nonStrikerId}>
                  Non-Striker — {battingSquad.find((s) => s.playerId === nonStrikerId)?.player.nickname || "Non-Striker"}
                </option>}
            </select>
            <label className="field-label">Completed Runs Before Run Out</label>
            <select value={runsOnBall} onChange={(e) => setRunsOnBall(Number(e.target.value))}>
              <option value={0}>0</option>
              <option value={1}>1</option>
              <option value={2}>2</option>
              <option value={3}>3</option>
            </select>
          </>}

        {error && <p className="error-text">{error}</p>}

        <button type="button" className="primary danger-bg" onClick={confirm2}>
          Confirm Wicket
        </button>
        <button type="button" className="secondary" onClick={onClose}>Cancel</button>
      </div>
    </div>;
}
function FieldingEventModal({
  eventType,
  fieldingSquad,
  onClose,
  onSubmit
}) {
  const [fielderId, setFielderId] = useState("");
  const [runsBatter, setRunsBatter] = useState(0);
  const [legalBall, setLegalBall] = useState(true);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const isDrop = eventType === "CATCH_DROP";
  function confirmFieldEvent() {
    if (!fielderId) {
      setError(`Please select the fielder for ${isDrop ? "Catch Drop" : "Misfield"}`);
      return;
    }
    const tag = isDrop ? "DRP" : "MIS";
    onSubmit(
      {
        fieldingEvent: eventType,
        fielderId,
        runsBatter,
        legalBall,
        isWide: false,
        isNoBall: false,
        isWicket: false,
        note: note.trim() || null
      },
      runsBatter > 0 ? `${runsBatter}+${tag}` : tag
    );
  }
  return <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-scroll" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <span className="eyebrow">FIELDING TRACKING</span>
          <button type="button" className="clear-icon" onClick={onClose}><X size={16} /></button>
        </div>
        <h2>{isDrop ? "Catch Drop" : "Misfield"}</h2>
        <p>Logs directly to match commentary and the fielder's stats.</p>

        <div className="tabs" style={{ marginBottom: 4 }}>
          {FIELDING_EVENT_OPTIONS.map((opt) => (
            <button key={opt.value} type="button" className={eventType === opt.value ? "active" : ""} disabled>
              {opt.label}
            </button>
          ))}
        </div>

        <label className="field-label">Select Fielder *</label>
        <select value={fielderId} onChange={(e) => { setFielderId(e.target.value); setError(""); }}>
          <option value="">Choose fielder…</option>
          {fieldingSquad.map((s) => <option key={s.playerId} value={s.playerId}>
              {s.player.nickname}{s.player.isGuest ? " (Guest)" : ""}
            </option>)}
        </select>

        <label className="field-label">Runs on this ball</label>
        <div className="chip-picker">
          {[0, 1, 2, 3, 4, 6].map((r) => (
            <button
              key={r}
              type="button"
              className={`pick-chip ${runsBatter === r ? "selected" : ""}`}
              onClick={() => setRunsBatter(r)}
            >
              {r}
            </button>
          ))}
        </div>

        <label className="toggle-row">
          <span>
            <strong>Count as legal delivery</strong>
            <small>Uncheck to log without advancing the over count</small>
          </span>
          <input type="checkbox" checked={legalBall} onChange={(e) => setLegalBall(e.target.checked)} />
        </label>

        <label className="field-label">Commentary note (optional)</label>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Easy chance at long-on" />

        {error && <p className="error-text">{error}</p>}
        <button type="button" className="primary" onClick={confirmFieldEvent}>
          Log {isDrop ? "Catch Drop" : "Misfield"}
        </button>
        <button type="button" className="secondary" onClick={onClose}>Cancel</button>
      </div>
    </div>;
}
function EndMatchModal({
  match,
  organiserCode,
  onClose,
  onDone
}) {
  const [result, setResult] = useState(match.result || match.scorecard.suggestedResult || "");
  const [saving, setSaving] = useState(false);
  async function submit(e) {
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
  return <div className="modal-backdrop" onClick={onClose}>
      <form className="modal" onSubmit={submit} onClick={(e) => e.stopPropagation()}>
        <span className="eyebrow">FINISH MATCH</span>
        <h2>Complete Match</h2>
        <p>Completed matches count toward career statistics and leaderboards.</p>
        <label className="field-label">Match Result Summary</label>
        <input value={result} onChange={(e) => setResult(e.target.value)} placeholder="e.g. Team A won by 12 runs" />
        <button className="primary" type="submit" disabled={saving}>
          {saving ? "Saving\u2026" : "Mark Completed"}
        </button>
        <button className="secondary" type="button" onClick={onClose}>Cancel</button>
      </form>
    </div>;
}
function SummaryOverrideTab({
  match,
  allPlayers,
  organiserCode,
  onReload,
  onFlash
}) {
  const playerOptions = useMemo(() => {
    const map = /* @__PURE__ */ new Map();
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
  const [misfields, setMisfields] = useState("");
  const [catchDrops, setCatchDrops] = useState("");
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
    setMisfields(ov?.misfields != null ? String(ov.misfields) : "");
    setCatchDrops(ov?.catchDrops != null ? String(ov.catchDrops) : "");
  }, [playerId, match.overrides]);
  async function save(e) {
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
          stumpings: stumpings === "" ? null : Number(stumpings),
          misfields: misfields === "" ? null : Number(misfields),
          catchDrops: catchDrops === "" ? null : Number(catchDrops)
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
      onFlash("Cleared override \u2014 using ball events");
      onReload();
    } finally {
      setSaving(false);
    }
  }
  return <form className="section-card" onSubmit={save}>
      <h2>Quick Summary Update</h2>
      <p className="empty-sm">
        Directly enter or override a player's match totals (leave blank to keep ball-by-ball values). Overs supports decimals like <code>2.3</code>.
      </p>

      <label className="field-label">Select Player</label>
      <select className="form-input" value={playerId} onChange={(e) => setPlayerId(e.target.value)}>
        {playerOptions.map((p) => {
    const hasOv = match.overrides.some((o) => o.playerId === p.id);
    return <option key={p.id} value={p.id}>
              {p.nickname} ({p.fullName}){hasOv ? " \u2605 Edited" : ""}
            </option>;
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
      <div className="form-row-2" style={{ marginTop: 8 }}>
        <div><label className="field-label-xs">Catch Drops</label><input className="form-input" type="number" min={0} value={catchDrops} onChange={(e) => setCatchDrops(e.target.value)} /></div>
        <div><label className="field-label-xs">Misfields</label><input className="form-input" type="number" min={0} value={misfields} onChange={(e) => setMisfields(e.target.value)} /></div>
      </div>

      <button className="primary-cta" type="submit" disabled={saving} style={{ marginTop: 14 }}>
        {saving ? "Saving\u2026" : "Save Summary Override"}
      </button>
      {existingOverride && <button className="danger-outline" type="button" onClick={clearOverride} disabled={saving}>
          Clear Override (Revert to Ball Events)
        </button>}
    </form>;
}
function MatchAdminTab({
  match,
  allPlayers,
  organiserCode,
  onReload,
  onFlash,
  onDeleted
}) {
  const [name, setName] = useState(match.name);
  const [venue, setVenue] = useState(match.venue || "");
  const [oversLimit, setOversLimit] = useState(match.oversLimit);
  const [matchDate, setMatchDate] = useState(new Date(match.matchDate).toISOString().slice(0, 10));
  const [illegalRule, setIllegalRule] = useState(match.illegalRule);
  const [lastManBatting, setLastManBatting] = useState(match.lastManBatting);
  const [status, setStatus] = useState(match.status);
  const [result, setResult] = useState(match.result || "");
  const [addPlayerId, setAddPlayerId] = useState("");
  const [addTeamId, setAddTeamId] = useState(match.teams[0]?.id || "");
  const [guestLabel, setGuestLabel] = useState("");
  const [teamDrafts, setTeamDrafts] = useState(() =>
    (match.teams || []).map((t) => ({ id: t.id, name: t.name, shortName: t.shortName }))
  );
  const [savingTeams, setSavingTeams] = useState(false);
  useEffect(() => {
    setTeamDrafts((match.teams || []).map((t) => ({ id: t.id, name: t.name, shortName: t.shortName })));
  }, [match.id, match.teams.map((t) => `${t.id}:${t.name}:${t.shortName}`).join("|")]);
  async function saveTeams(e) {
    e.preventDefault();
    if (teamDrafts.some((t) => !t.name.trim())) {
      onFlash("Team names cannot be empty");
      return;
    }
    setSavingTeams(true);
    try {
      await apiFetch(`/api/matches/${match.id}/teams`, {
        method: "PUT",
        organiserCode,
        body: JSON.stringify({
          teams: teamDrafts.map((t) => ({
            id: t.id,
            name: t.name.trim(),
            shortName: t.shortName.trim()
          }))
        })
      });
      onFlash("Team names updated everywhere!");
      onReload();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : "Failed to update team names");
    } finally {
      setSavingTeams(false);
    }
  }
  async function saveDetails(e) {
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
        label: guestLabel.trim() || void 0,
        teamId: match.matchType === "TEAM" ? addTeamId || null : null
      })
    });
    setGuestLabel("");
    onFlash("Unknown guest added");
    onReload();
  }
  async function removeSquad(playerId) {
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
  return <>
      <form className="section-card" onSubmit={saveDetails}>
        <h2>Edit Match Details</h2>
        <label className="field-label">Match Name</label>
        <input className="form-input" value={name} onChange={(e) => setName(e.target.value)} />

        <div className="form-row-2">
          <div><label className="field-label" htmlFor="edit-match-overs">Overs (1–100)</label><OversComboBox id="edit-match-overs" value={oversLimit} onChange={setOversLimit} /></div>
          <div><label className="field-label">Date</label><input className="form-input" type="date" value={matchDate} onChange={(e) => setMatchDate(e.target.value)} /></div>
        </div>

        <label className="field-label">Venue</label>
        <input className="form-input" value={venue} onChange={(e) => setVenue(e.target.value)} />

        <div className="form-row-2">
          <div>
            <label className="field-label">Status</label>
            <select className="form-input" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="SCHEDULED">SCHEDULED</option>
              <option value="LIVE">LIVE</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
          </div>
          <div>
            <label className="field-label">WD/NB Rule</label>
            <select className="form-input" value={illegalRule} onChange={(e) => setIllegalRule(e.target.value)}>
              <option value="EVERY">+1 per WD/NB</option>
              <option value="AFTER_THIRD">+1 after 3rd in over</option>
              <option value="NO_RUN">No run for Wides (re-bowl only)</option>
            </select>
          </div>
        </div>

        {match.matchType === "TEAM" && <label className="toggle-row">
            <span><strong>Last Man Batting</strong></span>
            <input type="checkbox" checked={lastManBatting} onChange={(e) => setLastManBatting(e.target.checked)} />
          </label>}

        <label className="field-label">Result Text</label>
        <input className="form-input" value={result} onChange={(e) => setResult(e.target.value)} placeholder="e.g. Team A won by 2 wickets" />

        <button className="primary-cta" type="submit" style={{ marginTop: 12 }}>Save Match Details</button>
      </form>

      {match.matchType === "TEAM" && teamDrafts.length > 0 && <form className="section-card" onSubmit={saveTeams}>
          <h2>Edit Team Names</h2>
          <p className="empty-sm">Changes update live on the scoreboard, match history, results, and squad lists.</p>
          {teamDrafts.map((team, idx) => <div key={team.id} className="form-row-2" style={{ marginTop: 6 }}>
              <div>
                <label className="field-label-xs">Team {idx + 1} Name</label>
                <input
                  className="form-input"
                  value={team.name}
                  onChange={(e) => {
                    const val = e.target.value;
                    setTeamDrafts((prev) => prev.map((t, i) => i === idx ? { ...t, name: val } : t));
                  }}
                />
              </div>
              <div>
                <label className="field-label-xs">Short (max 4)</label>
                <input
                  className="form-input"
                  maxLength={4}
                  value={team.shortName}
                  onChange={(e) => {
                    const val = e.target.value.toUpperCase();
                    setTeamDrafts((prev) => prev.map((t, i) => i === idx ? { ...t, shortName: val } : t));
                  }}
                />
              </div>
            </div>)}
          <button className="primary-cta" type="submit" disabled={savingTeams} style={{ marginTop: 12 }}>
            {savingTeams ? "Saving\u2026" : "Save Team Names"}
          </button>
        </form>}

      <section className="section-card">
        <h2>Manage Squad & Unknown Guests</h2>
        {match.matchType === "TEAM" && <div style={{ marginBottom: 8 }}>
            <label className="field-label-xs">Assign new player/guest to team</label>
            <select className="form-input" value={addTeamId} onChange={(e) => setAddTeamId(e.target.value)}>
              {match.teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>}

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
    return <div key={s.id} className="squad-admin-row">
                <div>
                  <strong>{s.player.nickname}</strong>
                  {s.player.isGuest && <em className="guest-tag">Guest</em>}
                  {team && <small>{team.name}</small>}
                </div>
                <button type="button" className="icon-sm-btn danger-text" onClick={() => removeSquad(s.playerId)}>
                  <X size={14} />
                </button>
              </div>;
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
    </>;
}
export {
  OrganiserPanel
};
