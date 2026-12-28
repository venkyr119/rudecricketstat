import { useEffect, useMemo, useState } from "react";
import type { CareerStatsRow, StatsResponse } from "../types";
import { apiFetch, initials } from "../lib/api";

type BatMetric =
  | "runs"
  | "highest"
  | "average"
  | "strikeRate"
  | "sixes"
  | "fours"
  | "milestones";

type BowlMetric = "wickets" | "average" | "economy";

export function Leaderboards({
  initialVersion,
  onOpenPlayer
}: {
  initialVersion: number;
  onOpenPlayer: (id: string) => void;
}) {
  const [category, setCategory] = useState<"batting" | "bowling">("batting");
  const [batMetric, setBatMetric] = useState<BatMetric>("runs");
  const [bowlMetric, setBowlMetric] = useState<BowlMetric>("wickets");
  const [matchType, setMatchType] = useState<"ALL" | "TEAM" | "INDIVIDUAL">("ALL");
  const [year, setYear] = useState<string>("ALL");
  const [includeLive, setIncludeLive] = useState(false);

  // Qualification filters
  const [minInnings, setMinInnings] = useState(3);
  const [minBalls, setMinBalls] = useState(20);
  const [minWickets, setMinWickets] = useState(3);
  const [minOvers, setMinOvers] = useState(3);

  const [data, setData] = useState<StatsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({ matchType, year });
    if (includeLive) params.set("includeLive", "true");
    apiFetch<StatsResponse>(`/api/stats?${params.toString()}`)
      .then((res) => {
        if (active) setData(res);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [matchType, year, includeLive, initialVersion]);

  const rows = useMemo(() => {
    const base = (data?.players || []).filter((p) => !p.isGuest);
    if (category === "batting") {
      if (batMetric === "runs") return [...base].filter((p) => p.runs > 0 || p.innings > 0).sort((a, b) => b.runs - a.runs || b.strikeRate - a.strikeRate);
      if (batMetric === "highest") return [...base].filter((p) => p.innings > 0).sort((a, b) => b.highestScore - a.highestScore || (b.highestNotOut ? 1 : 0) - (a.highestNotOut ? 1 : 0));
      if (batMetric === "average") return [...base].filter((p) => p.innings >= minInnings && p.battingAverage !== null).sort((a, b) => (b.battingAverage ?? 0) - (a.battingAverage ?? 0));
      if (batMetric === "strikeRate") return [...base].filter((p) => p.balls >= minBalls).sort((a, b) => b.strikeRate - a.strikeRate);
      if (batMetric === "sixes") return [...base].filter((p) => p.sixes > 0 || p.innings > 0).sort((a, b) => b.sixes - a.sixes || b.runs - a.runs);
      if (batMetric === "fours") return [...base].filter((p) => p.fours > 0 || p.innings > 0).sort((a, b) => b.fours - a.fours || b.runs - a.runs);
      return [...base]
        .filter((p) => p.tens + p.twenties + p.thirties + p.forties + p.fifties + p.hundreds > 0 || p.innings > 0)
        .sort(
          (a, b) =>
            b.hundreds - a.hundreds ||
            b.fifties - a.fifties ||
            b.forties - a.forties ||
            b.thirties - a.thirties ||
            b.twenties - a.twenties ||
            b.tens - a.tens ||
            b.runs - a.runs
        );
    }
    if (bowlMetric === "wickets") return [...base].filter((p) => p.wickets > 0 || p.oversBalls > 0).sort((a, b) => b.wickets - a.wickets || (a.economy ?? 99) - (b.economy ?? 99));
    if (bowlMetric === "average") return [...base].filter((p) => p.wickets >= minWickets && p.bowlingAverage !== null).sort((a, b) => (a.bowlingAverage ?? 999) - (b.bowlingAverage ?? 999));
    return [...base].filter((p) => p.oversBalls >= minOvers * 6 && p.economy !== null).sort((a, b) => (a.economy ?? 999) - (b.economy ?? 999));
  }, [data, category, batMetric, bowlMetric, minInnings, minBalls, minWickets, minOvers]);

  function primaryValue(p: CareerStatsRow): string {
    if (category === "batting") {
      if (batMetric === "runs") return String(p.runs);
      if (batMetric === "highest") return p.highestLabel;
      if (batMetric === "average") return p.battingAverage !== null ? p.battingAverage.toFixed(1) : "—";
      if (batMetric === "strikeRate") return p.strikeRate.toFixed(1);
      if (batMetric === "sixes") return String(p.sixes);
      if (batMetric === "fours") return String(p.fours);
      return String(p.tens + p.twenties + p.thirties + p.forties + p.fifties + p.hundreds);
    }
    if (bowlMetric === "wickets") return String(p.wickets);
    if (bowlMetric === "average") return p.bowlingAverage !== null ? p.bowlingAverage.toFixed(1) : "—";
    return p.economy !== null ? p.economy.toFixed(2) : "—";
  }

  function subText(p: CareerStatsRow): string {
    if (category === "batting") {
      return `${p.innings} inn · ${p.balls}b · SR ${p.strikeRate.toFixed(0)} · ${p.fours}×4 ${p.sixes}×6`;
    }
    return `${p.overs} ov · ${p.runsConceded}r · BB ${p.bestBowlingLabel}`;
  }

  return (
    <>
      <div className="title-row">
        <div>
          <span className="eyebrow">CAREER & SEASON</span>
          <h1>Leaderboards</h1>
        </div>
        <span className="muted-sm">{data?.meta.matchCount ?? 0} match{data?.meta.matchCount === 1 ? "" : "es"}</span>
      </div>

      {/* Category Switch */}
      <div className="tabs">
        <button type="button" className={category === "batting" ? "active" : ""} onClick={() => setCategory("batting")}>
          Batting
        </button>
        <button type="button" className={category === "bowling" ? "active" : ""} onClick={() => setCategory("bowling")}>
          Bowling
        </button>
      </div>

      {/* Match Type + Year + Live Toggle */}
      <div className="filter-row">
        {(["ALL", "TEAM", "INDIVIDUAL"] as const).map((f) => (
          <button key={f} type="button" className={`pill ${matchType === f ? "active" : ""}`} onClick={() => setMatchType(f)}>
            {f === "ALL" ? "All" : f === "TEAM" ? "Team" : "Individual"}
          </button>
        ))}
        <select className="pill select-pill" value={year} onChange={(e) => setYear(e.target.value)} aria-label="Year filter">
          <option value="ALL">All-Time</option>
          {(data?.availableYears || [new Date().getFullYear()]).map((y) => (
            <option key={y} value={String(y)}>{y}</option>
          ))}
        </select>
        <button
          type="button"
          className={`pill ${includeLive ? "active" : ""}`}
          onClick={() => setIncludeLive((v) => !v)}
        >
          {includeLive ? "Incl. Live" : "Completed"}
        </button>
      </div>

      {/* Sub-metric Pills */}
      <div className="filter-row">
        {category === "batting" ? (
          <>
            {([
              ["runs", "Most Runs"],
              ["highest", "Highest"],
              ["average", "Best Avg"],
              ["strikeRate", "Best SR"],
              ["milestones", "10s–100s"],
              ["sixes", "Most 6s"],
              ["fours", "Most 4s"]
            ] as Array<[BatMetric, string]>).map(([k, label]) => (
              <button key={k} type="button" className={`pill-sm ${batMetric === k ? "active" : ""}`} onClick={() => setBatMetric(k)}>
                {label}
              </button>
            ))}
          </>
        ) : (
          <>
            {([
              ["wickets", "Most Wickets"],
              ["average", "Best Avg"],
              ["economy", "Best Econ"]
            ] as Array<[BowlMetric, string]>).map(([k, label]) => (
              <button key={k} type="button" className={`pill-sm ${bowlMetric === k ? "active" : ""}`} onClick={() => setBowlMetric(k)}>
                {label}
              </button>
            ))}
          </>
        )}
      </div>

      {/* Qualification Control */}
      {category === "batting" && batMetric === "average" && (
        <div className="qual-bar">
          <span>Min qualification:</span>
          {[1, 3, 5, 10].map((n) => (
            <button key={n} type="button" className={`qual-chip ${minInnings === n ? "active" : ""}`} onClick={() => setMinInnings(n)}>
              {n}+ inn
            </button>
          ))}
        </div>
      )}
      {category === "batting" && batMetric === "strikeRate" && (
        <div className="qual-bar">
          <span>Min qualification:</span>
          {[10, 20, 40, 60].map((n) => (
            <button key={n} type="button" className={`qual-chip ${minBalls === n ? "active" : ""}`} onClick={() => setMinBalls(n)}>
              {n}+ balls
            </button>
          ))}
        </div>
      )}
      {category === "bowling" && bowlMetric === "average" && (
        <div className="qual-bar">
          <span>Min qualification:</span>
          {[1, 3, 5, 10].map((n) => (
            <button key={n} type="button" className={`qual-chip ${minWickets === n ? "active" : ""}`} onClick={() => setMinWickets(n)}>
              {n}+ wkts
            </button>
          ))}
        </div>
      )}
      {category === "bowling" && bowlMetric === "economy" && (
        <div className="qual-bar">
          <span>Min qualification:</span>
          {[1, 3, 5, 10].map((n) => (
            <button key={n} type="button" className={`qual-chip ${minOvers === n ? "active" : ""}`} onClick={() => setMinOvers(n)}>
              {n}+ overs
            </button>
          ))}
        </div>
      )}

      <p className="note-line">Unknown / Guest players are excluded from all main leaderboards.</p>

      <section className="section-card">
        {loading ? (
          <p className="empty-sm">Calculating leaderboards…</p>
        ) : rows.length === 0 ? (
          <p className="empty-sm">No qualified players yet for this filter. Try lowering the qualification minimum or completing a match.</p>
        ) : category === "batting" && batMetric === "milestones" ? (
          <div className="table-wrap">
            <table className="stat-table">
              <thead>
                <tr>
                  <th className="col-name">Player</th>
                  <th>10s</th>
                  <th>20s</th>
                  <th>30s</th>
                  <th>40s</th>
                  <th>50s</th>
                  <th>100s</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p, idx) => (
                  <tr key={p.id}>
                    <td className="col-name">
                      <button type="button" className="player-link" onClick={() => onOpenPlayer(p.id)}>
                        <span className="player-nick">{idx + 1}. {p.nickname}</span>
                        <small>{p.runs} runs · {p.innings} inn</small>
                      </button>
                    </td>
                    <td className="tabular">{p.tens}</td>
                    <td className="tabular">{p.twenties}</td>
                    <td className="tabular">{p.thirties}</td>
                    <td className="tabular">{p.forties}</td>
                    <td className="tabular accent-text font-bold">{p.fifties}</td>
                    <td className="tabular font-bold">{p.hundreds}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          rows.map((p, idx) => (
            <button type="button" className="leader-row" key={p.id} onClick={() => onOpenPlayer(p.id)}>
              <span className={`rank-num ${idx === 0 ? "rank-gold" : ""}`}>{idx + 1}</span>
              <div className="avatar">
                {p.photoUrl ? <img src={p.photoUrl} alt={p.nickname} /> : initials(p.nickname)}
              </div>
              <div className="leader-info">
                <strong>{p.nickname}</strong>
                <small>{subText(p)}</small>
              </div>
              <b className="leader-val tabular">{primaryValue(p)}</b>
            </button>
          ))
        )}
      </section>
    </>
  );
}
