import { useEffect, useState } from "react";
import { ArrowLeft, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import type { CareerStatsRow, Player, PlayerRole } from "../types";
import { ROLE_LABELS } from "../types";
import { apiFetch, formatShortDate, initials } from "../lib/api";

export function PlayersView({
  players,
  selectedPlayerId,
  organiser,
  organiserCode,
  onSelectPlayer,
  onOpenMatch,
  onPlayersChanged
}: {
  players: Player[];
  selectedPlayerId: string | null;
  organiser: boolean;
  organiserCode: string | null;
  onSelectPlayer: (id: string | null) => void;
  onOpenMatch: (matchId: string) => void;
  onPlayersChanged: () => void;
}) {
  const [search, setSearch] = useState("");
  const [editModal, setEditModal] = useState<{ mode: "create" | "edit"; player?: Player } | null>(null);

  if (selectedPlayerId) {
    return (
      <PlayerProfile
        playerId={selectedPlayerId}
        organiser={organiser}
        organiserCode={organiserCode}
        onBack={() => onSelectPlayer(null)}
        onOpenMatch={onOpenMatch}
        onEdit={(p) => setEditModal({ mode: "edit", player: p })}
        onPlayersChanged={onPlayersChanged}
        editModal={editModal}
        closeModal={() => setEditModal(null)}
      />
    );
  }

  const filtered = players.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return p.nickname.toLowerCase().includes(q) || p.fullName.toLowerCase().includes(q) || (p.role || "").toLowerCase().includes(q);
  });

  return (
    <>
      <div className="title-row">
        <div>
          <span className="eyebrow">SQUAD ROSTER · {players.length}</span>
          <h1>Players</h1>
        </div>
        {organiser && (
          <button type="button" className="pill-action" onClick={() => setEditModal({ mode: "create" })}>
            <Plus size={14} /> Add Player
          </button>
        )}
      </div>

      <div className="search-box">
        <Search size={16} />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search nickname, name, or role…"
        />
        {search && (
          <button type="button" className="clear-icon" onClick={() => setSearch("")} aria-label="Clear search">
            <X size={14} />
          </button>
        )}
      </div>

      <section className="section-card">
        {filtered.length === 0 ? (
          <p className="empty-sm">No players match your search.</p>
        ) : (
          filtered.map((p) => (
            <div className="player-row" key={p.id}>
              <button type="button" className="player-row-main" onClick={() => onSelectPlayer(p.id)}>
                <div className="avatar">
                  {p.photoUrl ? <img src={p.photoUrl} alt={p.nickname} /> : initials(p.nickname)}
                </div>
                <div className="player-row-text">
                  <strong>{p.nickname}</strong>
                  <small>
                    {p.fullName}
                    {p.role ? ` · ${ROLE_LABELS[p.role] || p.role}` : ""}
                  </small>
                </div>
              </button>
              <div className="player-row-actions">
                {organiser && (
                  <button
                    type="button"
                    className="icon-sm-btn"
                    title="Edit player"
                    onClick={() => setEditModal({ mode: "edit", player: p })}
                  >
                    <Pencil size={14} />
                  </button>
                )}
                <button type="button" className="chevron-btn" onClick={() => onSelectPlayer(p.id)}>
                  ›
                </button>
              </div>
            </div>
          ))
        )}
      </section>

      {editModal && (
        <PlayerFormModal
          mode={editModal.mode}
          player={editModal.player}
          organiserCode={organiserCode}
          onClose={() => setEditModal(null)}
          onSaved={() => {
            setEditModal(null);
            onPlayersChanged();
          }}
        />
      )}
    </>
  );
}

