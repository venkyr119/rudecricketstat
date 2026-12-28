import Link from "next/link";
import { CalendarDays, ChevronRight, Radio, Trophy, Users } from "lucide-react";

const matches = [
  { id: "1", status: "LIVE", league: "Rude Premier League", teamA: "Chennai Strikers", shortA: "CS", scoreA: "142/4", oversA: "15.2 ov", teamB: "Hyderabad Hawks", shortB: "HH", scoreB: "Yet to bat" },
  { id: "2", status: "TODAY · 6:30 PM", league: "Bangalore Tennis Ball Cup", teamA: "Malleswaram Warriors", shortA: "MW", scoreA: "—", oversA: "", teamB: "Whitefield Blasters", shortB: "WB", scoreB: "—" },
  { id: "3", status: "COMPLETED", league: "Rude Premier League", teamA: "Mumbai Rockets", shortA: "MR", scoreA: "178/6", oversA: "20 ov", teamB: "Delhi Dynamos", shortB: "DD", scoreB: "162/8", result: "Mumbai won by 16 runs" }
];

export default function Home() {
  return (
    <main>
      <header className="topbar">
        <Link className="brand" href="/">RUDE <span>CRICKET</span></Link>
        <nav>
          <Link className="active" href="/">Matches</Link>
          <Link href="/tournaments">Tournaments</Link>
          <Link href="/teams">Teams</Link>
          <Link href="/players">Players</Link>
        </nav>
        <Link className="organiser-link" href="/dashboard">Organiser</Link>
      </header>

      <section className="ticker">
        <div className="ticker-title"><Radio size={15} /> LIVE</div>
        {matches.map((match) => (
          <Link key={match.id} href={`/matches/${match.id}`} className="ticker-match">
            <span>{match.shortA}</span><strong>{match.scoreA}</strong>
            <span className="vs">vs</span>
            <span>{match.shortB}</span><strong>{match.scoreB}</strong>
          </Link>
        ))}
      </section>

      <div className="container">
        <section>
          <div className="section-heading">
            <div><span className="eyebrow">MATCH CENTER</span><h1>Today&apos;s Matches</h1></div>
            <button className="filter">All matches <ChevronRight size={16} /></button>
          </div>

          <div className="match-grid">
            {matches.map((match) => (
              <Link className="match-card" href={`/matches/${match.id}`} key={match.id}>
                <div className="match-meta">
                  <span className={match.status === "LIVE" ? "live" : ""}>{match.status === "LIVE" && <i />} {match.status}</span>
                  <span>{match.league}</span>
                </div>
                <div className="teams">
                  <TeamRow short={match.shortA} name={match.teamA} score={match.scoreA} overs={match.oversA} batting={match.status === "LIVE"} />
                  <TeamRow short={match.shortB} name={match.teamB} score={match.scoreB} overs="" />
                </div>
                {match.result ? <p className="result">{match.result}</p> : <p className="result">{match.status === "LIVE" ? "CS need 37 runs from 28 balls" : "Match starts in 3h 42m"}</p>}
              </Link>
            ))}
          </div>
        </section>

        <section className="history-section">
          <div className="section-heading">
            <div><span className="eyebrow">LAST RESULTS</span><h1>Match History</h1></div>
            <button className="filter">All tournaments <ChevronRight size={16} /></button>
          </div>
          <div className="history-list">
            <HistoryRow date="28 DEC" tournament="Rude Premier League" teamA="Mumbai Rockets" scoreA="178/6" teamB="Delhi Dynamos" scoreB="162/8" result="Mumbai won by 16 runs" />
            <HistoryRow date="27 DEC" tournament="Koramangala League" teamA="Hebbal Blues" scoreA="134/9" teamB="Jayanagar Royals" scoreB="135/4" result="Jayanagar won by 6 wickets" />
            <HistoryRow date="26 DEC" tournament="Bangalore Tennis Ball Cup" teamA="Whitefield Blasters" scoreA="92" teamB="Malleswaram Warriors" scoreB="94/3" result="Malleswaram won by 7 wickets" />
          </div>
        </section>

        <section className="quick-grid">
          <div className="panel">
            <div className="panel-title"><Trophy size={18} /><h2>Top Tournaments</h2></div>
            <Tournament name="Rude Premier League" detail="8 teams · Match 24" />
            <Tournament name="Bangalore Tennis Ball Cup" detail="16 teams · Knockout" />
          </div>
          <div className="panel">
            <div className="panel-title"><Users size={18} /><h2>Top Performers</h2></div>
            <Performer name="Arjun Reddy" detail="RPL · CS" stat="412 runs" initials="AR" />
            <Performer name="Vikram Singh" detail="RPL · HH" stat="18 wickets" initials="VS" />
          </div>
          <div className="panel upcoming">
            <div className="panel-title"><CalendarDays size={18} /><h2>Upcoming</h2></div>
            <Tournament name="Koramangala XI vs Hebbal Blues" detail="Tomorrow · 9:00 AM" />
            <Tournament name="Jayanagar Royals vs Indiranagar" detail="Tomorrow · 2:30 PM" />
          </div>
        </section>
      </div>
    </main>
  );
}

function TeamRow({ short, name, score, overs, batting }: { short: string; name: string; score: string; overs: string; batting?: boolean }) {
  return (
    <div className="team-row">
      <div className="crest">{short}</div>
      <div className="team-name">{name}{batting && <small>● BATTING</small>}</div>
      <div className="score"><strong>{score}</strong>{overs && <small>{overs}</small>}</div>
    </div>
  );
}

function Tournament({ name, detail }: { name: string; detail: string }) {
  return <div className="list-row"><div className="mini-crest"><Trophy size={16} /></div><div><strong>{name}</strong><small>{detail}</small></div><ChevronRight size={16} /></div>;
}

function Performer({ name, detail, stat, initials }: { name: string; detail: string; stat: string; initials: string }) {
  return <div className="list-row"><div className="avatar">{initials}</div><div><strong>{name}</strong><small>{detail}</small></div><b>{stat}</b></div>;
}

function HistoryRow({ date, tournament, teamA, scoreA, teamB, scoreB, result }: { date: string; tournament: string; teamA: string; scoreA: string; teamB: string; scoreB: string; result: string }) {
  return (
    <div className="history-row">
      <div className="history-date">{date}</div>
      <div className="history-match">
        <small>{tournament}</small>
        <div><strong>{teamA}</strong><b>{scoreA}</b></div>
        <div><strong>{teamB}</strong><b>{scoreB}</b></div>
      </div>
      <p>{result}</p>
    </div>
  );
}
