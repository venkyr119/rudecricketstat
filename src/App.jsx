import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { BarChart3, History, Home, Lock, ShieldCheck, UserRound, WifiOff, RefreshCw } from "lucide-react";
import { get, set } from "idb-keyval";
import { apiFetch, getStoredOrganiserCode, onServerStatus, readCache, setStoredOrganiserCode, writeCache } from "./lib/api";
import { flushBallQueue, getBallQueue } from "./lib/offlineQueue";
import { MatchCard } from "./components/MatchCard";
import { MatchDetail } from "./components/MatchDetail";
import { Leaderboards } from "./components/Leaderboards";
import { PlayersView } from "./components/PlayersView";
import { OrganiserPanel } from "./components/OrganiserPanel";
const MATCHES_CACHE_KEY = "rude-cache-matches-v1";
const PLAYERS_CACHE_KEY = "rude-cache-players-v1";
const socket = io({ autoConnect: true, reconnection: true });
function App() {
  const cachedMatches = readCache(MATCHES_CACHE_KEY, null);
  const cachedPlayers = readCache(PLAYERS_CACHE_KEY, null);
  const hasInitialCache = Array.isArray(cachedMatches) || Array.isArray(cachedPlayers);
  const [tab, setTab] = useState("matches");
  const [matches, setMatches] = useState(Array.isArray(cachedMatches) ? cachedMatches : []);
  const [players, setPlayers] = useState(Array.isArray(cachedPlayers) ? cachedPlayers : []);
  const [dataVersion, setDataVersion] = useState(0);
  const [loading, setLoading] = useState(!hasInitialCache);
  const [loadError, setLoadError] = useState("");
  const [serverStatus, setServerStatus] = useState({ waking: false, attempt: 0 });
  const [selectedMatchId, setSelectedMatchId] = useState(null);
  const [selectedPlayerId, setSelectedPlayerId] = useState(null);
  const [organiserMatchId, setOrganiserMatchId] = useState(null);
  const [organiserCode, setOrganiserCode] = useState(null);
  const [codeModalOpen, setCodeModalOpen] = useState(false);
  const [offline, setOffline] = useState(!navigator.onLine);
  const [pendingQueue, setPendingQueue] = useState(0);
  const [syncingQueue, setSyncingQueue] = useState(false);
  const refreshTimer = useRef(null);
  const organiser = Boolean(organiserCode);
  async function refresh() {
    try {
      const [m, p] = await Promise.all([
        apiFetch("/api/matches"),
        apiFetch("/api/players")
      ]);
      setMatches(m);
      setPlayers(p);
      setLoadError("");
      setDataVersion((v) => v + 1);
      writeCache(MATCHES_CACHE_KEY, m);
      writeCache(PLAYERS_CACHE_KEY, p);
      await set("rude-cricket-cache-v2", { matches: m, players: p });
    } catch (err) {
      const cached = await get("rude-cricket-cache-v2");
      if (cached) {
        setMatches((cur) => cur.length > 0 ? cur : cached.matches || []);
        setPlayers((cur) => cur.length > 0 ? cur : cached.players || []);
      } else if (!hasInitialCache && matches.length === 0 && players.length === 0) {
        setLoadError(err instanceof Error ? err.message : "Could not reach live server");
      }
    } finally {
      setLoading(false);
    }
  }
  function scheduleRefresh() {
    if (refreshTimer.current) window.clearTimeout(refreshTimer.current);
    refreshTimer.current = window.setTimeout(() => {
      refresh();
    }, 120);
  }
  async function tryFlushQueue(code) {
    if (!code || !navigator.onLine) {
      const q = await getBallQueue();
      setPendingQueue(q.length);
      return;
    }
    setSyncingQueue(true);
    try {
      const res = await flushBallQueue(code);
      setPendingQueue(res.remaining);
      if (res.syncedCount > 0) refresh();
    } finally {
      setSyncingQueue(false);
    }
  }
  useEffect(() => {
    const unsubStatus = onServerStatus(setServerStatus);
    refresh();
    getStoredOrganiserCode().then(async (saved) => {
      if (!saved) return;
      try {
        await apiFetch("/api/organiser/verify", { method: "POST", organiserCode: saved, retry: false, trackWake: false });
        setOrganiserCode(saved);
        tryFlushQueue(saved);
      } catch (err) {
        const status = err?.status;
        if (status === 403) {
          await setStoredOrganiserCode(null);
          setOrganiserCode(null);
        } else {
          setOrganiserCode(saved);
        }
      }
    });
    getBallQueue().then((q) => setPendingQueue(q.length));
    const onChanged = () => scheduleRefresh();
    socket.on("matches:changed", onChanged);
    socket.on("players:changed", onChanged);
    socket.on("connect", () => {
      scheduleRefresh();
      getStoredOrganiserCode().then((c) => tryFlushQueue(c));
    });
    const onOnline = () => {
      setOffline(false);
      refresh();
      getStoredOrganiserCode().then((c) => tryFlushQueue(c));
    };
    const onOffline = () => setOffline(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      unsubStatus();
      if (refreshTimer.current) window.clearTimeout(refreshTimer.current);
      socket.off("matches:changed", onChanged);
      socket.off("players:changed", onChanged);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);
  useEffect(() => {
    if (pendingQueue <= 0 || offline || !organiserCode) return;
    const timer = window.setInterval(() => {
      tryFlushQueue(organiserCode);
    }, 10000);
    return () => window.clearInterval(timer);
  }, [pendingQueue, offline, organiserCode]);
  async function handleUnlock(code) {
    await setStoredOrganiserCode(code);
    setOrganiserCode(code);
    setCodeModalOpen(false);
    setSelectedMatchId(null);
    setSelectedPlayerId(null);
    setTab("organiser");
    tryFlushQueue(code);
  }
  async function handleLock() {
    await setStoredOrganiserCode(null);
    setOrganiserCode(null);
    setOrganiserMatchId(null);
    if (tab === "organiser") setTab("matches");
  }
  function openTab(next) {
    if (next === "organiser" && !organiser) {
      setCodeModalOpen(true);
      return;
    }
    setSelectedMatchId(null);
    if (next !== "players") setSelectedPlayerId(null);
    setTab(next);
  }
  function openMatch(matchId) {
    setSelectedPlayerId(null);
    setSelectedMatchId(matchId);
  }
  function openPlayer(playerId) {
    setSelectedMatchId(null);
    setSelectedPlayerId(playerId);
    setTab("players");
  }
  function jumpToOrganiserMatch(matchId) {
    setSelectedMatchId(null);
    setOrganiserMatchId(matchId);
    setTab("organiser");
  }
  const liveCount = matches.filter((m) => m.status === "LIVE").length;
  return <main className="app">
      <header className="topbar">
        <button type="button" className="brand-btn" onClick={() => openTab("matches")}>
          <span className="brand-dot" />
          <span className="brand">
            RUDE <span>CRICKET</span>
          </span>
        </button>

        <div className="top-actions">
          {liveCount > 0 && <button type="button" className="live-pill-top" onClick={() => openTab("matches")}>
              <i className="live-pulse" /> {liveCount} LIVE
            </button>}
          {organiser ? <button
    type="button"
    className="icon-btn icon-btn-active"
    title="Organiser mode active"
    onClick={() => openTab("organiser")}
  >
              <ShieldCheck size={18} />
            </button> : <button
    type="button"
    className="org-access-btn"
    title="Organiser Access"
    onClick={() => setCodeModalOpen(true)}
  >
              <Lock size={14} /> <span>Organiser</span>
            </button>}
        </div>
      </header>

      {!offline && serverStatus.waking && <div className="wake-banner" role="status" aria-live="polite">
          <RefreshCw size={13} className="spin" />
          <span>
            Waking up live server… showing last saved data.
            {serverStatus.attempt > 0 ? ` (retry ${serverStatus.attempt}/3)` : ""}
          </span>
        </div>}

      {(offline || pendingQueue > 0) && !selectedMatchId && tab !== "organiser" && <div className="offline-bar">
          {offline ? <WifiOff size={13} /> : <RefreshCw size={13} className={syncingQueue ? "spin" : ""} />}
          <span>
            {offline ? `Offline mode \u2014 viewing cached scores${pendingQueue > 0 ? ` \xB7 ${pendingQueue} queued` : ""}` : `${pendingQueue} queued ball${pendingQueue === 1 ? "" : "s"} syncing\u2026`}
          </span>
        </div>}

      <div className="container">
        {loading ? <div className="loading">Loading cricket hub…</div> : loadError && matches.length === 0 && players.length === 0 ? <div className="section-card empty-hero">
            <strong>Unable to reach live server</strong>
            <p>{loadError}</p>
            <button type="button" className="pill-action" onClick={() => { setLoadError(""); setLoading(true); refresh(); }}>
              <RefreshCw size={13} /> Retry now
            </button>
          </div> : selectedMatchId ? <MatchDetail
    matchId={selectedMatchId}
    socket={socket}
    organiser={organiser}
    onBack={() => setSelectedMatchId(null)}
    onScore={jumpToOrganiserMatch}
    onOpenPlayer={openPlayer}
  /> : <>
            {tab === "matches" && <LiveMatchesTab
    matches={matches}
    organiser={organiser}
    onOpenMatch={openMatch}
    onOpenOrganiser={() => openTab("organiser")}
  />}
            {tab === "history" && <HistoryTab matches={matches} onOpenMatch={openMatch} />}
            {tab === "leaders" && <Leaderboards initialVersion={dataVersion} onOpenPlayer={openPlayer} />}
            {tab === "players" && <PlayersView
    players={players}
    selectedPlayerId={selectedPlayerId}
    organiser={organiser}
    organiserCode={organiserCode}
    onSelectPlayer={setSelectedPlayerId}
    onOpenMatch={openMatch}
    onPlayersChanged={refresh}
  />}
            {tab === "organiser" && organiser && <OrganiserPanel
    matches={matches}
    players={players}
    organiserCode={organiserCode}
    initialMatchId={organiserMatchId}
    socket={socket}
    online={!offline}
    onClearInitialMatch={() => setOrganiserMatchId(null)}
    onOpenScorecard={openMatch}
    onRefreshAll={refresh}
    onLock={handleLock}
  />}
          </>}
      </div>

      <nav className="bottom-nav">
        <NavBtn active={!selectedMatchId && tab === "matches"} icon={<Home size={19} />} label="Matches" onClick={() => openTab("matches")} badge={liveCount > 0 ? liveCount : void 0} />
        <NavBtn active={!selectedMatchId && tab === "history"} icon={<History size={19} />} label="History" onClick={() => openTab("history")} />
        <NavBtn active={!selectedMatchId && tab === "leaders"} icon={<BarChart3 size={19} />} label="Leaders" onClick={() => openTab("leaders")} />
        <NavBtn active={!selectedMatchId && tab === "players"} icon={<UserRound size={19} />} label="Players" onClick={() => openTab("players")} />
        <NavBtn active={!selectedMatchId && tab === "organiser"} icon={organiser ? <ShieldCheck size={19} /> : <Lock size={19} />} label="Organiser" onClick={() => openTab("organiser")} />
      </nav>

      {codeModalOpen && <OrganiserCodeModal onClose={() => setCodeModalOpen(false)} onUnlock={handleUnlock} />}
    </main>;
}
function NavBtn({
  active,
  icon,
  label,
  onClick,
  badge
}) {
  return <button type="button" className={`nav-btn ${active ? "active" : ""}`} onClick={onClick}>
      <span className="nav-icon-wrap">
        {icon}
        {badge ? <i className="nav-badge">{badge}</i> : null}
      </span>
      <span>{label}</span>
    </button>;
}
function LiveMatchesTab({
  matches,
  organiser,
  onOpenMatch,
  onOpenOrganiser
}) {
  const [filter, setFilter] = useState("ALL");
  const liveAndUpcoming = matches.filter(
    (m) => (m.status === "LIVE" || m.status === "SCHEDULED") && (filter === "ALL" || m.matchType === filter)
  );
  const recentCompleted = matches.filter((m) => m.status === "COMPLETED" && (filter === "ALL" || m.matchType === filter)).slice(0, 3);
  return <>
      <div className="title-row">
        <div>
          <span className="eyebrow">MATCH CENTER</span>
          <h1>Live & Upcoming</h1>
        </div>
        {organiser && <button type="button" className="pill-action" onClick={onOpenOrganiser}>
            + Score / New
          </button>}
      </div>

      <div className="filter-row">
        {["ALL", "TEAM", "INDIVIDUAL"].map((f) => <button key={f} type="button" className={`pill ${filter === f ? "active" : ""}`} onClick={() => setFilter(f)}>
            {f === "ALL" ? "All matches" : f === "TEAM" ? "Team" : "Individual"}
          </button>)}
      </div>

      {liveAndUpcoming.length > 0 ? liveAndUpcoming.map((m) => <MatchCard key={m.id} match={m} onOpen={onOpenMatch} />) : <div className="section-card empty-hero">
          <strong>No live match right now</strong>
          <p>Scores update in real time automatically the moment an organiser starts a match.</p>
          <button type="button" className="pill-action" onClick={onOpenOrganiser}>
            <Lock size={13} /> {organiser ? "Start a match" : "Organiser Access"}
          </button>
        </div>}

      {recentCompleted.length > 0 && <>
          <div className="section-label">RECENT RESULTS</div>
          {recentCompleted.map((m) => <MatchCard key={m.id} match={m} onOpen={onOpenMatch} />)}
        </>}
    </>;
}
function HistoryTab({
  matches,
  onOpenMatch
}) {
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const shown = matches.filter(
    (m) => (typeFilter === "ALL" || m.matchType === typeFilter) && (statusFilter === "ALL" || m.status === statusFilter)
  );
  return <>
      <div className="title-row">
        <div>
          <span className="eyebrow">COMPLETE RECORD</span>
          <h1>Match History</h1>
        </div>
        <span className="muted-sm">{shown.length}</span>
      </div>

      <div className="filter-row">
        {["ALL", "TEAM", "INDIVIDUAL"].map((f) => <button key={f} type="button" className={`pill ${typeFilter === f ? "active" : ""}`} onClick={() => setTypeFilter(f)}>
            {f === "ALL" ? "All" : f === "TEAM" ? "Team" : "Individual"}
          </button>)}
      </div>

      <div className="filter-row">
        {["ALL", "COMPLETED", "LIVE", "CANCELLED"].map((s) => <button key={s} type="button" className={`pill-sm ${statusFilter === s ? "active" : ""}`} onClick={() => setStatusFilter(s)}>
            {s === "ALL" ? "All status" : s === "COMPLETED" ? "Completed" : s === "LIVE" ? "Live" : "Cancelled"}
          </button>)}
      </div>

      {shown.length > 0 ? shown.map((m) => <MatchCard key={m.id} match={m} onOpen={onOpenMatch} />) : <div className="section-card">
          <p className="empty-sm">No matches found for this filter.</p>
        </div>}
    </>;
}
function OrganiserCodeModal({
  onClose,
  onUnlock
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  async function submit(e) {
    e.preventDefault();
    const trimmed = code.trim();
    if (!trimmed) {
      setError("Please enter the organiser code");
      return;
    }
    setChecking(true);
    setError("");
    try {
      await apiFetch("/api/organiser/verify", { method: "POST", organiserCode: trimmed });
      onUnlock(trimmed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Incorrect organiser code");
    } finally {
      setChecking(false);
    }
  }
  return <div className="modal-backdrop" onClick={onClose}>
      <form className="modal" onSubmit={submit} onClick={(e) => e.stopPropagation()}>
        <span className="eyebrow">SHARED ADMIN ACCESS</span>
        <h2>Organiser Access</h2>
        <p>Enter the group's secret organiser code to create matches, score live, or edit player names & stats.</p>
        <input
    type="password"
    value={code}
    onChange={(e) => setCode(e.target.value)}
    placeholder="Enter organiser code"
    autoFocus
  />
        {error && <p className="error-text">{error}</p>}
        <button className="primary" type="submit" disabled={checking}>
          {checking ? "Verifying\u2026" : "Unlock Scoring"}
        </button>
        <button className="secondary" type="button" onClick={onClose}>Cancel</button>
      </form>
    </div>;
}
export {
  App as default
};