function PlayerProfile({
  playerId,
  organiser,
  organiserCode,
  onBack,
  onOpenMatch,
  onEdit,
  onPlayersChanged,
  editModal,
  closeModal
}: {
  playerId: string;
  organiser: boolean;
  organiserCode: string | null;
  onBack: () => void;
  onOpenMatch: (matchId: string) => void;
  onEdit: (player: Player) => void;
  onPlayersChanged: () => void;
  editModal: { mode: "create" | "edit"; player?: Player } | null;
  closeModal: () => void;
}) {
  const [matchType, setMatchType] = useState<"ALL" | "TEAM" | "INDIVIDUAL">("ALL");
  const [includeLive, setIncludeLive] = useState(false);
  const [year, setYear] = useState("ALL");
  const [player, setPlayer] = useState<Player | null>(null);
  const [stats, setStats] = useState<CareerStatsRow | null>(null);
  const [years, setYears] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ matchType, year });
      if (includeLive) qs.set("includeLive", "true");
      const res = await apiFetch<{ player: Player; stats: CareerStatsRow; availableYears: number[] }>(
        `/api/players/${playerId}?${qs.toString()}`
      );
      setPlayer(res.player);
      setStats(res.stats);
      setYears(res.availableYears);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [playerId, matchType, year, includeLive]);

  return (
    <div className="detail-page">
      <div className="detail-topbar">
        <button type="button" className="text-btn" onClick={onBack}>
          <ArrowLeft size={17} /> Roster
        </button>
        {organiser && player && !player.isGuest && (
          <button type="button" className="pill-action" onClick={() => onEdit(player)}>
            <Pencil size={13} /> Edit Profile
          </button>
        )}
      </div>

      {loading && !player ? (
        <div className="loading">Loading career profile…</div>
      ) : player && stats ? (
        <>
          <section className="scoreboard">
            <div className="profile-header">
              <div className="avatar avatar-lg">
                {player.photoUrl ? <img src={player.photoUrl} alt={player.nickname} /> : initials(player.nickname)}
              </div>
              <div>
                <span className="eyebrow">{player.isGuest ? "GUEST PLAYER" : player.role ? ROLE_LABELS[player.role] : "SQUAD PLAYER"}</span>
                <h1>{player.nickname}</h1>
                <p>{player.fullName}</p>
              </div>
            </div>
          </section>

          <div className="filter-row" style={{ marginTop: 12 }}>
            {(["ALL", "TEAM", "INDIVIDUAL"] as const).map((f) => (
              <button key={f} type="button" className={`pill ${matchType === f ? "active" : ""}`} onClick={() => setMatchType(f)}>
                {f === "ALL" ? "All" : f === "TEAM" ? "Team" : "Individual"}
              </button>
            ))}
            <select className="pill select-pill" value={year} onChange={(e) => setYear(e.target.value)}>
              <option value="ALL">All-Time</option>
              {years.map((y) => (
                <option key={y} value={String(y)}>{y}</option>
              ))}
            </select>
            <button type="button" className={`pill ${includeLive ? "active" : ""}`} onClick={() => setIncludeLive((v) => !v)}>
              {includeLive ? "Incl. Live" : "Completed"}
            </button>
          </div>

          <section className="section-card">
            <h2>Batting Career</h2>
            <div className="stats-grid tabular">
              <div className="stat-box"><strong>{stats.matches}</strong><small>Matches</small></div>
              <div className="stat-box"><strong>{stats.runs}</strong><small>Runs</small></div>
              <div className="stat-box"><strong>{stats.highestLabel}</strong><small>Highest</small></div>
              <div className="stat-box"><strong>{stats.battingAverage !== null ? stats.battingAverage.toFixed(1) : "—"}</strong><small>Average</small></div>
              <div className="stat-box"><strong>{stats.strikeRate.toFixed(1)}</strong><small>Strike Rate</small></div>
              <div className="stat-box"><strong>{stats.sixes}/{stats.fours}</strong><small>6s / 4s</small></div>
            </div>
            <div className="milestone-strip tabular">
              <span><b>{stats.tens}</b><small>10s</small></span>
              <span><b>{stats.twenties}</b><small>20s</small></span>
              <span><b>{stats.thirties}</b><small>30s</small></span>
              <span><b>{stats.forties}</b><small>40s</small></span>
              <span className="ms-hi"><b>{stats.fifties}</b><small>50s</small></span>
              <span className="ms-hi"><b>{stats.hundreds}</b><small>100s</small></span>
            </div>
          </section>

          <section className="section-card">
            <h2>Bowling & Fielding</h2>
            <div className="stats-grid tabular">
              <div className="stat-box"><strong className="accent-text">{stats.wickets}</strong><small>Wickets</small></div>
              <div className="stat-box"><strong>{stats.overs}</strong><small>Overs</small></div>
              <div className="stat-box"><strong>{stats.economy !== null ? stats.economy.toFixed(2) : "—"}</strong><small>Economy</small></div>
              <div className="stat-box"><strong>{stats.bowlingAverage !== null ? stats.bowlingAverage.toFixed(1) : "—"}</strong><small>Bowl Avg</small></div>
              <div className="stat-box"><strong>{stats.bestBowlingLabel}</strong><small>Best</small></div>
              <div className="stat-box"><strong>{stats.catches}/{stats.runOuts}/{stats.stumpings}</strong><small>Ct / RO / St</small></div>
            </div>
          </section>

          <section className="section-card">
            <h2>Match-by-Match Log</h2>
            {!stats.matchLog || stats.matchLog.length === 0 ? (
              <p className="empty-sm">No matches recorded under this filter yet.</p>
            ) : (
              stats.matchLog.map((m) => (
                <button key={m.matchId} type="button" className="log-row" onClick={() => onOpenMatch(m.matchId)}>
                  <div className="log-left">
                    <strong>{m.matchName}</strong>
                    <small>
                      {formatShortDate(m.matchDate)} · {m.matchType}
                      {m.teamName ? ` · ${m.teamName}` : ""}
                    </small>
                  </div>
                  <div className="log-right tabular">
                    {m.didBat && (
                      <span className="log-bat">
                        {m.runs}{m.isOut ? "" : "*"} ({m.balls})
                      </span>
                    )}
                    {m.didBowl && (
                      <span className="log-bowl">
                        {m.wickets}/{m.runsConceded} ({m.overs})
                      </span>
                    )}
                    {(m.catches > 0 || m.runOuts > 0 || m.stumpings > 0) && (
                      <small className="muted-sm">
                        {m.catches > 0 ? `${m.catches}ct ` : ""}
                        {m.runOuts > 0 ? `${m.runOuts}ro ` : ""}
                        {m.stumpings > 0 ? `${m.stumpings}st` : ""}
                      </small>
                    )}
                  </div>
                </button>
              ))
            )}
          </section>
        </>
      ) : (
        <div className="section-card">Player not found.</div>
      )}

      {editModal && (
        <PlayerFormModal
          mode={editModal.mode}
          player={editModal.player}
          organiserCode={organiserCode}
          onClose={closeModal}
          onSaved={() => {
            closeModal();
            onPlayersChanged();
            load();
          }}
        />
      )}
    </div>
  );
}

