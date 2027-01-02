import { useEffect, useMemo, useState } from "react";
import { apiFetch, initials, readCache, writeCache } from "../lib/api";
function Leaderboards({
  initialVersion,
  onOpenPlayer
}) {
  const [category, setCategory] = useState("batting");
  const [batMetric, setBatMetric] = useState("runs");
  const [bowlMetric, setBowlMetric] = useState("wickets");
  const [fieldMetric, setFieldMetric] = useState("catches");
  const [matchType, setMatchType] = useState("ALL");
  const [year, setYear] = useState("ALL");
  const [includeLive, setIncludeLive] = useState(false);
  const [minInnings, setMinInnings] = useState(1);
  const [minInningsTouched, setMinInningsTouched] = useState(false);
  const [minBalls, setMinBalls] = useState(10);
  const [minWickets, setMinWickets] = useState(1);
  const [minOvers, setMinOvers] = useState(1);
  const cacheKey = `rude-cache-stats-v1:${matchType}:${year}:${includeLive ? "live" : "done"}`;
  const [data, setData] = useState(() => readCache(cacheKey, null));
  const [loading, setLoading] = useState(() => !readCache(cacheKey, null));
  useEffect(() => {
    if (!minInningsTouched && data?.meta?.matchCount >= 3) {
      setMinInnings(3);
    }
  }, [data?.meta?.matchCount, minInningsTouched]);
  useEffect(() => {
    let active = true;
    const cached = readCache(cacheKey, null);
    if (cached) {
      setData(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }
    const params = new URLSearchParams({ matchType, year });
    if (includeLive) params.set("includeLive", "true");
    apiFetch(`/api/stats?${params.toString()}`).then((res) => {
      if (active) {
        setData(res);
        writeCache(cacheKey, res);
      }
    }).catch(() => void 0).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [matchType, year, includeLive, initialVersion, cacheKey]);
  const rows = useMemo(() => {
    const base = (data?.players || []).filter((p) => !p.isGuest);
    if (category === "batting") {
      if (batMetric === "runs") return [...base].filter((p) => p.runs > 0 || p.innings > 0).sort((a, b) => b.runs - a.runs || b.strikeRate - a.strikeRate);
      if (batMetric === "highest") return [...base].filter((p) => p.innings > 0).sort((a, b) => b.highestScore - a.highestScore || (b.highestNotOut ? 1 : 0) - (a.highestNotOut ? 1 : 0));
      if (batMetric === "average") return [...base]
        .filter((p) => p.innings >= minInnings && (p.battingAverage !== null || p.runs > 0))
        .sort((a, b) => {
          const aHasAvg = a.battingAverage !== null;
          const bHasAvg = b.battingAverage !== null;
          if (aHasAvg && bHasAvg) return b.battingAverage - a.battingAverage || b.runs - a.runs;
          if (aHasAvg !== bHasAvg) return aHasAvg ? -1 : 1;
          return b.runs - a.runs;
        });
      if (batMetric === "strikeRate") return [...base].filter((p) => p.balls >= minBalls).sort((a, b) => b.strikeRate - a.strikeRate);
      if (batMetric === "sixes") return [...base].filter((p) => p.sixes > 0 || p.innings > 0).sort((a, b) => b.sixes - a.sixes || b.runs - a.runs);
      if (batMetric === "fours") return [...base].filter((p) => p.fours > 0 || p.innings > 0).sort((a, b) => b.fours - a.fours || b.runs - a.runs);
      return [...base].filter((p) => p.tens + p.twenties + p.thirties + p.forties + p.fifties + p.hundreds > 0 || p.innings > 0).sort(
        (a, b) => b.hundreds - a.hundreds || b.fifties - a.fifties || b.forties - a.forties || b.thirties - a.thirties || b.twenties - a.twenties || b.tens - a.tens || b.runs - a.runs
      );
    }
    if (category === "fielding") {
      if (fieldMetric === "catchDrops") return [...base].filter((p) => (p.catchDrops || 0) > 0).sort((a, b) => (b.catchDrops || 0) - (a.catchDrops || 0));
      if (fieldMetric === "misfields") return [...base].filter((p) => (p.misfields || 0) > 0).sort((a, b) => (b.misfields || 0) - (a.misfields || 0));
      return [...base].filter((p) => p.fieldingTotal > 0 || (p.catchDrops || 0) > 0 || (p.misfields || 0) > 0).sort((a, b) => b.fieldingTotal - a.fieldingTotal || b.catches - a.catches);
    }
    if (bowlMetric === "wickets") return [...base].filter((p) => p.wickets > 0 || p.oversBalls > 0).sort((a, b) => b.wickets - a.wickets || (a.economy ?? 99) - (b.economy ?? 99));
    if (bowlMetric === "average") return [...base].filter((p) => p.wickets >= minWickets && p.bowlingAverage !== null).sort((a, b) => (a.bowlingAverage ?? 999) - (b.bowlingAverage ?? 999));
    return [...base].filter((p) => p.oversBalls >= minOvers * 6 && p.economy !== null).sort((a, b) => (a.economy ?? 999) - (b.economy ?? 999));
  }, [data, category, batMetric, bowlMetric, fieldMetric, minInnings, minBalls, minWickets, minOvers]);
  function primaryValue(p) {
    if (category === "batting") {
      if (batMetric === "runs") return String(p.runs);
      if (batMetric === "highest") return p.highestLabel;
      if (batMetric === "average") return p.battingAverage !== null ? p.battingAverage.toFixed(1) : p.innings > 0 ? `${p.runs}*` : "\u2014";
      if (batMetric === "strikeRate") return p.strikeRate.toFixed(1);
      if (batMetric === "sixes") return String(p.sixes);
      if (batMetric === "fours") return String(p.fours);
      return String(p.tens + p.twenties + p.thirties + p.forties + p.fifties + p.hundreds);
    }
    if (category === "fielding") {
      if (fieldMetric === "catchDrops") return String(p.catchDrops || 0);
      if (fieldMetric === "misfields") return String(p.misfields || 0);
      return String(p.fieldingTotal || 0);
    }
    if (bowlMetric === "wickets") return String(p.wickets);
    if (bowlMetric === "average") return p.bowlingAverage !== null ? p.bowlingAverage.toFixed(1) : "\u2014";
    return p.economy !== null ? p.economy.toFixed(2) : "\u2014";
  }
  function subText(p) {
    if (category === "batting") {
      if (batMetric === "average") {
        const noLabel = p.dismissals === 0 ? "undefeated" : `${p.dismissals} out, ${p.notOuts} NO`;
        return `${p.runs} runs \xB7 ${p.innings} inn (${noLabel})`;
      }
      return `${p.innings} inn \xB7 ${p.balls}b \xB7 SR ${p.strikeRate.toFixed(0)} \xB7 ${p.fours}\xD74 ${p.sixes}\xD76`;
    }
    if (category === "fielding") {
      return `${p.catches}ct \xB7 ${p.runOuts}ro \xB7 ${p.stumpings}st \xB7 ${p.catchDrops || 0}drp \xB7 ${p.misfields || 0}mis`;
    }
    return `${p.overs} ov \xB7 ${p.runsConceded}r \xB7 BB ${p.bestBowlingLabel}`;
  }
  return <>
      <div className="title-row">
        <div>
          <span className="eyebrow">CAREER & SEASON</span>
          <h1>Leaderboards</h1>
        </div>
        <span className="muted-sm">{data?.meta.matchCount ?? 0} match{data?.meta.matchCount === 1 ? "" : "es"}</span>
      </div>

      {
    /* Category Switch */
  }
      <div className="tabs">
        <button type="button" className={category === "batting" ? "active" : ""} onClick={() => setCategory("batting")}>
          Batting
        </button>
        <button type="button" className={category === "bowling" ? "active" : ""} onClick={() => setCategory("bowling")}>
          Bowling
        </button>
        <button type="button" className={category === "fielding" ? "active" : ""} onClick={() => setCategory("fielding")}>
          Fielding
        </button>
      </div>

      {
    /* Match Type + Year + Live Toggle */
  }
      <div className="filter-row">
        {["ALL", "TEAM", "INDIVIDUAL"].map((f) => <button key={f} type="button" className={`pill ${matchType === f ? "active" : ""}`} onClick={() => setMatchType(f)}>
            {f === "ALL" ? "All" : f === "TEAM" ? "Team" : "Individual"}
          </button>)}
        <select className="pill select-pill" value={year} onChange={(e) => setYear(e.target.value)} aria-label="Year filter">
          <option value="ALL">All-Time</option>
          {(data?.availableYears || [(/* @__PURE__ */ new Date()).getFullYear()]).map((y) => <option key={y} value={String(y)}>{y}</option>)}
        </select>
        <button
    type="button"
    className={`pill ${includeLive ? "active" : ""}`}
    onClick={() => setIncludeLive((v) => !v)}
  >
          {includeLive ? "Incl. Live" : "Completed"}
        </button>
      </div>

      {
    /* Sub-metric Pills */
  }
      <div className="filter-row">
        {category === "batting" ? <>
            {[
    ["runs", "Most Runs"],
    ["highest", "Highest"],
    ["average", "Best Avg"],
    ["strikeRate", "Best SR"],
    ["milestones", "10s\u2013100s"],
    ["sixes", "Most 6s"],
    ["fours", "Most 4s"]
  ].map(([k, label]) => <button key={k} type="button" className={`pill-sm ${batMetric === k ? "active" : ""}`} onClick={() => setBatMetric(k)}>
                {label}
              </button>)}
          </> : category === "bowling" ? <>
            {[
    ["wickets", "Most Wickets"],
    ["average", "Best Avg"],
    ["economy", "Best Econ"]
  ].map(([k, label]) => <button key={k} type="button" className={`pill-sm ${bowlMetric === k ? "active" : ""}`} onClick={() => setBowlMetric(k)}>
                {label}
              </button>)}
          </> : <>
            {[
    ["catches", "Most Dismissals"],
    ["catchDrops", "Catch Drops"],
    ["misfields", "Misfields"]
  ].map(([k, label]) => <button key={k} type="button" className={`pill-sm ${fieldMetric === k ? "active" : ""}`} onClick={() => setFieldMetric(k)}>
                {label}
              </button>)}
          </>}
      </div>

      {
    /* Qualification Control */
  }
      {category === "batting" && batMetric === "average" && <div className="qual-bar">
          <span>Min qualification:</span>
          {[1, 3, 5, 10].map((n) => <button key={n} type="button" className={`qual-chip ${minInnings === n ? "active" : ""}`} onClick={() => { setMinInnings(n); setMinInningsTouched(true); }}>
              {n}+ inn
            </button>)}
        </div>}
      {category === "batting" && batMetric === "strikeRate" && <div className="qual-bar">
          <span>Min qualification:</span>
          {[10, 20, 40, 60].map((n) => <button key={n} type="button" className={`qual-chip ${minBalls === n ? "active" : ""}`} onClick={() => setMinBalls(n)}>
              {n}+ balls
            </button>)}
        </div>}
      {category === "bowling" && bowlMetric === "average" && <div className="qual-bar">
          <span>Min qualification:</span>
          {[1, 3, 5, 10].map((n) => <button key={n} type="button" className={`qual-chip ${minWickets === n ? "active" : ""}`} onClick={() => setMinWickets(n)}>
              {n}+ wkts
            </button>)}
        </div>}
      {category === "bowling" && bowlMetric === "economy" && <div className="qual-bar">
          <span>Min qualification:</span>
          {[1, 3, 5, 10].map((n) => <button key={n} type="button" className={`qual-chip ${minOvers === n ? "active" : ""}`} onClick={() => setMinOvers(n)}>
              {n}+ overs
            </button>)}
        </div>}

      <p className="note-line">
        {category === "batting" && batMetric === "average"
          ? "Avg = Runs \xF7 Dismissals (Not Outs excluded from divisor; * = undefeated). Guests excluded."
          : "Unknown / Guest players are excluded from all main leaderboards."}
      </p>

      <section className="section-card">
        {loading ? <p className="empty-sm">Calculating leaderboards…</p> : rows.length === 0 ? <p className="empty-sm">No qualified players yet for this filter. Try lowering the qualification minimum or completing a match.</p> : category === "batting" && batMetric === "milestones" ? <div className="table-wrap">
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
                {rows.map((p, idx) => <tr key={p.id}>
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
                  </tr>)}
              </tbody>
            </table>
          </div> : rows.map((p, idx) => <button type="button" className="leader-row" key={p.id} onClick={() => onOpenPlayer(p.id)}>
              <span className={`rank-num ${idx === 0 ? "rank-gold" : ""}`}>{idx + 1}</span>
              <div className="avatar">
                {p.photoUrl ? <img src={p.photoUrl} alt={p.nickname} /> : initials(p.nickname)}
              </div>
              <div className="leader-info">
                <strong>{p.nickname}</strong>
                <small>{subText(p)}</small>
              </div>
              <b className="leader-val tabular">{primaryValue(p)}</b>
            </button>)}
      </section>
    </>;
}
export {
  Leaderboards
};
