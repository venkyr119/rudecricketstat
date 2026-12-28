"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronLeft, Clock3, Plus, Settings, Trophy, Users } from "lucide-react";
import type { MatchState } from "@/lib/match-store";

export default function Dashboard() {
  const [match, setMatch] = useState<MatchState | null>(null);
  const [saving, setSaving] = useState(false);
  const [authorised, setAuthorised] = useState<boolean | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const response = await fetch("/api/matches/1");
    setMatch(await response.json());
  }

  async function checkAccess() {
    const response = await fetch("/api/organiser/status");
    const data = await response.json();
    setAuthorised(data.authorised);
  }

  useEffect(() => { checkAccess(); }, []);
  useEffect(() => { if (authorised) load(); }, [authorised]);

  async function login(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const response = await fetch("/api/organiser/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code })
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || "Unable to sign in");
      return;
    }
    setCode("");
    setAuthorised(true);
  }

  async function logout() {
    await fetch("/api/organiser/logout", { method: "POST" });
    setAuthorised(false);
  }

  async function addDelivery(runs: number, label: string, wicket = false) {
    setSaving(true);
    const response = await fetch("/api/matches/1", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ runs, label, wicket })
    });
    setMatch(await response.json());
    setSaving(false);
  }

  if (authorised === null) return <main className="loading">Checking organiser access…</main>;
  if (!authorised) {
    return (
      <main className="organiser-login">
        <Link className="brand" href="/">RUDE <span>CRICKET</span></Link>
        <form onSubmit={login}>
          <span className="eyebrow">ORGANISED PLAY</span>
          <h1>Organiser access</h1>
          <p>Enter the organiser password to update match scores.</p>
          <input
            type="password"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="Organiser code"
            autoComplete="current-password"
            autoFocus
          />
          {error && <small className="login-error">{error}</small>}
          <button type="submit">Unlock scoring</button>
          <Link href="/">View public scores</Link>
        </form>
      </main>
    );
  }
  if (!match) return <main className="loading">Loading dashboard…</main>;
  const overs = `${Math.floor(match.balls / 6)}.${match.balls % 6}`;

  return (
    <main className="admin-shell">
      <aside>
        <Link className="brand" href="/">RUDE <span>CRICKET</span></Link>
        <nav className="side-nav">
          <button className="active"><Clock3 size={17} /> Live Scoring</button>
          <button><Trophy size={17} /> Tournaments</button>
          <button><Users size={17} /> Teams & players</button>
          <button><Settings size={17} /> Settings</button>
        </nav>
        <div className="profile"><div className="avatar">RK</div><div><strong>Rohan Kumar</strong><small>Organiser</small></div></div>
      </aside>
      <section className="admin-main">
        <header className="admin-header"><div><Link href="/"><ChevronLeft size={16} /> Back to website</Link><h1>Live Match Scoring</h1></div><div className="header-actions"><span className="live-pill"><i /> LIVE</span><button className="logout" onClick={logout}>Lock</button></div></header>
        <div className="scoring-layout">
          <section className="score-entry">
            <div className="current-score">
              <div><span>{match.battingTeam}</span><strong>{match.runs}/{match.wickets}</strong></div>
              <div><span>OVERS</span><strong>{overs}</strong></div>
            </div>
            <div className="over-strip"><span>This over</span>{match.deliveries.slice(-6).map((d) => <b className={d.runs >= 4 ? "boundary" : ""} key={d.id}>{d.label}</b>)}</div>

            <h2>Record delivery</h2>
            <div className="run-grid">
              {[0,1,2,3,4,6].map((runs) => <button key={runs} disabled={saving} onClick={() => addDelivery(runs, String(runs))}><strong>{runs}</strong><span>{runs === 0 ? "Dot" : runs === 4 ? "Four" : runs === 6 ? "Six" : "Run"}</span></button>)}
            </div>
            <div className="extras-grid">
              <button disabled={saving} onClick={() => addDelivery(1, "WD")}><strong>WD</strong><span>Wide</span></button>
              <button disabled={saving} onClick={() => addDelivery(1, "NB")}><strong>NB</strong><span>No ball</span></button>
              <button disabled={saving} onClick={() => addDelivery(0, "W", true)} className="wicket"><strong>W</strong><span>Wicket</span></button>
              <button><strong>↶</strong><span>Undo</span></button>
            </div>
          </section>

          <section className="score-panel">
            <div className="batter-heading"><h2>Batting</h2><Plus size={16} /></div>
            <div className="batting-row active"><span><b>{match.striker} *</b><small>ON STRIKE</small></span><strong>68 <small>(43)</small></strong></div>
            <div className="batting-row"><span><b>{match.nonStriker}</b></span><strong>29 <small>(31)</small></strong></div>
            <div className="bowler-row"><span><b>{match.bowler}</b><small>Bowling</small></span><strong>2/31 <small>3.2 ov</small></strong></div>
          </section>
        </div>
      </section>
    </main>
  );
}