function PlayerFormModal({
  mode,
  player,
  organiserCode,
  onClose,
  onSaved
}: {
  mode: "create" | "edit";
  player?: Player;
  organiserCode: string | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [fullName, setFullName] = useState(player?.fullName || "");
  const [nickname, setNickname] = useState(player?.nickname || "");
  const [role, setRole] = useState<string>(player?.role || "");
  const [photoUrl, setPhotoUrl] = useState(player?.photoUrl || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim()) {
      setError("Full name is required");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const body = {
        fullName: fullName.trim(),
        nickname: nickname.trim() || fullName.trim(),
        role: (role || null) as PlayerRole | null,
        photoUrl: photoUrl.trim() || null
      };
      if (mode === "create") {
        await apiFetch("/api/players", { method: "POST", organiserCode, body: JSON.stringify(body) });
      } else if (player) {
        await apiFetch(`/api/players/${player.id}`, { method: "PATCH", organiserCode, body: JSON.stringify(body) });
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save player");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!player || !confirm(`Delete ${player.fullName}? Only unused players can be deleted.`)) return;
    setSaving(true);
    setError("");
    try {
      await apiFetch(`/api/players/${player.id}`, { method: "DELETE", organiserCode });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete player");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal" onSubmit={submit} onClick={(e) => e.stopPropagation()}>
        <span className="eyebrow">{mode === "create" ? "NEW PLAYER" : "LIVE NAME SYNC"}</span>
        <h2>{mode === "create" ? "Add Player" : "Edit Player"}</h2>
        <p>Changes reflect immediately across past scorecards, live matches, and leaderboards.</p>

        <label className="field-label">Full Name</label>
        <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="e.g. Ram Krishna" autoFocus />

        <label className="field-label">Nickname (shown everywhere)</label>
        <input value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder="e.g. RK" />

        <label className="field-label">Role (optional)</label>
        <select value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="">No specific role</option>
          <option value="BATSMAN">Batsman</option>
          <option value="BOWLER">Bowler</option>
          <option value="ALL_ROUNDER">All-Rounder</option>
          <option value="WICKET_KEEPER">Wicket Keeper</option>
        </select>

        <label className="field-label">Photo URL (optional)</label>
        <input value={photoUrl} onChange={(e) => setPhotoUrl(e.target.value)} placeholder="https://..." />

        {error && <p className="error-text">{error}</p>}

        <button className="primary" type="submit" disabled={saving}>
          {saving ? "Saving…" : mode === "create" ? "Create Player" : "Save Changes"}
        </button>
        {mode === "edit" && player && (
          <button className="danger-outline" type="button" onClick={handleDelete} disabled={saving}>
            <Trash2 size={14} /> Delete unused player
          </button>
        )}
        <button className="secondary" type="button" onClick={onClose}>Cancel</button>
      </form>
    </div>
  );
}
