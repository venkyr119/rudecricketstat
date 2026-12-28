"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Share2 } from "lucide-react";
import type { MatchState } from "@/lib/match-store";

export default function MatchPage({ params }: { params: Promise<{ id: string }> }) {
  const [match, setMatch] = useState<MatchState | null>(null);

  useEffect(() => {
    params.then(({ id }) => {
      fetch(`/api/matches/${id}`).then((r) => r.json()).then(setMatch);
    });
  }, [params]);

  if (!match) return <main className="loading">Loading match…</main>;

  const overs = `${Math.floor(match.balls / 6)}.${match.balls % 6}`;
  const need = Math.max(match.target - match.runs, 0);
  const ballsLeft = 120 - match.balls;

  return (
    <main>
      <header className="topbar">
        <Link className="brand" href="/">RUDE <span>CRICKET</span></Link>
        <nav><Link href="/">Matches</Link><Link href="/tournaments">Tournaments</Link><Link href="/teams">Teams</Link></nav>
        <Link className="organiser-link" href="/dashboard">Organiser</Link>
      </header>
      <div className="match-page">
        <Link className="back" href="/"><ArrowLeft size={16} /> Matches</Link>
        <div className="match-heading">
          <div><span className="eyebrow">LIVE · {match.tournament}</span><h1>{match.battingTeam} vs {match.bowlingTeam}</h1><p>{match.venue}</p></div>
          <button className="share"><Share2 size={16} /> Share</button>
        </div>

        <section className="scoreboard">
          <div className="main-score">
            <div className="score-team"><div className="crest large">{match.battingShort}</div><div><small>{match.battingTeam}</small><strong>{match.runs}/{match.wickets}</strong></div></div>
            <div className="overs"><strong>{overs}</strong><small>OVERS</small></div>
          </div>
          <div className="chase"><strong>{match.bowlingTeam}</strong><span>{need} runs needed from {ballsLeft} balls</span><div className="progress"><i style={{ width: `${Math.min((match.runs / match.target) * 100, 100)}%` }} /></div></div>
        </section>

        <div className="match-layout">
          <section className="panel scorecard">
            <div className="panel-title"><h2>Batting</h2></div>
            <PlayerStat name={match.striker} detail="*" stat="68" balls="43" />
            <PlayerStat name={match.nonStriker} detail="" stat="29" balls="31" />
            <div className="bowler"><span><b>{match.bowler}</b><small>Bowling</small></span><b>2/31 <small>3.2 ov</small></b></div>
          </section>
          <section className="panel commentary">
            <div className="panel-title"><h2>Recent Overs</h2></div>
            <div className="recent">{match.deliveries.slice(-6).map((delivery) => <span className={delivery.runs >= 4 ? "boundary" : ""} key={delivery.id}>{delivery.label}</span>)}</div>
            <div className="ball-log">
              <b>{overs}</b><p>Arjun Reddy plays the ball down to long-off for a quick single.</p>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

function PlayerStat({ name, detail, stat, balls }: { name: string; detail: string; stat: string; balls: string }) {
  return <div className="player-stat"><b>{name} {detail}</b><span><strong>{stat}</strong><small>{balls} balls</small></span></div>;
}
